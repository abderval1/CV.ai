import { useState, useEffect, useRef, useCallback } from 'react';
import { CVData, BillingCycle, SubscriptionPlan } from './types/cv';
import { GENERIC_DEFAULT_CV } from './data/initialCV';
import { Header, AppTab } from './components/Header';
import { LandingHeroView } from './components/LandingHeroView';
import { ShowcaseGalleryView, ShowcaseMode, ShowcaseSelectionPayload } from './components/ShowcaseGalleryView';
import { CVDocumentView } from './components/CVDocumentView';
import { ContentEditor } from './components/ContentEditor';
import { AtsRadarPanel } from './components/AtsRadarPanel';
import { AiTailorPanel } from './components/AiTailorPanel';
import { CoverLetterPanel } from './components/CoverLetterPanel';
import { CoverLetterDocumentView } from './components/CoverLetterDocumentView';
import { RawInputGenerator } from './components/RawInputGenerator';
import { AuthModal } from './components/AuthModal';
import { PricingModal } from './components/PricingModal';
import { MyResumesModal } from './components/MyResumesModal';
import { SaaSAdminDashboard } from './components/SaaSAdminDashboard';
import { TemplateAdvisorModal } from './components/TemplateAdvisorModal';
import { UserProfileModal } from './components/UserProfileModal';
import { UserProfileView } from './components/UserProfileView';
import { PlanGateGuard } from './components/PlanGateGuard';
import { InterviewSimulator } from './components/InterviewSimulator';
import { LinkedInOptimizerPanel } from './components/LinkedInOptimizerPanel';
import { CareerPilotAgentPanel } from './components/CareerPilotAgentPanel';
import { JobMatchesPanel } from './components/JobMatchesPanel';
import { enqueueJobsForCareerPilot } from './services/careerpilotDocsStore';
import { SystemNotificationBanner } from './components/SystemNotificationBanner';
import { GoogleOneTapPrompt } from './components/GoogleOneTapPrompt';
import { SupportChatModal } from './components/SupportChatModal';
import { CVAssistantChat } from './components/CVAssistantChat';
import { OnboardingGoalModal } from './components/OnboardingGoalModal';
import {
  OnboardingGoalId,
  OnboardingGoalPreset,
  getSavedOnboardingGoal,
  saveOnboardingGoal
} from './utils/onboardingGoals';
import { useAuth } from './context/AuthContext';
import { useToast } from './context/ToastContext';
import { useLanguage, SUPPORTED_LANGUAGES, LanguageCode } from './context/LanguageContext';
import { TOOLS_UI_TRANSLATIONS } from './i18n/toolsUiTranslations';
import { detectCVLanguage, detectTextLanguage } from './utils/languageDetect';
import { generateWordDocument, generateCoverLetterDocx, triggerDownload } from './utils/docxExport';
import { exportElementToPdf } from './utils/pdfExport';
import { getTemplateById } from './data/templateCatalog';
import { isUserAdmin } from './services/saasDbService';
import { recordAuditLog } from './services/auditLogService';
import { dispatchUserNotification } from './services/notificationService';
import { authorizedFetch } from './utils/authHeaders';
import {
  fetchPlatformSettings,
  fetchEditablePlans,
  fetchSystemLocales,
  fetchAdminTemplates,
  fetchPromptsConfig,
  fetchPlanQuotas,
  fetchProfessionSnippets,
  fetchSystemBanners,
  getStoredPlatformSettingsSync,
  getStoredPromptSync,
  getStoredQuotasSync,
  getStoredTemplatesSync,
  trackFrontendTelemetry,
  initTelemetrySession,
  finalizeTelemetrySession,
  trackSessionStage,
  trackSessionRegistered,
  sendTelemetryHeartbeat,
  trackPageView,
  initGlobalClickTracking,
  logGenerationError,
  emitAdminConfigUpdated
} from './services/adminModulesService';
import { applyPageSeo, getPreferredPathForTab, getTabFromPathname, type SeoJobPostingItem } from './utils/seoManager';
import { STUDIO_NAV_TRANSLATIONS } from './i18n/studioNavTranslations';
import { LINKEDIN_COPY } from './i18n/linkedInCopy';
import { StudioCreationMode, loadStudioModePrefs, saveStudioModePrefs } from './components/StudioGuideSystem';
import {
  FileText,
  Check,
  Edit3,
  Target,
  Download,
  Wand2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  LogOut,
  Wrench,
  Briefcase,
  Upload,
  MessageSquare,
  MessageCircle,
  ChevronDown,
  LayoutGrid,
  Printer,
  Linkedin,
  X
} from 'lucide-react';

export default function App() {
  const { user, isAuthenticated, isPro, isExecutive, isCareerPilot, hasActivePlan, isImpersonating, stopImpersonating, authRedirectError, incrementCvGenerated, savedResumes } = useAuth();
  const { showSuccess, showError, showInfo } = useToast();
  const { siteText, studioText, siteLanguage } = useLanguage();
  const appUi = (TOOLS_UI_TRANSLATIONS[siteLanguage] || TOOLS_UI_TRANSLATIONS.en).app;
  const studioNav = STUDIO_NAV_TRANSLATIONS[siteLanguage] || STUDIO_NAV_TRANSLATIONS.en;
  const linkedInCopy = LINKEDIN_COPY[siteLanguage] || LINKEDIN_COPY.en;
  const [contentLanguage, setContentLanguage] = useState<LanguageCode>('en');
  const [studioMode, setStudioMode] = useState<StudioCreationMode>(() => loadStudioModePrefs().mode);
  const [studioToolsMenuOpen, setStudioToolsMenuOpen] = useState<boolean>(false);
  const studioToolsMenuRef = useRef<HTMLDivElement>(null);
  const studioToolsBtnRef = useRef<HTMLButtonElement>(null);
  const studioToolsPopoverRef = useRef<HTMLDivElement>(null);
  const [studioToolsPos, setStudioToolsPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    isMobile: boolean;
  }>({
    top: 112,
    left: 12,
    width: 296,
    maxHeight: 380,
    isMobile: false
  });

  const updateStudioToolsPos = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;
    const margin = 12;
    const width = Math.min(304, vw - margin * 2);
    if (!studioToolsBtnRef.current) {
      setStudioToolsPos((prev) => ({ ...prev, width, isMobile }));
      return;
    }
    const rect = studioToolsBtnRef.current.getBoundingClientRect();
    const preferredLeft = rect.right - width;
    const left = Math.max(margin, Math.min(preferredLeft, vw - width - margin));
    const top = Math.max(margin, Math.min(rect.bottom + 6, vh - 180));
    const maxHeight = Math.max(180, vh - top - margin);
    setStudioToolsPos({ top, left, width, maxHeight, isMobile });
  }, []);

  useEffect(() => {
    if (!studioToolsMenuOpen) return;
    updateStudioToolsPos();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStudioToolsMenuOpen(false);
    };
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        studioToolsMenuRef.current?.contains(target) ||
        studioToolsPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setStudioToolsMenuOpen(false);
    };
    const handleReposition = () => updateStudioToolsPos();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [studioToolsMenuOpen, updateStudioToolsPos]);

  const handleSelectStudioMode = useCallback((nextMode: StudioCreationMode) => {
    setStudioMode(nextMode);
    saveStudioModePrefs(nextMode, true);
  }, []);

  const getDraftKey = useCallback(
    (base: string, uid?: string | null) => `${base}_${uid || 'visitor'}`,
    []
  );

  const getDefaultLetterText = useCallback(
    () => `To: Executive Selection Committee
Corporate Leadership Board
Subject: Application for Chief Operating Officer (COO) / Global Operations Leadership

Dear Members of the Selection Committee,

It is with strong enthusiasm that I submit my candidacy for this executive leadership role. With over 12 years of progressive experience driving operational excellence, digital transformation, and P&L governance across multinational environments, I bring a proven track record of delivering measurable growth in competitive global markets.

In my recent leadership mandates, I architected enterprise operating workflows across regional hubs, scaled cross-functional teams of 140+ specialists, and delivered $8.4M in audited OPEX savings. My background pairs rigorous financial discipline with hands-on execution in Business Intelligence, post-merger ERP integration, and executive stakeholder alignment.

Aligned with international corporate governance standards, I partner closely with Boards and functional VPs to accelerate time-to-market while strengthening service SLAs and EBITDA margins.

Thank you for your time and consideration. I welcome the opportunity to discuss how I can create immediate operational impact within your organization.

Sincerely,

${GENERIC_DEFAULT_CV.personalDetails.name}
${GENERIC_DEFAULT_CV.personalDetails.title}
${GENERIC_DEFAULT_CV.personalDetails.phone} | ${GENERIC_DEFAULT_CV.personalDetails.email}`,
    []
  );

  const [cv, setCv] = useState<CVData>(() => {
    try {
      localStorage.removeItem('curriculo_draft_v1');
      const saved = localStorage.getItem(getDraftKey('curriculo_draft_v1', user?.id));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.personalDetails?.name) {
          return parsed;
        }
      }
    } catch {
      // Fallback to default
    }
    return GENERIC_DEFAULT_CV;
  });

  const [jobDescription, setJobDescription] = useState<string>(() => {
    try {
      localStorage.removeItem('curriculo_job_draft_v1');
      const savedJob = localStorage.getItem(getDraftKey('curriculo_job_draft_v1', user?.id));
      if (savedJob && savedJob.trim().length > 10) {
        return savedJob;
      }
    } catch {
      // Fallback
    }
    return '';
  });
  const [careerPilotInitialView, setCareerPilotInitialView] = useState<'dashboard' | 'queue'>('dashboard');

  const activeDraftOwnerRef = useRef<string | null>(user?.id || null);

  // Debounced auto-save of active draft scoped strictly by active user ID
  useEffect(() => {
    const ownerUid = user?.id || null;
    if (activeDraftOwnerRef.current !== ownerUid) return;
    const timer = setTimeout(() => {
      try {
        localStorage.removeItem('curriculo_draft_v1');
        localStorage.removeItem('curriculo_job_draft_v1');
        localStorage.setItem(getDraftKey('curriculo_draft_v1', ownerUid), JSON.stringify(cv));
        localStorage.setItem(getDraftKey('curriculo_job_draft_v1', ownerUid), jobDescription);
      } catch (e) {
        console.warn('Falha ao gravar rascunho local:', e);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [cv, jobDescription, user?.id, getDraftKey]);

  // Online / Offline network awareness
  useEffect(() => {
    const handleOnline = () => showSuccess(appUi.onlineTitle, appUi.onlineDesc);
    const handleOffline = () => showError(appUi.offlineTitle, appUi.offlineDesc);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [appUi, showError, showSuccess]);
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    try {
      return getTabFromPathname(window.location.pathname);
    } catch {
      return 'home';
    }
  });

  // Sync browser back/forward navigation with active SPA tab
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [seoJobs, setSeoJobs] = useState<SeoJobPostingItem[]>([]);

  // Sync clean SEO URL pathname and full meta/OpenGraph/JSON-LD tags whenever route or language changes
  useEffect(() => {
    try {
      const currentPath = window.location.pathname === '/' ? '/' : window.location.pathname.replace(/\/+$/, '').toLowerCase();
      const currentPathTab = getTabFromPathname(currentPath);
      const targetPath = getPreferredPathForTab(activeTab, siteLanguage);
      // Keep valid SEO alias URLs intact (e.g. /resume-templates, /job-tracker, /remote-jobs, /crear-curriculum)
      if (currentPathTab !== activeTab) {
        window.history.pushState({ tab: activeTab }, '', `${targetPath}${window.location.search}`);
      }
    } catch {
      // ignore history errors in sandboxed frames
    }
    applyPageSeo({
      tab: activeTab,
      language: siteLanguage,
      faqs: siteText.landing.faqs,
      brandName: siteText.brandName,
      jobs: activeTab === 'jobs' ? seoJobs : undefined
    });
  }, [activeTab, siteLanguage, siteText, seoJobs]);

  const [mobileViewMode, setMobileViewMode] = useState<'controls' | 'preview'>('controls');
  const [isExportingWord, setIsExportingWord] = useState<boolean>(false);
  const [density, setDensity] = useState<'compact' | 'normal' | 'relaxed'>('compact');
  const [wordSuccessNotification, setWordSuccessNotification] = useState<boolean>(false);
  const [wordNotificationMessage, setWordNotificationMessage] = useState<string>('');

  // Modal states for SaaS
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalPrompt, setAuthModalPrompt] = useState<string | undefined>(undefined);
  const [authDefaultMode, setAuthDefaultMode] = useState<'login' | 'register'>('login');
  const [isPricingModalOpen, setIsPricingModalOpen] = useState<boolean>(false);
  const [pricingPromptMessage, setPricingPromptMessage] = useState<string | undefined>(undefined);
  const [pricingInitialPlan, setPricingInitialPlan] = useState<SubscriptionPlan | undefined>(undefined);
  const [pricingInitialCycle, setPricingInitialCycle] = useState<BillingCycle | undefined>(undefined);
  const [pendingModelTarget, setPendingModelTarget] = useState<{
    targetTab: 'editor' | 'cover' | 'raw';
    label: string;
  } | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<{
    plan: SubscriptionPlan;
    cycle: BillingCycle;
  } | null>(null);
  const prevAuthRef = useRef<boolean>(isAuthenticated);
  const [isMyResumesModalOpen, setIsMyResumesModalOpen] = useState<boolean>(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState<boolean>(false);
  const [isTemplateAdvisorOpen, setIsTemplateAdvisorOpen] = useState<boolean>(false);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState<boolean>(false);
  const [isSupportChatOpen, setIsSupportChatOpen] = useState<boolean>(false);
  const [supportChatPrefillDraft, setSupportChatPrefillDraft] = useState<string | null>(null);
  const [supportChatUnreadCount, setSupportChatUnreadCount] = useState<number>(0);
  const [profileInitialSubTab, setProfileInitialSubTab] = useState<'overview' | 'resumes' | 'settings'>('overview');
  const [platformSettings, setPlatformSettings] = useState(() => getStoredPlatformSettingsSync());
  const [planQuotas, setPlanQuotas] = useState(() => getStoredQuotasSync());
  const resumeStartedTrackedRef = useRef<boolean>(false);
  const [selectedGoalId, setSelectedGoalId] = useState<OnboardingGoalId | null>(() =>
    getSavedOnboardingGoal()
  );
  const [isOnboardingGoalModalOpen, setIsOnboardingGoalModalOpen] = useState<boolean>(false);
  const hasPromptedGoalRef = useRef<boolean>(false);
  const [mobileExportOpen, setMobileExportOpen] = useState<boolean>(false);

  const activeTabRef = useRef<AppTab>('home');

  // Initialize visit, device, OS, browser telemetry, live heartbeat, click tracking & end-of-session beacon
  useEffect(() => {
    initTelemetrySession();
    const cleanupClicks = initGlobalClickTracking(() => activeTabRef.current);
    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendTelemetryHeartbeat(activeTabRef.current);
      }
    }, 45000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendTelemetryHeartbeat(activeTabRef.current);
      }
    };
    const handleUnload = () => finalizeTelemetrySession();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      cleanupClicks();
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  useEffect(() => {
    activeTabRef.current = activeTab;
    trackPageView(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (isAuthenticated) {
      trackSessionRegistered({
        email: user?.email,
        name: user?.name,
        plan: user?.plan,
        role: user?.role
      });
      sendTelemetryHeartbeat(activeTabRef.current);
    }
  }, [isAuthenticated, user?.email, user?.name, user?.plan, user?.role]);

  // Hydrate Admin Governance, Editable Plans, Prompts, Templates, Locales & Banners from Firestore on app boot
  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchPlatformSettings(),
      fetchEditablePlans(),
      fetchSystemLocales(),
      fetchAdminTemplates(),
      fetchPromptsConfig(),
      fetchPlanQuotas(),
      fetchProfessionSnippets(),
      fetchSystemBanners()
    ])
      .then(([settings, , , , , quotas]) => {
        if (!mounted) return;
        setPlatformSettings(settings);
        if (Array.isArray(quotas) && quotas.length > 0) {
          setPlanQuotas(quotas);
        }
        emitAdminConfigUpdated('hydrate');
      })
      .catch((err) => console.warn('Erro ao hidratar configurações do Admin:', err));

    const syncHandler = () => {
      setPlatformSettings(getStoredPlatformSettingsSync());
      setPlanQuotas(getStoredQuotasSync());
    };
    window.addEventListener('admin-config-updated', syncHandler);

    const qp = new URLSearchParams(window.location.search);
    if (qp.get('stripe_status') === 'success' && qp.get('session_id')) {
      setIsPricingModalOpen(true);
    }

    return () => {
      mounted = false;
      window.removeEventListener('admin-config-updated', syncHandler);
    };
  }, []);

  const handleOpenAuth = (prompt?: string, mode: 'login' | 'register' = prompt ? 'register' : 'login') => {
    trackSessionStage('authOpened');
    setAuthModalPrompt(prompt);
    setAuthDefaultMode(mode);
    setIsAuthModalOpen(true);
  };

  useEffect(() => {
    if (authRedirectError && !isAuthenticated) {
      setAuthDefaultMode('login');
      setIsAuthModalOpen(true);
    }
  }, [authRedirectError, isAuthenticated]);

  const handleOpenPricingModal = useCallback((
    prompt?: string,
    initialPlan?: SubscriptionPlan,
    initialCycle?: BillingCycle
  ) => {
    trackFrontendTelemetry({ type: 'checkout_opened' });
    setPricingPromptMessage(
      prompt || appUi.pricingDefaultPrompt
    );
    setPricingInitialPlan(initialPlan);
    setPricingInitialCycle(initialCycle);
    setIsPricingModalOpen(true);
  }, [appUi.pricingDefaultPrompt]);

  const handleOpenNotificationPreferences = useCallback(() => {
    setIsUserProfileModalOpen(false);
    setProfileInitialSubTab('settings');
    setActiveTab('profile');
  }, []);

  const [letterBody, setLetterBodyState] = useState<string>(() => {
    try {
      localStorage.removeItem('curriculo_letter_draft_v1');
      const savedLetter = localStorage.getItem(getDraftKey('curriculo_letter_draft_v1', user?.id));
      if (savedLetter && savedLetter.trim().length > 10) {
        return savedLetter;
      }
    } catch {
      // Fallback
    }
    return getDefaultLetterText();
  });

  // Track which language the active CV & Cover Letter content are currently written in,
  // plus a per-language translation cache verified against real text language detection.
  const detectedInitialCvLang = detectCVLanguage(cv);
  const initialContentLang = ((): LanguageCode => {
    if (detectedInitialCvLang) {
      return detectedInitialCvLang;
    }
    try {
      const saved = localStorage.getItem('curriculo_content_lang_v1') as LanguageCode;
      if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'en';
  })();

  const activeContentLangRef = useRef<LanguageCode>(initialContentLang);
  useEffect(() => {
    setContentLanguage(initialContentLang);
  }, []);
  const lastEditedLangRef = useRef<LanguageCode>(initialContentLang);
  const latestStateRef = useRef<{ cv: CVData; letterBody: string }>({ cv, letterBody });
  latestStateRef.current = { cv, letterBody };

  const translationCacheRef = useRef<
    Partial<Record<LanguageCode, { cv: CVData; letterBody: string; verified?: boolean }>>
  >({
    [initialContentLang]: { cv, letterBody, verified: Boolean(detectedInitialCvLang) }
  });
  const translationReqIdRef = useRef<number>(0);
  const [isTranslatingContent, setIsTranslatingContent] = useState<boolean>(false);
  const [translatingTargetLang, setTranslatingTargetLang] = useState<LanguageCode | null>(null);

  // Persist letterBody draft alongside cv draft (strictly scoped by active user ID)
  useEffect(() => {
    const ownerUid = user?.id || null;
    if (activeDraftOwnerRef.current !== ownerUid) return;
    const timer = setTimeout(() => {
      try {
        localStorage.removeItem('curriculo_letter_draft_v1');
        localStorage.setItem(getDraftKey('curriculo_letter_draft_v1', ownerUid), letterBody);
      } catch (e) {
        console.warn('Falha ao gravar rascunho da carta:', e);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [letterBody, user?.id, getDraftKey]);

  // Enforce strict per-user draft isolation on logout or account switch
  useEffect(() => {
    const prevUid = activeDraftOwnerRef.current;
    const nextUid = user?.id || null;
    if (prevUid === nextUid) return;

    activeDraftOwnerRef.current = nextUid;

    if (!nextUid) {
      // Logged out: wipe active editor state back to generic default so next user cannot see previous user's CV
      setCv(GENERIC_DEFAULT_CV);
      setJobDescription('');
      setLetterBodyState(getDefaultLetterText());
      translationCacheRef.current = {
        en: { cv: GENERIC_DEFAULT_CV, letterBody: getDefaultLetterText(), verified: true }
      };
      return;
    }

    // Logged in or switched accounts: load that specific user's scoped draft (if any),
    // and only preserve visitor in-progress CV when transitioning visitor -> new user without a saved user draft.
    try {
      const scopedCvRaw = localStorage.getItem(getDraftKey('curriculo_draft_v1', nextUid));
      const scopedJobRaw = localStorage.getItem(getDraftKey('curriculo_job_draft_v1', nextUid));
      const scopedLetterRaw = localStorage.getItem(getDraftKey('curriculo_letter_draft_v1', nextUid));

      if (scopedCvRaw) {
        const parsedCv = JSON.parse(scopedCvRaw);
        if (parsedCv?.personalDetails?.name) {
          setCv(parsedCv);
          setJobDescription(scopedJobRaw && scopedJobRaw.trim().length > 10 ? scopedJobRaw : '');
          setLetterBodyState(scopedLetterRaw && scopedLetterRaw.trim().length > 10 ? scopedLetterRaw : getDefaultLetterText());
          return;
        }
      }

      if (prevUid && prevUid !== nextUid) {
        // Switched directly from User A to User B (or impersonation) where User B has no local draft yet
        setCv(GENERIC_DEFAULT_CV);
        setJobDescription('');
        setLetterBodyState(getDefaultLetterText());
        translationCacheRef.current = {
          en: { cv: GENERIC_DEFAULT_CV, letterBody: getDefaultLetterText(), verified: true }
        };
      }
    } catch {
      if (prevUid && prevUid !== nextUid) {
        setCv(GENERIC_DEFAULT_CV);
        setJobDescription('');
        setLetterBodyState(getDefaultLetterText());
      }
    }
  }, [user?.id, getDraftKey, getDefaultLetterText]);

  // Wrap CV and Cover Letter setters so manual edits or imports tag the real detected language
  // and invalidate stale translations from earlier content.
  const updateCvWithCache = useCallback((updater: CVData | ((prev: CVData) => CVData)) => {
    setCv((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const detectedLang = detectCVLanguage(next);
      const lang = (detectedLang as LanguageCode | null) || activeContentLangRef.current;
      activeContentLangRef.current = lang;
      lastEditedLangRef.current = lang;
      queueMicrotask(() => setContentLanguage(lang));
      try {
        localStorage.setItem('curriculo_content_lang_v1', lang);
      } catch {
        // ignore
      }
      const prevLetter = latestStateRef.current.letterBody;
      latestStateRef.current = {
        cv: next,
        letterBody: prevLetter
      };
      translationCacheRef.current = {
        [lang]: {
          cv: next,
          letterBody: prevLetter,
          verified: Boolean(detectedLang)
        }
      };
      return next;
    });
  }, []);

  const updateLetterWithCache = useCallback((nextBody: string) => {
    setLetterBodyState(nextBody);
    const detectedLetterLang = detectTextLanguage(nextBody);
    const detectedCvLang = detectCVLanguage(latestStateRef.current.cv);
    const lang =
      (detectedLetterLang as LanguageCode | null) ||
      (detectedCvLang as LanguageCode | null) ||
      activeContentLangRef.current;
    activeContentLangRef.current = lang;
    lastEditedLangRef.current = lang;
    setContentLanguage(lang);
    latestStateRef.current = {
      cv: latestStateRef.current.cv,
      letterBody: nextBody
    };
    translationCacheRef.current = {
      [lang]: {
        cv: latestStateRef.current.cv,
        letterBody: nextBody,
        verified: Boolean(detectedLetterLang || detectedCvLang)
      }
    };
  }, []);

  // Track resume_started & stage once user enters studio editing flow
  useEffect(() => {
    if (activeTab === 'raw') {
      trackSessionStage('rawImport', { startedCv: true });
    } else if (activeTab === 'editor') {
      trackSessionStage('step1Personal', { startedCv: true });
    }
    if (!resumeStartedTrackedRef.current && (activeTab === 'editor' || activeTab === 'raw')) {
      resumeStartedTrackedRef.current = true;
      trackFrontendTelemetry({ type: 'resume_started' });
    }
  }, [activeTab]);

  // Seamless funnel: Use Model -> Create Account / Login -> Subscribe ($8 or $12) -> Direct to Editor/Cover
  useEffect(() => {
    const justAuthenticated = !prevAuthRef.current && isAuthenticated;
    prevAuthRef.current = isAuthenticated;

    if (justAuthenticated && isAuthenticated && pendingCheckout) {
      setIsAuthModalOpen(false);
      handleOpenPricingModal(
        appUi.checkoutConfirmedPrompt,
        pendingCheckout.plan,
        pendingCheckout.cycle
      );
      setPendingCheckout(null);
      return;
    }

    if (!pendingModelTarget) return;

    if (isAuthenticated && hasActivePlan) {
      setActiveTab(pendingModelTarget.targetTab);
      setMobileViewMode('controls');
      setIsPricingModalOpen(false);
      setIsAuthModalOpen(false);
      showSuccess(appUi.unlockedTitle, `${pendingModelTarget.label} ${appUi.unlockedSubSuffix}`);
      setPendingModelTarget(null);
      return;
    }

    if (justAuthenticated && isAuthenticated && !hasActivePlan) {
      setIsAuthModalOpen(false);
      handleOpenPricingModal(
        `${appUi.planModelPromptPrefix} ${pendingModelTarget.label}${appUi.planModelPromptSuffix}`
      );
    }
  }, [isAuthenticated, hasActivePlan, pendingModelTarget, pendingCheckout, showSuccess, appUi, handleOpenPricingModal]);

  const handleUseShowcaseItem = useCallback(
    (payload: ShowcaseSelectionPayload | { targetTab: 'raw'; label: string }) => {
      const tmplCfg =
        'templateStyle' in payload && payload.templateStyle
          ? getStoredTemplatesSync().find((t) => t.id === payload.templateStyle)
          : undefined;

      if ('cvData' in payload && payload.cvData) {
        updateCvWithCache(payload.cvData);
      } else if ('templateStyle' in payload && payload.templateStyle) {
        trackFrontendTelemetry({ type: 'template_selected', templateStyle: payload.templateStyle });
        updateCvWithCache((prev) => ({
          ...prev,
          templateStyle: payload.templateStyle!,
          accentColor: payload.accentColor || prev.accentColor
        }));
      }

      if ('letterBody' in payload && payload.letterBody) {
        updateLetterWithCache(payload.letterBody);
      }

      if (!isAuthenticated) {
        setPendingModelTarget({ targetTab: payload.targetTab, label: payload.label });
        handleOpenAuth(
          `${appUi.authModelPromptPrefix} ${payload.label} ${appUi.authModelPromptSuffix}`,
          'register'
        );
        return;
      }

      const isAdminUser = isUserAdmin(user?.email, user?.role);
      if (!isAdminUser && !hasActivePlan && tmplCfg?.tierRequired !== 'free') {
        setPendingModelTarget({ targetTab: payload.targetTab, label: payload.label });
        handleOpenPricingModal(
          `${appUi.planModelPromptPrefix} ${payload.label}${appUi.planModelPromptSuffix}`
        );
        return;
      }

      if (!isAdminUser && tmplCfg?.tierRequired === 'executive' && !isExecutive) {
        handleOpenPricingModal(
          `${appUi.planModelPromptPrefix} ${payload.label} (Plano Executivo VIP)`,
          'executive'
        );
        return;
      }

      setActiveTab(payload.targetTab);
      setMobileViewMode('controls');
      showSuccess(appUi.modelLoadedTitle, `${payload.label} ${appUi.modelLoadedSubSuffix}`);
    },
    [hasActivePlan, isAuthenticated, isExecutive, user?.email, user?.role, showSuccess, updateCvWithCache, updateLetterWithCache, appUi, handleOpenPricingModal]
  );

  // Translate BOTH CV content and Cover Letter content whenever any language selector is clicked
  const handleSwitchLanguage = useCallback(async (targetLang: LanguageCode) => {
    if (!isAuthenticated) {
      handleOpenAuth(
        appUi.authTranslatePrompt,
        'register'
      );
      return;
    }
    if (!hasActivePlan) {
      handleOpenPricingModal(
        appUi.planTranslatePrompt
      );
      return;
    }
    trackFrontendTelemetry({ type: 'language_switched', language: targetLang });

    const currentLang = activeContentLangRef.current;
    const { cv: latestCv, letterBody: latestLetter } = latestStateRef.current;
    const hasLetter = Boolean(latestLetter && latestLetter.trim().length > 0);

    const actualCvLang = detectCVLanguage(latestCv);
    const actualLetterLang = hasLetter ? detectTextLanguage(latestLetter) : null;

    // Only record current snapshot under its genuine language (never pollute targetLang with wrong-language text)
    const genuineCurrentLang = (actualCvLang as LanguageCode | null) || currentLang;
    if (!translationCacheRef.current[genuineCurrentLang]) {
      translationCacheRef.current[genuineCurrentLang] = {
        cv: latestCv,
        letterBody: latestLetter,
        verified: Boolean(actualCvLang)
      };
    }

    const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === targetLang);
    const langLabel = langInfo?.nativeName || targetLang.toUpperCase();

    // Validate cached entry against actual detected content language before skipping translation
    const cached = translationCacheRef.current[targetLang];
    const cachedCvLang = cached ? detectCVLanguage(cached.cv) : null;
    const cachedLetterLang = cached && cached.letterBody?.trim() ? detectTextLanguage(cached.letterBody) : null;

    const isCacheGenuineForTarget = Boolean(
      cached &&
        cached.verified &&
        (!cachedCvLang || cachedCvLang === targetLang) &&
        (!cached.letterBody?.trim() || !cachedLetterLang || cachedLetterLang === targetLang)
    );

    const isVisibleContentAlreadyInTarget =
      actualCvLang === targetLang && (!hasLetter || !actualLetterLang || actualLetterLang === targetLang);

    // Instant switch ONLY if we have a genuinely verified target-language version
    // AND if the user clicked the already-active language, the visible content is actually in that language.
    if (isCacheGenuineForTarget && cached && (targetLang !== currentLang || isVisibleContentAlreadyInTarget)) {
      activeContentLangRef.current = targetLang;
      setContentLanguage(targetLang);
      try {
        localStorage.setItem('curriculo_content_lang_v1', targetLang);
      } catch {
        // ignore
      }
      if (targetLang !== currentLang || !isVisibleContentAlreadyInTarget) {
        const mergedCachedCv: CVData = {
          ...cached.cv,
          templateStyle: latestCv.templateStyle,
          accentColor: latestCv.accentColor,
          headerColor: latestCv.headerColor,
          barColor: latestCv.barColor,
          fontFamily: latestCv.fontFamily,
          sectionOrder: latestCv.sectionOrder,
          sectionVisibility: latestCv.sectionVisibility
        };
        latestStateRef.current = { cv: mergedCachedCv, letterBody: cached.letterBody };
        setCv(mergedCachedCv);
        setLetterBodyState(cached.letterBody);
        showInfo(appUi.langChangedTitle, `${appUi.langChangedSubPrefix} ${langLabel}.`);
      }
      return;
    }

    // Clear invalid/stale entry for targetLang if it held content in another language
    if (cached && !isCacheGenuineForTarget) {
      delete translationCacheRef.current[targetLang];
    }

    // Pick cleanest source entry (avoid picking an entry that matches latestCv only in another lang if edited)
    const editedEntry = translationCacheRef.current[lastEditedLangRef.current];
    const sourceEntry =
      editedEntry && lastEditedLangRef.current !== targetLang
        ? editedEntry
        : { cv: latestCv, letterBody: latestLetter };

    if (platformSettings.enableAiFeaturesGlobally === false && !isUserAdmin(user?.email, user?.role)) {
      showError(
        appUi.translationErrorTitle,
        'Os recursos de tradução com IA estão temporariamente pausados pela administração.'
      );
      return;
    }

    const reqId = ++translationReqIdRef.current;
    setIsTranslatingContent(true);
    setTranslatingTargetLang(targetLang);

    const adminTranslateConfig = getStoredPromptSync('translateDoc');

    try {
      const sourceHasLetter = Boolean(sourceEntry.letterBody && sourceEntry.letterBody.trim().length > 0);
      const sourceCvLang = detectCVLanguage(sourceEntry.cv);
      const sourceLetterLang = sourceHasLetter ? detectTextLanguage(sourceEntry.letterBody) : null;

      const fetchWithTimeout = async (url: string, body: Record<string, any>) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35000);
        try {
          return await authorizedFetch(url, {
            method: 'POST',
            body: JSON.stringify(body),
            signal: controller.signal
          });
        } catch (err: any) {
          if (err?.name === 'AbortError') {
            throw new Error('A tradução excedeu o tempo limite. Tente novamente.');
          }
          throw err;
        } finally {
          clearTimeout(timer);
        }
      };

      // Always call /api/translate-cv unless visible content is genuinely verified in targetLang already
      const shouldSkipCvTranslation =
        targetLang === currentLang && sourceCvLang === targetLang && actualCvLang === targetLang;
      const cvPromise = shouldSkipCvTranslation
        ? Promise.resolve(sourceEntry.cv)
        : fetchWithTimeout('/api/translate-cv', {
            cvData: sourceEntry.cv,
            targetLanguage: targetLang,
            adminPromptConfig: adminTranslateConfig
          }).then(async (res) => {
            if (res.status === 429 || res.ok) {
              window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              throw new Error(data.error || `Erro ${res.status} ao traduzir o currículo.`);
            }
            if (!data.translatedCV) {
              throw new Error('Resposta inválida ao traduzir o currículo.');
            }
            return data.translatedCV as CVData;
          });

      // Translate Cover Letter whenever present and not already genuinely in targetLang
      const shouldSkipLetterTranslation =
        !sourceHasLetter ||
        (targetLang === currentLang && sourceLetterLang === targetLang && actualLetterLang === targetLang);
      const letterPromise = shouldSkipLetterTranslation
        ? Promise.resolve(sourceEntry.letterBody)
        : fetchWithTimeout('/api/translate-letter', {
            text: sourceEntry.letterBody,
            targetLanguage: targetLang,
            adminPromptConfig: adminTranslateConfig
          }).then(async (res) => {
            if (res.status === 429 || res.ok) {
              window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              throw new Error(data.error || `Erro ${res.status} ao traduzir a carta.`);
            }
            return (data.translatedText as string) || sourceEntry.letterBody;
          });

      const [translatedCVRaw, translatedLetter] = await Promise.all([cvPromise, letterPromise]);

      // Ignore stale response if user switched to another language in the meantime
      if (reqId !== translationReqIdRef.current) return;

      const mergedCV: CVData = {
        ...sourceEntry.cv,
        ...translatedCVRaw,
        templateStyle: latestCv.templateStyle,
        accentColor: latestCv.accentColor,
        headerColor: latestCv.headerColor,
        barColor: latestCv.barColor,
        fontFamily: latestCv.fontFamily,
        sectionOrder: latestCv.sectionOrder,
        sectionVisibility: latestCv.sectionVisibility
      };

      translationCacheRef.current[targetLang] = {
        cv: mergedCV,
        letterBody: translatedLetter,
        verified: true
      };
      activeContentLangRef.current = targetLang;
      setContentLanguage(targetLang);
      latestStateRef.current = { cv: mergedCV, letterBody: translatedLetter };
      try {
        localStorage.setItem('curriculo_content_lang_v1', targetLang);
      } catch {
        // ignore
      }

      setCv(mergedCV);
      setLetterBodyState(translatedLetter);
      showSuccess(
        appUi.translatedTitle,
        `${appUi.translatedSubPrefix} ${langLabel}.`
      );
      if (user) {
        void dispatchUserNotification({
          user,
          eventType: 'translation',
          title: appUi.notifTranslateTitle,
          message: `${appUi.notifTranslateMsgPrefix} ${langLabel}.`,
          targetResource: `translation/${targetLang}`
        });
      }
    } catch (err: any) {
      if (reqId !== translationReqIdRef.current) return;
      console.error('Erro ao traduzir conteúdo:', err);
      logGenerationError({
        timestamp: new Date().toISOString(),
        userEmail: user?.email || cv.personalDetails.email || 'anonymous',
        operationType: 'translation_api',
        errorMessage: `[Translation:${targetLang}] ${err?.message || 'Erro de tradução'}`,
        modelUsed: adminTranslateConfig?.preferredModel || 'gemini-3.1-flash-lite',
        resolved: false
      });
      showError(
        appUi.translationErrorTitle,
        err?.message || appUi.translationErrorFallback
      );
    } finally {
      if (reqId === translationReqIdRef.current) {
        setIsTranslatingContent(false);
        setTranslatingTargetLang(null);
      }
    }
  }, [cv, hasActivePlan, isAuthenticated, letterBody, platformSettings.enableAiFeaturesGlobally, showError, showInfo, showSuccess, user, appUi, handleOpenPricingModal]);

  const handleExportWord = async () => {
    const requirePaidPlanForExport = platformSettings.requirePaidPlanForExport !== false;
    if (requirePaidPlanForExport && !isAuthenticated) {
      void recordAuditLog({
        action: 'cv_export_blocked_unauthorized',
        category: 'cv_export',
        severity: 'warning',
        status: 'blocked',
        targetResource: activeTab === 'cover' ? 'cover-letter/docx' : 'resumes/docx',
        details: 'Tentativa de exportação Word (.docx) bloqueada: utilizador não autenticado.',
        metadata: { format: 'docx', reason: 'unauthenticated' }
      });
      handleOpenAuth(appUi.authExportPrompt);
      return;
    }
    if (requirePaidPlanForExport && !hasActivePlan) {
      void recordAuditLog({
        actorUserId: user?.id,
        actorEmail: user?.email,
        actorRole: user?.role === 'admin' ? 'admin' : 'user',
        action: 'cv_export_blocked_unauthorized',
        category: 'cv_export',
        severity: 'warning',
        status: 'blocked',
        targetResource: activeTab === 'cover' ? 'cover-letter/docx' : 'resumes/docx',
        details: `Tentativa de exportação Word (.docx) bloqueada: plano '${user?.plan || 'free'}' sem permissão de exportação oficial.`,
        metadata: { format: 'docx', plan: user?.plan || 'free', reason: 'plan_required' }
      });
      handleOpenPricingModal(appUi.planExportPrompt);
      return;
    }
    try {
      setIsExportingWord(true);
      const sanitizedName = cv.personalDetails.name.trim().replace(/\s+/g, '_') || 'Curriculo_Estrategico';

      if (activeTab === 'cover') {
        const blob = await generateCoverLetterDocx(cv, letterBody, true, contentLanguage);
        triggerDownload(blob, `Carta_Apresentacao_${sanitizedName}.docx`);
        trackFrontendTelemetry({ type: 'word_exported' });
        void incrementCvGenerated(1, { eventType: 'word_exported' });
        void recordAuditLog({
          actorUserId: user?.id,
          actorEmail: user?.email,
          actorRole: user?.role === 'admin' ? 'admin' : 'user',
          action: 'cv_exported_docx',
          category: 'cv_export',
          severity: 'info',
          status: 'success',
          targetResource: 'cover-letter/docx',
          details: `Carta de apresentação exportada em Word (.docx) no idioma ${contentLanguage.toUpperCase()}.`,
          metadata: { format: 'docx', documentType: 'cover_letter', language: contentLanguage }
        });
        setWordNotificationMessage(appUi.wordToastLetter);
        showSuccess(
          appUi.exportLetterTitle,
          `${appUi.exportLetterSubPrefix} Carta_Apresentacao_${sanitizedName}.docx ${appUi.exportLetterSubSuffix}`
        );
        if (user) {
          void dispatchUserNotification({
            user,
            eventType: 'export',
            title: appUi.notifExportTitle,
            message: `${appUi.notifExportLetterMsgPrefix} Carta_Apresentacao_${sanitizedName}.docx (${contentLanguage.toUpperCase()}).`,
            targetResource: 'cover-letter/docx'
          });
        }
      } else {
        const templateInfo = getTemplateById(cv.templateStyle);
        const templateTag = templateInfo.shortName.replace(/[^a-zA-Z0-9]/g, '_');
        const blob = await generateWordDocument(cv, true, density, contentLanguage);
        triggerDownload(blob, `Curriculo_${sanitizedName}_${templateTag}.docx`);
        trackFrontendTelemetry({ type: 'word_exported', templateStyle: cv.templateStyle });
        void incrementCvGenerated(1, { eventType: 'word_exported', templateStyle: cv.templateStyle });
        void recordAuditLog({
          actorUserId: user?.id,
          actorEmail: user?.email,
          actorRole: user?.role === 'admin' ? 'admin' : 'user',
          action: 'cv_exported_docx',
          category: 'cv_export',
          severity: 'info',
          status: 'success',
          targetResource: `resumes/${cv.templateStyle}/docx`,
          details: `Currículo exportado em Word (.docx) — modelo ${templateInfo.shortName} (${contentLanguage.toUpperCase()}).`,
          metadata: { format: 'docx', templateStyle: cv.templateStyle, language: contentLanguage }
        });
        setWordNotificationMessage(`${appUi.wordToastCvPrefix} (${templateInfo.shortName}) ${appUi.wordToastCvSuffix}`);
        showSuccess(
          appUi.exportCvTitle,
          `${appUi.exportCvSubPrefix} ${templateInfo.shortName} ${appUi.exportCvSubSuffix}`
        );
        if (user) {
          void dispatchUserNotification({
            user,
            eventType: 'export',
            title: appUi.notifExportTitle,
            message: `${appUi.notifExportCvMsgPrefix} ${templateInfo.shortName} (${contentLanguage.toUpperCase()}) (.docx).`,
            targetResource: `resumes/${cv.templateStyle}/docx`
          });
        }
      }

      setWordSuccessNotification(true);
      setTimeout(() => setWordSuccessNotification(false), 4000);
    } catch (err: any) {
      console.error('Falha ao exportar documento Word:', err);
      logGenerationError({
        timestamp: new Date().toISOString(),
        userEmail: user?.email || cv.personalDetails.email || 'anonymous',
        operationType: 'docx_export',
        errorMessage: `[WordExport] ${err?.message || 'Erro desconhecido ao compilar .docx'}`,
        resolved: false
      });
      showError(appUi.exportErrorTitle, appUi.exportErrorDesc);
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportPdf = async () => {
    const requirePaidPlanForExport = platformSettings.requirePaidPlanForExport !== false;
    if (requirePaidPlanForExport && !isAuthenticated) {
      handleOpenAuth(appUi.authExportPrompt);
      return;
    }
    if (requirePaidPlanForExport && !hasActivePlan) {
      handleOpenPricingModal(appUi.planExportPrompt);
      return;
    }

    const sanitizedName = cv.personalDetails.name.trim().replace(/\s+/g, '_') || 'Curriculo_Estrategico';
    const templateInfo = getTemplateById(cv.templateStyle);
    const templateTag = templateInfo.shortName.replace(/[^a-zA-Z0-9]/g, '_');
    const pdfFilename =
      activeTab === 'cover'
        ? `Carta_Apresentacao_${sanitizedName}.pdf`
        : `Curriculo_${sanitizedName}_${templateTag}.pdf`;
    const selector = activeTab === 'cover' ? '.cover-a4-sheet' : '.cv-a4-sheet';

    try {
      setIsExportingWord(true);
      await exportElementToPdf(selector, pdfFilename);
      trackFrontendTelemetry({
        type: 'pdf_exported',
        templateStyle: activeTab === 'cover' ? 'cover_letter' : cv.templateStyle
      });
      void recordAuditLog({
        actorUserId: user?.id,
        actorEmail: user?.email,
        actorRole: user?.role === 'admin' ? 'admin' : 'user',
        action: 'cv_exported_pdf',
        category: 'cv_export',
        severity: 'info',
        status: 'success',
        targetResource: activeTab === 'cover' ? 'cover-letter/pdf' : `resumes/${cv.templateStyle}/pdf`,
        details: `Exportação PDF direta 1:1 (${pdfFilename}, ${contentLanguage.toUpperCase()}).`,
        metadata: { format: 'pdf', templateStyle: cv.templateStyle, language: contentLanguage }
      });
      showSuccess(
        activeTab === 'cover' ? appUi.exportLetterTitle : appUi.exportCvTitle,
        `${pdfFilename}`
      );
      if (user) {
        void dispatchUserNotification({
          user,
          eventType: 'export',
          title: appUi.notifExportTitle,
          message:
            activeTab === 'cover'
              ? `${appUi.notifExportLetterMsgPrefix} ${pdfFilename}`
              : `${appUi.notifExportCvMsgPrefix} ${templateInfo.shortName} (${contentLanguage.toUpperCase()}) (.pdf).`,
          targetResource: activeTab === 'cover' ? 'cover-letter/pdf' : `resumes/${cv.templateStyle}/pdf`
        });
      }
    } catch (err: any) {
      console.warn('Direct PDF capture fallback to window.print():', err);
      try {
        window.print();
      } catch {
        showError(appUi.exportErrorTitle, err?.message || appUi.exportErrorDesc);
      }
    } finally {
      setIsExportingWord(false);
    }
  };

  useEffect(() => {
    if (
      (activeTab === 'editor' || activeTab === 'raw') &&
      !selectedGoalId &&
      !hasPromptedGoalRef.current
    ) {
      hasPromptedGoalRef.current = true;
      setIsOnboardingGoalModalOpen(true);
    }
  }, [activeTab, selectedGoalId]);

  const handleSelectOnboardingGoal = useCallback(
    (preset: OnboardingGoalPreset) => {
      saveOnboardingGoal(preset.id);
      setSelectedGoalId(preset.id);
      setIsOnboardingGoalModalOpen(false);
      updateCvWithCache((prev) => ({
        ...prev,
        templateStyle: preset.templateStyle,
        accentColor: preset.accentColor,
        sectionOrder: preset.sectionOrder,
        personalDetails: {
          ...prev.personalDetails,
          showPhoto: preset.showPhoto
        }
      }));
      trackFrontendTelemetry({ type: 'template_selected', templateStyle: preset.templateStyle });
      if (
        preset.suggestedLanguage !== 'keep' &&
        preset.suggestedLanguage !== contentLanguage
      ) {
        if (isAuthenticated && hasActivePlan) {
          void handleSwitchLanguage(preset.suggestedLanguage);
        } else {
          setContentLanguage(preset.suggestedLanguage);
        }
      }
      const goalTitle = preset.labels[siteLanguage]?.title || preset.labels.en.title;
      showSuccess(goalTitle, `${preset.templateName}`);
    },
    [contentLanguage, handleSwitchLanguage, hasActivePlan, isAuthenticated, showSuccess, siteLanguage, updateCvWithCache]
  );

  const isShowcaseMode =
    activeTab === 'models-cv' ||
    activeTab === 'examples-cv' ||
    activeTab === 'models-cover' ||
    activeTab === 'examples-cover';
  const isStudioMode = activeTab !== 'home' && activeTab !== 'profile' && !isShowcaseMode;
  const isAdminViewer = isUserAdmin(user?.email, user?.role);
  const activePlanQuota = planQuotas.find((q) => q.planId === (user?.plan || 'free'));
  const canUseAiTailor = isAdminViewer || (activePlanQuota ? activePlanQuota.allowAiTailor : isPro);
  const canUseAtsRadar = isAdminViewer || (activePlanQuota ? activePlanQuota.allowAtsRadar : isPro);
  const canUseCoverLetter = isAdminViewer || (activePlanQuota ? activePlanQuota.allowCoverLetter : isPro);
  const canUseInterviewSim = isAdminViewer || (activePlanQuota ? activePlanQuota.allowInterviewSim : isExecutive);
  const canUseLinkedInOptimizer = isAdminViewer || isExecutive;
  const canUseCareerPilot = isAdminViewer || isCareerPilot;

  if (platformSettings.maintenanceMode && !isAdminViewer) {
    return (
      <div className="min-h-dvh bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
            <Wrench className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {appUi.maintenanceBadge}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {appUi.maintenanceTitle}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {platformSettings.maintenanceMessage || appUi.maintenanceDefaultMsg}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenAuth(appUi.maintenanceAdminPrompt, 'login')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg border border-slate-700 transition-colors"
            >
              {appUi.maintenanceAdminBtn}
            </button>
          </div>
        </div>
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => {
            setIsAuthModalOpen(false);
            setAuthModalPrompt(undefined);
          }}
          promptMessage={authModalPrompt}
          defaultMode="login"
        />
      </div>
    );
  }

  return (
    <div
      className={`${
        isStudioMode ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      } bg-slate-100 flex flex-col text-slate-900 selection:bg-slate-900 selection:text-white w-full max-w-full overflow-x-hidden`}
    >
      {/* Admin Maintenance Mode Active Alert */}
      {platformSettings.maintenanceMode && isAdminViewer && (
        <div className="no-print bg-amber-950 text-amber-100 px-4 py-1.5 text-xs flex items-center justify-between border-b border-amber-800 z-50">
          <div className="flex items-center gap-2">
            <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong>{appUi.adminMaintTitle}</strong> {appUi.adminMaintDesc}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsAdminDashboardOpen(true)}
            className="px-2.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-[11px]"
          >
            {appUi.adminMaintBtn}
          </button>
        </div>
      )}

      {/* Impersonation Active Banner */}
      {isImpersonating && (
        <div className="no-print bg-slate-900 text-amber-100 px-4 py-2 text-xs flex items-center justify-between border-b border-amber-500/40 z-50 shadow-md">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>{appUi.impersonateTitle}</strong> {appUi.impersonateAs}{' '}
              <span className="font-semibold text-white underline">{user?.name}</span> ({user?.email}).
            </span>
          </div>
          <button
            type="button"
            onClick={stopImpersonating}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-400 hover:bg-amber-300 rounded text-xs font-bold text-slate-950 transition-colors shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            {appUi.impersonateExitBtn}
          </button>
        </div>
      )}

      {/* Automatic Google One Tap Sign-In Prompt (Top-Right) */}
      <GoogleOneTapPrompt />

      {/* Broadcast System Banner (Admin Configurable) */}
      <SystemNotificationBanner
        onOpenPricing={() => handleOpenPricingModal()}
        onNavigateTab={(tab) => setActiveTab(tab as any)}
      />

      {/* Top Bar Navigation Contract with SaaS actions */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onExportWord={handleExportWord}
        onExportPdf={handleExportPdf}
        isExportingWord={isExportingWord}
        onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
        onOpenPricingModal={() => handleOpenPricingModal()}
        onNavigateToPricing={() => {
          if (isStudioMode) {
            handleOpenPricingModal();
            return;
          }
          setActiveTab('home');
          window.setTimeout(() => {
            const plansEl = document.getElementById('planos');
            if (plansEl) {
              plansEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              handleOpenPricingModal();
            }
          }, 80);
        }}
        onOpenMyResumesModal={() => setIsMyResumesModalOpen(true)}
        onOpenAdminDashboard={() => setIsAdminDashboardOpen(true)}
        onOpenTemplateAdvisor={() => setIsTemplateAdvisorOpen(true)}
        onOpenUserProfile={() => setIsUserProfileModalOpen(true)}
        onOpenNotificationPreferences={handleOpenNotificationPreferences}
        onOpenSupportChat={() => setIsSupportChatOpen(true)}
        supportChatUnreadCount={supportChatUnreadCount}
      />

      {/* Word Export Floating Toast Notification */}
      {wordSuccessNotification && (
        <div className="no-print fixed bottom-20 lg:bottom-6 right-3 left-3 sm:left-auto sm:right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-slate-800 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Check className="w-4 h-4" />
          </div>
          <div className="text-xs min-w-0">
            <p className="font-semibold">{wordNotificationMessage || appUi.wordToastDefault}</p>
            <p className="text-slate-300">{appUi.wordToastSub}</p>
          </div>
        </div>
      )}

      {/* View Mode Switching: Home Landing vs Public Showcase Gallery vs User Profile vs Studio Dual-Pane */}
      {activeTab === 'home' ? (
        <main className="flex-1 overflow-y-auto">
          <LandingHeroView
            onStartCreating={() =>
              handleUseShowcaseItem({
                targetTab: 'editor',
                label: appUi.resumeBuilderLabel
              })
            }
            onStartGuided={() => {
              handleSelectStudioMode('guided');
              handleUseShowcaseItem({
                targetTab: 'editor',
                label: appUi.resumeBuilderLabel
              });
            }}
            onStartSolo={() => {
              handleSelectStudioMode('solo');
              handleUseShowcaseItem({
                targetTab: 'editor',
                label: appUi.resumeBuilderLabel
              });
            }}
            onOpenPricing={() => handleOpenPricingModal()}
            onSelectPlanForCheckout={(plan, cycle) => handleOpenPricingModal(undefined, plan, cycle)}
            onSelectTemplate={(templateId) => {
              const info = getTemplateById(templateId as any);
              handleUseShowcaseItem({
                targetTab: 'editor',
                label: `${appUi.modelLabelPrefix} ${info.shortName}`,
                templateStyle: templateId as any,
                accentColor: info.accentColor
              });
            }}
            onOpenTemplateAdvisor={() => setIsTemplateAdvisorOpen(true)}
            onOpenShowcase={(mode) => setActiveTab(mode)}
            currentCV={cv}
            onNavigateTab={(tab) => setActiveTab(tab)}
            isAuthenticated={isAuthenticated}
            hasActivePlan={hasActivePlan}
            onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
            onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
          />
        </main>
      ) : isShowcaseMode ? (
        <main className="flex-1 overflow-y-auto bg-slate-50">
          <ShowcaseGalleryView
            mode={activeTab as ShowcaseMode}
            onChangeMode={(mode) => setActiveTab(mode)}
            onUseSelection={handleUseShowcaseItem}
            onOpenPricing={() => handleOpenPricingModal()}
          />
        </main>
      ) : activeTab === 'profile' ? (
        <main className="flex-1 overflow-y-auto bg-slate-50">
          <UserProfileView
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenPricing={() => setIsPricingModalOpen(true)}
            onLoadResume={(loadedCV) => {
              updateCvWithCache(loadedCV);
              setActiveTab('editor');
            }}
            currentCV={cv}
            onOpenAuth={() => handleOpenAuth()}
            initialSubTab={profileInitialSubTab}
          />
        </main>
      ) : (
        <>
          {/* Main Studio Dual-Pane Layout (Bounded cleanly via flex-1 min-h-0 so footers never clip) */}
          <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Left Side: Control Deck / Tool Tabs */}
            <section
              className={`w-full lg:w-[46%] xl:w-[42%] 2xl:w-[38%] flex-1 lg:flex-none min-h-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden no-print ${
                mobileViewMode === 'preview' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Ultra-Simple Studio Navigation Bar: 2 Core Modes (Editar CV + Aplicar a vagas) + Subtle Outras Ferramentas Menu */}
              <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label={studioNav.primaryGroupLabel}
                  className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg min-w-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'editor'}
                    onClick={() => {
                      setActiveTab('editor');
                      setStudioToolsMenuOpen(false);
                    }}
                    title={studioNav.tabs.editor.tooltip}
                    className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                      activeTab === 'editor'
                        ? 'bg-blue-600 text-white font-bold shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5 shrink-0" />
                    <span>{studioNav.tabs.editor.shortLabel.replace(/^\d+\.\s*/, '')}</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'jobs'}
                    onClick={() => {
                      setActiveTab('jobs');
                      setStudioToolsMenuOpen(false);
                    }}
                    title={studioNav.tabs.jobs.tooltip}
                    className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                      activeTab === 'jobs'
                        ? 'bg-blue-600 text-white font-bold shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {siteLanguage === 'pt'
                        ? 'Aplicar a vagas'
                        : siteLanguage === 'es'
                        ? 'Aplicar a vacantes'
                        : siteLanguage === 'fr'
                        ? 'Postuler'
                        : siteLanguage === 'de'
                        ? 'Bewerben'
                        : siteLanguage === 'it'
                        ? 'Candidati'
                        : 'Apply to jobs'}
                    </span>
                  </button>
                </div>

                {/* Subtle Secondary Dropdown for Extra Tools (never competing with Editar CV / Aplicar a vagas) */}
                <div ref={studioToolsMenuRef} className="relative shrink-0">
                  {(() => {
                    const isExtraToolActive = ['raw', 'cover', 'ai', 'ats', 'interview', 'linkedin', 'careerpilot'].includes(activeTab);
                    const activeToolLabel =
                      activeTab === 'raw'
                        ? studioNav.tabs.raw.shortLabel.replace(/^\d+\.\s*/, '')
                        : activeTab === 'cover'
                        ? studioNav.tabs.cover.shortLabel.replace(/^\d+\.\s*/, '')
                        : activeTab === 'ai'
                        ? studioNav.tabs.ai.label
                        : activeTab === 'ats'
                        ? studioNav.tabs.ats.label
                        : activeTab === 'interview'
                        ? studioNav.tabs.interview.label
                        : activeTab === 'linkedin'
                        ? linkedInCopy.menuLabel
                        : activeTab === 'careerpilot'
                        ? 'CareerPilot AI'
                        : studioNav.toolsGroupLabel;
                    const menuItems = [
                      {
                        id: 'raw' as const,
                        label: studioNav.tabs.raw.shortLabel.replace(/^\d+\.\s*/, ''),
                        desc: studioNav.tabs.raw.tooltip,
                        icon: <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      },
                      {
                        id: 'ai' as const,
                        label: studioNav.tabs.ai.label,
                        desc: studioNav.tabs.ai.tooltip,
                        icon: <Wand2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      },
                      {
                        id: 'ats' as const,
                        label: studioNav.tabs.ats.label,
                        desc: studioNav.tabs.ats.tooltip,
                        icon: <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      },
                      {
                        id: 'cover' as const,
                        label: studioNav.tabs.cover.shortLabel.replace(/^\d+\.\s*/, ''),
                        desc: studioNav.tabs.cover.tooltip,
                        icon: <Mail className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      },
                      {
                        id: 'interview' as const,
                        label: studioNav.tabs.interview.label,
                        desc: studioNav.tabs.interview.tooltip,
                        icon: <MessageSquare className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                      },
                      {
                        id: 'linkedin' as const,
                        label: linkedInCopy.menuLabel,
                        desc: linkedInCopy.menuTooltip,
                        icon: <Linkedin className="w-4 h-4 text-[#0A66C2] shrink-0" />
                      },
                      {
                        id: 'careerpilot' as const,
                        label: 'CareerPilot AI ($30)',
                        desc:
                          siteLanguage === 'pt'
                            ? 'Agente de candidaturas internacionais, mapeamento e revisão humana.'
                            : 'International job agent, form mapping & human approval gate.',
                        icon: <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      }
                    ];

                    return (
                      <>
                        <button
                          ref={studioToolsBtnRef}
                          type="button"
                          onClick={() => {
                            if (!studioToolsMenuOpen) updateStudioToolsPos();
                            setStudioToolsMenuOpen((prev) => !prev);
                          }}
                          aria-expanded={studioToolsMenuOpen}
                          aria-haspopup="menu"
                          className={`min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                            isExtraToolActive || studioToolsMenuOpen
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                          <span className="max-w-[130px] sm:max-w-[170px] truncate">{activeToolLabel}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                              studioToolsMenuOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {studioToolsMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-50 bg-slate-950/30 sm:bg-transparent backdrop-blur-[1px] sm:backdrop-blur-0"
                              onClick={() => setStudioToolsMenuOpen(false)}
                              aria-hidden="true"
                            />
                            <div
                              ref={studioToolsPopoverRef}
                              role="menu"
                              style={
                                studioToolsPos.isMobile
                                  ? undefined
                                  : {
                                      top: studioToolsPos.top,
                                      left: studioToolsPos.left,
                                      width: studioToolsPos.width,
                                      maxHeight: studioToolsPos.maxHeight
                                    }
                              }
                              className={
                                studioToolsPos.isMobile
                                  ? 'fixed inset-x-3 bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] max-h-[70dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-60 animate-in fade-in slide-in-from-bottom-2 duration-150'
                                  : 'fixed overflow-y-auto bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-60 animate-in fade-in slide-in-from-top-1 duration-150'
                              }
                            >
                              {studioToolsPos.isMobile && (
                                <div className="px-3.5 py-2 mb-1 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                    {studioNav.toolsGroupLabel}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setStudioToolsMenuOpen(false)}
                                    aria-label="Close"
                                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 touch-manipulation"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                              {menuItems.map((item) => {
                                const isCurrent = activeTab === item.id;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setActiveTab(item.id);
                                      setStudioToolsMenuOpen(false);
                                    }}
                                    className={`w-full min-h-[48px] sm:min-h-[44px] text-left px-3.5 sm:px-3 py-2.5 flex items-start gap-2.5 transition-colors touch-manipulation ${
                                      isCurrent
                                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    <span className="mt-0.5">{item.icon}</span>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold truncate">{item.label}</span>
                                        {isCurrent && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                                      </div>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 sm:line-clamp-1 mt-0.5">
                                        {item.desc}
                                      </p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Active Tab Panel View */}
              <div
                className={
                  activeTab === 'editor'
                    ? 'flex-1 flex flex-col min-h-0 overflow-hidden'
                    : 'p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto'
                }
              >
                {activeTab === 'raw' && (
                  !hasActivePlan ? (
                    <PlanGateGuard
                      requiredTier={isAuthenticated ? 'pro' : 'authenticated'}
                      featureTitle={studioText.gates.raw.title}
                      featureSubtitle={
                        isAuthenticated
                          ? studioText.gates.raw.subtitleAuth
                          : studioText.gates.raw.subtitleVisitor
                      }
                      featureBenefits={studioText.gates.raw.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : (
                    <RawInputGenerator
                      onCVGenerated={(newCV, meta) => {
                        updateCvWithCache(newCV);
                        void incrementCvGenerated(1, {
                          skipServerIncrement: meta?.source === 'ai',
                          eventType: 'resume_started',
                          templateStyle: newCV.templateStyle
                        });
                        setActiveTab('editor');
                      }}
                      currentJobDescription={jobDescription}
                      onUpdateJobDescription={setJobDescription}
                      onOpenPreview={() => {
                        setMobileViewMode('preview');
                      }}
                      guideMode={studioMode}
                      onGoToSoloEditor={() => {
                        handleSelectStudioMode('solo');
                        setActiveTab('editor');
                      }}
                    />
                  )
                )}

                {activeTab === 'editor' && (
                  !hasActivePlan ? (
                    <PlanGateGuard
                      requiredTier={isAuthenticated ? 'pro' : 'authenticated'}
                      featureTitle={studioText.gates.editor.title}
                      featureSubtitle={
                        isAuthenticated
                          ? studioText.gates.editor.subtitleAuth
                          : studioText.gates.editor.subtitleVisitor
                      }
                      featureBenefits={studioText.gates.editor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : (
                    <ContentEditor
                      cv={cv}
                      onChange={updateCvWithCache}
                      onOpenAiTailor={() => setActiveTab('ai')}
                      onOpenCoverLetter={() => setActiveTab('cover')}
                      onOpenJobs={() => {
                        setActiveTab('jobs');
                        setMobileViewMode('controls');
                      }}
                      onExportCv={handleExportWord}
                      onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
                      onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
                      density={density}
                      onDensityChange={setDensity}
                      guideMode={studioMode}
                      jobDescription={jobDescription}
                      selectedGoalId={selectedGoalId}
                      onOpenGoalModal={() => setIsOnboardingGoalModalOpen(true)}
                    />
                  )
                )}

                {activeTab === 'ats' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle={studioText.gates.atsVisitor.title}
                      featureSubtitle={studioText.gates.atsVisitor.subtitle}
                      featureBenefits={studioText.gates.atsVisitor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : !canUseAtsRadar ? (
                    <PlanGateGuard
                      requiredTier="pro"
                      featureTitle={studioText.gates.atsPro.title}
                      featureSubtitle={studioText.gates.atsPro.subtitle}
                      featureBenefits={studioText.gates.atsPro.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : (
                    <AtsRadarPanel
                      cv={cv}
                      onChange={updateCvWithCache}
                      jobDescription={jobDescription}
                      setJobDescription={setJobDescription}
                      onOpenAiTailor={() => setActiveTab('ai')}
                    />
                  )
                )}

                {activeTab === 'jobs' && (
                  <JobMatchesPanel
                    cv={cv}
                    onApplyJobToTailor={(desc, tab) => {
                      setJobDescription(desc);
                      setActiveTab(tab);
                    }}
                    onUpdateCV={updateCvWithCache}
                    onSetJobDescription={setJobDescription}
                    onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
                    onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
                    onJobsLoadedForSeo={(jobsList) => setSeoJobs(jobsList)}
                    guideMode={studioMode}
                    isAuthenticated={isAuthenticated}
                    hasActivePlan={hasActivePlan}
                    canUseCareerPilot={canUseCareerPilot}
                    onSendJobsToCareerPilot={(selectedJobs) => {
                      if (!user?.id) {
                        handleOpenAuth(undefined, 'login');
                        return;
                      }
                      const res = enqueueJobsForCareerPilot(user.id, selectedJobs);
                      setCareerPilotInitialView('queue');
                      setActiveTab('careerpilot');
                      showSuccess(
                        siteLanguage === 'pt' ? 'Vagas enviadas para a Fila' : 'Jobs added to Queue',
                        siteLanguage === 'pt'
                          ? `${res.added} nova(s) vaga(s) adicionada(s). Total na fila: ${res.total}.`
                          : `${res.added} new job(s) added. Total in queue: ${res.total}.`
                      );
                    }}
                  />
                )}

                {activeTab === 'ai' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle={studioText.gates.aiVisitor.title}
                      featureSubtitle={studioText.gates.aiVisitor.subtitle}
                      featureBenefits={studioText.gates.aiVisitor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : !canUseAiTailor ? (
                    <PlanGateGuard
                      requiredTier="pro"
                      featureTitle={studioText.gates.aiPro.title}
                      featureSubtitle={studioText.gates.aiPro.subtitle}
                      featureBenefits={studioText.gates.aiPro.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : (
                    <AiTailorPanel
                      cv={cv}
                      onChange={updateCvWithCache}
                      jobDescription={jobDescription}
                    />
                  )
                )}

                {activeTab === 'interview' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle={studioText.gates.interviewVisitor.title}
                      featureSubtitle={studioText.gates.interviewVisitor.subtitle}
                      featureBenefits={studioText.gates.interviewVisitor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  ) : !canUseInterviewSim ? (
                    <PlanGateGuard
                      requiredTier="executive"
                      featureTitle={studioText.gates.interviewExec.title}
                      featureSubtitle={studioText.gates.interviewExec.subtitle}
                      featureBenefits={studioText.gates.interviewExec.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  ) : (
                    <InterviewSimulator
                      currentCV={cv}
                      jobDescription={jobDescription}
                      onUpdateJobDescription={setJobDescription}
                      onOpenPricing={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  )
                )}

                {activeTab === 'linkedin' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle={linkedInCopy.gateVisitor.title}
                      featureSubtitle={linkedInCopy.gateVisitor.subtitle}
                      featureBenefits={linkedInCopy.gateVisitor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  ) : !canUseLinkedInOptimizer ? (
                    <PlanGateGuard
                      requiredTier="executive"
                      featureTitle={linkedInCopy.gateExec.title}
                      featureSubtitle={linkedInCopy.gateExec.subtitle}
                      featureBenefits={linkedInCopy.gateExec.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  ) : (
                    <LinkedInOptimizerPanel
                      cv={cv}
                      onUpdateCV={(updater) => updateCvWithCache(updater(cv))}
                      onOpenPricing={() => handleOpenPricingModal(undefined, 'executive')}
                    />
                  )
                )}

                {activeTab === 'careerpilot' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle="CareerPilot AI"
                      featureSubtitle={
                        siteLanguage === 'pt'
                          ? 'Inicie sessão e ative o plano CareerPilot AI ($30/mês) para analisar vagas internacionais, gerar respostas ancoradas no teu CV e mapear formulários com revisão humana obrigatória.'
                          : 'Sign in and activate the CareerPilot AI plan ($30/month) to analyze international roles, draft verified answers, and map portal forms with mandatory human approval.'
                      }
                      featureBenefits={
                        siteLanguage === 'pt'
                          ? [
                              'Análise de vagas com pontuação transparente 0–100 (6 critérios)',
                              'Redator de respostas STAR e cartas ancoradas no teu CV verificado',
                              'Mapeamento de formulários (Workday, Oracle, SuccessFactors, Greenhouse, Lever)',
                              'Revisão e aprovação humana obrigatória antes de submeter'
                            ]
                          : [
                              'Job analysis with transparent 0–100 breakdown (6 criteria)',
                              'STAR screening answers & cover letters anchored in your verified CV',
                              'Form mapping (Workday, Oracle, SuccessFactors, Greenhouse, Lever)',
                              'Mandatory human review & approval gate before submission'
                            ]
                      }
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'careerpilot')}
                    />
                  ) : !canUseCareerPilot ? (
                    <PlanGateGuard
                      requiredTier="careerpilot"
                      featureTitle="CareerPilot AI"
                      featureSubtitle={
                        siteLanguage === 'pt'
                          ? 'O agente CareerPilot AI está disponível exclusivamente no plano CareerPilot AI ($30/mês). Inclui tudo do Executivo VIP + 150 usos de IA/dia.'
                          : 'The CareerPilot AI agent is exclusive to the CareerPilot AI plan ($30/month). Includes everything in Executive VIP plus 150 AI uses/day.'
                      }
                      featureBenefits={
                        siteLanguage === 'pt'
                          ? [
                              'Análise inteligente de vagas por URL ou descrição (0–100)',
                              'Respostas STAR e cartas fiéis ao teu CV (sem inventar factos)',
                              'Mapeador de formulários para os principais portais globais',
                              'Painel com 13 estados, aprovação humana e zero palavras-passe guardadas'
                            ]
                          : [
                              'Intelligent job analysis via URL or description (0–100)',
                              'Truthful STAR answers & cover letters anchored to your CV',
                              'Form field mapper for major international ATS portals',
                              '13-status tracker, human approval gate & zero stored passwords'
                            ]
                      }
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={() => handleOpenPricingModal(undefined, 'careerpilot')}
                    />
                  ) : (
                    <CareerPilotAgentPanel
                      currentCV={cv}
                      savedResumes={savedResumes || []}
                      initialJobDescription={jobDescription}
                      initialView={careerPilotInitialView}
                    />
                  )
                )}

                {activeTab === 'cover' && (
                  !isAuthenticated ? (
                    <PlanGateGuard
                      requiredTier="authenticated"
                      featureTitle={studioText.gates.coverVisitor.title}
                      featureSubtitle={studioText.gates.coverVisitor.subtitle}
                      featureBenefits={studioText.gates.coverVisitor.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : !canUseCoverLetter ? (
                    <PlanGateGuard
                      requiredTier="pro"
                      featureTitle={studioText.gates.coverPro.title}
                      featureSubtitle={studioText.gates.coverPro.subtitle}
                      featureBenefits={studioText.gates.coverPro.benefits}
                      onOpenAuthModal={() => handleOpenAuth(undefined, 'login')}
                      onOpenPricingModal={(targetPlan) => handleOpenPricingModal(undefined, targetPlan || 'pro')}
                    />
                  ) : (
                    <CoverLetterPanel
                      cv={cv}
                      jobDescription={jobDescription}
                      letterBody={letterBody}
                      setLetterBody={updateLetterWithCache}
                      onExportWord={handleExportWord}
                      isExportingWord={isExportingWord}
                      onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
                      onSelectLanguage={handleSwitchLanguage}
                      isTranslatingContent={isTranslatingContent}
                      contentLanguage={contentLanguage}
                    />
                  )
                )}
              </div>
            </section>

            {/* Right Side: High-Fidelity A4 Document Canvas */}
            <section
              className={`cv-print-section flex-1 min-h-0 flex flex-col h-full overflow-hidden bg-slate-200/70 ${
                mobileViewMode === 'controls' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {!hasActivePlan && (
                <div className="no-print bg-amber-50 border-b border-amber-200/80 text-amber-950 px-3 sm:px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="font-medium text-amber-900">
                      {!isAuthenticated
                        ? siteText.app.previewGuestNotice
                        : siteText.app.previewFreeNotice}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => (!isAuthenticated ? handleOpenAuth(appUi.authCreateSavePrompt) : setIsPricingModalOpen(true))}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold transition-colors ml-auto shadow-2xs whitespace-nowrap shrink-0"
                  >
                    {!isAuthenticated ? siteText.app.createAccountBtn : siteText.app.activateProBtn}
                  </button>
                </div>
              )}
              {activeTab === 'cover' ? (
                <CoverLetterDocumentView
                  cv={cv}
                  letterBody={letterBody}
                  onExportWord={handleExportWord}
                  isExportingWord={isExportingWord}
                  onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
                  onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
                  onSelectLanguage={handleSwitchLanguage}
                  isTranslatingContent={isTranslatingContent}
                  translatingTargetLang={translatingTargetLang}
                  contentLanguage={contentLanguage}
                />
              ) : (
                <CVDocumentView
                  cv={cv}
                  onChange={updateCvWithCache}
                  onExportWord={handleExportWord}
                  isExportingWord={isExportingWord}
                  onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
                  onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
                  density={density}
                  onDensityChange={setDensity}
                  onSelectLanguage={handleSwitchLanguage}
                  isTranslatingContent={isTranslatingContent}
                  translatingTargetLang={translatingTargetLang}
                  contentLanguage={contentLanguage}
                />
              )}
            </section>
          </main>

          {/* Mobile Bottom Thumb Navigation (4 Clear Core Actions + Single Export Sheet) */}
          <nav className="no-print lg:hidden shrink-0 relative z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => {
                setMobileExportOpen(false);
                if (mobileViewMode === 'preview' && activeTab === 'jobs') {
                  setMobileViewMode('controls');
                } else {
                  setActiveTab('editor');
                  setMobileViewMode('controls');
                }
              }}
              className={`flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-1.5 rounded-lg text-[11px] font-semibold transition-colors relative touch-manipulation ${
                activeTab !== 'jobs' && mobileViewMode === 'controls'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <div className="relative">
                <Edit3 className="w-4 h-4" />
                {!hasActivePlan && (
                  <Lock className="w-2.5 h-2.5 text-amber-600 absolute -top-1 -right-2" />
                )}
              </div>
              <span className="truncate w-full text-center">{studioNav.tabs.editor.shortLabel.replace(/^\d+\.\s*/, '')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileExportOpen(false);
                setActiveTab('jobs');
                setMobileViewMode('controls');
              }}
              className={`flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-1.5 rounded-lg text-[11px] font-semibold transition-colors touch-manipulation ${
                activeTab === 'jobs' && mobileViewMode === 'controls'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span className="truncate w-full text-center">
                {siteLanguage === 'pt'
                  ? 'Vagas'
                  : siteLanguage === 'es'
                  ? 'Vacantes'
                  : siteLanguage === 'fr'
                  ? 'Offres'
                  : siteLanguage === 'de'
                  ? 'Stellen'
                  : siteLanguage === 'it'
                  ? 'Offerte'
                  : siteLanguage === 'zh'
                  ? '职位'
                  : 'Jobs'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileExportOpen(false);
                setMobileViewMode('preview');
              }}
              className={`flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-1.5 rounded-lg text-[11px] font-semibold transition-colors touch-manipulation ${
                mobileViewMode === 'preview'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span className="truncate w-full text-center">{siteText.app.bottomViewA4}</span>
            </button>

            <div className="flex-1 min-w-0 relative">
              <button
                type="button"
                onClick={() => setMobileExportOpen((prev) => !prev)}
                disabled={isExportingWord}
                className={`w-full min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-lg text-[11px] font-bold transition-colors shadow-xs touch-manipulation ${
                  !hasActivePlan
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {!hasActivePlan ? (
                  <Lock className="w-4 h-4 text-slate-950 shrink-0" />
                ) : (
                  <Download className="w-4 h-4 text-white shrink-0" />
                )}
                <span className="truncate w-full text-center">
                  {isExportingWord
                    ? studioText.docToolbar.generating
                    : siteLanguage === 'pt'
                    ? 'Exportar CV'
                    : siteLanguage === 'es'
                    ? 'Exportar Currículum'
                    : siteLanguage === 'fr'
                    ? 'Exporter CV'
                    : siteLanguage === 'de'
                    ? 'Lebenslauf Export'
                    : siteLanguage === 'it'
                    ? 'Esporta Curriculum'
                    : siteLanguage === 'zh'
                    ? '导出简历'
                    : 'Export Resume'}
                </span>
              </button>

              {mobileExportOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-slate-950/20"
                    onClick={() => setMobileExportOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 bottom-14 w-52 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileExportOpen(false);
                        void handleExportPdf();
                      }}
                      className="w-full min-h-[44px] text-left px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 touch-manipulation"
                    >
                      <Printer className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>PDF (.pdf)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileExportOpen(false);
                        void handleExportWord();
                      }}
                      className="w-full min-h-[44px] text-left px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 touch-manipulation"
                    >
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Word (.docx)</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </nav>
        </>
      )}

      {/* SaaS Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthModalPrompt(undefined);
          if (!isAuthenticated) {
            setPendingModelTarget(null);
            setPendingCheckout(null);
            trackSessionStage('auth_abandoned');
          }
        }}
        promptMessage={authModalPrompt}
        defaultMode={authDefaultMode}
      />

      {/* SaaS Pricing & Subscription Upgrade Modal */}
      <PricingModal
        isOpen={isPricingModalOpen}
        onClose={() => {
          setIsPricingModalOpen(false);
          setPricingPromptMessage(undefined);
          setPricingInitialPlan(undefined);
          setPricingInitialCycle(undefined);
          if (!hasActivePlan) {
            setPendingModelTarget(null);
            trackSessionStage('pricing_abandoned');
          }
        }}
        promptMessage={pricingPromptMessage}
        initialPlan={pricingInitialPlan}
        initialCycle={pricingInitialCycle}
        onRequireAuth={(msg, mode, checkoutSelection) => {
          setPendingCheckout(checkoutSelection);
          setIsPricingModalOpen(false);
          handleOpenAuth(msg, mode);
        }}
        onOpenSupport={(prefillDraft) => {
          setIsPricingModalOpen(false);
          if (prefillDraft) setSupportChatPrefillDraft(prefillDraft);
          setIsSupportChatOpen(true);
        }}
      />

      {/* Dedicated User Profile & Subscription Account Area Modal */}
      <UserProfileModal
        isOpen={isUserProfileModalOpen}
        onClose={() => setIsUserProfileModalOpen(false)}
        onOpenPricing={() => handleOpenPricingModal()}
        onOpenMyResumes={() => setIsMyResumesModalOpen(true)}
        onOpenNotificationPreferences={handleOpenNotificationPreferences}
      />

      {/* My Saved Resumes Library Modal */}
      <MyResumesModal
        isOpen={isMyResumesModalOpen}
        onClose={() => setIsMyResumesModalOpen(false)}
        currentCV={cv}
        onLoadResume={(loadedCV) => updateCvWithCache(loadedCV)}
        onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
        onOpenAuthModal={(msg) => {
          setIsMyResumesModalOpen(false);
          handleOpenAuth(msg);
        }}
      />

      {/* SaaS Admin Backend Portal & Database Management */}
      <SaaSAdminDashboard
        isOpen={isAdminDashboardOpen}
        onClose={() => setIsAdminDashboardOpen(false)}
      />

      {/* Global Template Advisor & Strategic Guide Modal */}
      <TemplateAdvisorModal
        isOpen={isTemplateAdvisorOpen}
        onClose={() => setIsTemplateAdvisorOpen(false)}
        currentTemplateId={cv.templateStyle}
        onSelectTemplate={(newStyle) => updateCvWithCache((prev) => ({ ...prev, templateStyle: newStyle }))}
        cv={cv}
        onUpdateCV={updateCvWithCache}
        onOpenAuthModal={(prompt) => handleOpenAuth(prompt)}
        onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
      />

      {/* Direct Support Chat Modal (Visitors & Registered Users -> Admins & support@resumespec.com) */}
      <SupportChatModal
        isOpen={isSupportChatOpen}
        onClose={() => setIsSupportChatOpen(false)}
        onUnreadCountChange={setSupportChatUnreadCount}
        prefillDraft={supportChatPrefillDraft}
        onConsumedPrefill={() => setSupportChatPrefillDraft(null)}
      />

      {/* Always-Visible Floating Visitor & User Support Chat Launcher (bottom-left, avoids CVAssistantChat on right) */}
      {!isSupportChatOpen &&
        !isAdminDashboardOpen &&
        !isAuthModalOpen &&
        !isPricingModalOpen &&
        !mobileExportOpen && (
          <button
            type="button"
            onClick={() => setIsSupportChatOpen(true)}
            aria-label={
              siteLanguage === 'pt'
                ? 'Abrir chat de suporte com a equipa'
                : siteLanguage === 'es'
                ? 'Abrir chat de soporte con el equipo'
                : siteLanguage === 'fr'
                ? 'Ouvrir le chat support'
                : siteLanguage === 'de'
                ? 'Support-Chat öffnen'
                : siteLanguage === 'it'
                ? 'Apri chat di supporto'
                : siteLanguage === 'zh'
                ? '打开在线客服咨询'
                : 'Open live support chat'
            }
            title={
              siteLanguage === 'pt'
                ? 'Dúvidas? Fale connosco (Admins & support@resumespec.com)'
                : siteLanguage === 'zh'
                ? '有疑问？联系在线客服 (support@resumespec.com)'
                : 'Questions? Chat with our team (support@resumespec.com)'
            }
            className={`no-print fixed left-3 sm:left-5 ${
              isStudioMode ? 'bottom-[84px] lg:bottom-5' : 'bottom-4 lg:bottom-5'
            } z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-lg border border-slate-700/80 dark:border-emerald-400/40 text-xs font-bold transition-all active:scale-95 touch-manipulation`}
          >
            <span className="relative flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-emerald-400 dark:text-white shrink-0" />
              {supportChatUnreadCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-extrabold tabular-nums flex items-center justify-center ring-2 ring-slate-900">
                  {supportChatUnreadCount > 9 ? '9+' : supportChatUnreadCount}
                </span>
              )}
            </span>
            <span className="hidden sm:inline">
              {siteLanguage === 'pt'
                ? 'Suporte'
                : siteLanguage === 'es'
                ? 'Soporte'
                : siteLanguage === 'fr'
                ? 'Support'
                : siteLanguage === 'de'
                ? 'Support'
                : siteLanguage === 'it'
                ? 'Supporto'
                : siteLanguage === 'zh'
                ? '在线客服'
                : 'Support'}
            </span>
          </button>
        )}

      {/* Optional Floating Side Gemini CV Assistant inside the CV Studio */}
      {isStudioMode && (
        <CVAssistantChat
          cv={cv}
          onUpdateCV={updateCvWithCache}
          jobDescription={jobDescription}
          onUpdateJobDescription={setJobDescription}
          contentLanguage={contentLanguage}
          onOpenPricingModal={(msg) => handleOpenPricingModal(msg)}
          onOpenAuthModal={(msg) => handleOpenAuth(msg)}
          hideLauncher={
            isSupportChatOpen ||
            isAdminDashboardOpen ||
            isAuthModalOpen ||
            isPricingModalOpen ||
            mobileExportOpen
          }
        />
      )}

      {/* Goal-Based Onboarding Modal ("Escolha seu objetivo") */}
      <OnboardingGoalModal
        isOpen={isOnboardingGoalModalOpen}
        selectedGoalId={selectedGoalId}
        onSelectGoal={handleSelectOnboardingGoal}
        onClose={() => setIsOnboardingGoalModalOpen(false)}
      />
    </div>
  );
}
