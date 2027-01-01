import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Crown,
  Linkedin,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Upload,
  AlertCircle,
  FileText,
  Eye,
  X
} from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../config/contact';
import { GENERIC_DEFAULT_CV, GENERIC_DEFAULT_CV_PT } from '../data/initialCV';
import { HOME_CONVERSION_COPY } from '../i18n/homeConversionCopy';
import { useCurrency } from '../context/CurrencyContext';
import { useLanguage } from '../context/LanguageContext';
import { getPreferredPathForTab } from '../utils/seoManager';
import {
  CONVERSION_COPY,
  getPerDayPriceUSD,
  getCycleSavingsUSD
} from '../i18n/conversionCopy';
import { BillingCycle, CVData, SubscriptionPlan, TemplateStyle } from '../types/cv';
import { DocumentMiniPreview } from './DocumentMiniPreview';
import {
  LANDING_SHOWCASE_UI,
  LandingCVShowcaseItem,
  LandingCoverShowcaseItem,
  getLandingCVShowcase,
  getLandingCoverShowcase
} from '../data/landingShowcaseData';
import { ShowcaseMode } from './ShowcaseGalleryView';
import { CV_TEMPLATES } from '../data/templateCatalog';
import { TAILOR_MARKETING_COPY } from '../data/tailorMarketingCopy';
import { authorizedFetch } from '../utils/authHeaders';
import {
  BILLING_CYCLES,
  BILLING_CYCLE_META,
  getCyclePriceUSD,
  getMonthlyEquivalentUSD
} from '../utils/billingCycles';
import {
  getStoredPlansSync,
  trackFrontendTelemetry
} from '../services/adminModulesService';
import { trackConversionEvent } from '../utils/conversionEvents';
import {
  CvFreeScoreResult,
  evaluateExtractedCvText,
  savePendingCvScore,
  loadPendingCvScore,
  clearPendingCvScore
} from '../utils/cvFreeScore';

interface LandingHeroViewProps {
  onStartCreating: () => void;
  onStartGuided?: () => void;
  onStartSolo?: () => void;
  onOpenPricing: () => void;
  onSelectPlanForCheckout?: (plan: SubscriptionPlan, cycle: BillingCycle) => void;
  onSelectTemplate: (templateId: string) => void;
  onOpenTemplateAdvisor: () => void;
  onOpenShowcase: (mode: ShowcaseMode) => void;
  currentCV?: CVData;
  onNavigateTab?: (tab: 'raw' | 'editor' | 'ats' | 'ai' | 'cover' | 'interview' | 'jobs' | 'linkedin') => void;
  isAuthenticated?: boolean;
  hasActivePlan?: boolean;
  onOpenAuthModal?: (prompt?: string) => void;
  onOpenPricingModal?: (prompt?: string) => void;
}

const HERO_PREVIEW_MODELS: Array<{
  id: TemplateStyle;
  label: string;
  accentColor: string;
  hasPhoto: boolean;
}> = [
  { id: 'editorial_gold', label: 'Ouro Editorial', accentColor: '#b8862d', hasPhoto: true },
  { id: 'executive_harvard', label: 'Harvard ATS', accentColor: '#1e293b', hasPhoto: false },
  { id: 'european_europass', label: 'Europass', accentColor: '#1d4ed8', hasPhoto: true }
];

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.doc',
  '.rtf',
  '.txt',
  '.md',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.heif',
  '.gif',
  '.bmp',
  '.tif',
  '.tiff'
]);

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('invalid_read'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}

export const LandingHeroView: React.FC<LandingHeroViewProps> = ({
  onStartCreating,
  onStartGuided,
  onOpenPricing,
  onSelectPlanForCheckout,
  onSelectTemplate,
  onOpenShowcase,
  currentCV,
  onNavigateTab,
  isAuthenticated = false,
  hasActivePlan = false,
  onOpenAuthModal
}) => {
  const { currency, formatPrice, convertFromUSD } = useCurrency();
  const { siteText, siteLanguage } = useLanguage();
  const l = siteText.landing;
  const cycles = siteText.billingCycles;
  const hc = HOME_CONVERSION_COPY[siteLanguage] || HOME_CONVERSION_COPY.pt;
  const convCopy = CONVERSION_COPY[siteLanguage] || CONVERSION_COPY.en;
  const showcaseUi = LANDING_SHOWCASE_UI[siteLanguage] || LANDING_SHOWCASE_UI.en;
  const tailorCopy = TAILOR_MARKETING_COPY[siteLanguage] || TAILOR_MARKETING_COPY.en;
  const showcaseResumes = useMemo(() => getLandingCVShowcase(siteLanguage), [siteLanguage]);
  const showcaseCovers = useMemo(() => getLandingCoverShowcase(siteLanguage), [siteLanguage]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pricingSectionRef = useRef<HTMLElement | null>(null);
  const scoreCardRef = useRef<HTMLDivElement | null>(null);
  const pricingViewedFiredRef = useRef(false);
  const lastScoreViewedAtRef = useRef<string | null>(null);
  const visitFiredRef = useRef(false);

  const [heroModelIdx, setHeroModelIdx] = useState<number>(0);
  const [showcaseTab, setShowcaseTab] = useState<'resumes' | 'covers'>('resumes');
  const [previewModalItem, setPreviewModalItem] = useState<
    | { kind: 'cv'; item: LandingCVShowcaseItem }
    | { kind: 'cover'; item: LandingCoverShowcaseItem }
    | null
  >(null);
  const [pricingCycle, setPricingCycle] = useState<BillingCycle>('monthly');
  const [adminPlans, setAdminPlans] = useState(() => getStoredPlansSync());
  const [totalJobsPool, setTotalJobsPool] = useState<number>(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  // Close full preview modal on Escape key
  useEffect(() => {
    if (!previewModalItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewModalItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewModalItem]);

  // Upload -> Process -> Analyze -> Login/Register strictly when revealing score
  const [isAnalyzingUpload, setIsAnalyzingUpload] = useState<boolean>(false);
  const [analysisStage, setAnalysisStage] = useState<'idle' | 'uploading' | 'extracting' | 'analyzing'>('idle');
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingScore, setPendingScore] = useState<CvFreeScoreResult | null>(() => loadPendingCvScore());

  useEffect(() => {
    const refreshConfig = () => setAdminPlans(getStoredPlansSync());
    window.addEventListener('admin-config-updated', refreshConfig);
    window.addEventListener('storage', refreshConfig);
    return () => {
      window.removeEventListener('admin-config-updated', refreshConfig);
      window.removeEventListener('storage', refreshConfig);
    };
  }, []);

  // Track visit event once on landing mount
  useEffect(() => {
    if (visitFiredRef.current) return;
    visitFiredRef.current = true;
    trackConversionEvent('visit', { language: siteLanguage });
  }, [siteLanguage]);

  // Track pricing_viewed once when #planos enters viewport
  useEffect(() => {
    const target = pricingSectionRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (pricingViewedFiredRef.current) return;
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible) {
          pricingViewedFiredRef.current = true;
          trackConversionEvent('pricing_viewed', {
            language: siteLanguage,
            cycle: pricingCycle
          });
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [siteLanguage, pricingCycle]);

  // Track score_viewed when authenticated user sees their revealed score
  useEffect(() => {
    if (!isAuthenticated || !pendingScore) return;
    if (lastScoreViewedAtRef.current === pendingScore.analyzedAt) return;
    lastScoreViewedAtRef.current = pendingScore.analyzedAt;
    trackConversionEvent('score_viewed', {
      score: pendingScore.totalScore,
      words: pendingScore.wordCount,
      language: siteLanguage
    });
  }, [isAuthenticated, pendingScore, siteLanguage]);

  // Lightweight live jobs count for the dedicated Jobs link card after FAQ
  useEffect(() => {
    let active = true;
    const loadCount = async () => {
      try {
        const res = await authorizedFetch('/api/jobs/match', {
          method: 'POST',
          body: JSON.stringify({
            cv: currentCV || GENERIC_DEFAULT_CV,
            search: '',
            workplace: 'all',
            source: 'all',
            area: 'all',
            diversifyAreas: true
          })
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const pool = Number(json?.totalPlatformJobs || 0);
        if (pool > 0) setTotalJobsPool(pool);
      } catch {
        // Non-blocking
      }
    };
    void loadCount();
    return () => {
      active = false;
    };
  }, []);

  const triggerFilePicker = () => {
    setUploadError(null);
    fileInputRef.current?.click();
  };

  const handleCvFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []).slice(0, 5);
    event.target.value = '';
    if (selectedFiles.length === 0) return;

    for (const f of selectedFiles) {
      const lowerName = f.name.toLowerCase();
      const dotIdx = lowerName.lastIndexOf('.');
      const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';
      if (!ALLOWED_EXTENSIONS.has(ext) || f.size === 0 || f.size > 10 * 1024 * 1024) {
        setUploadError(hc.uploadErrorInvalid);
        return;
      }
    }

    const displayLabel =
      selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles[0].name} (+${selectedFiles.length - 1})`;
    const firstExt = (() => {
      const n = selectedFiles[0].name.toLowerCase();
      const idx = n.lastIndexOf('.');
      return idx >= 0 ? n.slice(idx) : '';
    })();

    setUploadError(null);
    setPendingScore(null);
    clearPendingCvScore();
    lastScoreViewedAtRef.current = null;
    setUploadingFileName(displayLabel);
    setIsAnalyzingUpload(true);
    setAnalysisStage('uploading');

    window.setTimeout(() => {
      scoreCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

    const waitTick = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    try {
      await waitTick(240);
      setAnalysisStage('extracting');

      const extractedPages: string[] = [];
      for (const file of selectedFiles) {
        const lowerName = file.name.toLowerCase();
        const dotIdx = lowerName.lastIndexOf('.');
        const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';
        if (ext === '.txt' || ext === '.md') {
          const txt = (await file.text()).trim();
          if (txt) extractedPages.push(txt);
        } else {
          const base64Data = await readFileAsBase64(file);
          const res = await fetch('/api/extract-document', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type,
              base64Data
            })
          });
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            throw new Error(data?.error || hc.uploadErrorGeneric);
          }
          const pageText = String(data?.text || '').trim();
          if (pageText) extractedPages.push(pageText);
        }
      }

      const extractedText = extractedPages.join('\n\n').trim();
      if (extractedText.replace(/\s+/g, ' ').trim().length < 40) {
        setUploadError(hc.uploadErrorEmpty);
        return;
      }

      setAnalysisStage('analyzing');
      await waitTick(480);

      const result = evaluateExtractedCvText(displayLabel, extractedText);
      savePendingCvScore(result);
      setPendingScore(result);
      lastScoreViewedAtRef.current = null;

      trackConversionEvent('cv_uploaded', {
        file_ext: firstExt.replace('.', ''),
        pages: selectedFiles.length,
        words: result.wordCount,
        language: siteLanguage
      });

      window.setTimeout(() => {
        scoreCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    } catch (err: any) {
      setUploadError(err?.message || hc.uploadErrorGeneric);
    } finally {
      setIsAnalyzingUpload(false);
      setAnalysisStage('idle');
    }
  };

  const handleResetUploadedScore = () => {
    clearPendingCvScore();
    setPendingScore(null);
    lastScoreViewedAtRef.current = null;
    setUploadingFileName('');
    setAnalysisStage('idle');
    setUploadError(null);
  };

  const handleCheckoutTrigger = (plan: SubscriptionPlan) => {
    const targetPlan =
      plan === 'careerpilot' ? pilotPlan : plan === 'executive' ? execPlan : proPlan;
    const valueUsd = getCyclePriceUSD(targetPlan, pricingCycle);
    trackConversionEvent('subscribe_clicked', {
      plan,
      cycle: pricingCycle,
      value_usd: valueUsd,
      currency
    });
    if (onSelectPlanForCheckout) {
      onSelectPlanForCheckout(plan, pricingCycle);
    } else {
      onOpenPricing();
    }
  };

  const scrollToPricing = () => {
    const plansEl = document.getElementById('planos');
    if (plansEl) {
      plansEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onOpenPricing();
    }
  };

  const proPlan = adminPlans.find((p) => p.id === 'pro') || adminPlans[0];
  const execPlan = adminPlans.find((p) => p.id === 'executive') || adminPlans[1];
  const pilotPlan = adminPlans.find((p) => p.id === 'careerpilot');
  const activeHeroModel = HERO_PREVIEW_MODELS[heroModelIdx] || HERO_PREVIEW_MODELS[0];

  const heroPreviewCVData = useMemo<CVData>(() => {
    const base = siteLanguage === 'pt' ? GENERIC_DEFAULT_CV_PT : GENERIC_DEFAULT_CV;
    return {
      ...base,
      templateStyle: activeHeroModel.id,
      accentColor: activeHeroModel.accentColor,
      personalDetails: {
        ...base.personalDetails,
        showPhoto: activeHeroModel.hasPhoto
      }
    };
  }, [activeHeroModel, siteLanguage]);

  const proCycleUsd = getCyclePriceUSD(proPlan, pricingCycle);
  const execCycleUsd = getCyclePriceUSD(execPlan, pricingCycle);
  const pilotCycleUsd = getCyclePriceUSD(
    pilotPlan || { id: 'careerpilot', priceMonthlyValue: 30, priceQuarterlyValue: 81, priceSemiannualValue: 147.6, priceYearlyValue: 270 },
    pricingCycle
  );
  const proMonthlyBaseUsd = getCyclePriceUSD(proPlan, 'monthly');
  const execMonthlyBaseUsd = getCyclePriceUSD(execPlan, 'monthly');
  const pilotMonthlyBaseUsd = getCyclePriceUSD(
    pilotPlan || { id: 'careerpilot', priceMonthlyValue: 30 },
    'monthly'
  );
  const proMonthlyEq = getMonthlyEquivalentUSD(proPlan, pricingCycle);
  const execMonthlyEq = getMonthlyEquivalentUSD(execPlan, pricingCycle);
  const pilotMonthlyEq = getMonthlyEquivalentUSD(
    pilotPlan || { id: 'careerpilot', priceMonthlyValue: 30, priceQuarterlyValue: 81, priceSemiannualValue: 147.6, priceYearlyValue: 270 },
    pricingCycle
  );
  const cycleMeta = BILLING_CYCLE_META[pricingCycle] || BILLING_CYCLE_META.monthly;
  const cycleText = cycles[pricingCycle] || cycles.monthly;
  const proPerDayUsd = getPerDayPriceUSD(proCycleUsd, cycleMeta.durationDays);
  const execPerDayUsd = getPerDayPriceUSD(execCycleUsd, cycleMeta.durationDays);
  const pilotPerDayUsd = getPerDayPriceUSD(pilotCycleUsd, cycleMeta.durationDays);
  const proSavingsUsd = getCycleSavingsUSD(proMonthlyBaseUsd, proCycleUsd, cycleMeta.months);
  const execSavingsUsd = getCycleSavingsUSD(execMonthlyBaseUsd, execCycleUsd, cycleMeta.months);
  const pilotSavingsUsd = getCycleSavingsUSD(pilotMonthlyBaseUsd, pilotCycleUsd, cycleMeta.months);
  const proDisplayName = siteLanguage === 'pt' ? proPlan?.name || l.proDefaultName : l.proDefaultName;
  const proDisplayBadge =
    siteLanguage === 'pt' ? proPlan?.badgeText || l.proPopularBadge : l.proPopularBadge;
  const execDisplayName =
    siteLanguage === 'pt' ? execPlan?.name || l.execDefaultName : l.execDefaultName;
  const execDisplayBadge =
    siteLanguage === 'pt' ? execPlan?.badgeText || l.execBadge : l.execBadge;
  const pilotDisplayName = pilotPlan?.name || 'CareerPilot AI';
  const pilotDisplayBadge = siteLanguage === 'pt' ? 'Agente IA' : 'AI Agent';
  const pilotFeaturesList =
    siteLanguage === 'pt'
      ? [
          'Tudo incluído no Plano Executivo VIP',
          'Análise de vagas (URL ou texto) com nota transparente 0–100',
          'Redator de respostas, motivação, cartas e perguntas STAR fiéis ao teu CV',
          'Mapeador de formulários (Workday, Greenhouse, Lever, Oracle, SAP)',
          'Revisão e aprovação humana obrigatória (nunca submete sozinho)',
          'Painel com 13 estados, deteção de duplicados e exportação de pacotes',
          'Privacidade reforçada: zero palavras-passe guardadas'
        ]
      : [
          'Everything included in Executive VIP',
          'Job intelligence (URL or text) with transparent 0–100 breakdown',
          'Tailored summary, cover letter & STAR answers anchored to your CV',
          'Form mapper (Workday, Greenhouse, Lever, Oracle, SAP SuccessFactors)',
          'Mandatory human review & approval gate (never auto-submits)',
          '13-status tracker, duplicate detection & packet export',
          'Privacy-first: zero passwords stored'
        ];

  const scoreToneClass = !pendingScore
    ? 'text-slate-900 dark:text-white'
    : pendingScore.totalScore >= 75
      ? 'text-emerald-600 dark:text-emerald-400'
      : pendingScore.totalScore >= 55
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

  const scoreBarClass = !pendingScore
    ? 'bg-blue-600'
    : pendingScore.totalScore >= 75
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : pendingScore.totalScore >= 55
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-rose-600 dark:bg-rose-400';

  const scoreSummaryLabel = !pendingScore
    ? ''
    : pendingScore.totalScore >= 75
      ? hc.scoreLabelHigh
      : pendingScore.totalScore >= 55
        ? hc.scoreLabelMid
        : hc.scoreLabelLow;

  return (
    <div className="theme-dual-native w-full max-w-full bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white min-h-full overflow-x-hidden selection:bg-amber-400 selection:text-slate-950 transition-colors flex flex-col">
      {/* Hidden native file input shared by hero CTA and pricing Free card */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.rtf,.txt,.md,.jpg,.jpeg,.png,.webp,.heic,.heif,.gif,.bmp,.tif,.tiff,image/jpeg,image/png,image/webp,image/heic,image/heif"
        onChange={handleCvFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* 1. PROMESSA (HERO) — SINGLE PRIMARY CTA + FREE VS PAID CLARITY + UPLOAD-TO-SCORE */}
      <section className="pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-20 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column: Promise + Single Primary Action + Clear Free vs Paid Rule */}
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <h1
                className="font-bold tracking-[-0.03em] text-slate-950 dark:text-slate-50 leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 5vw, 3.35rem)', textWrap: 'balance' }}
              >
                {hc.heroPromisePrefix}{' '}
                <span className="text-blue-600 dark:text-blue-400">
                  {hc.heroPromiseHighlight}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                {hc.heroSubtitle}
              </p>

              {/* SINGLE PRIMARY BUTTON */}
              <div className="pt-1 flex flex-col items-center lg:items-start gap-3">
                <button
                  type="button"
                  onClick={triggerFilePicker}
                  disabled={isAnalyzingUpload}
                  className="w-full sm:w-auto min-h-[54px] px-6 sm:px-8 py-3.5 text-sm sm:text-base font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-70 rounded-xl transition-all flex items-center justify-center gap-2.5 shadow-sm touch-manipulation text-center leading-snug"
                >
                  {isAnalyzingUpload ? (
                    <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
                  ) : (
                    <Upload className="w-5 h-5 shrink-0" />
                  )}
                  <span>
                    {isAnalyzingUpload ? hc.heroPrimaryUploading : hc.heroPrimaryCta}
                  </span>
                </button>

                {/* Crystal-clear Free vs Paid statement right at the top */}
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed max-w-xl">
                  {hc.heroFreePaidNotice}
                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hc.heroAcceptedFormats}
                </p>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  {hc.heroAltInputLink}
                </p>
              </div>

              {uploadError && (
                <div
                  role="alert"
                  className="max-w-xl mx-auto lg:mx-0 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-left text-xs sm:text-sm text-rose-800 dark:text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>

            {/* Right Column: Live Processing / Analysis-Complete Gate / Revealed Score OR Clean A4 Preview */}
            <div ref={scoreCardRef} className="lg:col-span-5">
              {isAnalyzingUpload && analysisStage !== 'idle' ? (
                /* STEP 1 IN PROGRESS: Real upload -> extract -> analyze flow (no auth required) */
                <div
                  aria-live="polite"
                  className="bg-slate-50 dark:bg-[#111724] border border-blue-200 dark:border-blue-500/40 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      <h2 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tracking-tight leading-snug">
                        {hc.processingTitle}
                      </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {hc.processingSubtitle}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
                    <div className="flex items-center gap-2 min-w-0 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
                      <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {uploadingFileName}
                      </span>
                    </div>

                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{
                          width:
                            analysisStage === 'uploading'
                              ? '32%'
                              : analysisStage === 'extracting'
                                ? '68%'
                                : '92%'
                        }}
                      />
                    </div>

                    <ul className="space-y-2.5 text-xs sm:text-sm">
                      {[
                        {
                          key: 'uploading' as const,
                          label: hc.stageUpload,
                          done: analysisStage === 'extracting' || analysisStage === 'analyzing',
                          active: analysisStage === 'uploading'
                        },
                        {
                          key: 'extracting' as const,
                          label: hc.stageExtract,
                          done: analysisStage === 'analyzing',
                          active: analysisStage === 'extracting'
                        },
                        {
                          key: 'analyzing' as const,
                          label: hc.stageAnalyze,
                          done: false,
                          active: analysisStage === 'analyzing'
                        }
                      ].map((step) => (
                        <li
                          key={step.key}
                          className={`flex items-center gap-2.5 ${
                            step.done
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : step.active
                                ? 'text-slate-950 dark:text-white font-semibold'
                                : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {step.done ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : step.active ? (
                            <Loader2 className="w-4 h-4 shrink-0 animate-spin text-blue-600 dark:text-blue-400" />
                          ) : (
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                          )}
                          <span>{step.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : pendingScore && !isAuthenticated ? (
                /* STEP 2 GATE: Processing & analysis completed — ask for Login / Register strictly to reveal the score */
                <div className="bg-slate-50 dark:bg-[#111724] border border-blue-200 dark:border-blue-500/40 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{hc.analysisReadyBadge}</span>
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight leading-snug">
                      {hc.analysisCompleteTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {hc.analysisCompleteDesc}
                    </p>
                  </div>

                  {/* Verified Analysis Summary (actual numeric score withheld until auth) */}
                  <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {hc.gateFileLabel}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate">{pendingScore.fileName}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 text-center">
                      <div>
                        <p className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                          {pendingScore.wordCount}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                          {hc.analysisSummaryWords}
                        </p>
                      </div>
                      <div>
                        <p className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                          {pendingScore.metricsCount}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                          {hc.analysisSummaryMetrics}
                        </p>
                      </div>
                      <div>
                        <p className="text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          6 / 6
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                          {hc.analysisSummaryCriteria}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                        <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-2xl font-bold tabular-nums tracking-wider select-none">
                          ??
                        </span>
                        <span className="text-sm font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {hc.scoreCardOutOf}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {hc.analysisHiddenLabel}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenAuthModal?.(hc.gateTitle)}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors touch-manipulation"
                    >
                      <span>{hc.analysisRevealCta}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={triggerFilePicker}
                      className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      {hc.gateChangeFile}
                    </button>
                  </div>
                </div>
              ) : pendingScore && isAuthenticated ? (
                /* STEP 2 REVEALED: Real Free CV Score Card */
                <div className="bg-slate-50 dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {hc.scoreCardKicker}
                      </p>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                        {pendingScore.fileName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-4xl font-bold tabular-nums leading-none ${scoreToneClass}`}>
                        {pendingScore.totalScore}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1 tabular-nums">
                        {hc.scoreCardOutOf}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${scoreBarClass}`}
                        style={{ width: `${pendingScore.totalScore}%` }}
                      />
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {scoreSummaryLabel}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200/80 dark:divide-slate-800/80">
                    {pendingScore.dimensions.map((dim) => (
                      <div
                        key={dim.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {hc.scoreDimLabels[dim.id]}
                        </span>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            dim.status === 'good'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : dim.status === 'warn'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {dim.score} / {dim.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {hc.scorePaidNote}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (hasActivePlan && onNavigateTab) {
                          onNavigateTab('raw');
                        } else {
                          scrollToPricing();
                        }
                      }}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors touch-manipulation"
                    >
                      <span>{hc.scoreUpgradeCta}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={handleResetUploadedScore}
                      className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      {hc.scoreUploadAnother}
                    </button>
                  </div>
                </div>
              ) : (
                /* Clean Visual Resume Preview */
                <div className="bg-slate-50/90 dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                    {HERO_PREVIEW_MODELS.map((m, idx) => {
                      const modelLabel =
                        showcaseUi.heroModels[m.id as keyof typeof showcaseUi.heroModels] || m.label;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setHeroModelIdx(idx)}
                          className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap truncate ${
                            heroModelIdx === idx
                              ? 'bg-slate-900 dark:bg-blue-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {modelLabel}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      trackFrontendTelemetry({
                        type: 'template_selected',
                        templateStyle: activeHeroModel.id
                      });
                      onSelectTemplate(activeHeroModel.id);
                    }}
                    className="w-full flex items-center justify-center py-2 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                    aria-label={
                      showcaseUi.heroModels[
                        activeHeroModel.id as keyof typeof showcaseUi.heroModels
                      ] || activeHeroModel.label
                    }
                  >
                    <div className="a4-paper-preserve w-full max-w-[295px] sm:max-w-[330px] aspect-[210/297] bg-white shadow-lg border border-slate-200/90 rounded-xs overflow-hidden transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-xl">
                      <DocumentMiniPreview
                        kind="cv"
                        templateStyle={activeHeroModel.id}
                        accentColor={activeHeroModel.accentColor}
                        hasPhoto={activeHeroModel.hasPhoto}
                        cvData={heroPreviewCVData}
                        size="sm"
                      />
                    </div>
                  </button>

                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 text-center">
                    {showcaseUi.heroPreviewHint}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 3-Step Full-Width Per-Job Mechanism Strip */}
          <div className="mt-10 sm:mt-12 pt-7 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {tailorCopy.heroStrip.map((step) => (
              <div key={step.num} className="space-y-1.5">
                <p className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {step.num}
                </p>
                <p className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                  {step.title}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. VITRINE 1 PÁGINA — EXEMPLOS 100% ATS DE CURRÍCULOS & CARTAS DE APRESENTAÇÃO */}
      <section
        id="exemplos-ats"
        className="py-14 sm:py-20 bg-slate-50/75 dark:bg-[#0D1320] border-b border-slate-200/80 dark:border-slate-800/80 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.09),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.14),transparent_70%)]"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Header + Interactive Segmented Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                {showcaseUi.kicker}
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-[2.15rem] font-bold text-slate-950 dark:text-white tracking-tight leading-[1.15]"
                style={{ textWrap: 'balance' }}
              >
                {showcaseUi.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {showcaseUi.subtitle}
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
              <div
                role="tablist"
                aria-label={showcaseUi.title}
                className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm shadow-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={showcaseTab === 'resumes'}
                  onClick={() => setShowcaseTab('resumes')}
                  className={`min-h-[42px] px-4 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap touch-manipulation ${
                    showcaseTab === 'resumes'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {showcaseUi.tabResumes}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={showcaseTab === 'covers'}
                  onClick={() => setShowcaseTab('covers')}
                  className={`min-h-[42px] px-4 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap touch-manipulation ${
                    showcaseTab === 'covers'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {showcaseUi.tabCovers}
                </button>
              </div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {showcaseUi.hoverHint}
              </p>
            </div>
          </div>

          {/* 3-Column Flat A4 Showcase Grid */}
          {showcaseTab === 'resumes' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-9 items-start">
              {showcaseResumes.map((item) => (
                <article key={item.id} className="flex flex-col gap-4 group">
                  <button
                    type="button"
                    onClick={() => setPreviewModalItem({ kind: 'cv', item })}
                    className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md cursor-pointer"
                    aria-label={`${showcaseUi.previewBtn}: ${item.title}`}
                  >
                    <div className="a4-paper-preserve w-full aspect-[210/297] bg-white border border-slate-200/90 rounded-xs shadow-md overflow-hidden transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-xl">
                      <DocumentMiniPreview
                        kind="cv"
                        templateStyle={item.templateStyle}
                        accentColor={item.accentColor}
                        hasPhoto={item.hasPhoto}
                        cvData={item.cvData}
                        size="sm"
                      />
                    </div>
                  </button>

                  <div className="space-y-2.5 pt-1">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                        {item.metaLine}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tracking-tight">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.caption}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          trackFrontendTelemetry({
                            type: 'template_selected',
                            templateStyle: item.templateStyle
                          });
                          onSelectTemplate(item.templateStyle);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation"
                      >
                        <span>{showcaseUi.useBtn}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewModalItem({ kind: 'cv', item })}
                        className="min-h-[40px] px-2.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>{showcaseUi.previewBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-9 items-start">
              {showcaseCovers.map((item) => (
                <article key={item.id} className="flex flex-col gap-4 group">
                  <button
                    type="button"
                    onClick={() => setPreviewModalItem({ kind: 'cover', item })}
                    className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md cursor-pointer"
                    aria-label={`${showcaseUi.previewBtn}: ${item.title}`}
                  >
                    <div className="a4-paper-preserve w-full aspect-[210/297] bg-white border border-slate-200/90 rounded-xs shadow-md overflow-hidden transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-xl">
                      <DocumentMiniPreview
                        kind="cover"
                        layoutStyle={item.layoutStyle}
                        accentColor={item.accentColor}
                        candidateName={item.candidateName}
                        candidateTitle={item.candidateTitle}
                        location={item.location}
                        email={item.email}
                        phone={item.phone}
                        letterBody={item.letterBody}
                        size="sm"
                      />
                    </div>
                  </button>

                  <div className="space-y-2.5 pt-1">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                        {item.metaLine}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tracking-tight">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.caption}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateTab) {
                            onNavigateTab('cover');
                          } else {
                            onOpenShowcase('examples-cover');
                          }
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation"
                      >
                        <span>{showcaseUi.useCoverBtn}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewModalItem({ kind: 'cover', item })}
                        className="min-h-[40px] px-2.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>{showcaseUi.previewBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Bottom ATS Guarantee + Full Gallery Link */}
          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{showcaseUi.atsProofLine}</span>
            </p>
            <button
              type="button"
              onClick={() =>
                onOpenShowcase(showcaseTab === 'resumes' ? 'examples-cv' : 'examples-cover')
              }
              className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline self-start sm:self-auto whitespace-nowrap"
            >
              <span>
                {showcaseTab === 'resumes'
                  ? `${showcaseUi.viewAllResumes} (${CV_TEMPLATES.length})`
                  : showcaseUi.viewAllCovers}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* 2B. ADAPTAÇÃO POR VAGA — PROPOSTA PERSUASIVA (1 PERFIL BASE -> VÁRIAS VAGAS) */}
      <section
        id="adaptar-por-vaga"
        className="py-14 sm:py-20 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
              {tailorCopy.sectionKicker}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold text-slate-950 dark:text-white tracking-tight leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              {tailorCopy.sectionTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {tailorCopy.sectionSubtitle}
            </p>
          </div>

          {/* Contrast: Generic CV vs Tailored Per Job */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#111724] p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
                  {tailorCopy.oldWayTitle}
                </h3>
                <X className="w-4 h-4 text-rose-500 shrink-0" />
              </div>
              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {tailorCopy.oldWayPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <X className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-1" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-blue-200 dark:border-blue-500/40 bg-blue-50/40 dark:bg-blue-950/20 p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-blue-200/70 dark:border-blue-500/30">
                <h3 className="text-base font-bold text-slate-950 dark:text-white">
                  {tailorCopy.newWayTitle}
                </h3>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <ul className="space-y-3 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                {tailorCopy.newWayPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Visual Proof: 1 Base Profile -> 3 Tailored Job Applications */}
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h3 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
                {tailorCopy.visualHeading}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tailorCopy.visualBaseLabel}: {tailorCopy.visualBaseName} · {tailorCopy.visualBaseRole}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {tailorCopy.visualCards.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    if (onNavigateTab) {
                      onNavigateTab('ai');
                    } else {
                      triggerFilePicker();
                    }
                  }}
                  className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111724] hover:border-blue-400 dark:hover:border-blue-500/60 p-5 flex flex-col justify-between gap-4 transition-colors group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums font-mono font-semibold text-blue-600 dark:text-blue-400">
                        0{idx + 1}. {card.companyType}
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {card.atsMatch}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                      {card.jobTitle}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {card.tailoredAngle}
                    </p>
                  </div>
                  <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {card.keywords}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Focused Conversion CTA */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={triggerFilePicker}
              className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>{tailorCopy.ctaBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {tailorCopy.ctaNote}
            </p>
          </div>
        </div>
      </section>

      {/* 3. ANTES / DEPOIS */}
      <section
        id="antes-depois"
        className="py-12 sm:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {hc.beforeAfterTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {hc.beforeAfterSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
            {/* Before */}
            <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800/80 text-xs">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    {hc.beforeLabel}
                  </span>
                  <span className="font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                    {hc.beforeScoreLabel}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  {hc.beforeSampleHeadline}
                </h3>

                <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {hc.beforeBullets.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-slate-400 mt-1 shrink-0" aria-hidden="true">
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full w-[41%] bg-rose-500/80 dark:bg-rose-400/80" />
              </div>
            </div>

            {/* After */}
            <div className="bg-white dark:bg-[#0B0F17] border border-emerald-600/40 dark:border-emerald-500/40 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800/80 text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {hc.afterLabel}
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {hc.afterScoreLabel}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-950 dark:text-white">
                  {hc.afterSampleHeadline}
                </h3>

                <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  {hc.afterBullets.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full w-[94%] bg-emerald-600 dark:bg-emerald-400" />
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hc.beforeAfterNote}
          </p>
        </div>
      </section>

      {/* 3. COMO FUNCIONA */}
      <section
        id="como-funciona"
        className="py-12 sm:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {hc.howTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {hc.howSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {hc.howSteps.map((step) => (
              <div
                key={step.num}
                className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800"
              >
                <span className="text-sm font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {step.num}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white tracking-tight leading-snug">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PREÇOS */}
      <section
        id="planos"
        ref={pricingSectionRef}
        className="py-12 sm:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <h2
                className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {hc.pricingTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {hc.pricingSubtitle}
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs self-start">
              {BILLING_CYCLES.map((cycle) => {
                const meta = BILLING_CYCLE_META[cycle];
                const isActive = pricingCycle === cycle;
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setPricingCycle(cycle)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap touch-manipulation ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <span>{cycles[cycle].label}</span>
                    {meta.badgeText && (
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          isActive ? 'text-blue-100' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {meta.badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
            {/* Free Plan */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{l.freeTierName}</span>
                  <span className="text-slate-500 dark:text-slate-400">{l.freeTierTag}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">$0</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      {l.freeTierPriceUnit}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {hc.heroFreePaidNotice}
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 pt-4 border-t border-slate-200 dark:border-slate-800">
                  {hc.freeFeaturesReal.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={triggerFilePicker}
                className="mt-6 w-full min-h-[48px] px-4 py-3 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 touch-manipulation"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{hc.freeCtaReal}</span>
              </button>
            </div>

            {/* Pro Plan (Highlighted) */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-2xl border-2 border-blue-600 dark:border-blue-500 flex flex-col justify-between shadow-sm dark:shadow-none">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-blue-700 dark:text-blue-400">
                    {proDisplayName}
                  </span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    {proDisplayBadge}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">{formatPrice(proCycleUsd)}</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {cycleText.shortUnit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {currency === 'USD' ? (
                      <span key="pro-usd">
                        <span translate="no">${proCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    ) : currency === 'BRL' ? (
                      <span key="pro-brl">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">
                          ${proCycleUsd} USD · R$ {convertFromUSD(proCycleUsd, 'BRL').toFixed(2).replace('.', ',')} BRL
                        </span>
                      </span>
                    ) : (
                      <span key="pro-local">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">${proCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    )}
                  </p>
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    {convCopy.perDayPrefix}
                    <span translate="no">{formatPrice(proPerDayUsd)}</span>
                    {convCopy.perDaySuffix}
                  </p>
                  {proMonthlyEq && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {l.equivalentMonthlyPrefix} <span translate="no">{formatPrice(proMonthlyEq)}</span>
                      {l.perMonth}
                      {proSavingsUsd > 0 && (
                        <span className="font-semibold">
                          {' · '}
                          {convCopy.savePrefix}
                          <span translate="no">{formatPrice(proSavingsUsd)}</span>
                          {convCopy.saveVsMonthly}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                    {hc.proHighlightNote}
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-100 pt-4 border-t border-slate-200 dark:border-slate-800">
                  {hc.proFeaturesReal.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleCheckoutTrigger('pro')}
                className="mt-6 w-full min-h-[48px] px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 touch-manipulation"
              >
                <span>
                  {l.proCtaPrefix} {proDisplayName}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* Executive VIP Plan */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{execDisplayName}</span>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">{execDisplayBadge}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">{formatPrice(execCycleUsd)}</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {cycleText.shortUnit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {currency === 'USD' ? (
                      <span key="exec-usd">
                        <span translate="no">${execCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    ) : currency === 'BRL' ? (
                      <span key="exec-brl">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">
                          ${execCycleUsd} USD · R$ {convertFromUSD(execCycleUsd, 'BRL').toFixed(2).replace('.', ',')} BRL
                        </span>
                      </span>
                    ) : (
                      <span key="exec-local">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">${execCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    )}
                  </p>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {convCopy.perDayPrefix}
                    <span translate="no">{formatPrice(execPerDayUsd)}</span>
                    {convCopy.perDaySuffix}
                  </p>
                  {execMonthlyEq && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {l.equivalentMonthlyPrefix} <span translate="no">{formatPrice(execMonthlyEq)}</span>
                      {l.perMonth}
                      {execSavingsUsd > 0 && (
                        <span className="font-semibold">
                          {' · '}
                          {convCopy.savePrefix}
                          <span translate="no">{formatPrice(execSavingsUsd)}</span>
                          {convCopy.saveVsMonthly}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                    {hc.execHighlightNote}
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-200 pt-4 border-t border-slate-200 dark:border-slate-800">
                  {hc.execFeaturesReal.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleCheckoutTrigger('executive')}
                className="mt-6 w-full min-h-[48px] px-4 py-3 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 touch-manipulation"
              >
                <span>
                  {l.execCtaPrefix} {execDisplayName}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* CareerPilot AI Plan ($30/mo) */}
            <div className="bg-slate-950 dark:bg-[#070B14] text-white p-6 rounded-2xl border border-blue-500/60 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>{pilotDisplayName}</span>
                  </span>
                  <span className="text-blue-400 font-semibold">{pilotDisplayBadge}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-white tracking-tight tabular-nums">
                    <span translate="no">{formatPrice(pilotCycleUsd)}</span>{' '}
                    <span className="text-xs font-normal text-slate-400">
                      / {cycleText.shortUnit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {currency === 'USD' ? (
                      <span key="pilot-usd">
                        <span translate="no">${pilotCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    ) : currency === 'BRL' ? (
                      <span key="pilot-brl">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">
                          ${pilotCycleUsd} USD · R$ {convertFromUSD(pilotCycleUsd, 'BRL').toFixed(2).replace('.', ',')} BRL
                        </span>
                      </span>
                    ) : (
                      <span key="pilot-local">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">${pilotCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    )}
                  </p>
                  <p className="text-xs font-semibold text-blue-300 tabular-nums">
                    {convCopy.perDayPrefix}
                    <span translate="no">{formatPrice(pilotPerDayUsd)}</span>
                    {convCopy.perDaySuffix}
                  </p>
                  {pilotMonthlyEq && (
                    <p className="text-xs text-emerald-400 tabular-nums">
                      {l.equivalentMonthlyPrefix} <span translate="no">{formatPrice(pilotMonthlyEq)}</span>
                      {l.perMonth}
                      {pilotSavingsUsd > 0 && (
                        <span className="font-semibold">
                          {' · '}
                          {convCopy.savePrefix}
                          <span translate="no">{formatPrice(pilotSavingsUsd)}</span>
                          {convCopy.saveVsMonthly}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-xs text-slate-400 pt-1">
                    {siteLanguage === 'pt'
                      ? 'Para profissionais que gerem candidaturas internacionais com IA e revisão humana.'
                      : 'For professionals managing international applications with AI & human approval.'}
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-200 pt-4 border-t border-slate-800">
                  {pilotFeaturesList.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleCheckoutTrigger('careerpilot')}
                className="mt-6 w-full min-h-[48px] px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 touch-manipulation"
              >
                <span>
                  {siteLanguage === 'pt' ? 'Ativar CareerPilot AI' : 'Activate CareerPilot AI'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{convCopy.cancelAnytimeTitle}</p>
                <p className="text-slate-600 dark:text-slate-400">{convCopy.cancelAnytimeDesc}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{convCopy.instantAccessTitle}</p>
                <p className="text-slate-600 dark:text-slate-400">{convCopy.instantAccessDesc}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{convCopy.directSupportTitle}</p>
                <p className="text-slate-600 dark:text-slate-400">{convCopy.directSupportDesc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PERGUNTAS FREQUENTES (FAQ) */}
      <section
        id="faq"
        className="py-12 sm:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {hc.faqTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {hc.faqSubtitle}
            </p>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            {hc.faqItems.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full min-h-[56px] py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-semibold text-slate-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors touch-manipulation"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. VAGAS E LINKEDIN — DEPOIS DA FAQ, EM PÁGINAS PRÓPRIAS */}
      <section className="py-12 sm:py-14 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
              {hc.morePagesTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {hc.morePagesSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Jobs page card */}
            <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
                  <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{hc.jobsCardTitle}</span>
                  {totalJobsPool > 0 && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      · {totalJobsPool.toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {hc.jobsCardDesc}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hc.jobsLockHintShort}
                </p>
              </div>
              <a
                href={getPreferredPathForTab('jobs', siteLanguage)}
                onClick={(e) => {
                  if (onNavigateTab) {
                    e.preventDefault();
                    onNavigateTab('jobs');
                  }
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start"
              >
                <span>{hc.jobsCardCta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>

            {/* LinkedIn Optimizer page card */}
            <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
                  <Linkedin className="w-4 h-4 text-[#0A66C2] shrink-0" />
                  <span>{hc.linkedInCardTitle}</span>
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    · {hc.linkedInCardTag}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {hc.linkedInCardDesc}
                </p>
              </div>
              <a
                href={getPreferredPathForTab('linkedin', siteLanguage)}
                onClick={(e) => {
                  if (onNavigateTab) {
                    e.preventDefault();
                    onNavigateTab('linkedin');
                  }
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A66C2] dark:text-sky-400 hover:underline self-start"
              >
                <span>{hc.linkedInCardCta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CRAWLABLE MULTILINGUAL SEO FOOTER */}
      <footer className="bg-white dark:bg-[#0B0F17]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-xs text-slate-600 dark:text-slate-400">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                {siteLanguage === 'pt' ? 'Ferramentas' : siteLanguage === 'es' ? 'Herramientas' : siteLanguage === 'fr' ? 'Outils' : siteLanguage === 'de' ? 'Tools' : siteLanguage === 'it' ? 'Strumenti' : 'Tools'}
              </p>
              <ul className="space-y-1.5">
                <li>
                  <a
                    href={getPreferredPathForTab('editor', siteLanguage)}
                    onClick={(e) => {
                      if (onStartGuided || onStartCreating) {
                        e.preventDefault();
                        (onStartGuided || onStartCreating)();
                      }
                    }}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {siteText.header.navEditor}
                  </a>
                </li>
                <li>
                  <a
                    href={getPreferredPathForTab('models-cv', siteLanguage)}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenShowcase('models-cv');
                    }}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {l.linkCvModels}
                  </a>
                </li>
                <li>
                  <a
                    href={getPreferredPathForTab('ats', siteLanguage)}
                    onClick={(e) => {
                      if (onNavigateTab) {
                        e.preventDefault();
                        onNavigateTab('ats');
                      }
                    }}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    ATS Radar
                  </a>
                </li>
                <li>
                  <a
                    href={getPreferredPathForTab('jobs', siteLanguage)}
                    onClick={(e) => {
                      if (onNavigateTab) {
                        e.preventDefault();
                        onNavigateTab('jobs');
                      }
                    }}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {hc.jobsCardTitle}
                  </a>
                </li>
                <li>
                  <a
                    href={siteLanguage === 'en' ? '/job-tracker' : `/job-tracker?lang=${siteLanguage}`}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {siteLanguage === 'pt' ? 'Tracker de Candidaturas' : siteLanguage === 'es' ? 'Tracker de Postulaciones' : siteLanguage === 'fr' ? 'Suivi Candidatures' : siteLanguage === 'de' ? 'Bewerbungstracker' : siteLanguage === 'it' ? 'Tracker Candidature' : 'Job Application Tracker'}
                  </a>
                </li>
                <li>
                  <a
                    href={getPreferredPathForTab('linkedin', siteLanguage)}
                    onClick={(e) => {
                      if (onNavigateTab) {
                        e.preventDefault();
                        onNavigateTab('linkedin');
                      }
                    }}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    LinkedIn Optimizer
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                {siteLanguage === 'pt' ? 'Guias ATS & Carreira' : siteLanguage === 'es' ? 'Guías ATS' : siteLanguage === 'fr' ? 'Guides ATS' : siteLanguage === 'de' ? 'Ratgeber' : siteLanguage === 'it' ? 'Guide ATS' : 'ATS & Career Guides'}
              </p>
              <ul className="space-y-1.5">
                <li>
                  <a href={siteLanguage === 'en' ? '/guides' : `/guides?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    {siteLanguage === 'pt' ? 'Todos os Guias' : siteLanguage === 'es' ? 'Todas las Guías' : siteLanguage === 'fr' ? 'Tous les Guides' : siteLanguage === 'de' ? 'Alle Ratgeber' : siteLanguage === 'it' ? 'Tutte le Guide' : 'All Guides'}
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/guides/ats-resume-guide' : `/guides/ats-resume-guide?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ATS Resume Guide
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/guides/harvard-resume-template' : `/guides/harvard-resume-template?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    Harvard Template
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/guides/europass-cv-guide' : `/guides/europass-cv-guide?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    Europass CV Guide
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/guides/google-xyz-resume-formula' : `/guides/google-xyz-resume-formula?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    Google XYZ Formula
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/guides/remote-jobs-global-search' : `/guides/remote-jobs-global-search?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    Global Remote Jobs
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                {siteLanguage === 'pt' ? 'Comparar' : siteLanguage === 'es' ? 'Comparativas' : siteLanguage === 'fr' ? 'Comparatifs' : siteLanguage === 'de' ? 'Vergleiche' : siteLanguage === 'it' ? 'Confronti' : 'Compare'}
              </p>
              <ul className="space-y-1.5">
                <li>
                  <a href={siteLanguage === 'en' ? '/compare/resumespec-vs-resume-io' : `/compare/resumespec-vs-resume-io?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ResumeSpec vs Resume.io
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/compare/resumespec-vs-zety' : `/compare/resumespec-vs-zety?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ResumeSpec vs Zety
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/compare/resumespec-vs-novoresume' : `/compare/resumespec-vs-novoresume?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ResumeSpec vs NovoResume
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/compare/resumespec-vs-canva' : `/compare/resumespec-vs-canva?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ResumeSpec vs Canva
                  </a>
                </li>
                <li>
                  <a href={siteLanguage === 'en' ? '/compare/resumespec-vs-enhancv' : `/compare/resumespec-vs-enhancv?lang=${siteLanguage}`} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                    ResumeSpec vs Enhancv
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                {siteLanguage === 'pt' ? 'Idiomas' : siteLanguage === 'es' ? 'Idiomas' : siteLanguage === 'fr' ? 'Langues' : siteLanguage === 'de' ? 'Sprachen' : siteLanguage === 'it' ? 'Lingue' : 'Languages'}
              </p>
              <ul className="space-y-1.5">
                <li><a href="/" className="hover:text-slate-950 dark:hover:text-white transition-colors">English</a></li>
                <li><a href="/?lang=pt" className="hover:text-slate-950 dark:hover:text-white transition-colors">Português</a></li>
                <li><a href="/?lang=es" className="hover:text-slate-950 dark:hover:text-white transition-colors">Español</a></li>
                <li><a href="/?lang=fr" className="hover:text-slate-950 dark:hover:text-white transition-colors">Français</a></li>
                <li><a href="/?lang=de" className="hover:text-slate-950 dark:hover:text-white transition-colors">Deutsch</a></li>
                <li><a href="/?lang=it" className="hover:text-slate-950 dark:hover:text-white transition-colors">Italiano</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <p>© {new Date().getFullYear()} {siteText.brandName}</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <a
                href="https://www.trustpilot.com/review/resumespec.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                  <polygon
                    points="12,1.8 14.9,8.7 22.3,9.2 16.6,14.1 18.4,21.4 12,17.4 5.6,21.4 7.4,14.1 1.7,9.2 9.1,8.7"
                    fill="#00B67A"
                  />
                </svg>
                <span>Trustpilot</span>
              </a>
              <a
                href={SUPPORT_MAILTO}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* In-Page Full A4 Preview Modal for Showcase Items */}
      {previewModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewModalItem.item.title}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setPreviewModalItem(null)}
        >
          <div
            className="w-full max-w-4xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 truncate">
                  {previewModalItem.item.metaLine}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white truncate">
                  {previewModalItem.item.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalItem(null)}
                aria-label={showcaseUi.modalClose}
                className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-[#0B0F17] p-4 sm:p-6 flex justify-center items-start">
              <div className="a4-paper-preserve w-full max-w-[760px] aspect-[210/297] shrink-0 bg-white shadow-xl border border-slate-200/90 rounded-xs overflow-hidden">
                {previewModalItem.kind === 'cv' ? (
                  <DocumentMiniPreview
                    kind="cv"
                    templateStyle={previewModalItem.item.templateStyle}
                    accentColor={previewModalItem.item.accentColor}
                    hasPhoto={previewModalItem.item.hasPhoto}
                    cvData={previewModalItem.item.cvData}
                    size="lg"
                  />
                ) : (
                  <DocumentMiniPreview
                    kind="cover"
                    layoutStyle={previewModalItem.item.layoutStyle}
                    accentColor={previewModalItem.item.accentColor}
                    candidateName={previewModalItem.item.candidateName}
                    candidateTitle={previewModalItem.item.candidateTitle}
                    location={previewModalItem.item.location}
                    email={previewModalItem.item.email}
                    phone={previewModalItem.item.phone}
                    letterBody={previewModalItem.item.letterBody}
                    size="lg"
                  />
                )}
              </div>
            </div>

            <div className="px-4 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111724] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{showcaseUi.modalAtsNote}</span>
              </p>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewModalItem(null)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {showcaseUi.modalClose}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const current = previewModalItem;
                    setPreviewModalItem(null);
                    if (current.kind === 'cv') {
                      trackFrontendTelemetry({
                        type: 'template_selected',
                        templateStyle: current.item.templateStyle
                      });
                      onSelectTemplate(current.item.templateStyle);
                    } else if (onNavigateTab) {
                      onNavigateTab('cover');
                    } else {
                      onOpenShowcase('examples-cover');
                    }
                  }}
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>
                    {previewModalItem.kind === 'cv'
                      ? showcaseUi.useBtn
                      : showcaseUi.useCoverBtn}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
