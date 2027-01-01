import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  Layers,
  Loader2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  AlertTriangle,
  FolderOpen,
  ListChecks
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import type { CVData, SavedResume } from '../types/cv';
import {
  CAREERPILOT_PLATFORMS,
  CAREERPILOT_STATUSES,
  type CareerPilotApplication,
  type CareerPilotStatus,
  type CareerPilotStatusResponse
} from '../types/careerpilot';
import {
  analyzeJobWithCareerPilot,
  appendAudit,
  buildApplicationPacketText,
  deleteAllCareerPilotApplications,
  deleteCareerPilotApplication,
  detectDuplicateApplication,
  fetchCareerPilotStatus,
  generateAnswersWithCareerPilot,
  listCareerPilotApplications,
  mapFormFieldsWithCareerPilot,
  saveCareerPilotApplication
} from '../services/careerpilotService';

import {
  type CareerPilotDocumentItem,
  type CareerPilotQueuedJob
} from '../types/careerpilot';
import { loadDocumentsMeta, loadQueuedJobs } from '../services/careerpilotDocsStore';
import { CareerPilotQueueView } from './CareerPilotQueueView';
import { CareerPilotDocumentsView } from './CareerPilotDocumentsView';

interface CareerPilotAgentPanelProps {
  currentCV: CVData;
  savedResumes: SavedResume[];
  initialJobDescription?: string;
  initialView?: AgentView;
}

type AgentView = 'dashboard' | 'queue' | 'analyze' | 'agent' | 'documents' | 'review' | 'applications' | 'settings';

const STATUS_LABELS: Record<CareerPilotStatus, { en: string; pt: string }> = {
  new: { en: 'New', pt: 'Nova' },
  analyzing: { en: 'Analyzing', pt: 'A analisar' },
  qualified: { en: 'Qualified', pt: 'Qualificada' },
  not_qualified: { en: 'Not Qualified', pt: 'Não qualificada' },
  preparing: { en: 'Preparing', pt: 'A preparar' },
  awaiting_review: { en: 'Awaiting Review', pt: 'Aguardando revisão' },
  approved: { en: 'Approved', pt: 'Aprovada' },
  submitted: { en: 'Submitted', pt: 'Submetida' },
  confirmation_pending: { en: 'Confirmation Pending', pt: 'Aguarda confirmação' },
  under_review: { en: 'Under Review', pt: 'Em análise' },
  interview: { en: 'Interview', pt: 'Entrevista' },
  rejected: { en: 'Rejected', pt: 'Rejeitada' },
  withdrawn: { en: 'Withdrawn', pt: 'Retirada' }
};

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export const CareerPilotAgentPanel: React.FC<CareerPilotAgentPanelProps> = ({
  currentCV,
  savedResumes,
  initialJobDescription = '',
  initialView = 'dashboard'
}) => {
  const { user } = useAuth();
  const { siteLanguage } = useLanguage();
  const { showSuccess, showError } = useToast();
  const isPt = siteLanguage === 'pt';

  const t = (en: string, pt: string) => (isPt ? pt : en);

  const [view, setView] = useState<AgentView>(initialView);
  const [applications, setApplications] = useState<CareerPilotApplication[]>([]);
  const [queuedJobs, setQueuedJobs] = useState<CareerPilotQueuedJob[]>([]);
  const [vaultDocs, setVaultDocs] = useState<CareerPilotDocumentItem[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [statusMeta, setStatusMeta] = useState<CareerPilotStatusResponse | null>(null);

  // Active CV selection (any user, any CV version)
  const [selectedResumeId, setSelectedResumeId] = useState<string>('active');
  const activeCvData: CVData = useMemo(() => {
    if (selectedResumeId === 'active') return currentCV;
    const match = savedResumes.find((r) => r.id === selectedResumeId);
    return match?.data || currentCV;
  }, [selectedResumeId, savedResumes, currentCV]);
  const activeCvTitle: string = useMemo(() => {
    if (selectedResumeId === 'active') return currentCV.personalDetails?.title || t('Active CV', 'CV ativo');
    const match = savedResumes.find((r) => r.id === selectedResumeId);
    return match?.title || t('Saved CV', 'CV guardado');
  }, [selectedResumeId, savedResumes, currentCV, isPt]);

  // Job analysis inputs
  const [jobUrl, setJobUrl] = useState('');
  const [jobDescription, setJobDescription] = useState(initialJobDescription);
  const [analyzing, setAnalyzing] = useState(false);

  // Active application working draft
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const activeApp = useMemo(
    () => applications.find((a) => a.id === selectedAppId) || applications[0] || null,
    [applications, selectedAppId]
  );

  // Agent writer & form mapper inputs
  const [questionsInput, setQuestionsInput] = useState('');
  const [generatingAnswers, setGeneratingAnswers] = useState(false);
  const [platformChoice, setPlatformChoice] = useState<string>('Workday');
  const [formFieldsInput, setFormFieldsInput] = useState(
    'Full Name\nEmail Address\nPhone Number\nCurrent Location\nLinkedIn URL\nWork Authorization / Visa Sponsorship\nSalary Expectations\nNotice Period / Availability\nResume Upload\nCover Letter Upload'
  );
  const [mappingForm, setMappingForm] = useState(false);

  // Tracker filters
  const [statusFilter, setStatusFilter] = useState<'all' | CareerPilotStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmRefDraft, setConfirmRefDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [privacyConfirmed, setPrivacyConfirmed] = useState(true);
  const [deletingAll, setDeletingAll] = useState(false);

  useEffect(() => {
    if (activeApp) {
      setPlatformChoice(activeApp.platform || 'Workday');
      setConfirmRefDraft(activeApp.confirmationRef || '');
      setNotesDraft(activeApp.notes || '');
      if (Array.isArray(activeApp.applicationQuestions) && activeApp.applicationQuestions.length > 0 && !questionsInput) {
        setQuestionsInput(activeApp.applicationQuestions.join('\n'));
      }
    }
  }, [activeApp?.id]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user?.id) {
        setLoadingApps(false);
        return;
      }
      setLoadingApps(true);
      const [apps, status] = await Promise.all([
        listCareerPilotApplications(user.id),
        fetchCareerPilotStatus()
      ]);
      if (!active) return;
      setApplications(apps);
      setQueuedJobs(loadQueuedJobs(user.id));
      setVaultDocs(loadDocumentsMeta(user.id));
      if (apps[0]) setSelectedAppId(apps[0].id);
      setStatusMeta(status);
      setLoadingApps(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (initialView) {
      setView(initialView);
      if (user?.id) {
        setQueuedJobs(loadQueuedJobs(user.id));
      }
    }
  }, [initialView, user?.id]);

  const analytics = useMemo(() => {
    const total = applications.length;
    const byStatus: Record<string, number> = {};
    const byOrg: Record<string, number> = {};
    const byCountry: Record<string, number> = {};
    const byMonth: Record<string, number> = {};
    let scoreSum = 0;

    for (const a of applications) {
      byStatus[a.status] = (byStatus[a.status] || 0) + 1;
      const org = a.organization?.trim() || t('Unspecified', 'Não especificada');
      byOrg[org] = (byOrg[org] || 0) + 1;
      const ctry = a.country?.trim() || t('Unspecified', 'Não especificado');
      byCountry[ctry] = (byCountry[ctry] || 0) + 1;
      const mo = String(a.createdAt || '').slice(0, 7) || '—';
      byMonth[mo] = (byMonth[mo] || 0) + 1;
      scoreSum += Number(a.compatibilityScore) || 0;
    }

    return {
      total,
      prepared: (byStatus.preparing || 0) + (byStatus.awaiting_review || 0) + (byStatus.approved || 0),
      awaitingReview: byStatus.awaiting_review || 0,
      submitted:
        (byStatus.submitted || 0) +
        (byStatus.confirmation_pending || 0) +
        (byStatus.under_review || 0) +
        (byStatus.interview || 0),
      interviews: byStatus.interview || 0,
      rejected: byStatus.rejected || 0,
      avgScore: total > 0 ? Math.round(scoreSum / total) : 0,
      byStatus,
      byOrg: Object.entries(byOrg).sort((a, b) => b[1] - a[1]).slice(0, 6),
      byCountry: Object.entries(byCountry).sort((a, b) => b[1] - a[1]).slice(0, 6),
      byMonth: Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6)
    };
  }, [applications, isPt]);

  const filteredApps = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return `${a.positionTitle} ${a.organization} ${a.country || ''} ${a.platform || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [applications, statusFilter, searchTerm]);

  const upsertLocal = (saved: CareerPilotApplication) => {
    setApplications((prev) => {
      const idx = prev.findIndex((p) => p.id === saved.id);
      return idx >= 0 ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
    setSelectedAppId(saved.id);
  };

  const handleAnalyzeJob = async () => {
    if (!user?.id) return;
    if (!privacyConfirmed) {
      showError(t('Privacy confirmation required', 'Confirme a privacidade'), t('Please confirm AI processing notice in Settings first.', 'Confirme o aviso de processamento de IA em Definições.'));
      return;
    }
    if (!jobUrl.trim() && jobDescription.trim().length < 40) {
      showError(t('Missing job details', 'Dados em falta'), t('Paste a job description or a valid public job URL.', 'Cole a descrição da vaga ou um URL público válido.'));
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeJobWithCareerPilot({
        jobUrl: jobUrl.trim(),
        jobDescription: jobDescription.trim(),
        cvData: activeCvData,
        language: siteLanguage === 'pt' ? 'pt' : 'en'
      });

      const dup = detectDuplicateApplication(applications, {
        organization: result.organization,
        positionTitle: result.positionTitle,
        jobUrl: jobUrl.trim()
      });

      const nowIso = new Date().toISOString();
      const newApp: CareerPilotApplication = {
        id: `cp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: user.id,
        organization: result.organization || t('Unknown Organization', 'Organização não identificada'),
        positionTitle: result.positionTitle || t('Untitled Position', 'Cargo sem título'),
        jobUrl: jobUrl.trim(),
        location: result.location || '',
        country: result.country || '',
        contractType: result.contractType || '',
        grade: result.grade || '',
        salary: result.salary || '',
        deadline: result.deadline || '',
        platform: result.platform || 'Generic HTML',
        language: result.language || (isPt ? 'pt' : 'en'),
        status: result.compatibilityScore >= 55 ? 'qualified' : 'awaiting_review',
        compatibilityScore: Number(result.compatibilityScore) || 0,
        compatibilityBreakdown: result.compatibilityBreakdown,
        jobDescription: jobDescription.trim().slice(0, 16000),
        resumeTitle: activeCvTitle,
        responsibilities: result.responsibilities || [],
        essentialQualifications: result.essentialQualifications || [],
        desirableQualifications: result.desirableQualifications || [],
        technicalSkills: result.technicalSkills || [],
        missingRequirements: result.missingRequirements || [],
        disqualifyingRisks: result.disqualifyingRisks || [],
        verifiedMatches: result.verifiedMatches || [],
        needsUserConfirmation: result.needsUserConfirmation || [],
        applicationQuestions: result.applicationQuestions || [],
        auditLog: appendAudit(
          [],
          'job_analyzed',
          `Score ${result.compatibilityScore}/100 · ${result.platform || 'Generic HTML'}${dup ? ' · Duplicate flagged' : ''}`
        ),
        createdAt: nowIso,
        updatedAt: nowIso
      };

      const saved = await saveCareerPilotApplication(user.id, newApp);
      upsertLocal(saved);
      setQuestionsInput((saved.applicationQuestions || []).join('\n'));
      setPlatformChoice(saved.platform || 'Workday');
      if (dup) {
        showError(
          t('Possible duplicate detected', 'Possível duplicado detetado'),
          t(`Similar entry already exists: ${dup.positionTitle} (${dup.organization}).`, `Já existe uma candidatura semelhante: ${dup.positionTitle} (${dup.organization}).`)
        );
      } else {
        showSuccess(
          t('Job analysis complete', 'Análise concluída'),
          t(`Compatibility ${saved.compatibilityScore}/100 saved to CareerPilot.`, `Compatibilidade ${saved.compatibilityScore}/100 guardada no CareerPilot.`)
        );
      }
      setView('agent');
    } catch (err: any) {
      showError(t('Analysis failed', 'Erro na análise'), err?.message || 'Unexpected error.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateAnswers = async () => {
    if (!user?.id || !activeApp) return;
    setGeneratingAnswers(true);
    try {
      const questions = questionsInput
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      const res = await generateAnswersWithCareerPilot({
        jobAnalysis: activeApp,
        jobDescription: activeApp.jobDescription || '',
        cvData: activeCvData,
        questions,
        targetLanguage: activeApp.language || (isPt ? 'pt' : 'en')
      });
      const updated = await saveCareerPilotApplication(user.id, {
        ...activeApp,
        tailoredSummary: res.tailoredSummary,
        motivationStatement: res.motivationStatement,
        coverLetter: res.coverLetter,
        screeningAnswers: res.screeningAnswers,
        status: 'awaiting_review',
        auditLog: appendAudit(
          activeApp.auditLog,
          'answers_generated',
          `${res.screeningAnswers.length} screening answer(s) prepared · Awaiting human review`
        )
      });
      upsertLocal(updated);
      showSuccess(
        t('Application answers ready', 'Respostas geradas'),
        t('Review every fact carefully before approving.', 'Reveja todos os factos antes de aprovar.')
      );
    } catch (err: any) {
      showError(t('Generation failed', 'Falha ao gerar respostas'), err?.message || 'Unexpected error.');
    } finally {
      setGeneratingAnswers(false);
    }
  };

  const handleMapForm = async () => {
    if (!user?.id || !activeApp) return;
    setMappingForm(true);
    try {
      const res = await mapFormFieldsWithCareerPilot({
        platform: platformChoice,
        formFieldsText: formFieldsInput,
        cvData: activeCvData,
        language: isPt ? 'pt' : 'en'
      });
      const unresolvedCount = res.mappedFields.filter((f) => f.requiresUserInput).length;
      const updated = await saveCareerPilotApplication(user.id, {
        ...activeApp,
        platform: res.platform,
        mappedFields: res.mappedFields,
        status: activeApp.status === 'qualified' || activeApp.status === 'new' ? 'awaiting_review' : activeApp.status,
        auditLog: appendAudit(
          activeApp.auditLog,
          'form_mapped',
          `${res.platform}: ${res.mappedFields.length} fields mapped (${unresolvedCount} require human input)`
        )
      });
      upsertLocal(updated);
      showSuccess(
        t('Form fields mapped', 'Campos mapeados'),
        t(`${res.mappedFields.length} fields processed · ${unresolvedCount} flagged for your input.`, `${res.mappedFields.length} campos analisados · ${unresolvedCount} requerem confirmação manual.`)
      );
    } catch (err: any) {
      showError(t('Form mapping failed', 'Falha ao mapear formulário'), err?.message || 'Unexpected error.');
    } finally {
      setMappingForm(false);
    }
  };

  const handleApproveApplication = async () => {
    if (!user?.id || !activeApp) return;
    const nowIso = new Date().toISOString();
    const updated = await saveCareerPilotApplication(user.id, {
      ...activeApp,
      status: 'approved',
      approvedAt: nowIso,
      notes: notesDraft,
      confirmationRef: confirmRefDraft,
      auditLog: appendAudit(activeApp.auditLog, 'human_approved', `Explicit human approval recorded by ${user.email}`)
    });
    upsertLocal(updated);
    showSuccess(
      t('Approved for manual submission', 'Aprovada para submissão manual'),
      t('Open the recruitment portal, review once more, and submit yourself.', 'Abra o portal de recrutamento, confirme tudo e submeta manualmente.')
    );
  };

  const handleUpdateStatus = async (app: CareerPilotApplication, nextStatus: CareerPilotStatus) => {
    if (!user?.id) return;
    if (nextStatus === 'submitted' && !app.approvedAt) {
      showError(
        t('Human approval required', 'Aprovação humana obrigatória'),
        t('Please approve the application inside Human Review before marking it submitted.', 'Aprove primeiro a candidatura no separador Revisão Humana antes de marcar como submetida.')
      );
      setSelectedAppId(app.id);
      setView('review');
      return;
    }
    const updated = await saveCareerPilotApplication(user.id, {
      ...app,
      status: nextStatus,
      submittedAt: nextStatus === 'submitted' && !app.submittedAt ? new Date().toISOString() : app.submittedAt,
      auditLog: appendAudit(app.auditLog, 'status_changed', `${app.status} → ${nextStatus}`)
    });
    upsertLocal(updated);
  };

  const handleSaveNotesAndRef = async () => {
    if (!user?.id || !activeApp) return;
    const updated = await saveCareerPilotApplication(user.id, {
      ...activeApp,
      notes: notesDraft,
      confirmationRef: confirmRefDraft,
      auditLog: appendAudit(activeApp.auditLog, 'record_updated', 'Notes / confirmation reference updated')
    });
    upsertLocal(updated);
    showSuccess(t('Saved', 'Guardado'), t('Application record updated.', 'Registo atualizado.'));
  };

  const handleDownloadPacket = (format: 'txt' | 'json') => {
    if (!activeApp) return;
    const content =
      format === 'json'
        ? JSON.stringify(activeApp, null, 2)
        : buildApplicationPacketText(activeApp);
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerpilot-${(activeApp.organization || 'application').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showSuccess(t('Copied', 'Copiado'), label);
    } catch {
      showError(t('Copy failed', 'Erro ao copiar'), label);
    }
  };

  const handleExportAllData = () => {
    const blob = new Blob([JSON.stringify(applications, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerpilot-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAll = async () => {
    if (!user?.id || applications.length === 0) return;
    setDeletingAll(true);
    try {
      await deleteAllCareerPilotApplications(user.id, applications);
      setApplications([]);
      setSelectedAppId(null);
      showSuccess(t('Cleared', 'Eliminado'), t('All CareerPilot application records deleted.', 'Todos os registos CareerPilot foram eliminados.'));
    } finally {
      setDeletingAll(false);
    }
  };

  const navItems: { id: AgentView; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t('Dashboard', 'Painel'), icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'queue', label: t('Queue & Auto-Fill', 'Fila & Auto-Fill'), icon: <ListChecks className="w-4 h-4 shrink-0" /> },
    { id: 'analyze', label: t('Job Analysis', 'Analisar Vaga'), icon: <FileSearch className="w-4 h-4 shrink-0" /> },
    { id: 'agent', label: t('Application Agent', 'Agente IA'), icon: <Sparkles className="w-4 h-4 shrink-0" /> },
    { id: 'documents', label: t('Documents', 'Documentos'), icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
    { id: 'review', label: t('Human Review', 'Revisão Humana'), icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
    { id: 'applications', label: t('Applications', 'Candidaturas'), icon: <Briefcase className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: t('AI & Privacy', 'IA & Privacidade'), icon: <Lock className="w-4 h-4 shrink-0" /> }
  ];

  const activePortalUrl = safeExternalUrl(activeApp?.jobUrl);

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                CareerPilot AI
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'International job analysis, verified drafting & human-approved application workflow.',
                  'Análise de vagas internacionais, redação verificada e revisão humana obrigatória.'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <span>{t('Active CV:', 'CV base:')}</span>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg px-2.5 py-1.5"
            >
              <option value="active">{currentCV.personalDetails?.title || t('Current Editor CV', 'CV atual do editor')}</option>
              {savedResumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setView('analyze')}
            className="min-h-[36px] px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Analyze New Job', 'Nova Vaga')}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <nav
        aria-label="CareerPilot AI sections"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800"
      >
        {navItems.map((item) => {
          const isActive = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`min-h-[40px] px-3 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.id === 'queue' && queuedJobs.length > 0 && (
                <span className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  ({queuedJobs.length})
                </span>
              )}
              {item.id === 'review' && analytics.awaitingReview > 0 && (
                <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  ({analytics.awaitingReview})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Honest Web Architecture Notice (clean hairline bar, no pill/banner clutter) */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            {t(
              'Core safety rule: CareerPilot never auto-submits, never bypasses CAPTCHA/MFA, and never stores Gmail or portal passwords.',
              'Regra de segurança: o CareerPilot nunca submete sozinho, não contorna CAPTCHA/MFA e nunca guarda palavras-passe do Gmail ou portais.'
            )}
          </span>
        </div>
        {activeApp && view !== 'dashboard' && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
            {t('Selected:', 'Selecionada:')} {activeApp.positionTitle}
          </span>
        )}
      </div>

      {loadingApps ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('Loading CareerPilot workspace…', 'A carregar espaço CareerPilot…')}</span>
        </div>
      ) : (
        <>
          {/* 1. DASHBOARD */}
          {view === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                {[
                  { label: t('Analyzed', 'Analisadas'), value: analytics.total },
                  { label: t('Prepared', 'Preparadas'), value: analytics.prepared },
                  { label: t('Awaiting Review', 'Por Rever'), value: analytics.awaitingReview },
                  { label: t('Submitted', 'Submetidas'), value: analytics.submitted },
                  { label: t('Interviews', 'Entrevistas'), value: analytics.interviews },
                  { label: t('Avg. Match', 'Média Score'), value: `${analytics.avgScore}/100` }
                ].map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                    <p className="text-2xl font-bold text-slate-950 dark:text-white tabular-nums tracking-tight">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {applications.length === 0 ? (
                <div className="py-12 text-center space-y-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950">
                  <FileSearch className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
                  <div className="space-y-1 max-w-md mx-auto px-4">
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {t('Start your first analyzed application', 'Analise a tua primeira candidatura')}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {t(
                        'Paste any international job URL or description to get a transparent compatibility breakdown, tailored answers anchored strictly in your CV, and smart form field mapping.',
                        'Cola o link ou descrição de qualquer vaga internacional para obter análise transparente 0–100, respostas ancoradas no teu CV e mapeamento de formulários.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('analyze')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Analyze a Job Now', 'Analisar uma Vaga')}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('By Organization', 'Por Organização')}
                    </h3>
                    <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {analytics.byOrg.map(([org, count]) => (
                        <li key={org} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 truncate">{org}</span>
                          <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">{count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('By Country', 'Por País')}
                    </h3>
                    <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {analytics.byCountry.map(([country, count]) => (
                        <li key={country} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 truncate">{country}</span>
                          <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">{count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('By Month', 'Por Mês')}
                    </h3>
                    <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {analytics.byMonth.map(([month, count]) => (
                        <li key={month} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 font-mono">{month}</span>
                          <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">{count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1B. BATCH QUEUE & LOCAL CHROME AUTO-FILL */}
          {view === 'queue' && user?.id && (
            <CareerPilotQueueView
              userId={user.id}
              activeCvData={activeCvData}
              activeCvTitle={activeCvTitle}
              isPt={isPt}
              applications={applications}
              queuedJobs={queuedJobs}
              onUpdateQueue={setQueuedJobs}
              onUpsertApplication={upsertLocal}
              vaultDocs={vaultDocs}
              onOpenDocuments={() => setView('documents')}
              onOpenReview={(appId) => {
                setSelectedAppId(appId);
                setView('review');
              }}
            />
          )}

          {/* 1C. SUPPORTING DOCUMENTS VAULT (LOCAL INDEXEDDB) */}
          {view === 'documents' && user?.id && (
            <CareerPilotDocumentsView
              userId={user.id}
              isPt={isPt}
              vaultDocs={vaultDocs}
              onDocsChange={setVaultDocs}
            />
          )}

          {/* 2. JOB INTELLIGENCE / ANALYZE */}
          {view === 'analyze' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('Job Posting URL (optional)', 'URL da Vaga (opcional)')}
                  </label>
                  <input
                    type="url"
                    value={jobUrl}
                    onChange={(e) => setJobUrl(e.target.value)}
                    placeholder="https://careers.organization.org/jobs/..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      'If the portal requires login or blocks readers, paste the full job description below.',
                      'Se o portal exigir login ou bloquear leitura automática, cola a descrição completa abaixo.'
                    )}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('Job Description & Screening Questions', 'Descrição da Vaga e Perguntas')}
                  </label>
                  <textarea
                    rows={12}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder={t(
                      'Paste the full vacancy text, responsibilities, essential qualifications, languages, deadline, and application questions…',
                      'Cola o texto completo da vaga, responsabilidades, qualificações essenciais, idiomas, prazo e perguntas do formulário…'
                    )}
                    className="w-full px-3 py-2.5 text-xs leading-relaxed bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
                  />
                </div>

                <button
                  type="button"
                  disabled={analyzing}
                  onClick={handleAnalyzeJob}
                  className="min-h-[42px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                >
                  {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
                  <span>
                    {analyzing
                      ? t('Analyzing against verified CV…', 'A analisar com o teu CV verificado…')
                      : t('Analyze Job & Score Compatibility', 'Analisar Vaga e Calcular Compatibilidade')}
                  </span>
                </button>
              </div>

              <div className="lg:col-span-5 space-y-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  {t('How Compatibility Scoring Works', 'Como funciona a pontuação')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t(
                    'The 0–100 score measures alignment between the vacancy requirements and verified facts in your selected CV. It is NOT a probability of being hired.',
                    'A pontuação 0–100 mede apenas o alinhamento entre os requisitos da vaga e factos verificados no teu CV selecionado. NÃO é uma probabilidade de contratação.'
                  )}
                </p>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {[
                    t('Essential requirements match', 'Requisitos essenciais'),
                    t('Desirable requirements match', 'Requisitos desejáveis'),
                    t('Experience relevance', 'Relevância da experiência'),
                    t('Education relevance', 'Relevância da formação'),
                    t('Technical & functional skills', 'Competências técnicas'),
                    t('Language requirements', 'Requisitos de idiomas')
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 3. APPLICATION AGENT & FORM MAPPER */}
          {view === 'agent' && (
            !activeApp ? (
              <div className="py-12 text-center text-xs text-slate-600 dark:text-slate-400 space-y-3">
                <p>{t('Select or analyze a job first to run the Application Agent.', 'Seleciona ou analisa uma vaga primeiro para usar o Agente.')}</p>
                <button
                  type="button"
                  onClick={() => setView('analyze')}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold"
                >
                  {t('Go to Job Analysis', 'Ir para Analisar Vaga')}
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {activeApp.platform || 'Generic HTML'} · {STATUS_LABELS[activeApp.status]?.[isPt ? 'pt' : 'en']}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                        {activeApp.positionTitle}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {activeApp.organization} {activeApp.location ? `· ${activeApp.location}` : ''}{' '}
                        {activeApp.deadline ? `· ${t('Deadline:', 'Prazo:')} ${activeApp.deadline}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                        {activeApp.compatibilityScore}/100
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('Alignment score (not hiring odds)', 'Alinhamento (não é chance de contratação)')}
                      </p>
                    </div>
                  </div>

                  {activeApp.compatibilityBreakdown && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                      {[
                        [t('Essential', 'Essencial'), activeApp.compatibilityBreakdown.essentialMatch],
                        [t('Desirable', 'Desejável'), activeApp.compatibilityBreakdown.desirableMatch],
                        [t('Experience', 'Experiência'), activeApp.compatibilityBreakdown.experienceRelevance],
                        [t('Education', 'Formação'), activeApp.compatibilityBreakdown.educationRelevance],
                        [t('Skills', 'Competências'), activeApp.compatibilityBreakdown.skillsRelevance],
                        [t('Languages', 'Idiomas'), activeApp.compatibilityBreakdown.languageMatch]
                      ].map(([label, val]) => (
                        <div key={String(label)} className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                            <span>{label}</span>
                            <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">{val}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 dark:bg-blue-400"
                              style={{ width: `${Math.min(100, Math.max(0, Number(val) || 0))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {((activeApp.missingRequirements?.length || 0) > 0 || (activeApp.disqualifyingRisks?.length || 0) > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <div className="space-y-1">
                        <p className="font-semibold text-amber-700 dark:text-amber-400">
                          {t('Missing Requirements / Gaps', 'Requisitos em falta / Lacunas')}
                        </p>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                          {(activeApp.missingRequirements || []).map((m, i) => (
                            <li key={i}>— {m}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-rose-700 dark:text-rose-400">
                          {t('Disqualifying Risks to Verify', 'Riscos eliminatórios a confirmar')}
                        </p>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                          {(activeApp.disqualifyingRisks || []).map((r, i) => (
                            <li key={i}>— {r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>

                {/* Writer & Form Mapper */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* AI Application Writer */}
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>{t('Verified Application Writer', 'Redator de Candidatura Verificado')}</span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t(
                          'Generates summary, motivation, cover letter & STAR answers traceable to your CV. Never fabricates facts.',
                          'Gera resumo, motivação, carta e respostas STAR fiéis ao teu CV. Nunca inventa factos.'
                        )}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t('Screening questions (one per line)', 'Perguntas de triagem (uma por linha)')}
                      </label>
                      <textarea
                        rows={4}
                        value={questionsInput}
                        onChange={(e) => setQuestionsInput(e.target.value)}
                        placeholder={t(
                          'Describe a complex project you led...\nWhy are you interested in this organization?',
                          'Descreva um projeto complexo que liderou...\nPorque tem interesse nesta organização?'
                        )}
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={generatingAnswers}
                      onClick={handleGenerateAnswers}
                      className="min-h-[40px] px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                    >
                      {generatingAnswers ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                      <span>{t('Generate Tailored Answers', 'Gerar Respostas & Carta')}</span>
                    </button>
                  </div>

                  {/* Platform Form Mapper */}
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>{t('Intelligent Form Field Mapper', 'Mapeador Inteligente de Formulários')}</span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t(
                          'Paste portal form labels to map verified CV values. Unresolved fields are flagged instead of guessed.',
                          'Cola os rótulos do formulário do portal para mapear valores verificados. Campos sem certeza ficam assinalados.'
                        )}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t('Portal Adapter', 'Adaptador de Portal')}
                        <select
                          value={platformChoice}
                          onChange={(e) => setPlatformChoice(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
                        >
                          {CAREERPILOT_PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>

                      <textarea
                        rows={5}
                        value={formFieldsInput}
                        onChange={(e) => setFormFieldsInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={mappingForm}
                        onClick={handleMapForm}
                        className="min-h-[40px] px-4 py-2 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 text-xs font-semibold rounded-lg inline-flex items-center gap-2"
                      >
                        {mappingForm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                        <span>{t('Map Form Fields', 'Mapear Campos')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setView('review')}
                        className="min-h-[40px] px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <span>{t('Open Human Review', 'Abrir Revisão Humana')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Output Previews */}
                {(activeApp.mappedFields?.length || 0) > 0 && (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3 overflow-x-auto">
                    <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                      {t('Mapped Fields', 'Campos Mapeados')} ({activeApp.platform})
                    </h4>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-3 font-semibold">{t('Field', 'Campo')}</th>
                          <th className="py-2 pr-3 font-semibold">{t('Category', 'Categoria')}</th>
                          <th className="py-2 pr-3 font-semibold">{t('Mapped Value', 'Valor Mapeado')}</th>
                          <th className="py-2 font-semibold">{t('Confidence', 'Estado')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {(activeApp.mappedFields || []).map((f, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">{f.fieldLabel}</td>
                            <td className="py-2 pr-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{f.category}</td>
                            <td className="py-2 pr-3 text-slate-700 dark:text-slate-300">
                              {f.mappedValue || (
                                <span className="text-amber-700 dark:text-amber-400 italic">
                                  {f.reason || t('User input required', 'Preenchimento manual')}
                                </span>
                              )}
                            </td>
                            <td className="py-2 font-mono text-[11px]">
                              <span
                                className={
                                  f.confidence === 'verified'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : f.confidence === 'partial'
                                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                    : 'text-rose-700 dark:text-rose-400 font-semibold'
                                }
                              >
                                {f.confidence}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          )}

          {/* 4. HUMAN REVIEW & APPROVAL GATE */}
          {view === 'review' && (
            !activeApp ? (
              <div className="py-12 text-center text-xs text-slate-600 dark:text-slate-400">
                {t('No application selected for review yet.', 'Nenhuma candidatura selecionada para revisão.')}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-5 rounded-xl border border-blue-500/40 bg-slate-950 text-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                        {t('Mandatory Human Approval Gate', 'Porta Obrigatória de Aprovação Humana')}
                      </span>
                      <h3 className="text-lg font-bold">
                        {activeApp.positionTitle} — {activeApp.organization}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-slate-300">
                      {activeApp.approvedAt
                        ? `${t('Approved:', 'Aprovada:')} ${new Date(activeApp.approvedAt).toLocaleString()}`
                        : t('Pending human approval', 'Aguarda aprovação')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t(
                      'Confirm every factual claim, work authorization field, and attachment below. Clicking Approve marks this packet ready for your manual submission on the portal — it never auto-submits.',
                      'Confirme cada facto, elegibilidade e anexo abaixo. Aprovar marca este pacote pronto para submissão manual no portal — nunca submete automaticamente.'
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleApproveApplication}
                      className="min-h-[42px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg inline-flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t('Approve & Mark Ready', 'Aprovar e Marcar Pronta')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPacket('txt')}
                      className="min-h-[42px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('Download Packet (.txt)', 'Baixar Pacote (.txt)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPacket('json')}
                      className="min-h-[42px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>JSON</span>
                    </button>
                    {activePortalUrl && (
                      <a
                        href={activePortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t('Open Portal', 'Abrir Portal')}</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Review blocks */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t('Tailored Summary', 'Resumo Adaptado')}
                        </h4>
                        {activeApp.tailoredSummary && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(activeApp.tailoredSummary || '', t('Summary copied', 'Resumo copiado'))}
                            className="text-xs text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
                          >
                            <ClipboardCopy className="w-3.5 h-3.5" />
                            <span>{t('Copy', 'Copiar')}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {activeApp.tailoredSummary || t('Not generated yet.', 'Ainda não gerado.')}
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t('Cover Letter', 'Carta de Apresentação')}
                        </h4>
                        {activeApp.coverLetter && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(activeApp.coverLetter || '', t('Cover letter copied', 'Carta copiada'))}
                            className="text-xs text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
                          >
                            <ClipboardCopy className="w-3.5 h-3.5" />
                            <span>{t('Copy', 'Copiar')}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                        {activeApp.coverLetter || t('Not generated yet.', 'Ainda não gerada.')}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('Screening Answers & Traceability', 'Respostas & Origem Verificada')}
                      </h4>
                      {(activeApp.screeningAnswers || []).length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t('No screening answers generated yet.', 'Ainda sem respostas geradas.')}
                        </p>
                      ) : (
                        <div className="space-y-3 max-h-72 overflow-y-auto">
                          {(activeApp.screeningAnswers || []).map((sa, idx) => (
                            <div key={idx} className="pb-3 border-b border-slate-200 dark:border-slate-800 last:border-b-0 space-y-1 text-xs">
                              <p className="font-semibold text-slate-950 dark:text-white">{sa.question}</p>
                              <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{sa.answer}</p>
                              <p className={`text-[11px] font-mono ${sa.requiresConfirmation ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-emerald-700 dark:text-emerald-400'}`}>
                                {t('Source:', 'Origem:')} {sa.traceableSource || '—'}
                                {sa.requiresConfirmation ? ` · ${t('NEEDS CONFIRMATION', 'REQUER CONFIRMAÇÃO')}` : ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t('Portal Confirmation Reference', 'Referência de Confirmação do Portal')}
                        <input
                          type="text"
                          value={confirmRefDraft}
                          onChange={(e) => setConfirmRefDraft(e.target.value)}
                          placeholder="REQ-2026-0419"
                          className="mt-1 w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t('Notes', 'Notas')}
                        <textarea
                          rows={2}
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          className="mt-1 w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleSaveNotesAndRef}
                        className="px-3.5 py-1.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg"
                      >
                        {t('Save Notes', 'Guardar Notas')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          )}

          {/* 5. APPLICATIONS TRACKER (13 STATUSES) */}
          {view === 'applications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('Search position, organization, country…', 'Procurar vaga, organização, país…')}
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | CareerPilotStatus)}
                  className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="all">{t('All statuses', 'Todos os estados')}</option>
                  {CAREERPILOT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st][isPt ? 'pt' : 'en']}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => user?.id && void listCareerPilotApplications(user.id).then(setApplications)}
                  className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title={t('Refresh', 'Atualizar')}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {filteredApps.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t('No applications match the current filter.', 'Nenhuma candidatura corresponde ao filtro.')}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50">
                        <th className="py-2.5 px-3 font-semibold">{t('Position', 'Vaga')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Organization', 'Organização')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Platform', 'Portal')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Match', 'Score')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Status', 'Estado')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Actions', 'Ações')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredApps.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 font-semibold text-slate-950 dark:text-white">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAppId(app.id);
                                setView('review');
                              }}
                              className="text-left hover:underline"
                            >
                              {app.positionTitle}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{app.organization}</td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{app.platform || '—'}</td>
                          <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                            {app.compatibilityScore}
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={app.status}
                              onChange={(e) => void handleUpdateStatus(app, e.target.value as CareerPilotStatus)}
                              className="text-[11px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1"
                            >
                              {CAREERPILOT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_LABELS[st][isPt ? 'pt' : 'en']}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAppId(app.id);
                                setView('agent');
                              }}
                              className="text-blue-600 dark:text-blue-400 font-semibold mr-3 hover:underline"
                            >
                              {t('Open', 'Abrir')}
                            </button>
                            <button
                              type="button"
                              onClick={() => user?.id && void deleteCareerPilotApplication(user.id, app.id).then(() => setApplications((prev) => prev.filter((p) => p.id !== app.id)))}
                              className="text-rose-600 dark:text-rose-400 hover:opacity-80 align-middle"
                              title={t('Delete', 'Eliminar')}
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 6. AI & PRIVACY SETTINGS */}
          {view === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                    {t('Gmail Integration Security', 'Segurança da Integração Gmail')}
                  </h4>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t(
                    'For your security, NEVER share or paste your Gmail password or app password in chat, browser forms, or database fields. CareerPilot supports email notifications and inbox integrations only through Google OAuth 2.0 or server-side environment variables.',
                    'Para tua segurança, NUNCA envies nem coles a palavra-passe do Gmail em chat, formulários ou base de dados. O CareerPilot só permite integração segura via Google OAuth 2.0 ou variáveis de ambiente no servidor.'
                  )}
                </p>
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{t('Password storage allowed', 'Armazenamento de passwords')}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">{t('Disabled (Zero)', 'Desativado (Zero)')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{t('Server mail transport (env)', 'Envio de email no servidor')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {statusMeta?.gmailIntegration.serverMailConfigured ? t('Configured', 'Configurado') : t('Not configured yet', 'Não configurado')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{t('Auto-submit applications', 'Submissão automática')}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">{t('Blocked (Human approval required)', 'Bloqueado (Requer aprovação)')}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                    {t('Data Control & AI Disclosure', 'Controlo de Dados & IA')}
                  </h4>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={privacyConfirmed}
                    onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    {t(
                      'I understand that my selected CV and job description are processed by the server AI strictly to analyze vacancies, draft answers, and map form fields.',
                      'Compreendo que o CV selecionado e a descrição da vaga são processados pela IA no servidor apenas para análise, redação e mapeamento de campos.'
                    )}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleExportAllData}
                    disabled={applications.length === 0}
                    className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('Export All Data (JSON)', 'Exportar Dados (JSON)')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteAll}
                    disabled={applications.length === 0 || deletingAll}
                    className="px-3.5 py-2 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingAll ? t('Deleting…', 'A eliminar…') : t('Delete All Records', 'Eliminar Todos os Registos')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
