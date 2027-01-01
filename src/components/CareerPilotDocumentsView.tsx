import React, { useRef, useState } from 'react';
import { Download, FileText, FolderLock, Trash2, Upload } from 'lucide-react';
import type { CareerPilotDocCategory, CareerPilotDocumentItem } from '../types/careerpilot';
import {
  addSupportingDocument,
  getSupportingDocumentBlob,
  removeSupportingDocument
} from '../services/careerpilotDocsStore';
import { useToast } from '../context/ToastContext';

interface CareerPilotDocumentsViewProps {
  userId: string;
  isPt: boolean;
  vaultDocs: CareerPilotDocumentItem[];
  onDocsChange: (next: CareerPilotDocumentItem[]) => void;
}

const CATEGORY_OPTIONS: Array<{ id: CareerPilotDocCategory; en: string; pt: string }> = [
  { id: 'cv', en: 'Resume / CV', pt: 'Currículo / CV' },
  { id: 'cover_letter', en: 'Cover Letter', pt: 'Carta de Apresentação' },
  { id: 'degree', en: 'Degree / Diploma / Transcript', pt: 'Diploma / Certificado Académico' },
  { id: 'certificate', en: 'Professional Certificate', pt: 'Certificado Profissional' },
  { id: 'id_passport', en: 'Passport / National ID', pt: 'Passaporte / BI' },
  { id: 'work_auth', en: 'Work Authorization / Visa', pt: 'Autorização de Trabalho / Visto' },
  { id: 'references', en: 'Professional References', pt: 'Referências Profissionais' },
  { id: 'portfolio', en: 'Portfolio / Work Samples', pt: 'Portfólio / Amostras' },
  { id: 'other', en: 'Other Document', pt: 'Outro Documento' }
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const CareerPilotDocumentsView: React.FC<CareerPilotDocumentsViewProps> = ({
  userId,
  isPt,
  vaultDocs,
  onDocsChange
}) => {
  const { showSuccess, showError } = useToast();
  const t = (en: string, pt: string) => (isPt ? pt : en);

  const [category, setCategory] = useState<CareerPilotDocCategory>('cv');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      showError(
        t('File too large', 'Ficheiro demasiado grande'),
        t('Keep documents under 15 MB for local browser storage.', 'Mantenha cada documento abaixo de 15 MB.')
      );
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    setSaving(true);
    try {
      const next = await addSupportingDocument(userId, file, category, label.trim() || file.name);
      onDocsChange(next);
      setLabel('');
      if (fileRef.current) fileRef.current.value = '';
      showSuccess(
        t('Document stored locally', 'Documento guardado localmente'),
        t(
          'Saved privately in your browser vault and automatically ready for the CareerPilot Agent.',
          'Guardado em privado no navegador e disponível automaticamente para o Agente CareerPilot.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (doc: CareerPilotDocumentItem) => {
    const blob = await getSupportingDocumentBlob(doc.id);
    if (!blob) {
      showError(
        t('Local file unavailable', 'Ficheiro local indisponível'),
        t('Please re-add this document in this browser.', 'Volte a adicionar este documento neste navegador.')
      );
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (docId: string) => {
    const next = await removeSupportingDocument(userId, docId);
    onDocsChange(next);
  };

  return (
    <div className="space-y-6">
      <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <FolderLock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('Private Application Documents Vault', 'Cofre Privado de Documentos de Candidatura')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              {t(
                'Save your CV/Resume (PDF or DOCX), Cover Letter, diplomas, certificates, passport/ID, work authorization, references, and portfolio here. All files remain strictly private in this browser (IndexedDB) and are automatically pulled by the Chrome Agent whenever a portal requests them.',
                'Guarde aqui o seu Currículo/CV (PDF/DOCX), Carta de Apresentação, diplomas, certificados, passaporte/BI, autorização de trabalho, referências e portfólio. Tudo fica estritamente privado neste navegador (IndexedDB) e é puxado automaticamente pelo Agente Chrome quando qualquer vaga solicitar.'
              )}
            </p>
          </div>
        </div>

        {/* Common Application Documents Quick Checklist */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {CATEGORY_OPTIONS.filter((c) => c.id !== 'other').map((opt) => {
            const count = vaultDocs.filter((d) => d.category === opt.id).length;
            const isActive = category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategory(opt.id)}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                  {isPt ? opt.pt : opt.en}
                </p>
                <p
                  className={`text-[10px] font-semibold mt-0.5 ${
                    count > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count > 0
                    ? t(`${count} saved`, `${count} guardado(s)`)
                    : opt.id === 'cv' || opt.id === 'cover_letter'
                    ? t('Recommended', 'Recomendado')
                    : t('Optional', 'Opcional')}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 items-end">
          <label className="sm:col-span-4 text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            {t('Document Type', 'Tipo de Documento')}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CareerPilotDocCategory)}
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isPt ? opt.pt : opt.en}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-5 text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            {t('Label (optional)', 'Descrição (opcional)')}
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('e.g. Master Degree Diploma 2022', 'ex.: Diploma de Mestrado 2022')}
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-950 dark:text-white rounded-lg"
            />
          </label>

          <div className="sm:col-span-3">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt"
              onChange={(e) => void handleFilePicked(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => fileRef.current?.click()}
              className="w-full min-h-[38px] px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{saving ? t('Saving…', 'A guardar…') : t('Attach File', 'Anexar Ficheiro')}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        {vaultDocs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
            <FileText className="w-7 h-7 mx-auto text-slate-400" />
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {t('No supporting documents stored yet', 'Ainda sem documentos guardados')}
            </p>
            <p>
              {t(
                'Add your CV (PDF/DOCX), Cover Letter, diplomas, or certificates above so the CareerPilot Agent can auto-attach them on any recruitment portal.',
                'Adicione o seu CV (PDF/DOCX), Carta de Apresentação, diplomas ou certificados acima para que o Agente CareerPilot os anexe automaticamente em qualquer site.'
              )}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {vaultDocs.map((doc) => {
              const cat = CATEGORY_OPTIONS.find((c) => c.id === doc.category);
              return (
                <li key={doc.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-bold text-slate-950 dark:text-white truncate">{doc.label}</p>
                    <p className="text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {cat ? (isPt ? cat.pt : cat.en) : doc.category}
                      </span>
                      <span>· {doc.fileName}</span>
                      <span className="font-mono tabular-nums">· {formatBytes(doc.sizeBytes)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownload(doc)}
                      className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('Download', 'Descarregar')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(doc.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                      title={t('Delete', 'Eliminar')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
