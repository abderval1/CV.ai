import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Download,
  ExternalLink,
  FileWarning,
  FolderOpen,
  Globe,
  Loader2,
  Play,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  Chrome
} from 'lucide-react';
import type { CVData } from '../types/cv';
import type {
  CareerPilotApplication,
  CareerPilotDocumentItem,
  CareerPilotQueuedJob
} from '../types/careerpilot';
import {
  analyzeJobWithCareerPilot,
  appendAudit,
  fetchCareerPilotAgentSessionToken,
  generateAnswersWithCareerPilot,
  mapFormFieldsWithCareerPilot,
  saveCareerPilotApplication
} from '../services/careerpilotService';
import { getSupportingDocumentBlob, saveQueuedJobs } from '../services/careerpilotDocsStore';
import {
  buildRunnerPacket,
  detectRequiredDocuments,
  downloadTextFile,
  generateChromeExtensionBundle,
  generatePlaywrightRunnerScript,
  generateSetupReadme,
  generateTestFormHtml
} from '../utils/careerpilotLocalAutomation';
import { useToast } from '../context/ToastContext';

interface CareerPilotQueueViewProps {
  userId: string;
  activeCvData: CVData;
  activeCvTitle: string;
  isPt: boolean;
  applications: CareerPilotApplication[];
  queuedJobs: CareerPilotQueuedJob[];
  onUpdateQueue: (next: CareerPilotQueuedJob[]) => void;
  onUpsertApplication: (saved: CareerPilotApplication) => void;
  vaultDocs: CareerPilotDocumentItem[];
  onOpenDocuments: () => void;
  onOpenReview: (appId: string) => void;
}

const DEFAULT_FORM_LABELS =
  'Full Name\nFirst Name\nLast Name\nEmail Address\nPhone Number\nCurrent Location\nLinkedIn URL\nPortfolio / Website\nWork Authorization / Visa Sponsorship\nSalary Expectations\nNotice Period / Availability\nResume / CV Upload\nCover Letter Upload\nSupporting Certificates Upload';

function inferPlatformFromUrl(url: string): string {
  const u = (url || '').toLowerCase();
  if (u.includes('myworkdayjobs') || u.includes('workday')) return 'Workday';
  if (u.includes('linkedin.com')) return 'LinkedIn Jobs';
  if (u.includes('oraclecloud') || u.includes('taleo')) return 'Oracle Recruiting';
  if (u.includes('successfactors')) return 'SAP SuccessFactors';
  if (u.includes('greenhouse.io')) return 'Greenhouse';
  if (u.includes('lever.co')) return 'Lever';
  if (u.includes('icims.com')) return 'iCIMS';
  if (u.includes('smartrecruiters')) return 'SmartRecruiters';
  if (/un\.org|undp|unicef|who\.int|fao\.org|wfp\.org/.test(u)) return 'UN / International Portal';
  return 'Generic HTML';
}

function safeHref(raw?: string): string | null {
  if (!raw) return null;
  try {
    const p = new URL(raw.trim());
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : null;
  } catch {
    return null;
  }
}

export const CareerPilotQueueView: React.FC<CareerPilotQueueViewProps> = ({
  userId,
  activeCvData,
  activeCvTitle,
  isPt,
  applications,
  queuedJobs,
  onUpdateQueue,
  onUpsertApplication,
  vaultDocs,
  onOpenDocuments,
  onOpenReview
}) => {
  const { showSuccess, showError } = useToast();
  const t = (en: string, pt: string) => (isPt ? pt : en);

  const [newUrl, setNewUrl] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [runningBatch, setRunningBatch] = useState(false);
  const [activeBatchNote, setActiveBatchNote] = useState('');

  const selectedCount = useMemo(() => queuedJobs.filter((j) => j.selected).length, [queuedJobs]);
  const allSelected = queuedJobs.length > 0 && selectedCount === queuedJobs.length;

  const preparedAppsForPacket = useMemo(() => {
    const linkedIds = new Set(queuedJobs.map((q) => q.preparedAppId).filter(Boolean));
    const linked = applications.filter((a) => linkedIds.has(a.id));
    if (linked.length > 0) return linked;
    return applications.filter((a) => /^https?:\/\//i.test(String(a.jobUrl || '').trim()));
  }, [applications, queuedJobs]);

  const updateQueuePersisted = (next: CareerPilotQueuedJob[]) => {
    onUpdateQueue(next);
    saveQueuedJobs(userId, next);
  };

  const handleAddUrlJob = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = newUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      showError(
        t('Invalid URL', 'URL inválido'),
        t('Enter a full http(s) job link from Workday, LinkedIn, or any portal.', 'Introduza um link http(s) válido do Workday, LinkedIn ou outro portal.')
      );
      return;
    }
    const platform = inferPlatformFromUrl(cleanUrl);
    const entry: CareerPilotQueuedJob = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: newTitle.trim() || t('Job from URL', 'Vaga por URL'),
      company: newCompany.trim() || platform,
      url: cleanUrl,
      platform,
      description: newDesc.trim().slice(0, 14000),
      selected: true,
      addedAt: new Date().toISOString(),
      prepStage: 'pending'
    };
    updateQueuePersisted([entry, ...queuedJobs]);
    setNewUrl('');
    setNewTitle('');
    setNewCompany('');
    setNewDesc('');
    showSuccess(
      t('Added to queue', 'Adicionada à fila'),
      t(`Detected platform: ${platform}`, `Plataforma detetada: ${platform}`)
    );
  };

  const toggleSelect = (id: string) => {
    updateQueuePersisted(queuedJobs.map((j) => (j.id === id ? { ...j, selected: !j.selected } : j)));
  };

  const toggleSelectAll = () => {
    const nextVal = !allSelected;
    updateQueuePersisted(queuedJobs.map((j) => ({ ...j, selected: nextVal })));
  };

  const removeJob = (id: string) => {
    updateQueuePersisted(queuedJobs.filter((j) => j.id !== id));
  };

  const handleRunBatch = async () => {
    const targets = queuedJobs.filter((j) => j.selected);
    if (targets.length === 0) {
      showError(t('No jobs selected', 'Nenhuma vaga selecionada'), t('Select at least one job in the queue.', 'Selecione pelo menos uma vaga na fila.'));
      return;
    }

    setRunningBatch(true);
    let workingQueue = [...queuedJobs];
    const patchStage = (id: string, patch: Partial<CareerPilotQueuedJob>) => {
      workingQueue = workingQueue.map((item) => (item.id === id ? { ...item, ...patch } : item));
      updateQueuePersisted(workingQueue);
    };

    let succeeded = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        const qJob = targets[i];
        const label = `[${i + 1}/${targets.length}] ${qJob.title}`;
        try {
          // Step 1: Identify URL & Platform
          setActiveBatchNote(`${label} — ${t('Identifying platform…', 'A identificar plataforma…')}`);
          const platform = qJob.platform || inferPlatformFromUrl(qJob.url);
          patchStage(qJob.id, { prepStage: 'identifying', platform, prepError: undefined });

          // Step 2: Analyze Description
          setActiveBatchNote(`${label} — ${t('Analyzing requirements…', 'A analisar requisitos…')}`);
          patchStage(qJob.id, { prepStage: 'analyzing' });
          const analysis = await analyzeJobWithCareerPilot({
            jobUrl: qJob.url,
            jobDescription:
              qJob.description && qJob.description.length >= 40
                ? qJob.description
                : `Position: ${qJob.title}\nOrganization: ${qJob.company}\nLocation: ${qJob.location || ''}\nPortal URL: ${qJob.url}\n${qJob.description || ''}`,
            cvData: activeCvData,
            language: isPt ? 'pt' : 'en'
          });

          const nowIso = new Date().toISOString();
          const baseApp: CareerPilotApplication = {
            id: qJob.preparedAppId || `cp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            userId,
            organization: analysis.organization || qJob.company || t('Organization', 'Organização'),
            positionTitle: analysis.positionTitle || qJob.title || t('Untitled Position', 'Cargo sem título'),
            jobUrl: qJob.url,
            location: analysis.location || qJob.location || '',
            country: analysis.country || '',
            contractType: analysis.contractType || '',
            grade: analysis.grade || '',
            salary: analysis.salary || '',
            deadline: analysis.deadline || '',
            platform: analysis.platform || platform,
            language: analysis.language || (isPt ? 'pt' : 'en'),
            status: 'awaiting_review',
            compatibilityScore: Number(analysis.compatibilityScore) || 0,
            compatibilityBreakdown: analysis.compatibilityBreakdown,
            jobDescription: (qJob.description || '').slice(0, 16000),
            resumeTitle: activeCvTitle,
            responsibilities: analysis.responsibilities || [],
            essentialQualifications: analysis.essentialQualifications || [],
            desirableQualifications: analysis.desirableQualifications || [],
            technicalSkills: analysis.technicalSkills || [],
            missingRequirements: analysis.missingRequirements || [],
            disqualifyingRisks: analysis.disqualifyingRisks || [],
            verifiedMatches: analysis.verifiedMatches || [],
            needsUserConfirmation: analysis.needsUserConfirmation || [],
            applicationQuestions: analysis.applicationQuestions || [],
            auditLog: appendAudit([], 'batch_analyzed', `Score ${analysis.compatibilityScore}/100 · ${analysis.platform || platform}`),
            createdAt: nowIso,
            updatedAt: nowIso
          };

          // Step 3: Tailor CV Summary, Cover Letter & Answers
          setActiveBatchNote(`${label} — ${t('Tailoring answers & cover letter…', 'A adaptar respostas e carta…')}`);
          patchStage(qJob.id, { prepStage: 'tailoring' });
          const answers = await generateAnswersWithCareerPilot({
            jobAnalysis: baseApp,
            jobDescription: baseApp.jobDescription || '',
            cvData: activeCvData,
            questions: baseApp.applicationQuestions || [],
            targetLanguage: baseApp.language || (isPt ? 'pt' : 'en')
          });

          // Step 4 & 5: Map Portal Form Fields & Verify
          setActiveBatchNote(`${label} — ${t('Mapping form fields & checking docs…', 'A mapear campos e verificar documentos…')}`);
          patchStage(qJob.id, { prepStage: 'mapping' });
          const mapped = await mapFormFieldsWithCareerPilot({
            platform: baseApp.platform || platform,
            formFieldsText: DEFAULT_FORM_LABELS,
            cvData: activeCvData,
            language: isPt ? 'pt' : 'en'
          });

          // Step 6: Save pending human approval (NEVER auto-submit!)
          const saved = await saveCareerPilotApplication(userId, {
            ...baseApp,
            tailoredSummary: answers.tailoredSummary,
            motivationStatement: answers.motivationStatement,
            coverLetter: answers.coverLetter,
            screeningAnswers: answers.screeningAnswers,
            mappedFields: mapped.mappedFields,
            status: 'awaiting_review',
            auditLog: appendAudit(
              baseApp.auditLog,
              'ready_pending_submit',
              `6-step preparation complete (${mapped.mappedFields.length} fields mapped). Stopped pending human Submit.`
            )
          });

          onUpsertApplication(saved);
          patchStage(qJob.id, {
            prepStage: 'pending_submit',
            preparedAppId: saved.id,
            title: saved.positionTitle,
            company: saved.organization,
            platform: saved.platform
          });
          succeeded += 1;
        } catch (err: any) {
          patchStage(qJob.id, {
            prepStage: 'error',
            prepError: err?.message || t('Preparation failed', 'Falha na preparação')
          });
        }
      }

      if (succeeded > 0) {
        showSuccess(
          t('Batch preparation complete', 'Preparação concluída'),
          t(
            `${succeeded} application(s) ready and stopped pending your final Submit.`,
            `${succeeded} candidatura(s) pronta(s) e parada(s) antes do Submit final.`
          )
        );
      } else {
        showError(t('No jobs prepared', 'Nenhuma vaga preparada'), t('Check job URLs/descriptions and try again.', 'Verifique os links/descrições e tente novamente.'));
      }
    } finally {
      setRunningBatch(false);
      setActiveBatchNote('');
    }
  };

  const downloadSequentially = (files: Array<{ name: string; content: string; mime?: string }>) => {
    files.forEach((f, idx) => {
      window.setTimeout(() => downloadTextFile(f.name, f.content, f.mime), idx * 280);
    });
  };

  const handleDownloadPlaywrightBundle = () => {
    const packet = buildRunnerPacket(activeCvData, preparedAppsForPacket, vaultDocs);
    downloadSequentially([
      { name: 'careerpilot-packet.json', content: JSON.stringify(packet, null, 2), mime: 'application/json' },
      { name: 'careerpilot-runner.mjs', content: generatePlaywrightRunnerScript(), mime: 'text/javascript;charset=utf-8' },
      { name: 'README-CAREERPILOT.txt', content: generateSetupReadme(), mime: 'text/plain;charset=utf-8' }
    ]);
    showSuccess(
      t('Chrome Runner downloaded', 'Chrome Runner descarregado'),
      t(
        '3 files downloaded. Put your CV & PDFs in ./documents/ and run: node careerpilot-runner.mjs',
        '3 ficheiros descarregados. Coloque os seus PDFs em ./documents/ e execute: node careerpilot-runner.mjs'
      )
    );
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });

  const handleDownloadExtensionBundle = async () => {
    const byCategory: Record<string, { fileName: string; mimeType: string; base64: string }> = {};
    let totalBytes = 0;

    for (const doc of vaultDocs) {
      if (byCategory[doc.category]) continue;
      if (doc.sizeBytes > 2.2 * 1024 * 1024) continue;
      if (totalBytes + doc.sizeBytes > 6 * 1024 * 1024) continue;
      const blob = await getSupportingDocumentBlob(doc.id);
      if (!blob) continue;
      const b64 = await blobToBase64(blob);
      if (b64) {
        byCategory[doc.category] = {
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          base64: b64
        };
        totalBytes += doc.sizeBytes;
      }
    }

    const embeddedDocs = {
      ...(byCategory.cv ? { cv: byCategory.cv } : {}),
      ...(byCategory.cover_letter ? { coverLetter: byCategory.cover_letter } : {}),
      ...(Object.keys(byCategory).length > 0 ? { byCategory } : {})
    };

    const aiBridge = await fetchCareerPilotAgentSessionToken();
    const packet = buildRunnerPacket(
      activeCvData,
      preparedAppsForPacket,
      vaultDocs,
      embeddedDocs,
      aiBridge || undefined
    );
    const bundle = generateChromeExtensionBundle(packet);
    downloadSequentially([
      { name: 'manifest.json', content: bundle['manifest.json'], mime: 'application/json' },
      { name: 'background.js', content: bundle['background.js'], mime: 'text/javascript;charset=utf-8' },
      { name: 'popup.html', content: bundle['popup.html'], mime: 'text/html;charset=utf-8' },
      { name: 'popup.js', content: bundle['popup.js'], mime: 'text/javascript;charset=utf-8' },
      { name: 'agent.js', content: bundle['agent.js'], mime: 'text/javascript;charset=utf-8' },
      { name: 'page_bridge.js', content: bundle['page_bridge.js'], mime: 'text/javascript;charset=utf-8' }
    ]);
    showSuccess(
      t('AI Autonomous Chrome Extension downloaded', 'Extensão Autónoma com IA descarregada'),
      t(
        'Put all 6 files in your extension folder, open chrome://extensions, click Reload/Load unpacked, then start the AI agent.',
        'Coloque os 6 ficheiros juntos na pasta da extensão, abra chrome://extensions, clique em Recarregar e inicie o Agente com IA.'
      )
    );
  };

  const stages = [
    t('1. Identify URL', '1. Identificar vaga'),
    t('2. Analyze role', '2. Analisar descrição'),
    t('3. Tailor CV', '3. Adaptar perfil'),
    t('4. Fill & attach', '4. Preencher e anexar'),
    t('5. Verify fields', '5. Verificar campos'),
    t('6. Pending Submit', '6. Parar no Submit')
  ];

  const renderStageLabel = (stage?: CareerPilotQueuedJob['prepStage']) => {
    switch (stage) {
      case 'identifying':
        return { text: t('Identifying…', 'A identificar…'), cls: 'text-blue-600 dark:text-blue-400' };
      case 'analyzing':
        return { text: t('Analyzing…', 'A analisar…'), cls: 'text-blue-600 dark:text-blue-400' };
      case 'tailoring':
        return { text: t('Tailoring…', 'A adaptar…'), cls: 'text-blue-600 dark:text-blue-400' };
      case 'mapping':
        return { text: t('Mapping & checking…', 'A mapear…'), cls: 'text-blue-600 dark:text-blue-400' };
      case 'pending_submit':
        return { text: t('Ready · Pending Submit', 'Pronta · Aguarda Submit'), cls: 'text-emerald-700 dark:text-emerald-400 font-semibold' };
      case 'error':
        return { text: t('Error', 'Erro'), cls: 'text-rose-700 dark:text-rose-400 font-semibold' };
      default:
        return { text: t('Queued', 'Na fila'), cls: 'text-slate-500 dark:text-slate-400' };
    }
  };

  return (
    <div className="space-y-6">
      {/* 6-Step Workflow Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
        {stages.map((label, idx) => (
          <div
            key={label}
            className={`px-3 py-2 rounded-lg border text-[11px] font-semibold ${
              idx === 5
                ? 'border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Add URL Form */}
      <form
        onSubmit={handleAddUrlJob}
        className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('Add Job URL (Workday, LinkedIn, Oracle, Greenhouse, Any Portal)', 'Adicionar URL da Vaga (Workday, LinkedIn, Oracle, Qualquer Portal)')}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                'You can also select multiple jobs directly inside the Jobs tab and send them here.',
                'Também pode selecionar várias vagas diretamente no separador Vagas e enviá-las para aqui.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://company.wd5.myworkdayjobs.com/..."
            className="md:col-span-6 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
          />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t('Role title (optional)', 'Cargo (opcional)')}
            className="md:col-span-3 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
          />
          <input
            type="text"
            value={newCompany}
            onChange={(e) => setNewCompany(e.target.value)}
            placeholder={t('Company (optional)', 'Empresa (opcional)')}
            className="md:col-span-3 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <textarea
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={t('Optional: paste full job description if portal blocks automatic reading…', 'Opcional: cole a descrição completa se o portal exigir login…')}
            className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
          />
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0 self-end"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Add to Queue', 'Adicionar à Fila')}</span>
          </button>
        </div>
      </form>

      {/* Queue Controls & List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={queuedJobs.length === 0}
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {allSelected ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
              <span>{allSelected ? t('Deselect all', 'Limpar seleção') : t('Select all', 'Selecionar todas')}</span>
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedCount}/{queuedJobs.length} {t('selected', 'selecionadas')}
            </span>
          </div>

          <button
            type="button"
            disabled={runningBatch || selectedCount === 0}
            onClick={() => void handleRunBatch()}
            className="min-h-[38px] px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg inline-flex items-center gap-2"
          >
            {runningBatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>
              {runningBatch
                ? t('Preparing selected…', 'A preparar selecionadas…')
                : t(`Prepare Selected (${selectedCount}) — Stop Before Submit`, `Preparar Selecionadas (${selectedCount}) — Parar no Submit`)}
            </span>
          </button>
        </div>

        {activeBatchNote && (
          <div className="px-4 py-2.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{activeBatchNote}</span>
          </div>
        )}

        {queuedJobs.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {t('Your application queue is empty', 'A sua fila de candidaturas está vazia')}
            </p>
            <p>
              {t(
                'Go to the Jobs tab, click "Select" on every vacancy you want, and press "Prepare in CareerPilot AI", or paste a URL above.',
                'Vá ao separador Vagas, clique em "Selecionar" nas vagas que deseja e pressione "Preparar no CareerPilot AI", ou cole um link acima.'
              )}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {queuedJobs.map((qJob) => {
              const stageInfo = renderStageLabel(qJob.prepStage);
              const linkedApp = qJob.preparedAppId
                ? applications.find((a) => a.id === qJob.preparedAppId)
                : undefined;
              const missingDocs = linkedApp
                ? detectRequiredDocuments(linkedApp, vaultDocs).filter((d) => d.required && !d.matchedDoc)
                : [];
              const urlHref = safeHref(qJob.url);

              return (
                <li key={qJob.id} className="p-4 space-y-2">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSelect(qJob.id)}
                      className="mt-0.5 shrink-0 text-slate-500 hover:text-blue-600"
                      aria-label={t('Toggle select job', 'Selecionar vaga')}
                    >
                      {qJob.selected ? (
                        <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                          {qJob.title}
                        </p>
                        <span className={`text-[11px] font-mono ${stageInfo.cls}`}>
                          {stageInfo.text}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{qJob.company}</span>
                        <span>· {qJob.platform || inferPlatformFromUrl(qJob.url)}</span>
                        {qJob.location ? <span>· {qJob.location}</span> : null}
                        {urlHref && (
                          <a
                            href={urlHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 dark:text-blue-400 inline-flex items-center gap-0.5 hover:underline"
                          >
                            <span>{t('Portal', 'Portal')}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </p>

                      {qJob.prepError && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-400">{qJob.prepError}</p>
                      )}

                      {missingDocs.length > 0 && (
                        <div className="mt-2 px-3 py-2 rounded-lg border border-amber-300/70 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                          <div className="flex items-center gap-1.5">
                            <FileWarning className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>
                              {t('Requested documents missing:', 'Documentos solicitados em falta:')}{' '}
                              <strong>
                                {missingDocs.map((d) => (isPt ? d.labelPt : d.labelEn)).join(', ')}
                              </strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenDocuments}
                            className="font-bold underline hover:opacity-80 inline-flex items-center gap-1"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>{t('Add Document', 'Anexar Documento')}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {linkedApp && (
                        <button
                          type="button"
                          onClick={() => onOpenReview(linkedApp.id)}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{t('Review', 'Rever')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeJob(qJob.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        title={t('Remove', 'Remover')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Local Chrome Companion Download Panel */}
      <div className="p-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-950 text-white space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <Chrome className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{t('Local Chrome Companion — Auto-Fill Any Portal, Stop Before Submit', 'Assistente Chrome Local — Preencher em Qualquer Portal e Parar no Submit')}</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t(
                'Web browser security prevents a hosted tab from directly editing Workday or LinkedIn forms. Download your local Chrome companion below to open real Chrome on your PC, keep your own logins, fill all mapped fields, attach documents from ./documents/, and ALWAYS stop with the Submit button highlighted in amber.',
                'Por segurança do navegador, uma aba web não pode controlar diretamente sites externos como Workday ou LinkedIn. Descarregue o assistente local abaixo para abrir o Chrome real no seu computador, manter os seus logins, preencher campos, anexar ficheiros da pasta ./documents/ e PARAR SEMPRE com o botão Submit destacado a âmbar.'
              )}
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 inline-flex items-center gap-1 shrink-0">
            <ShieldCheck className="w-4 h-4" />
            <span>autoSubmit: false</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-lg border border-slate-800 bg-slate-900/70 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-white">
                {t('Option 1 — Playwright Chrome Runner (Recommended)', 'Opção 1 — Script Chrome Playwright (Recomendado)')}
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {t(
                  'Launches real Chrome with a persistent profile, supports automatic file uploads (CV, Cover Letter, certificates), pauses for login/CAPTCHA/MFA, and stops before Submit.',
                  'Abre o Chrome real com perfil persistente, faz upload automático dos documentos (CV, carta, certificados), pausa para login/CAPTCHA/MFA e para antes do Submit.'
                )}
              </p>
              <p className="text-[11px] font-mono text-slate-400">
                npm install playwright && node careerpilot-runner.mjs
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadPlaywrightBundle}
              className="min-h-[38px] px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download Chrome Runner (3 files)', 'Descarregar Chrome Runner (3 ficheiros)')}</span>
            </button>
          </div>

          <div className="p-4 rounded-lg border border-slate-800 bg-slate-900/70 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <p className="text-xs font-bold text-white">
                {t('Option 2 — Autonomous AI Chrome Extension (Embedded Gemini Brain)', 'Opção 2 — Extensão Chrome Autónoma com IA Embutida')}
              </p>
              <ol className="text-[11px] text-slate-300 leading-relaxed list-decimal list-inside space-y-0.5">
                <li>{t('Download all 6 files below into one folder (replace older files if updating).', 'Descarregue os 6 ficheiros abaixo para a mesma pasta (substituindo os antigos se já instalou).')}</li>
                <li>{t('Open chrome://extensions, enable Developer mode, and click Reload (or Load unpacked).', 'Abra chrome://extensions, ative Modo de programador e clique em Recarregar (ou Carregar sem compactação).')}</li>
                <li>{t('Open any portal (Workday, LinkedIn, Greenhouse, Lever, Oracle, UN, etc.), click the extension icon, and start the AI agent.', 'Abra qualquer portal (Workday, LinkedIn, Greenhouse, Lever, Oracle, ONU, etc.), clique na extensão e inicie o agente IA.')}</li>
                <li>{t('The embedded Gemini brain thinks through closest options (Field of Study, Skills, Languages, Questions), fixes validation errors, attaches CV + Cover Letter + Certificates, and STOPS before Submit.', 'A IA embutida pensa nas opções mais próximas (Curso/Área, Competências, Idiomas, Perguntas), corrige erros, anexa CV + Carta + Certificados e PARA antes do Submit.')}</li>
              </ol>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadExtensionBundle()}
                className="flex-1 min-h-[38px] px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Download AI Extension (6 files)', 'Descarregar Extensão IA (6 ficheiros)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile('teste-formulario-vaga.html', generateTestFormHtml(), 'text/html;charset=utf-8');
                  showSuccess(
                    t('Test form downloaded', 'Formulário de teste descarregado'),
                    t(
                      'Open teste-formulario-vaga.html in Chrome and run the extension to test safely.',
                      'Abra teste-formulario-vaga.html no Chrome e clique na extensão para testar em segurança.'
                    )
                  );
                }}
                className="min-h-[38px] px-3 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Test Form (.html)', 'Formulário de Teste')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {t(
                `Packet currently includes ${preparedAppsForPacket.length} prepared URL job(s) and ${vaultDocs.length} local document reference(s).`,
                `O pacote inclui ${preparedAppsForPacket.length} vaga(s) preparada(s) com URL e ${vaultDocs.length} documento(s) do seu cofre local.`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenDocuments}
            className="text-blue-400 hover:underline font-semibold inline-flex items-center gap-1"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t('Manage Supporting Documents', 'Gerir Documentos')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
