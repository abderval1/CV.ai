import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  LayoutGrid,
  List,
  Download,
  ExternalLink,
  Target,
  Pencil,
  Trash2,
  Calendar,
  MapPin,
  FileText,
  X,
  Cloud,
  HardDrive,
  AlertCircle,
  Check
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getIntlLocale } from '../i18n/toolsUiTranslations';
import { APPLICATION_TRACKER_COPY } from '../i18n/applicationTrackerCopy';
import {
  APPLICATION_STATUS_ORDER,
  ApplicationStatus,
  ApplicationWorkplace,
  JobApplication
} from '../types/applicationTracker';
import {
  createApplicationId,
  exportApplicationsToCsv,
  normalizeJobApplication
} from '../services/applicationTrackerService';

interface JobApplicationTrackerProps {
  applications: JobApplication[];
  isCloudSynced: boolean;
  onUpsert: (app: JobApplication) => Promise<void>;
  onUpdateStatus: (id: string, status: ApplicationStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDiscoverJobs: () => void;
  onTailorForApplication: (jobDescriptionText: string, targetTab: 'ats' | 'ai') => void;
  activeResumeLabel?: string;
}

const STATUS_BADGE_CLASSES: Record<ApplicationStatus, string> = {
  saved: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  applied: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70',
  interview: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
  offer: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70'
};

const COLUMN_TOP_ACCENTS: Record<ApplicationStatus, string> = {
  saved: 'border-t-slate-400',
  applied: 'border-t-blue-500',
  interview: 'border-t-amber-500',
  offer: 'border-t-emerald-500',
  rejected: 'border-t-rose-400'
};

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getFollowUpState(
  dateStr: string | undefined,
  status: ApplicationStatus
): 'none' | 'overdue' | 'today' | 'upcoming' {
  if (!dateStr || status === 'rejected' || status === 'offer') return 'none';
  const today = getTodayYmd();
  if (dateStr < today) return 'overdue';
  if (dateStr === today) return 'today';
  return 'upcoming';
}

interface DraftFormState {
  id?: string;
  createdAt?: string;
  company: string;
  title: string;
  status: ApplicationStatus;
  workplace: ApplicationWorkplace;
  location: string;
  salary: string;
  applyUrl: string;
  sourceName: string;
  appliedAt: string;
  followUpDate: string;
  resumeId: string;
  resumeTitle: string;
  matchScore: string;
  contactName: string;
  contactEmail: string;
  notes: string;
  jobDescription: string;
}

const emptyDraft = (defaultResumeLabel?: string): DraftFormState => ({
  company: '',
  title: '',
  status: 'saved',
  workplace: 'remote',
  location: '',
  salary: '',
  applyUrl: '',
  sourceName: '',
  appliedAt: getTodayYmd(),
  followUpDate: '',
  resumeId: '',
  resumeTitle: defaultResumeLabel || '',
  matchScore: '',
  contactName: '',
  contactEmail: '',
  notes: '',
  jobDescription: ''
});

export const JobApplicationTracker: React.FC<JobApplicationTrackerProps> = ({
  applications,
  isCloudSynced,
  onUpsert,
  onUpdateStatus,
  onDelete,
  onDiscoverJobs,
  onTailorForApplication,
  activeResumeLabel
}) => {
  const { siteLanguage } = useLanguage();
  const { savedResumes, user, firebaseUser } = useAuth();
  const { showSuccess, showError } = useToast();
  const copy = APPLICATION_TRACKER_COPY[siteLanguage] || APPLICATION_TRACKER_COPY.en;
  const intlLocale = getIntlLocale(siteLanguage);

  const [displayMode, setDisplayMode] = useState<'board' | 'list'>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | ApplicationStatus>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'followup' | 'match' | 'company'>('newest');
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<DraftFormState>(() => emptyDraft(activeResumeLabel));
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const ownerId = firebaseUser?.uid || user?.id || 'guest';

  const stats = useMemo(() => {
    const total = applications.length;
    const applied = applications.filter((a) => a.status === 'applied').length;
    const interviews = applications.filter((a) => a.status === 'interview').length;
    const offers = applications.filter((a) => a.status === 'offer').length;
    const submittedCount = applications.filter((a) => a.status !== 'saved').length;
    const respondedCount = applications.filter(
      (a) => a.status === 'interview' || a.status === 'offer' || a.status === 'rejected'
    ).length;
    const responseRate = submittedCount > 0 ? Math.round((respondedCount / submittedCount) * 100) : 0;
    const followUpsDue = applications.filter((a) => {
      const state = getFollowUpState(a.followUpDate, a.status);
      return state === 'overdue' || state === 'today';
    }).length;
    return { total, applied, interviews, offers, responseRate, followUpsDue };
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = applications.filter((app) => {
      if (stageFilter !== 'all' && app.status !== stageFilter) return false;
      if (!q) return true;
      return (
        app.company.toLowerCase().includes(q) ||
        app.title.toLowerCase().includes(q) ||
        (app.location || '').toLowerCase().includes(q) ||
        (app.sourceName || '').toLowerCase().includes(q) ||
        (app.notes || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'company') {
        return a.company.localeCompare(b.company, intlLocale);
      }
      if (sortBy === 'match') {
        return (b.matchScore ?? -1) - (a.matchScore ?? -1);
      }
      if (sortBy === 'followup') {
        const aDate = a.followUpDate || '9999-12-31';
        const bDate = b.followUpDate || '9999-12-31';
        return aDate.localeCompare(bDate);
      }
      return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
    });
    return sorted;
  }, [applications, searchQuery, stageFilter, sortBy, intlLocale]);

  const groupedByStatus = useMemo(() => {
    const map: Record<ApplicationStatus, JobApplication[]> = {
      saved: [],
      applied: [],
      interview: [],
      offer: [],
      rejected: []
    };
    for (const app of filteredApps) {
      map[app.status].push(app);
    }
    return map;
  }, [filteredApps]);

  const openAddModal = (initialStatus: ApplicationStatus = 'saved') => {
    setDraft({ ...emptyDraft(activeResumeLabel), status: initialStatus });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (app: JobApplication) => {
    setDraft({
      id: app.id,
      createdAt: app.createdAt,
      company: app.company,
      title: app.title,
      status: app.status,
      workplace: app.workplace || 'unknown',
      location: app.location || '',
      salary: app.salary || '',
      applyUrl: app.applyUrl || '',
      sourceName: app.sourceName || '',
      appliedAt: app.appliedAt ? app.appliedAt.slice(0, 10) : '',
      followUpDate: app.followUpDate || '',
      resumeId: app.resumeId || '',
      resumeTitle: app.resumeTitle || '',
      matchScore: typeof app.matchScore === 'number' ? String(app.matchScore) : '',
      contactName: app.contactName || '',
      contactEmail: app.contactEmail || '',
      notes: app.notes || '',
      jobDescription: app.jobDescription || ''
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const company = draft.company.trim();
    const title = draft.title.trim();
    if (!company || !title) {
      setFormError(copy.validationRequired);
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const nowIso = new Date().toISOString();
      const parsedScore = draft.matchScore.trim() !== '' ? Number(draft.matchScore) : undefined;
      const selectedSaved = savedResumes.find((r) => r.id === draft.resumeId);
      const record = normalizeJobApplication(
        {
          id: draft.id || createApplicationId(`${company}-${title}-${Date.now()}`),
          company,
          title,
          status: draft.status,
          workplace: draft.workplace,
          location: draft.location,
          salary: draft.salary,
          applyUrl: draft.applyUrl,
          sourceName: draft.sourceName,
          appliedAt:
            draft.status === 'saved' && !draft.appliedAt
              ? undefined
              : draft.appliedAt || nowIso.slice(0, 10),
          followUpDate: draft.followUpDate || undefined,
          resumeId: draft.resumeId || undefined,
          resumeTitle: selectedSaved?.title || draft.resumeTitle || undefined,
          matchScore:
            typeof parsedScore === 'number' && Number.isFinite(parsedScore) ? parsedScore : undefined,
          contactName: draft.contactName,
          contactEmail: draft.contactEmail,
          notes: draft.notes,
          jobDescription: draft.jobDescription,
          createdAt: draft.createdAt || nowIso,
          updatedAt: nowIso
        },
        ownerId
      );

      await onUpsert(record);
      showSuccess(draft.id ? copy.updatedToastTitle : copy.savedToastTitle, `${record.title} — ${record.company}`);
      setModalOpen(false);
    } catch (err: any) {
      showError(copy.modalEditTitle, err?.message || 'Could not save application.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    exportApplicationsToCsv(filteredApps.length > 0 ? filteredApps : applications);
    showSuccess(copy.exportedToastTitle, copy.exportedToastDesc);
  };

  const handleTailorClick = (app: JobApplication) => {
    const fallbackText = [
      `${copy.fieldTitle.replace(' *', '')}: ${app.title}`,
      `${copy.fieldCompany.replace(' *', '')}: ${app.company}`,
      app.location ? `${copy.fieldLocation}: ${app.location}` : '',
      app.jobDescription || app.notes || ''
    ]
      .filter(Boolean)
      .join('\n');
    onTailorForApplication(fallbackText, 'ats');
  };

  const formatShortDate = (raw?: string) => {
    if (!raw) return '';
    const d = new Date(raw.length === 10 ? `${raw}T12:00:00` : raw);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString(intlLocale, { month: 'short', day: 'numeric' });
  };

  const renderCard = (app: JobApplication) => {
    const safeUrl = getSafeExternalUrl(app.applyUrl);
    const followUpState = getFollowUpState(app.followUpDate, app.status);
    const isConfirmingDelete = confirmDeleteId === app.id;

    return (
      <article
        key={app.id}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 space-y-2.5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-slate-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 leading-snug line-clamp-2"
              >
                {app.title}
              </a>
            ) : (
              <h4 className="text-xs font-bold text-slate-950 dark:text-white leading-snug line-clamp-2">
                {app.title}
              </h4>
            )}
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate mt-0.5">
              {app.company}
            </p>
          </div>
          {typeof app.matchScore === 'number' && (
            <span className="text-[11px] font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
              {app.matchScore}%
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
          {(app.location || (app.workplace && app.workplace !== 'unknown')) && (
            <span className="inline-flex items-center gap-1 truncate max-w-full">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {[
                  app.workplace && app.workplace !== 'unknown' ? copy.workplaces[app.workplace] : '',
                  app.location || ''
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
          )}
          {app.salary && (
            <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              {app.salary}
            </span>
          )}
        </div>

        {app.resumeTitle && (
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 truncate">
            <FileText className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {copy.resumePrefix}: {app.resumeTitle}
            </span>
          </div>
        )}

        {(app.appliedAt || app.followUpDate) && (
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            {app.appliedAt && (
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 tabular-nums">
                <Calendar className="w-3 h-3" />
                {copy.appliedPrefix} {formatShortDate(app.appliedAt)}
              </span>
            )}
            {followUpState !== 'none' && app.followUpDate && (
              <span
                className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                  followUpState === 'overdue'
                    ? 'text-rose-600 dark:text-rose-400'
                    : followUpState === 'today'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <AlertCircle className="w-3 h-3" />
                {followUpState === 'overdue'
                  ? `${copy.overdueLabel} (${formatShortDate(app.followUpDate)})`
                  : followUpState === 'today'
                  ? copy.dueTodayLabel
                  : `${copy.followUpPrefix} ${formatShortDate(app.followUpDate)}`}
              </span>
            )}
          </div>
        )}

        {app.notes && (
          <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-lg px-2 py-1.5">
            {app.notes}
          </p>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <select
            aria-label={copy.colStatus}
            value={app.status}
            onChange={(e) => void onUpdateStatus(app.id, e.target.value as ApplicationStatus)}
            className={`w-full text-[11px] font-bold rounded-lg border px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-400/50 ${STATUS_BADGE_CLASSES[app.status]}`}
          >
            {APPLICATION_STATUS_ORDER.map((s) => (
              <option key={s} value={s} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                {copy.statuses[s]}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleTailorClick(app)}
                title={copy.tailorBtn}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-800 dark:hover:bg-amber-950/40 transition-colors"
              >
                <Target className="w-3.5 h-3.5" />
              </button>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={copy.openJobBtn}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => openEditModal(app)}
                title={copy.editBtn}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>

            {isConfirmingDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    void onDelete(app.id).then(() => showSuccess(copy.deletedToastTitle, app.title));
                  }}
                  className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  <span>{copy.deleteBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(app.id)}
                title={copy.deleteBtn}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
              <h2 className="text-sm font-bold text-slate-950 dark:text-white tracking-tight">
                {copy.heading}
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
              {copy.subheading}
            </p>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isCloudSynced ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{copy.syncCloudLabel}</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                  <span>{copy.syncLocalLabel}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {applications.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{copy.exportCsvBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openAddModal('saved')}
              className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addBtn}</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 block">
              {copy.statTotal}
            </span>
            <span className="text-base font-extrabold text-slate-950 dark:text-white tabular-nums">
              {stats.total}
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300 block">
              {copy.statApplied}
            </span>
            <span className="text-base font-extrabold text-blue-900 dark:text-blue-200 tabular-nums">
              {stats.applied}
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300 block">
              {copy.statInterviews}
            </span>
            <span className="text-base font-extrabold text-amber-950 dark:text-amber-200 tabular-nums">
              {stats.interviews}
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 block">
              {copy.statOffers}
            </span>
            <span className="text-base font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums">
              {stats.offers}
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 block">
              {copy.statResponseRate}
            </span>
            <span className="text-base font-extrabold text-slate-950 dark:text-white tabular-nums">
              {stats.responseRate}%
            </span>
          </div>
          <div
            className={`px-3 py-2 rounded-lg ${
              stats.followUpsDue > 0
                ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60'
                : 'bg-slate-50 dark:bg-slate-800/70'
            }`}
          >
            <span
              className={`text-[10px] font-semibold uppercase tracking-wide block ${
                stats.followUpsDue > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {copy.statFollowUps}
            </span>
            <span
              className={`text-base font-extrabold tabular-nums ${
                stats.followUpsDue > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-950 dark:text-white'
              }`}
            >
              {stats.followUpsDue}
            </span>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {applications.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-950 dark:text-white">{copy.emptyTitle}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {copy.emptyDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onDiscoverJobs}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
            >
              {copy.emptyDiscoverBtn}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('saved')}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addBtn}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Filter & View Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50"
              />
            </div>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'all' | ApplicationStatus)}
              className="text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              <option value="all">{copy.allStatuses}</option>
              {APPLICATION_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {copy.statuses[s]}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              <option value="newest">{copy.sortNewest}</option>
              <option value="followup">{copy.sortFollowUp}</option>
              <option value="match">{copy.sortMatch}</option>
              <option value="company">{copy.sortCompany}</option>
            </select>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setDisplayMode('board')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  displayMode === 'board'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copy.boardViewBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('list')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  displayMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copy.listViewBtn}</span>
              </button>
            </div>
          </div>

          {filteredApps.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {copy.noResultsTitle}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStageFilter('all');
                }}
                className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline"
              >
                {copy.clearFiltersBtn}
              </button>
            </div>
          ) : displayMode === 'board' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-start">
              {APPLICATION_STATUS_ORDER.filter((s) => stageFilter === 'all' || stageFilter === s).map((stage) => {
                const colApps = groupedByStatus[stage];
                return (
                  <section
                    key={stage}
                    className={`bg-slate-50/90 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 border-t-2 ${COLUMN_TOP_ACCENTS[stage]} rounded-xl p-2.5 space-y-2.5 min-h-[160px]`}
                  >
                    <header className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {copy.statuses[stage]}
                      </h3>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          {colApps.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => openAddModal(stage)}
                          title={copy.addBtn}
                          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </header>

                    {colApps.length === 0 ? (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-6 px-2">
                        {copy.columnEmpty}
                      </p>
                    ) : (
                      <div className="space-y-2">{colApps.map(renderCard)}</div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                    <th className="py-2.5 px-3">{copy.colCompanyRole}</th>
                    <th className="py-2.5 px-3">{copy.colStatus}</th>
                    <th className="py-2.5 px-3">{copy.colDates}</th>
                    <th className="py-2.5 px-3 text-right">{copy.colMatch}</th>
                    <th className="py-2.5 px-3 text-right">{copy.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {filteredApps.map((app) => {
                    const safeUrl = getSafeExternalUrl(app.applyUrl);
                    const followUpState = getFollowUpState(app.followUpDate, app.status);
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-950 dark:text-white">
                            {safeUrl ? (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-blue-700 dark:hover:text-blue-400"
                              >
                                {app.title}
                              </a>
                            ) : (
                              app.title
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {app.company}
                            {app.location ? ` · ${app.location}` : ''}
                            {app.salary ? ` · ${app.salary}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            aria-label={copy.colStatus}
                            value={app.status}
                            onChange={(e) => void onUpdateStatus(app.id, e.target.value as ApplicationStatus)}
                            className={`text-[11px] font-bold rounded-lg border px-2 py-1 focus:outline-none ${STATUS_BADGE_CLASSES[app.status]}`}
                          >
                            {APPLICATION_STATUS_ORDER.map((s) => (
                              <option key={s} value={s} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                                {copy.statuses[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-[11px] tabular-nums">
                          {app.appliedAt && (
                            <div className="text-slate-600 dark:text-slate-300">
                              {copy.appliedPrefix}: {formatShortDate(app.appliedAt)}
                            </div>
                          )}
                          {followUpState !== 'none' && app.followUpDate && (
                            <div
                              className={
                                followUpState === 'overdue'
                                  ? 'text-rose-600 font-bold'
                                  : followUpState === 'today'
                                  ? 'text-amber-700 font-bold'
                                  : 'text-slate-500'
                              }
                            >
                              {copy.followUpPrefix}: {formatShortDate(app.followUpDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {typeof app.matchScore === 'number' ? `${app.matchScore}%` : '—'}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleTailorClick(app)}
                              title={copy.tailorBtn}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-800"
                            >
                              <Target className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(app)}
                              title={copy.editBtn}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === app.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void onDelete(app.id).then(() => showSuccess(copy.deletedToastTitle, app.title));
                                }}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                              >
                                {copy.deleteBtn}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(app.id)}
                                title={copy.deleteBtn}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                {draft.id ? copy.modalEditTitle : copy.modalAddTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldCompany}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={draft.company}
                    onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldTitle}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldStatus}
                  </span>
                  <select
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as ApplicationStatus })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {APPLICATION_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {copy.statuses[s]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldWorkplace}
                  </span>
                  <select
                    value={draft.workplace}
                    onChange={(e) => setDraft({ ...draft, workplace: e.target.value as ApplicationWorkplace })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="remote">{copy.workplaces.remote}</option>
                    <option value="hybrid">{copy.workplaces.hybrid}</option>
                    <option value="onsite">{copy.workplaces.onsite}</option>
                    <option value="unknown">{copy.workplaces.unknown}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldLocation}
                  </span>
                  <input
                    type="text"
                    maxLength={140}
                    placeholder="London, UK / Remote (US)"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldSalary}
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="$110k – $140k"
                    value={draft.salary}
                    onChange={(e) => setDraft({ ...draft, salary: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldUrl}
                  </span>
                  <input
                    type="url"
                    maxLength={600}
                    placeholder="https://..."
                    value={draft.applyUrl}
                    onChange={(e) => setDraft({ ...draft, applyUrl: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldSource}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="LinkedIn, Remotive, Referral..."
                    value={draft.sourceName}
                    onChange={(e) => setDraft({ ...draft, sourceName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldAppliedDate}
                  </span>
                  <input
                    type="date"
                    value={draft.appliedAt}
                    onChange={(e) => setDraft({ ...draft, appliedAt: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldFollowUpDate}
                  </span>
                  <input
                    type="date"
                    value={draft.followUpDate}
                    onChange={(e) => setDraft({ ...draft, followUpDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldResumeVersion}
                  </span>
                  {savedResumes.length > 0 ? (
                    <select
                      value={draft.resumeId}
                      onChange={(e) => {
                        const sel = savedResumes.find((r) => r.id === e.target.value);
                        setDraft({
                          ...draft,
                          resumeId: e.target.value,
                          resumeTitle: sel?.title || activeResumeLabel || ''
                        });
                      }}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="">{activeResumeLabel || copy.resumeCurrentOption}</option>
                      {savedResumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      maxLength={150}
                      placeholder={activeResumeLabel || copy.resumeCurrentOption}
                      value={draft.resumeTitle}
                      onChange={(e) => setDraft({ ...draft, resumeTitle: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  )}
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldMatchScore}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="85"
                    value={draft.matchScore}
                    onChange={(e) => setDraft({ ...draft, matchScore: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldContactName}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.contactName}
                    onChange={(e) => setDraft({ ...draft, contactName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {copy.fieldContactEmail}
                  </span>
                  <input
                    type="email"
                    maxLength={180}
                    value={draft.contactEmail}
                    onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {copy.fieldNotes}
                </span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  placeholder={copy.fieldNotesPlaceholder}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {copy.fieldJobDescription}
                </span>
                <textarea
                  rows={3}
                  maxLength={4000}
                  value={draft.jobDescription}
                  onChange={(e) => setDraft({ ...draft, jobDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 text-white text-xs font-bold disabled:opacity-60"
                >
                  {copy.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
