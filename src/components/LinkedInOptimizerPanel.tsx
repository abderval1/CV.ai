import React, { useState, useEffect } from 'react';
import {
  Linkedin,
  Sparkles,
  Copy,
  Check,
  Wand2,
  Link2,
  Crown,
  Loader2,
  Briefcase,
  GraduationCap,
  Award,
  Globe,
  Star,
  MessageSquareQuote,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  UserCheck,
  FileText
} from 'lucide-react';
import { CVData } from '../types/cv';
import { useLanguage } from '../context/LanguageContext';
import { SiteLanguageCode } from '../i18n/siteTranslations';
import { LINKEDIN_COPY } from '../i18n/linkedInCopy';
import { authorizedFetch } from '../utils/authHeaders';
import { trackFrontendTelemetry } from '../services/adminModulesService';

interface LinkedInExperienceItem {
  role: string;
  company: string;
  period: string;
  location: string;
  description: string;
  skills: string[];
}

interface LinkedInEducationItem {
  degree: string;
  institution: string;
  period: string;
  notes: string;
}

interface LinkedInLanguageItem {
  language: string;
  proficiency: string;
}

interface LinkedInProfileResult {
  headlines: string[];
  about: string;
  experiences: LinkedInExperienceItem[];
  education: LinkedInEducationItem[];
  pinnedSkills: string[];
  recommendedSkills: string[];
  certifications: string[];
  languages: LinkedInLanguageItem[];
  featured: string[];
  customUrl: string;
  recommendationTemplate: string;
  checklist: string[];
}

interface LinkedInOptimizerPanelProps {
  cv: CVData;
  onUpdateCV: (updater: (prev: CVData) => CVData) => void;
  onOpenPricing?: () => void;
}

const STORAGE_KEY_PREFIX = 'cv_studio_linkedin_optimizer_v1';

export const LinkedInOptimizerPanel: React.FC<LinkedInOptimizerPanelProps> = ({
  cv,
  onUpdateCV,
  onOpenPricing
}) => {
  const { siteLanguage } = useLanguage();
  const copy = LINKEDIN_COPY[siteLanguage] || LINKEDIN_COPY.en;

  const [targetRole, setTargetRole] = useState(cv.personalDetails?.title || '');
  const [outputLang, setOutputLang] = useState<SiteLanguageCode>(siteLanguage);

  const [profile, setProfile] = useState<LinkedInProfileResult | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PREFIX);
      return saved ? (JSON.parse(saved) as LinkedInProfileResult) : null;
    } catch {
      return null;
    }
  });
  const [selectedHeadlineIdx, setSelectedHeadlineIdx] = useState(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Per-section AI improvement state
  const [improvingKey, setImprovingKey] = useState<string | null>(null);
  const [openImproveKey, setOpenImproveKey] = useState<string | null>(null);
  const [improveInstruction, setImproveInstruction] = useState('');

  useEffect(() => {
    if (profile) {
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX, JSON.stringify(profile));
      } catch {
        // Ignore storage errors
      }
    }
  }, [profile]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      showToast('error', copy.errorGeneric);
    }
  };

  const handleGenerateAll = async () => {
    setIsGenerating(true);
    setStatusMessage(null);
    try {
      const res = await authorizedFetch('/api/linkedin/optimize', {
        method: 'POST',
        body: JSON.stringify({
          cvData: cv,
          targetRole: targetRole.trim() || cv.personalDetails?.title || '',
          language: outputLang
        })
      });
      if (res.status === 402 || res.status === 403) {
        onOpenPricing?.();
        const err = await res.json().catch(() => ({}));
        showToast('error', err?.error || copy.errorGeneric);
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || copy.errorGeneric);
      }
      const data = (await res.json()) as LinkedInProfileResult;
      setProfile({
        headlines: Array.isArray(data.headlines) ? data.headlines : [],
        about: data.about || '',
        experiences: Array.isArray(data.experiences) ? data.experiences : [],
        education: Array.isArray(data.education) ? data.education : [],
        pinnedSkills: Array.isArray(data.pinnedSkills) ? data.pinnedSkills : [],
        recommendedSkills: Array.isArray(data.recommendedSkills) ? data.recommendedSkills : [],
        certifications: Array.isArray(data.certifications) ? data.certifications : [],
        languages: Array.isArray(data.languages) ? data.languages : [],
        featured: Array.isArray(data.featured) ? data.featured : [],
        customUrl: data.customUrl || '',
        recommendationTemplate: data.recommendationTemplate || '',
        checklist: Array.isArray(data.checklist) ? data.checklist : []
      });
      setSelectedHeadlineIdx(0);
      trackFrontendTelemetry({ type: 'ai_called', feature: 'interviewSim', tokens: 1800 });
    } catch (err: any) {
      showToast('error', err?.message || copy.errorGeneric);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImproveSection = async (
    key: string,
    sectionName: string,
    currentContent: string,
    onApply: (improvedText: string) => void
  ) => {
    if (!currentContent.trim()) return;
    setImprovingKey(key);
    try {
      const res = await authorizedFetch('/api/linkedin/improve-section', {
        method: 'POST',
        body: JSON.stringify({
          sectionName,
          currentContent,
          instruction: improveInstruction.trim(),
          targetRole: targetRole.trim() || cv.personalDetails?.title || '',
          language: outputLang
        })
      });
      if (res.status === 402 || res.status === 403) {
        onOpenPricing?.();
        return;
      }
      if (!res.ok) {
        throw new Error(copy.errorGeneric);
      }
      const data = await res.json();
      if (data?.improvedText) {
        onApply(data.improvedText);
        setOpenImproveKey(null);
        setImproveInstruction('');
        showToast('success', copy.sectionImprovedMsg);
      }
    } catch (err: any) {
      showToast('error', err?.message || copy.errorGeneric);
    } finally {
      setImprovingKey(null);
    }
  };

  const handleSyncUrlToResume = () => {
    const cleanUrl = (profile?.customUrl || '').trim();
    if (!cleanUrl) return;
    onUpdateCV((prev) => ({
      ...prev,
      personalDetails: {
        ...prev.personalDetails,
        linkedin: cleanUrl
      }
    }));
    showToast('success', copy.syncedToast);
  };

  const buildFullCopyText = () => {
    if (!profile) return '';
    const activeHeadline = profile.headlines[selectedHeadlineIdx] || profile.headlines[0] || '';
    return [
      `=== ${copy.sections.headline.toUpperCase()} ===`,
      activeHeadline,
      '',
      `=== ${copy.sections.about.toUpperCase()} ===`,
      profile.about,
      '',
      `=== ${copy.sections.experiences.toUpperCase()} ===`,
      ...profile.experiences.map(
        (e) =>
          `${e.role} — ${e.company} (${e.period}${e.location ? ` · ${e.location}` : ''})\n${e.description}${e.skills?.length ? `\nSkills: ${e.skills.join(', ')}` : ''}`
      ),
      '',
      `=== ${copy.sections.education.toUpperCase()} ===`,
      ...profile.education.map(
        (ed) => `${ed.degree} — ${ed.institution} (${ed.period})${ed.notes ? `\n${ed.notes}` : ''}`
      ),
      '',
      `=== ${copy.sections.skills.toUpperCase()} ===`,
      `${copy.pinnedSkillsLabel}: ${profile.pinnedSkills.join(', ')}`,
      `${copy.extraSkillsLabel}: ${profile.recommendedSkills.join(', ')}`,
      '',
      `=== ${copy.sections.certifications.toUpperCase()} ===`,
      ...profile.certifications.map((c) => `• ${c}`),
      '',
      `=== ${copy.sections.languages.toUpperCase()} ===`,
      ...profile.languages.map((l) => `• ${l.language} — ${l.proficiency}`),
      '',
      `=== ${copy.sections.featured.toUpperCase()} ===`,
      ...profile.featured.map((f) => `• ${f}`),
      '',
      `=== ${copy.sections.customUrl.toUpperCase()} ===`,
      profile.customUrl,
      '',
      `=== ${copy.sections.recommendation.toUpperCase()} ===`,
      profile.recommendationTemplate
    ]
      .filter((line) => line !== undefined)
      .join('\n');
  };

  const renderImproveBar = (
    key: string,
    sectionName: string,
    content: string,
    onApply: (improved: string) => void
  ) => {
    if (openImproveKey !== key) return null;
    return (
      <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60 space-y-2">
        <input
          type="text"
          value={improveInstruction}
          onChange={(e) => setImproveInstruction(e.target.value)}
          placeholder={copy.improvePlaceholder}
          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setOpenImproveKey(null);
              setImproveInstruction('');
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg"
          >
            {copy.cancelBtn}
          </button>
          <button
            type="button"
            disabled={improvingKey === key}
            onClick={() => handleImproveSection(key, sectionName, content, onApply)}
            className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg inline-flex items-center gap-1.5"
          >
            {improvingKey === key ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>{improvingKey === key ? copy.improvingBtn : copy.applyBtn}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0A66C2]/10 text-[#0A66C2] dark:text-sky-400 text-[11px] font-bold">
              <Linkedin className="w-3.5 h-3.5" />
              LinkedIn
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
              <Crown className="w-3 h-3" />
              {copy.vipBadge}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {copy.pageTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {copy.pageSubtitle}
          </p>
        </div>

        {profile && (
          <button
            type="button"
            onClick={() => handleCopy('all', buildFullCopyText())}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            {copiedKey === 'all' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copiedKey === 'all' ? copy.copiedLabel : copy.copyAllBtn}</span>
          </button>
        )}
      </div>

      {/* Status Toast */}
      {statusMessage && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Direct Resume-to-LinkedIn Generation Card */}
      <div className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0A66C2]" />
              <span>{copy.importTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.importDesc}</p>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900/50">
            {copy.sourceResumeTag}: {cv.personalDetails?.name || 'CV'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              {copy.targetRoleLabel}
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder={copy.targetRolePlaceholder}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              {copy.outputLangLabel}
            </label>
            <select
              value={outputLang}
              onChange={(e) => setOutputLang(e.target.value as SiteLanguageCode)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="pt">Português (PT)</option>
              <option value="en">English (EN)</option>
              <option value="es">Español (ES)</option>
              <option value="fr">Français (FR)</option>
              <option value="de">Deutsch (DE)</option>
              <option value="it">Italiano (IT)</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={handleGenerateAll}
          className="w-full py-3 px-5 rounded-xl bg-[#0A66C2] hover:bg-[#004182] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : profile ? (
            <RefreshCw className="w-4 h-4" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{isGenerating ? copy.generatingBtn : copy.generateBtn}</span>
          {!isGenerating && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Empty State */}
      {!profile && !isGenerating && (
        <div className="bg-slate-50 dark:bg-[#0E131D] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#0A66C2]/10 text-[#0A66C2] flex items-center justify-center mx-auto">
            <Linkedin className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{copy.emptyStateTitle}</h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            {copy.emptyStateDesc}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {copy.landing.sectionChips.map((chip) => (
              <span
                key={chip}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ALL GENERATED LINKEDIN SECTIONS */}
      {profile && (
        <div className="space-y-4">
          {/* 1. Headline (3 strategic options) */}
          <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#0A66C2]" />
                <span>{copy.sections.headline}</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpenImproveKey(openImproveKey === 'headline' ? null : 'headline')}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 inline-flex items-center gap-1"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{copy.improveSectionBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('headline', profile.headlines[selectedHeadlineIdx] || '')}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  {copiedKey === 'headline' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'headline' ? copy.copiedLabel : copy.copyBtn}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {profile.headlines.map((h, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedHeadlineIdx(idx)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors space-y-1.5 ${
                    selectedHeadlineIdx === idx
                      ? 'border-[#0A66C2] bg-[#0A66C2]/5 dark:bg-[#0A66C2]/15'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className={selectedHeadlineIdx === idx ? 'text-[#0A66C2] dark:text-sky-400' : 'text-slate-400'}>
                      {selectedHeadlineIdx === idx ? copy.selectedOptionLabel : `${copy.useOptionLabel} ${idx + 1}`}
                    </span>
                    <span className="text-slate-400 font-mono">{h.length}/220</span>
                  </div>
                  <textarea
                    value={h}
                    rows={2}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfile((prev) =>
                        prev
                          ? {
                              ...prev,
                              headlines: prev.headlines.map((item, i) => (i === idx ? val : item))
                            }
                          : prev
                      );
                    }}
                    className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:outline-none resize-none"
                  />
                </div>
              ))}
            </div>

            {renderImproveBar(
              'headline',
              'LinkedIn Headline',
              profile.headlines[selectedHeadlineIdx] || '',
              (improved) => {
                setProfile((prev) =>
                  prev
                    ? {
                        ...prev,
                        headlines: prev.headlines.map((item, i) => (i === selectedHeadlineIdx ? improved : item))
                      }
                    : prev
                );
              }
            )}
          </section>

          {/* 2. About / Summary */}
          <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {copy.sections.about}{' '}
                <span className="text-[11px] font-normal text-slate-400 font-mono ml-1">
                  ({profile.about.length}/2600 {copy.charLimitLabel})
                </span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpenImproveKey(openImproveKey === 'about' ? null : 'about')}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 inline-flex items-center gap-1"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{copy.improveSectionBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('about', profile.about)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  {copiedKey === 'about' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'about' ? copy.copiedLabel : copy.copyBtn}</span>
                </button>
              </div>
            </div>
            <textarea
              value={profile.about}
              rows={7}
              onChange={(e) => setProfile((prev) => (prev ? { ...prev, about: e.target.value } : prev))}
              className="w-full px-3 py-2.5 text-xs sm:text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
            />
            {renderImproveBar('about', 'LinkedIn About / Summary', profile.about, (improved) => {
              setProfile((prev) => (prev ? { ...prev, about: improved } : prev));
            })}
          </section>

          {/* 3. Experiences */}
          <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#0A66C2]" />
              <span>{copy.sections.experiences}</span>
            </h3>
            <div className="space-y-4">
              {profile.experiences.map((exp, idx) => {
                const expKey = `exp-${idx}`;
                return (
                  <div
                    key={expKey}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/60 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{exp.role}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {exp.company} · {exp.period}
                          {exp.location ? ` · ${exp.location}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOpenImproveKey(openImproveKey === expKey ? null : expKey)}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>{copy.improveSectionBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(expKey, `${exp.role} — ${exp.company}\n${exp.description}`)}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                        >
                          {copiedKey === expKey ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedKey === expKey ? copy.copiedLabel : copy.copyBtn}</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={exp.description}
                      rows={4}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProfile((prev) =>
                          prev
                            ? {
                                ...prev,
                                experiences: prev.experiences.map((it, i) =>
                                  i === idx ? { ...it, description: val } : it
                                )
                              }
                            : prev
                        );
                      }}
                      className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {exp.skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {exp.skills.map((s) => (
                          <span
                            key={s}
                            className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {renderImproveBar(
                      expKey,
                      `LinkedIn Experience: ${exp.role} at ${exp.company}`,
                      exp.description,
                      (improved) => {
                        setProfile((prev) =>
                          prev
                            ? {
                                ...prev,
                                experiences: prev.experiences.map((it, i) =>
                                  i === idx ? { ...it, description: improved } : it
                                )
                              }
                            : prev
                        );
                      }
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Skills (Top 5 Pinned + Extra Keywords) */}
          <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" />
                <span>{copy.sections.skills}</span>
              </h3>
              <button
                type="button"
                onClick={() =>
                  handleCopy('skills', [...profile.pinnedSkills, ...profile.recommendedSkills].join(', '))
                }
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                {copiedKey === 'skills' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'skills' ? copy.copiedLabel : copy.copyBtn}</span>
              </button>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {copy.pinnedSkillsLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {profile.pinnedSkills.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-md bg-[#0A66C2] text-white text-xs font-semibold"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
            {profile.recommendedSkills.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.extraSkillsLabel}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.recommendedSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 5. Education + Certifications + Languages Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#0A66C2]" />
                <span>{copy.sections.education}</span>
              </h3>
              <ul className="space-y-2">
                {profile.education.map((ed, i) => (
                  <li key={i} className="text-xs space-y-0.5">
                    <p className="font-bold text-slate-900 dark:text-white">{ed.degree}</p>
                    <p className="text-slate-600 dark:text-slate-400">
                      {ed.institution} {ed.period ? `· ${ed.period}` : ''}
                    </p>
                    {ed.notes && <p className="text-slate-500 dark:text-slate-400">{ed.notes}</p>}
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>{copy.sections.certifications}</span>
                </h3>
                <ul className="space-y-1">
                  {profile.certifications.map((c, i) => (
                    <li key={i} className="text-xs text-slate-700 dark:text-slate-300">
                      • {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
                  <Globe className="w-4 h-4 text-emerald-500" />
                  <span>{copy.sections.languages}</span>
                </h3>
                <ul className="space-y-1">
                  {profile.languages.map((l, i) => (
                    <li key={i} className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{l.language}</span> — {l.proficiency}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* 6. Featured + Custom URL */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{copy.sections.featured}</h3>
              <ul className="space-y-1.5">
                {profile.featured.map((f, i) => (
                  <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#0A66C2] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#0A66C2]" />
                <span>{copy.sections.customUrl}</span>
              </h3>
              <input
                type="text"
                value={profile.customUrl}
                onChange={(e) => setProfile((prev) => (prev ? { ...prev, customUrl: e.target.value } : prev))}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('url', profile.customUrl)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'url' ? copy.copiedLabel : copy.copyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSyncUrlToResume}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0A66C2] text-white inline-flex items-center gap-1 hover:bg-[#004182]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{copy.syncUrlBtn}</span>
                </button>
              </div>
            </section>
          </div>

          {/* 7. Recommendation Template & Visibility Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquareQuote className="w-4 h-4 text-[#0A66C2]" />
                  <span>{copy.sections.recommendation}</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenImproveKey(openImproveKey === 'rec' ? null : 'rec')}
                    className="px-2 py-1 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1"
                  >
                    <Wand2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('rec', profile.recommendationTemplate)}
                    className="px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                  >
                    {copiedKey === 'rec' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>
              <textarea
                value={profile.recommendationTemplate}
                rows={4}
                onChange={(e) =>
                  setProfile((prev) => (prev ? { ...prev, recommendationTemplate: e.target.value } : prev))
                }
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
              />
              {renderImproveBar(
                'rec',
                'LinkedIn Recommendation Request Message',
                profile.recommendationTemplate,
                (improved) => {
                  setProfile((prev) => (prev ? { ...prev, recommendationTemplate: improved } : prev));
                }
              )}
            </section>

            <section className="bg-white dark:bg-[#0E131D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>{copy.sections.checklist}</span>
              </h3>
              <ul className="space-y-2">
                {profile.checklist.map((tip, i) => (
                  <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
