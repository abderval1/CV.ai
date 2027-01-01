import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { CVData } from '../types/cv';
import { useLanguage, SiteLanguageCode } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authorizedFetch } from '../utils/authHeaders';
import { TOOLS_UI_TRANSLATIONS, ToolsUiDictionary, getIntlLocale } from '../i18n/toolsUiTranslations';
import { APPLICATION_TRACKER_COPY } from '../i18n/applicationTrackerCopy';
import { LightbulbStepBadge, StudioCreationMode } from './StudioGuideSystem';
import { JobApplicationTracker } from './JobApplicationTracker';
import type { JobApplication, ApplicationStatus } from '../types/applicationTracker';
import {
  createApplicationId,
  deleteRemoteApplication,
  loadLocalApplications,
  normalizeJobApplication,
  patchRemoteApplication,
  saveLocalApplications,
  subscribeToUserApplications,
  upsertRemoteApplication
} from '../services/applicationTrackerService';
import type { SeoJobPostingItem } from '../utils/seoManager';
import {
  WORLD_COUNTRIES,
  resolveCountryEntry,
  getCountryDisplayName
} from '../data/worldLocations';
import {
  JOB_SECTOR_ORDER,
  JOB_SECTOR_LABELS,
  JobSectorFilterId,
  getJobSectorLabel
} from '../data/jobSectors';
import {
  Briefcase,
  ExternalLink,
  RefreshCw,
  Search,
  Target,
  AlertCircle,
  Loader2,
  Globe,
  SlidersHorizontal,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Lightbulb,
  Check,
  ArrowRight,
  Wand2,
  Link2,
  Sparkles,
  CheckCircle2,
  Lock,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  Square,
  Send
} from 'lucide-react';

export interface MatchedRadarJob {
  id: string;
  title: string;
  company: string;
  companyLogo?: string | null;
  workplace: 'remote' | 'hybrid' | 'onsite' | string;
  locations: string[];
  allowedCountries: string[];
  category?: string | null;
  sector?: string | null;
  seniority?: string | null;
  employmentType?: string | null;
  salary?:
    | string
    | number
    | { min?: number | null; max?: number | null; currency?: string | null; period?: string | null }
    | null;
  skills: string[];
  tags: string[];
  descriptionSnippet?: string;
  sourcePortal?: string;
  sourceName: string;
  postedAt?: string | null;
  applyUrl: string;
  radarUrl: string;
  matchScore: number;
  isAdaptedToProfile?: boolean;
  locationCompat?: string;
  jobLanguage?: string;
  languageNote?: string | null;
  locationNote?: string | null;
  matchedKeywords: string[];
  fitReason: string;
}

interface ExternalPortalLink {
  id: string;
  name: string;
  url: string;
  liveCount?: number | null;
}

interface JobMatchResponse {
  sourceUrl: string;
  totalPlatformJobs: number;
  scannedPoolCount: number;
  compatibleCount: number;
  adaptedCount?: number;
  viewAllJobs?: boolean;
  page?: number;
  pageSize?: number;
  radarBatch?: number;
  hasMore?: boolean;
  needsNextRadarBatch?: boolean;
  totalCompatibleAllSources?: number;
  sourceCounts?: Record<string, number>;
  sectorCounts?: Record<string, number>;
  radarCatalogCount?: number;
  radarKnownTotal?: number;
  isWarmingUpCatalog?: boolean;
  matchedJobs: MatchedRadarJob[];
  externalPortals?: ExternalPortalLink[];
  profileQueriesUsed: string[];
  syncedAt: string;
}

export interface JobPreferences {
  countries: string[];
  provinces: string[];
  targetRoles: string[];
  contractTypes: string[];
}

interface JobMatchesPanelProps {
  cv: CVData;
  onApplyJobToTailor: (jobDescriptionText: string, targetTab: 'ats' | 'ai') => void;
  onUpdateCV?: (updatedCV: CVData) => void;
  onSetJobDescription?: (desc: string) => void;
  onOpenAuthModal?: (prompt?: string) => void;
  onOpenPricingModal?: (prompt?: string) => void;
  guideMode?: StudioCreationMode;
  isAuthenticated?: boolean;
  hasActivePlan?: boolean;
  canUseCareerPilot?: boolean;
  onSendJobsToCareerPilot?: (
    jobs: Array<{
      id: string;
      title: string;
      company: string;
      url: string;
      location?: string;
      description?: string;
      sourceName?: string;
    }>
  ) => void;
  onJobsLoadedForSeo?: (jobs: SeoJobPostingItem[]) => void;
}

interface UrlJobAnalysisResult {
  jobTitle: string;
  company: string;
  location: string;
  compatibilityScore: number;
  matchingKeywords: string[];
  missingKeywords: string[];
  suggestions: string[];
  cleanedJobDescription: string;
  adaptedCV?: {
    summary?: string;
    competencies?: Array<{ category: string; description: string }>;
    experiences?: Array<{ index: number; highlights: string[] }>;
  } | null;
}

interface AppliedJobRecord {
  id: string;
  title: string;
  company: string;
  sourceName: string;
  applyUrl: string;
  appliedAt: string;
  matchScore: number;
}

const PREFS_STORAGE_KEY = 'cv_job_preferences_v1';
const APPLIED_JOBS_STORAGE_KEY = 'cv_applied_jobs_v1';

const APPLY_FLOW_COPY: Record<
  SiteLanguageCode,
  {
    guide1: string;
    guide2: string;
    guide3: string;
    tabMatches: string;
    tabApplied: string;
    applyNowBtn: string;
    appliedBadge: string;
    openPortalBtn: string;
    removeAppliedBtn: string;
    emptyAppliedTitle: string;
    emptyAppliedDesc: string;
    modalTitle: string;
    step1Heading: string;
    step1Desc: string;
    tailorWithAiBtn: string;
    useCurrentCvBtn: string;
    step2Heading: string;
    step2Desc: string;
    openOfficialLinkBtn: string;
    markAppliedBtn: string;
    alreadyAppliedBtn: string;
    backToStep1Btn: string;
    appliedOnLabel: string;
    closeBtn: string;
    authRequiredPrompt: string;
    paidPlanRequiredPrompt: string;
  }
> = {
  pt: {
    guide1: 'Filtre ou pesquise pelo cargo desejado',
    guide2: 'Clique em "Candidatar-se Agora"',
    guide3: 'Adapte o CV ou envie no portal oficial',
    tabMatches: 'Vagas Compatíveis',
    tabApplied: 'Minhas Candidaturas',
    applyNowBtn: 'Candidatar-se Agora',
    appliedBadge: 'Candidatado',
    openPortalBtn: 'Abrir Vaga',
    removeAppliedBtn: 'Remover',
    emptyAppliedTitle: 'Ainda não registou candidaturas',
    emptyAppliedDesc: 'Ao clicar em "Candidatar-se Agora" numa vaga e enviar no portal, clique em "Marcar como Candidatado" para acompanhar tudo aqui.',
    modalTitle: 'Assistente de Candidatura Rápida',
    step1Heading: 'Preparar o seu CV para esta vaga',
    step1Desc: 'Quer adaptar o seu currículo com IA às palavras-chave desta vaga ou avançar diretamente com o seu CV atual?',
    tailorWithAiBtn: 'Adaptar CV com IA (Recomendado)',
    useCurrentCvBtn: 'Avançar com CV Atual',
    step2Heading: 'Enviar candidatura no portal oficial',
    step2Desc: '1) Abra a vaga no site da empresa/portal para enviar o seu CV. 2) Depois confirme abaixo para guardar no seu histórico.',
    openOfficialLinkBtn: 'Abrir Vaga no Portal',
    markAppliedBtn: 'Marcar como Candidatado',
    alreadyAppliedBtn: 'Guardado em Minhas Candidaturas',
    backToStep1Btn: 'Voltar ao Passo 1',
    appliedOnLabel: 'Candidatura registada em',
    closeBtn: 'Fechar',
    authRequiredPrompt: 'Registe-se e ative um plano pago para aceder ao link oficial desta vaga e criar um currículo adaptado com IA para triplicar as suas chances de entrevista!',
    paidPlanRequiredPrompt: 'Ative um plano pago (Pro ou Executivo) para desbloquear o link oficial desta vaga e adaptar o seu Resume com IA.'
  },
  en: {
    guide1: 'Filter or search your target role',
    guide2: 'Click "Apply Now" on a match',
    guide3: 'Tailor Resume or submit on official portal',
    tabMatches: 'Matched Jobs',
    tabApplied: 'My Applications',
    applyNowBtn: 'Apply Now',
    appliedBadge: 'Applied',
    openPortalBtn: 'Open Role',
    removeAppliedBtn: 'Remove',
    emptyAppliedTitle: 'No applications tracked yet',
    emptyAppliedDesc: 'Click "Apply Now" on any matching job, submit on the company portal, and mark it as Applied to track your progress here.',
    modalTitle: 'Quick Apply Assistant',
    step1Heading: 'Prepare your resume for this role',
    step1Desc: 'Would you like to tailor your resume keywords with AI for this opening or proceed with your current resume?',
    tailorWithAiBtn: 'Tailor Resume with AI (Recommended)',
    useCurrentCvBtn: 'Use Current Resume & Continue',
    step2Heading: 'Submit on the official job portal',
    step2Desc: '1) Open the official listing below to submit your resume. 2) Mark it as Applied to keep your history organized.',
    openOfficialLinkBtn: 'Open Official Job Posting',
    markAppliedBtn: 'Mark as Applied',
    alreadyAppliedBtn: 'Saved in My Applications',
    backToStep1Btn: 'Back to Step 1',
    appliedOnLabel: 'Applied on',
    closeBtn: 'Close',
    authRequiredPrompt: 'Register and activate a paid plan to access the official job link and create an AI-tailored resume to maximize your interview chances!',
    paidPlanRequiredPrompt: 'Activate a paid plan (Pro or Executive) to unlock official job links and tailor your resume with AI.'
  },
  es: {
    guide1: 'Filtra o busca tu puesto ideal',
    guide2: 'Haz clic en "Postular Ahora"',
    guide3: 'Adapta tu currículum o envía en el portal',
    tabMatches: 'Vacantes Compatibles',
    tabApplied: 'Mis Postulaciones',
    applyNowBtn: 'Postular Ahora',
    appliedBadge: 'Postulado',
    openPortalBtn: 'Abrir Vacante',
    removeAppliedBtn: 'Quitar',
    emptyAppliedTitle: 'Aún no registraste postulaciones',
    emptyAppliedDesc: 'Haz clic en "Postular Ahora" en cualquier vacante, envía en el portal oficial y márcala como Postulada aquí.',
    modalTitle: 'Asistente de Postulación Rápida',
    step1Heading: 'Prepara tu currículum para esta vacante',
    step1Desc: '¿Deseas adaptar tu currículum con IA a los requisitos de esta oferta o continuar con tu currículum actual?',
    tailorWithAiBtn: 'Adaptar Currículum con IA (Recomendado)',
    useCurrentCvBtn: 'Continuar con Currículum Actual',
    step2Heading: 'Enviar postulación en el portal oficial',
    step2Desc: '1) Abre el enlace oficial abajo para enviar tu currículum. 2) Márcalo como Postulado para llevar el seguimiento.',
    openOfficialLinkBtn: 'Abrir Oferta en Portal Oficial',
    markAppliedBtn: 'Marcar como Postulado',
    alreadyAppliedBtn: 'Guardado en Mis Postulaciones',
    backToStep1Btn: 'Volver al Paso 1',
    appliedOnLabel: 'Postulado el',
    closeBtn: 'Cerrar',
    authRequiredPrompt: '¡Regístrate y activa un plan de pago para acceder al enlace oficial de la vacante y crear un currículo adaptado con IA!',
    paidPlanRequiredPrompt: 'Activa un plan de pago (Pro o Ejecutivo) para desbloquear los enlaces oficiales de las vacantes y adaptar tu currículum con IA.'
  },
  fr: {
    guide1: 'Filtrez ou recherchez votre poste',
    guide2: 'Cliquez sur « Postuler »',
    guide3: 'Adaptez le CV ou envoyez sur le portail',
    tabMatches: 'Offres Compatibles',
    tabApplied: 'Mes Candidatures',
    applyNowBtn: 'Postuler',
    appliedBadge: 'Postulé',
    openPortalBtn: 'Ouvrir l’offre',
    removeAppliedBtn: 'Retirer',
    emptyAppliedTitle: 'Aucune candidature enregistrée',
    emptyAppliedDesc: 'Cliquez sur « Postuler » sur une offre, soumettez votre dossier sur le site officiel puis marquez-la ici.',
    modalTitle: 'Assistant de Candidature Rapide',
    step1Heading: 'Préparer votre CV pour cette offre',
    step1Desc: 'Souhaitez-vous adapter votre CV avec l’IA aux mots-clés de cette offre ou continuer avec votre CV actuel ?',
    tailorWithAiBtn: 'Adapter le CV avec IA (Recommandé)',
    useCurrentCvBtn: 'Continuer avec le CV actuel',
    step2Heading: 'Envoyer sur le portail officiel',
    step2Desc: '1) Ouvrez l’offre officielle ci-dessous. 2) Confirmez ensuite pour suivre cette candidature.',
    openOfficialLinkBtn: 'Ouvrir l’offre officielle',
    markAppliedBtn: 'Marquer comme Postulé',
    alreadyAppliedBtn: 'Enregistré dans Mes Candidatures',
    backToStep1Btn: 'Retour à l’étape 1',
    appliedOnLabel: 'Postulé le',
    closeBtn: 'Fermer',
    authRequiredPrompt: 'Inscrivez-vous et activez une offre payante pour accéder au lien officiel de l’offre et créer un CV adapté par l’IA !',
    paidPlanRequiredPrompt: 'Activez une offre payante (Pro ou Executive) pour débloquer les liens officiels des offres et adapter votre CV avec l’IA.'
  },
  de: {
    guide1: 'Nach Wunschposition filtern',
    guide2: 'Auf „Jetzt Bewerben“ klicken',
    guide3: 'Lebenslauf anpassen & im Portal absenden',
    tabMatches: 'Passende Stellen',
    tabApplied: 'Meine Bewerbungen',
    applyNowBtn: 'Jetzt Bewerben',
    appliedBadge: 'Beworben',
    openPortalBtn: 'Stelle öffnen',
    removeAppliedBtn: 'Entfernen',
    emptyAppliedTitle: 'Noch keine Bewerbungen erfasst',
    emptyAppliedDesc: 'Klicken Sie bei einer Stelle auf „Jetzt Bewerben“, senden Sie Ihren Lebenslauf ab und speichern Sie den Status hier.',
    modalTitle: 'Schnell-Bewerbungsassistent',
    step1Heading: 'Lebenslauf vorbereiten',
    step1Desc: 'Möchten Sie Ihren Lebenslauf per KI auf diese Stelle zuschneiden oder direkt mit dem aktuellen Lebenslauf fortfahren?',
    tailorWithAiBtn: 'Lebenslauf mit KI anpassen (Empfohlen)',
    useCurrentCvBtn: 'Aktuellen Lebenslauf verwenden',
    step2Heading: 'Im offiziellen Portal bewerben',
    step2Desc: '1) Öffnen Sie die offizielle Stellenanzeige unten. 2) Markieren Sie die Stelle als beworben.',
    openOfficialLinkBtn: 'Offizielle Anzeige öffnen',
    markAppliedBtn: 'Als Beworben markieren',
    alreadyAppliedBtn: 'In Bewerbungen gespeichert',
    backToStep1Btn: 'Zurück zu Schritt 1',
    appliedOnLabel: 'Beworben am',
    closeBtn: 'Schließen',
    authRequiredPrompt: 'Registrieren Sie sich und aktivieren Sie einen kostenpflichtigen Tarif, um den offiziellen Stellenlink freizuschalten!',
    paidPlanRequiredPrompt: 'Aktivieren Sie einen kostenpflichtigen Tarif (Pro oder Executive), um offizielle Stellenlinks freizuschalten.'
  },
  it: {
    guide1: 'Filtra o cerca il ruolo target',
    guide2: 'Clicca su "Candidati Ora"',
    guide3: 'Adatta il curriculum o invia sul portale',
    tabMatches: 'Offerte Compatibili',
    tabApplied: 'Le Mie Candidature',
    applyNowBtn: 'Candidati Ora',
    appliedBadge: 'Candidato',
    openPortalBtn: 'Apri Offerta',
    removeAppliedBtn: 'Rimuovi',
    emptyAppliedTitle: 'Nessuna candidatura salvata',
    emptyAppliedDesc: 'Clicca su "Candidati Ora" su un’offerta, invia la candidatura sul portale ufficiale e salvala qui.',
    modalTitle: 'Assistente Candidatura Rapida',
    step1Heading: 'Prepara il tuo curriculum per questa offerta',
    step1Desc: 'Vuoi adattare il curriculum con l’IA per questa posizione o procedere con il tuo curriculum attuale?',
    tailorWithAiBtn: 'Adatta Curriculum con IA (Consigliato)',
    useCurrentCvBtn: 'Usa Curriculum Attuale e Continua',
    step2Heading: 'Invia sul portale ufficiale',
    step2Desc: '1) Apri l’annuncio ufficiale qui sotto. 2) Conferma per salvare la candidatura nello storico.',
    openOfficialLinkBtn: 'Apri Annuncio Ufficiale',
    markAppliedBtn: 'Segna come Candidato',
    alreadyAppliedBtn: 'Salvato in Candidature',
    backToStep1Btn: 'Torna al Passo 1',
    appliedOnLabel: 'Candidatura del',
    closeBtn: 'Chiudi',
    authRequiredPrompt: 'Registrati e attiva un piano a pagamento per accedere al link ufficiale dell’offerta e creare un curriculum adattato con l’IA!',
    paidPlanRequiredPrompt: 'Attiva un piano a pagamento (Pro o Executive) per sbloccare i link ufficiali delle offerte e adattare il tuo curriculum.'
  },
  zh: {
    guide1: '筛选或搜索您的目标职位',
    guide2: '点击心仪职位的“立即申请”',
    guide3: 'AI 定制简历或在官方门户投递',
    tabMatches: '匹配职位',
    tabApplied: '我的申请记录',
    applyNowBtn: '立即申请',
    appliedBadge: '已投递',
    openPortalBtn: '打开职位',
    removeAppliedBtn: '移除',
    emptyAppliedTitle: '暂无投递记录',
    emptyAppliedDesc: '点击职位上的“立即申请”，在官方网站投递后点击“标记为已投递”，即可在此集中追踪进度。',
    modalTitle: '快速申请助手',
    step1Heading: '为此职位准备您的简历',
    step1Desc: '您想先用 AI 根据该职位关键词定制简历，还是直接使用当前简历继续？',
    tailorWithAiBtn: '使用 AI 定制简历（推荐）',
    useCurrentCvBtn: '使用当前简历继续',
    step2Heading: '在官方招聘网站提交申请',
    step2Desc: '1) 打开下方官方职位链接提交简历。2) 完成后在下方标记为已投递以保存记录。',
    openOfficialLinkBtn: '打开官方职位页面',
    markAppliedBtn: '标记为已投递',
    alreadyAppliedBtn: '已保存至我的申请记录',
    backToStep1Btn: '返回第 1 步',
    appliedOnLabel: '投递时间：',
    closeBtn: '关闭',
    authRequiredPrompt: '注册并开通付费套餐，即可解锁职位官方链接并用 AI 定制高匹配度简历！',
    paidPlanRequiredPrompt: '开通付费套餐（Pro 或 Executive）即可解锁职位官方链接并使用 AI 定制简历。'
  }
};

const URL_ANALYZER_COPY: Record<
  SiteLanguageCode,
  {
    badge: string;
    title: string;
    subtitle: string;
    urlPh: string;
    pasteToggle: string;
    pasteHide: string;
    pastePh: string;
    analyzeBtn: string;
    analyzingBtn: string;
    compatLabel: string;
    matchedTitle: string;
    missingTitle: string;
    suggestionsTitle: string;
    adaptNowBtn: string;
    adaptedDoneBtn: string;
    adaptedToastTitle: string;
    adaptedToastMsg: string;
    errGeneric: string;
    errEmpty: string;
    paidPlanRequiredMsg: string;
    paidPlanUnlockCta: string;
  }
> = {
  pt: {
    badge: 'Aplicar a vagas',
    title: 'Cole o link da vaga e adapte o seu CV com IA',
    subtitle: 'Analisamos os requisitos da vaga, calculamos a compatibilidade ATS e ajustamos o seu CV.',
    urlPh: 'https://vaga.com/... (LinkedIn, UNJobs, Indeed, Glassdoor)',
    pasteToggle: 'Ou colar texto da vaga',
    pasteHide: 'Ocultar texto da vaga',
    pastePh: 'Cole aqui a descrição completa ou requisitos da vaga...',
    analyzeBtn: 'Analisar vaga e adaptar CV',
    analyzingBtn: 'A analisar vaga…',
    compatLabel: 'Compatibilidade ATS',
    matchedTitle: 'Pontos fortes no seu CV',
    missingTitle: 'Palavras-chave em falta',
    suggestionsTitle: 'Sugestões rápidas',
    adaptNowBtn: 'Aplicar ajustes ao meu CV',
    adaptedDoneBtn: 'CV adaptado para esta vaga',
    adaptedToastTitle: 'CV adaptado com sucesso',
    adaptedToastMsg: 'Resumo, competências e destaques atualizados para esta vaga.',
    errGeneric: 'Não foi possível analisar a vaga agora.',
    errEmpty: 'Cole o link da vaga ou o texto da descrição.',
    paidPlanRequiredMsg: 'A análise de vagas e adaptação de CV está disponível apenas no plano pago.',
    paidPlanUnlockCta: 'Disponível apenas no plano pago · Ativar Plano'
  },
  en: {
    badge: 'Apply to jobs',
    title: 'Paste a job link and tailor your resume with AI',
    subtitle: 'We analyze the role requirements, compute ATS compatibility, and adapt your resume.',
    urlPh: 'https://job.com/... (LinkedIn, UNJobs, Indeed, Glassdoor)',
    pasteToggle: 'Or paste job description',
    pasteHide: 'Hide description field',
    pastePh: 'Paste the full job description or requirements here...',
    analyzeBtn: 'Analyze job & tailor Resume',
    analyzingBtn: 'Analyzing job…',
    compatLabel: 'ATS Compatibility',
    matchedTitle: 'Matched in your resume',
    missingTitle: 'Missing keywords',
    suggestionsTitle: 'Quick improvements',
    adaptNowBtn: 'Apply tailored updates to Resume',
    adaptedDoneBtn: 'Resume tailored for this role',
    adaptedToastTitle: 'Resume tailored successfully',
    adaptedToastMsg: 'Summary, skills, and bullet highlights updated for this job.',
    errGeneric: 'Could not analyze this job right now.',
    errEmpty: 'Paste a job link or job description first.',
    paidPlanRequiredMsg: 'Job analysis and AI resume tailoring are available only on a paid plan.',
    paidPlanUnlockCta: 'Paid plan required · Unlock now'
  },
  es: {
    badge: 'Aplicar a vacantes',
    title: 'Pega el enlace de la vacante y adapta tu currículum con IA',
    subtitle: 'Analizamos los requisitos, medimos compatibilidad ATS y ajustamos tu currículum.',
    urlPh: 'https://oferta.com/... (LinkedIn, UNJobs, Indeed)',
    pasteToggle: 'O pegar texto de la oferta',
    pasteHide: 'Ocultar texto de la oferta',
    pastePh: 'Pega aquí la descripción o requisitos de la vacante...',
    analyzeBtn: 'Analizar vacante y adaptar Currículum',
    analyzingBtn: 'Analizando oferta…',
    compatLabel: 'Compatibilidad ATS',
    matchedTitle: 'Coincidencias en tu currículum',
    missingTitle: 'Palabras clave faltantes',
    suggestionsTitle: 'Sugerencias rápidas',
    adaptNowBtn: 'Aplicar ajustes a mi currículum',
    adaptedDoneBtn: 'Currículum adaptado para esta vacante',
    adaptedToastTitle: 'Currículum adaptado con éxito',
    adaptedToastMsg: 'Resumen, competencias y logros actualizados para esta oferta.',
    errGeneric: 'No se pudo analizar la vacante ahora.',
    errEmpty: 'Pega el enlace o la descripción de la vacante.',
    paidPlanRequiredMsg: 'El análisis de vacantes y adaptación de Currículum está disponible solo en planes de pago.',
    paidPlanUnlockCta: 'Requiere plan de pago · Activar Plan'
  },
  fr: {
    badge: 'Postuler aux offres',
    title: 'Collez le lien de l’offre et adaptez votre CV avec l’IA',
    subtitle: 'Nous analysons les critères du poste, calculons le score ATS et ajustons votre CV.',
    urlPh: 'https://offre.com/... (LinkedIn, UNJobs, Indeed)',
    pasteToggle: 'Ou coller le texte de l’offre',
    pasteHide: 'Masquer le texte',
    pastePh: 'Collez ici la description complète du poste...',
    analyzeBtn: 'Analyser l’offre et adapter le CV',
    analyzingBtn: 'Analyse en cours…',
    compatLabel: 'Compatibilité ATS',
    matchedTitle: 'Points forts de votre CV',
    missingTitle: 'Mots-clés manquants',
    suggestionsTitle: 'Améliorations suggérées',
    adaptNowBtn: 'Appliquer les ajustements au CV',
    adaptedDoneBtn: 'CV adapté pour cette offre',
    adaptedToastTitle: 'CV adapté avec succès',
    adaptedToastMsg: 'Profil, compétences et réalisations mis à jour pour cette offre.',
    errGeneric: 'Impossible d’analyser cette offre maintenant.',
    errEmpty: 'Collez d’abord le lien ou le texte de l’offre.',
    paidPlanRequiredMsg: 'L’analyse d’offres et l’adaptation du CV sont réservées aux abonnés.',
    paidPlanUnlockCta: 'Offre payante requise · Débloquer'
  },
  de: {
    badge: 'Auf Stellen bewerben',
    title: 'Stellenlink einfügen & Lebenslauf per KI anpassen',
    subtitle: 'Wir analysieren die Anforderungen, berechnen die ATS-Passung und optimieren Ihren Lebenslauf.',
    urlPh: 'https://stelle.de/... (LinkedIn, UNJobs, Indeed)',
    pasteToggle: 'Oder Stellenbeschreibung einfügen',
    pasteHide: 'Textfeld ausblenden',
    pastePh: 'Fügen Sie hier die vollständige Stellenanzeige ein...',
    analyzeBtn: 'Stelle analysieren & Lebenslauf anpassen',
    analyzingBtn: 'Analysiere Stelle…',
    compatLabel: 'ATS-Kompatibilität',
    matchedTitle: 'Im Lebenslauf vorhanden',
    missingTitle: 'Fehlende Keywords',
    suggestionsTitle: 'Schnelle Tipps',
    adaptNowBtn: 'Anpassungen in Lebenslauf übernehmen',
    adaptedDoneBtn: 'Lebenslauf für diese Stelle angepasst',
    adaptedToastTitle: 'Lebenslauf erfolgreich angepasst',
    adaptedToastMsg: 'Profil, Kompetenzen und Erfolge auf diese Stelle zugeschnitten.',
    errGeneric: 'Stelle konnte aktuell nicht analysiert werden.',
    errEmpty: 'Bitte fügen Sie zuerst einen Link oder Text ein.',
    paidPlanRequiredMsg: 'Stellenanalyse & KI-Anpassung erfordern einen kostenpflichtigen Tarif.',
    paidPlanUnlockCta: 'Bezahlter Tarif erforderlich · Freischalten'
  },
  it: {
    badge: 'Candidati alle offerte',
    title: 'Incolla il link dell’offerta e adatta il curriculum con l’IA',
    subtitle: 'Analizziamo i requisiti del ruolo, calcoliamo il punteggio ATS e adattiamo il tuo curriculum.',
    urlPh: 'https://offerta.it/... (LinkedIn, UNJobs, Indeed)',
    pasteToggle: 'Oppure incolla il testo dell’offerta',
    pasteHide: 'Nascondi testo',
    pastePh: 'Incolla qui la descrizione completa dell’offerta...',
    analyzeBtn: 'Analizza offerta e adatta Curriculum',
    analyzingBtn: 'Analisi in corso…',
    compatLabel: 'Compatibilità ATS',
    matchedTitle: 'Presenti nel tuo curriculum',
    missingTitle: 'Parole chiave mancanti',
    suggestionsTitle: 'Suggerimenti rapidi',
    adaptNowBtn: 'Applica modifiche al curriculum',
    adaptedDoneBtn: 'Curriculum adattato per questa offerta',
    adaptedToastTitle: 'Curriculum adattato con successo',
    adaptedToastMsg: 'Profilo, competenze ed esperienze aggiornati per questa offerta.',
    errGeneric: 'Impossibile analizzare l’offerta ora.',
    errEmpty: 'Incolla prima un link o il testo dell’offerta.',
    paidPlanRequiredMsg: 'L’analisi delle offerte e l’adattamento del curriculum richiedono un piano a pagamento.',
    paidPlanUnlockCta: 'Piano a pagamento richiesto · Attiva ora'
  },
  zh: {
    badge: '职位智能分析',
    title: '粘贴职位链接，用 AI 针对性定制您的简历',
    subtitle: '我们会自动解析岗位要求、评估 ATS 匹配度，并智能优化您的简历内容。',
    urlPh: 'https://job.com/... (LinkedIn, UNJobs, Indeed, Lensa, Glassdoor)',
    pasteToggle: '或直接粘贴职位描述文本',
    pasteHide: '隐藏描述输入框',
    pastePh: '请在此粘贴完整的职位描述或任职要求...',
    analyzeBtn: '分析职位并定制简历',
    analyzingBtn: '正在分析职位…',
    compatLabel: 'ATS 匹配度',
    matchedTitle: '简历已匹配的优势',
    missingTitle: '缺失的关键技能词',
    suggestionsTitle: '快速优化建议',
    adaptNowBtn: '一键将优化应用到我的简历',
    adaptedDoneBtn: '简历已针对该职位优化完成',
    adaptedToastTitle: '简历已成功定制',
    adaptedToastMsg: '个人简介、核心技能与工作亮点已根据该职位完成调整。',
    errGeneric: '暂时无法分析该职位，请稍后再试。',
    errEmpty: '请先粘贴职位链接或职位描述内容。',
    paidPlanRequiredMsg: '职位智能分析与 AI 简历定制仅向付费会员开放。',
    paidPlanUnlockCta: '需要付费套餐 · 立即解锁'
  }
};

function loadAppliedJobs(): AppliedJobRecord[] {
  try {
    const raw = localStorage.getItem(APPLIED_JOBS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

const QUICK_COUNTRY_CODES = [
  'remoto_global',
  'ao',
  'br',
  'pt',
  'mz',
  'cv',
  'us',
  'gb',
  'ca',
  'de',
  'fr',
  'es',
  'europa'
] as const;

const CONTRACT_TYPE_IDS = ['full_time', 'contract', 'part_time', 'internship'] as const;

const SOURCE_IDS: Array<
  | 'all'
  | 'linkedin'
  | 'jobartis'
  | 'angoemprego'
  | 'radar'
  | 'reliefweb'
  | 'remotive'
  | 'arbeitnow'
  | 'jobicy'
  | 'remoteok'
  | 'himalayas'
  | 'themuse'
  | 'workingnomads'
  | 'lensa'
> = [
  'all',
  'linkedin',
  'lensa',
  'jobartis',
  'angoemprego',
  'radar',
  'reliefweb',
  'remotive',
  'arbeitnow',
  'jobicy',
  'remoteok',
  'himalayas',
  'themuse',
  'workingnomads'
];

const GLOBAL_LOC_LABELS: Record<
  SiteLanguageCode,
  {
    countryLabel: string;
    allCountries: string;
    provinceLabel: string;
    allProvinces: string;
    customProvPh: string;
    popularGroup: string;
    allCountriesGroup: string;
    addAnyCountryLabel: string;
    applyCustomProv: string;
    areaLabel: string;
  }
> = {
  pt: {
    countryLabel: 'País (Todo o Mundo)',
    allCountries: 'Todos os Países',
    provinceLabel: 'Província / Estado / Região',
    allProvinces: 'Todas as Províncias / Estados',
    customProvPh: 'Ou digite cidade / província...',
    popularGroup: 'Mais Procurados',
    allCountriesGroup: 'Todos os Países do Mundo (A–Z)',
    addAnyCountryLabel: 'Adicionar qualquer país do mundo...',
    applyCustomProv: 'Aplicar',
    areaLabel: 'Área Profissional'
  },
  en: {
    countryLabel: 'Country (Worldwide)',
    allCountries: 'All Countries',
    provinceLabel: 'Province / State / Region',
    allProvinces: 'All Provinces / States',
    customProvPh: 'Or type city / province...',
    popularGroup: 'Popular Markets',
    allCountriesGroup: 'All World Countries (A–Z)',
    addAnyCountryLabel: 'Add any country worldwide...',
    applyCustomProv: 'Apply',
    areaLabel: 'Professional Area'
  },
  es: {
    countryLabel: 'País (Todo el Mundo)',
    allCountries: 'Todos los Países',
    provinceLabel: 'Provincia / Estado / Región',
    allProvinces: 'Todas las Provincias / Estados',
    customProvPh: 'O escribe ciudad / provincia...',
    popularGroup: 'Más Buscados',
    allCountriesGroup: 'Todos los Países del Mundo (A–Z)',
    addAnyCountryLabel: 'Agregar cualquier país...',
    applyCustomProv: 'Aplicar',
    areaLabel: 'Área Profesional'
  },
  fr: {
    countryLabel: 'Pays (Monde entier)',
    allCountries: 'Tous les Pays',
    provinceLabel: 'Province / État / Région',
    allProvinces: 'Toutes les Provinces / Régions',
    customProvPh: 'Ou saisir ville / province...',
    popularGroup: 'Marchés populaires',
    allCountriesGroup: 'Tous les pays du monde (A–Z)',
    addAnyCountryLabel: 'Ajouter n’importe quel pays...',
    applyCustomProv: 'Appliquer',
    areaLabel: 'Domaine Professionnel'
  },
  de: {
    countryLabel: 'Land (Weltweit)',
    allCountries: 'Alle Länder',
    provinceLabel: 'Provinz / Bundesland / Region',
    allProvinces: 'Alle Provinzen / Regionen',
    customProvPh: 'Oder Stadt / Provinz eingeben...',
    popularGroup: 'Beliebte Märkte',
    allCountriesGroup: 'Alle Länder weltweit (A–Z)',
    addAnyCountryLabel: 'Beliebiges Land hinzufügen...',
    applyCustomProv: 'Anwenden',
    areaLabel: 'Berufsfeld'
  },
  it: {
    countryLabel: 'Paese (Tutto il Mondo)',
    allCountries: 'Tutti i Paesi',
    provinceLabel: 'Provincia / Stato / Regione',
    allProvinces: 'Tutte le Province / Regioni',
    customProvPh: 'O digita città / provincia...',
    popularGroup: 'Mercati principali',
    allCountriesGroup: 'Tutti i paesi del mondo (A–Z)',
    addAnyCountryLabel: 'Aggiungi qualsiasi paese...',
    applyCustomProv: 'Applica',
    areaLabel: 'Area Professionale'
  },
  zh: {
    countryLabel: '国家 / 地区（全球）',
    allCountries: '全部国家',
    provinceLabel: '省 / 州 / 地区',
    allProvinces: '全部省市/地区',
    customProvPh: '或输入城市 / 省份...',
    popularGroup: '热门市场',
    allCountriesGroup: '全球所有国家 (A–Z)',
    addAnyCountryLabel: '添加任意国家或地区...',
    applyCustomProv: '应用',
    areaLabel: '职业领域'
  }
};

const JOB_SCOPE_COPY: Record<
  SiteLanguageCode,
  {
    scopeLabel: string;
    adaptedBtn: string;
    adaptedHint: string;
    allJobsBtn: string;
    allJobsHint: string;
    badgeAdapted: string;
    badgeOtherArea: string;
  }
> = {
  pt: {
    scopeLabel: 'Modo de visualização',
    adaptedBtn: 'Para o meu perfil',
    adaptedHint: 'Baseado nas suas experiências de trabalho e área de formação',
    allJobsBtn: 'Visualizar todas as vagas',
    allJobsHint: 'Mostra todas as vagas abertas, para além do seu perfil e experiência',
    badgeAdapted: 'Compatível com o CV',
    badgeOtherArea: 'Outra área'
  },
  en: {
    scopeLabel: 'Display mode',
    adaptedBtn: 'Matched to my profile',
    adaptedHint: 'Based on your work experience and field of education',
    allJobsBtn: 'View all jobs',
    allJobsHint: 'Shows all open positions beyond your profile and work experience',
    badgeAdapted: 'Fits your resume',
    badgeOtherArea: 'Other field'
  },
  es: {
    scopeLabel: 'Modo de visualización',
    adaptedBtn: 'Adaptadas a mi perfil',
    adaptedHint: 'Basado en tu experiencia laboral y área de formación',
    allJobsBtn: 'Ver todas las ofertas',
    allJobsHint: 'Muestra todas las ofertas abiertas más allá de tu perfil y experiencia',
    badgeAdapted: 'Compatible con tu currículum',
    badgeOtherArea: 'Otra área'
  },
  fr: {
    scopeLabel: 'Mode d’affichage',
    adaptedBtn: 'Adaptées à mon profil',
    adaptedHint: 'Basé sur vos expériences professionnelles et votre domaine de formation',
    allJobsBtn: 'Voir toutes les offres',
    allJobsHint: 'Affiche toutes les offres ouvertes au-delà de votre profil et expérience',
    badgeAdapted: 'Compatible CV',
    badgeOtherArea: 'Autre domaine'
  },
  de: {
    scopeLabel: 'Anzeigemodus',
    adaptedBtn: 'Passend zu meinem Profil',
    adaptedHint: 'Basierend auf Ihrer Berufserfahrung und Ihrem Ausbildungsbereich',
    allJobsBtn: 'Alle Stellen anzeigen',
    allJobsHint: 'Zeigt alle offenen Stellen über Ihr Profil und Ihre Erfahrung hinaus',
    badgeAdapted: 'Passend zum Lebenslauf',
    badgeOtherArea: 'Anderer Bereich'
  },
  it: {
    scopeLabel: 'Modalità di visualizzazione',
    adaptedBtn: 'Adatte al mio profilo',
    adaptedHint: 'Basato sulle tue esperienze lavorative e area di formazione',
    allJobsBtn: 'Visualizza tutte le offerte',
    allJobsHint: 'Mostra tutte le offerte aperte oltre al tuo profilo ed esperienza',
    badgeAdapted: 'Compatibile con il curriculum',
    badgeOtherArea: 'Altro settore'
  },
  zh: {
    scopeLabel: '展示模式',
    adaptedBtn: '贴合我的简历背景',
    adaptedHint: '基于您的工作经历与专业背景智能匹配',
    allJobsBtn: '浏览全部开放职位',
    allJobsHint: '展示不限于当前经历与领域的全部开放岗位',
    badgeAdapted: '高度匹配您的简历',
    badgeOtherArea: '其他领域'
  }
};

function loadSavedPreferences(): JobPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        countries: Array.isArray(parsed?.countries) ? parsed.countries.map(String) : [],
        provinces: Array.isArray(parsed?.provinces) ? parsed.provinces.map(String) : [],
        targetRoles: Array.isArray(parsed?.targetRoles) ? parsed.targetRoles.map(String) : [],
        contractTypes: Array.isArray(parsed?.contractTypes) ? parsed.contractTypes.map(String) : []
      };
    }
  } catch {
    // Fallback to empty defaults
  }
  return { countries: [], provinces: [], targetRoles: [], contractTypes: [] };
}

function formatSalaryDisplay(
  salary: MatchedRadarJob['salary'],
  periodUnits: ToolsUiDictionary['jobMatches']['periodUnits'],
  locale: string
): string | null {
  if (salary == null) return null;
  if (typeof salary === 'string') return salary.trim() || null;
  if (typeof salary === 'number' && Number.isFinite(salary)) {
    return salary.toLocaleString(locale);
  }
  if (typeof salary === 'object') {
    const { min, max, currency, period } = salary;
    const periodMap: Record<string, string> = {
      year: periodUnits.year,
      annual: periodUnits.year,
      yearly: periodUnits.year,
      month: periodUnits.month,
      monthly: periodUnits.month,
      hour: periodUnits.hour,
      hourly: periodUnits.hour,
      day: periodUnits.day,
      week: periodUnits.week
    };
    const pSuffix = period ? periodMap[String(period).toLowerCase()] || `/${period}` : '';
    const curPrefix = currency ? `${String(currency).toUpperCase()} ` : '';
    if (typeof min === 'number' && typeof max === 'number' && min !== max) {
      return `${curPrefix}${min.toLocaleString(locale)} – ${max.toLocaleString(locale)}${pSuffix}`;
    }
    if (typeof min === 'number' || typeof max === 'number') {
      const val = typeof min === 'number' ? min : (max as number);
      return `${curPrefix}${val.toLocaleString(locale)}${pSuffix}`;
    }
  }
  return null;
}

function formatRelativeDate(
  iso: string | null | undefined,
  ui: ToolsUiDictionary['jobMatches'],
  locale: string
): string {
  if (!iso) return ui.relRecent;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return ui.relRecent;
  const diffHours = Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60)));
  if (diffHours < 1) return ui.relToday;
  if (diffHours < 24) return `${ui.relHoursPrefix}${diffHours}${ui.relHoursSuffix}`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return ui.relYesterday;
  if (diffDays < 30) return `${ui.relDaysPrefix}${diffDays}${ui.relDaysSuffix}`;
  return new Date(iso).toLocaleDateString(locale);
}

function getSafeExternalHttpUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '#';
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '#';
}

export const JobMatchesPanel: React.FC<JobMatchesPanelProps> = ({
  cv,
  onApplyJobToTailor,
  onUpdateCV,
  onSetJobDescription,
  onOpenAuthModal,
  onOpenPricingModal,
  onJobsLoadedForSeo,
  guideMode = 'guided',
  isAuthenticated = false,
  hasActivePlan = false,
  canUseCareerPilot = false,
  onSendJobsToCareerPilot
}) => {
  const { siteLanguage } = useLanguage();
  const { user, firebaseUser } = useAuth();
  const { showSuccess } = useToast();
  const ui = (TOOLS_UI_TRANSLATIONS[siteLanguage] || TOOLS_UI_TRANSLATIONS.en).jobMatches;
  const applyUi = APPLY_FLOW_COPY[siteLanguage] || APPLY_FLOW_COPY.en;
  const analyzerUi = URL_ANALYZER_COPY[siteLanguage] || URL_ANALYZER_COPY.en;
  const trackerCopy = APPLICATION_TRACKER_COPY[siteLanguage] || APPLICATION_TRACKER_COPY.en;
  const intlLocale = getIntlLocale(siteLanguage);
  const hasPaidPlan = Boolean(isAuthenticated && hasActivePlan);
  const isPtUi = siteLanguage === 'pt';
  const trackerOwnerId = firebaseUser?.uid || user?.id || 'guest';
  const isTrackerCloudSynced = Boolean(firebaseUser?.uid);

  const handleLockedJobClick = () => {
    if (!isAuthenticated) {
      if (onOpenAuthModal) {
        onOpenAuthModal(applyUi.authRequiredPrompt);
      }
      return;
    }
    if (onOpenPricingModal) {
      onOpenPricingModal(applyUi.paidPlanRequiredPrompt);
    }
  };

  const handleExternalLinkClick = (e: React.MouseEvent) => {
    if (!hasPaidPlan) {
      e.preventDefault();
      handleLockedJobClick();
      return;
    }
  };
  const initialQueryFromUrl = useMemo(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('q');
      return q ? q.trim().slice(0, 120) : '';
    } catch {
      return '';
    }
  }, []);
  const [data, setData] = useState<JobMatchResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState<string>(initialQueryFromUrl);
  const [activeSearch, setActiveSearch] = useState<string>(initialQueryFromUrl);
  const [workplaceFilter, setWorkplaceFilter] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [areaFilter, setAreaFilter] = useState<JobSectorFilterId>('all');
  const [showAllJobs, setShowAllJobs] = useState<boolean>(Boolean(initialQueryFromUrl));
  const [applyPrefsInAllMode, setApplyPrefsInAllMode] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [radarBatch, setRadarBatch] = useState<number>(1);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [tailoringJobId, setTailoringJobId] = useState<string | null>(null);
  const [selectedForPilotMap, setSelectedForPilotMap] = useState<Map<string, MatchedRadarJob>>(() => new Map());
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const toggleSelectForPilot = useCallback((job: MatchedRadarJob) => {
    setSelectedForPilotMap((prev) => {
      const next = new Map(prev);
      if (next.has(job.id)) next.delete(job.id);
      else next.set(job.id, job);
      return next;
    });
  }, []);

  const handleSendSelectedToPilot = useCallback(() => {
    if (selectedForPilotMap.size === 0) return;
    if (!isAuthenticated) {
      onOpenAuthModal?.(
        isPtUi
          ? 'Inicie sessão para preparar candidaturas em lote com o CareerPilot AI.'
          : 'Sign in to prepare batch applications with CareerPilot AI.'
      );
      return;
    }
    if (!canUseCareerPilot) {
      onOpenPricingModal?.(
        isPtUi
          ? 'O Agente CareerPilot AI ($30/mês) prepara candidaturas em lote para Workday e outros portais, parando antes do Submit.'
          : 'CareerPilot AI Agent ($30/mo) prepares batch applications for Workday and other portals, stopping before Submit.'
      );
      return;
    }
    const payload = Array.from(selectedForPilotMap.values()).map((j) => ({
      id: j.id,
      title: String(j.title || ''),
      company: String(j.company || ''),
      url: String(j.applyUrl || j.radarUrl || ''),
      location: j.locations && j.locations.length > 0 ? j.locations.slice(0, 2).join(', ') : String(j.workplace || ''),
      description: String(j.descriptionSnippet || j.fitReason || ''),
      sourceName: String(j.sourceName || '')
    }));
    onSendJobsToCareerPilot?.(payload);
    setSelectedForPilotMap(new Map());
  }, [selectedForPilotMap, isAuthenticated, canUseCareerPilot, isPtUi, onOpenAuthModal, onOpenPricingModal, onSendJobsToCareerPilot]);

  // Hero "Aplicar a vagas" URL/Description AI Analyzer state
  const [jobUrlInput, setJobUrlInput] = useState<string>('');
  const [pastedJobText, setPastedJobText] = useState<string>('');
  const [showPasteField, setShowPasteField] = useState<boolean>(false);
  const [isAnalyzingJob, setIsAnalyzingJob] = useState<boolean>(false);
  const [urlAnalysisError, setUrlAnalysisError] = useState<string | null>(null);
  const [urlAnalysisResult, setUrlAnalysisResult] = useState<UrlJobAnalysisResult | null>(null);
  const [hasAppliedUrlAdaptation, setHasAppliedUrlAdaptation] = useState<boolean>(false);

  const [viewTab, setViewTab] = useState<'matches' | 'applied'>(() => {
    try {
      const p = window.location.pathname.toLowerCase();
      const v = new URLSearchParams(window.location.search).get('view');
      if (v === 'tracker' || p.includes('tracker') || p.includes('candidatura')) return 'applied';
    } catch {
      // ignore
    }
    return 'matches';
  });
  const [appliedJobs, setAppliedJobs] = useState<AppliedJobRecord[]>(() => loadAppliedJobs());
  const [trackedApps, setTrackedApps] = useState<JobApplication[]>(() =>
    loadLocalApplications(trackerOwnerId)
  );
  const [quickApplyJob, setQuickApplyJob] = useState<MatchedRadarJob | null>(null);
  const [quickApplyStep, setQuickApplyStep] = useState<1 | 2>(1);

  // Sync tracked applications with Firestore when authenticated via Firebase
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setTrackedApps(loadLocalApplications(trackerOwnerId));
      return;
    }
    const unsub = subscribeToUserApplications(firebaseUser.uid, (remoteApps) => {
      setTrackedApps(remoteApps);
      saveLocalApplications(remoteApps);
    });
    return () => unsub();
  }, [firebaseUser?.uid, trackerOwnerId]);

  useEffect(() => {
    saveLocalApplications(trackedApps);
  }, [trackedApps]);

  const [preferences, setPreferences] = useState<JobPreferences>(() => loadSavedPreferences());
  const [isConfigOpen, setIsConfigOpen] = useState<boolean>(false);
  const [customRoleInput, setCustomRoleInput] = useState<string>('');

  // Persist user preferences cleanly
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(APPLIED_JOBS_STORAGE_KEY, JSON.stringify(appliedJobs));
    } catch {
      // Ignore storage quota errors
    }
  }, [appliedJobs]);

  const suggestedRoles = useMemo(() => {
    const rawList = [
      cv.personalDetails?.title || '',
      ...(cv.experiences || []).slice(0, 4).map((e) => e.role || '')
    ]
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const r of rawList) {
      const k = r.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        deduped.push(r);
      }
    }
    return deduped.slice(0, 5);
  }, [cv]);

  const profileSignature = useMemo(() => {
    const title = cv.personalDetails?.title || '';
    const loc = cv.personalDetails?.location || '';
    const comps = (cv.competencies || []).map((c) => c.category).join('|');
    const roles = (cv.experiences || []).slice(0, 8).map((e) => e.role).join('|');
    const edus = (cv.educations || []).slice(0, 6).map((ed) => ed.degree).join('|');
    const trains = (cv.trainings || []).slice(0, 8).join('|');
    const langs = (cv.languages || [])
      .slice(0, 8)
      .map((l) => `${l.language || ''}:${l.level || ''}`)
      .join('|');
    return `${title}::${loc}::${comps}::${roles}::${edus}::${trains}::${langs}`;
  }, [cv]);

  const locUi = GLOBAL_LOC_LABELS[siteLanguage] || GLOBAL_LOC_LABELS.en;
  const scopeUi = JOB_SCOPE_COPY[siteLanguage] || JOB_SCOPE_COPY.en;
  const [customProvinceInput, setCustomProvinceInput] = useState<string>('');

  const sortedWorldCountries = useMemo(() => {
    const isPt = siteLanguage === 'pt';
    return [...WORLD_COUNTRIES]
      .filter((c) => c.code !== 'remoto_global' && c.code !== 'europa')
      .sort((a, b) => (isPt ? a.namePt.localeCompare(b.namePt, 'pt') : a.nameEn.localeCompare(b.nameEn, 'en')));
  }, [siteLanguage]);

  const activePrimaryCountryCode = useMemo(() => {
    const first = preferences.countries.find((c) => c !== 'remoto_global') || preferences.countries[0] || '';
    const resolved = first ? resolveCountryEntry(first) : null;
    return resolved?.code || '';
  }, [preferences.countries]);

  const activeCountryEntry = useMemo(
    () => (activePrimaryCountryCode ? resolveCountryEntry(activePrimaryCountryCode) : null),
    [activePrimaryCountryCode]
  );

  const availableProvinces = useMemo(
    () => activeCountryEntry?.provinces || [],
    [activeCountryEntry]
  );

  const prefsSignature = useMemo(
    () =>
      `${preferences.countries.join(',')}::${preferences.provinces.join(',')}::${preferences.targetRoles.join(',')}::${preferences.contractTypes.join(',')}`,
    [preferences]
  );

  const fetchMatches = useCallback(
    async (
      queryOverride?: string,
      workplaceOverride?: 'all' | 'remote' | 'hybrid' | 'onsite',
      sourceOverride?: string,
      prefsOverride?: JobPreferences,
      areaOverride?: JobSectorFilterId,
      viewAllOverride?: boolean,
      applyPrefsOverride?: boolean
    ) => {
      setIsLoading(true);
      setError(null);
      setCurrentPage(1);
      setRadarBatch(1);
      const effectiveViewAll = viewAllOverride !== undefined ? viewAllOverride : showAllJobs;
      const effectiveApplyPrefs =
        applyPrefsOverride !== undefined ? applyPrefsOverride : applyPrefsInAllMode;
      const pageSizeToUse = effectiveViewAll ? 500 : 60;
      try {
        const res = await authorizedFetch('/api/jobs/match', {
          method: 'POST',
          body: JSON.stringify({
            cv,
            search: queryOverride !== undefined ? queryOverride : activeSearch,
            workplace: workplaceOverride !== undefined ? workplaceOverride : workplaceFilter,
            source: sourceOverride !== undefined ? sourceOverride : sourceFilter,
            area: areaOverride !== undefined ? areaOverride : areaFilter,
            viewAllJobs: effectiveViewAll,
            ignorePreferences: effectiveViewAll && !effectiveApplyPrefs,
            page: 1,
            pageSize: pageSizeToUse,
            radarBatch: 1,
            preferences: prefsOverride !== undefined ? prefsOverride : preferences
          })
        });
        const rawText = await res.text();
        let json: any = null;
        try {
          json = rawText ? JSON.parse(rawText) : null;
        } catch {
          json = null;
        }
        if (!res.ok || !json || !Array.isArray(json.matchedJobs)) {
          throw new Error(json?.error || ui.errFetch);
        }
        const typed = json as JobMatchResponse;
        setData(typed);
        if (onJobsLoadedForSeo && Array.isArray(typed.matchedJobs)) {
          onJobsLoadedForSeo(typed.matchedJobs.slice(0, 15));
        }
      } catch (err: any) {
        setError(err?.message || ui.errFetch);
      } finally {
        setIsLoading(false);
      }
    },
    [
      cv,
      activeSearch,
      workplaceFilter,
      sourceFilter,
      areaFilter,
      showAllJobs,
      applyPrefsInAllMode,
      preferences,
      ui.errFetch
    ]
  );

  const loadMoreJobs = useCallback(async () => {
    if (isLoading || isLoadingMore || !data?.hasMore) return;
    const nextPage = currentPage + 1;
    const nextBatch = data.needsNextRadarBatch ? radarBatch + 1 : radarBatch;
    const pageSizeToUse = showAllJobs ? 500 : 60;
    setIsLoadingMore(true);
    try {
      const res = await authorizedFetch('/api/jobs/match', {
        method: 'POST',
        body: JSON.stringify({
          cv,
          search: activeSearch,
          workplace: workplaceFilter,
          source: sourceFilter,
          area: areaFilter,
          viewAllJobs: showAllJobs,
          ignorePreferences: showAllJobs && !applyPrefsInAllMode,
          page: nextPage,
          pageSize: pageSizeToUse,
          radarBatch: nextBatch,
          preferences
        })
      });
      const rawText = await res.text();
      let parsed: any = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      if (!res.ok || !parsed || !Array.isArray(parsed.matchedJobs)) {
        throw new Error(parsed?.error || ui.errFetch);
      }
      const json = parsed as JobMatchResponse;
      setCurrentPage(nextPage);
      setRadarBatch(nextBatch);
      setData((prev) => {
        if (!prev) return json;
        const existingIds = new Set(prev.matchedJobs.map((j) => j.id));
        const appended = (json.matchedJobs || []).filter((j) => !existingIds.has(j.id));
        return {
          ...json,
          matchedJobs: [...prev.matchedJobs, ...appended]
        };
      });
    } catch (err: any) {
      setError(err?.message || ui.errFetch);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    isLoading,
    isLoadingMore,
    data,
    currentPage,
    radarBatch,
    cv,
    activeSearch,
    workplaceFilter,
    sourceFilter,
    areaFilter,
    showAllJobs,
    applyPrefsInAllMode,
    preferences,
    ui.errFetch
  ]);

  // Automatic debounced personalization whenever CV, filters, preferences, or plan access change
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMatches();
    }, 300);
    return () => clearTimeout(timer);
  }, [
    profileSignature,
    prefsSignature,
    workplaceFilter,
    activeSearch,
    sourceFilter,
    areaFilter,
    showAllJobs,
    applyPrefsInAllMode,
    hasPaidPlan
  ]);

  // Silent refresh while initial server catalog warmup completes so View All & Angola counts catch up seamlessly
  useEffect(() => {
    if (!data?.isWarmingUpCatalog || currentPage !== 1 || isLoading || isLoadingMore) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await authorizedFetch('/api/jobs/match', {
          method: 'POST',
          body: JSON.stringify({
            cv,
            search: activeSearch,
            workplace: workplaceFilter,
            source: sourceFilter,
            area: areaFilter,
            viewAllJobs: showAllJobs,
            ignorePreferences: showAllJobs && !applyPrefsInAllMode,
            page: 1,
            pageSize: showAllJobs ? 500 : 60,
            radarBatch: 1,
            preferences
          })
        });
        if (res.ok) {
          const json = (await res.json()) as JobMatchResponse;
          setData((prev) => {
            if (!prev || currentPage !== 1) return prev;
            return json;
          });
        }
      } catch {
        // Ignore silent warmup poll errors
      }
    }, 4500);
    return () => clearTimeout(timer);
  }, [
    data?.isWarmingUpCatalog,
    data?.compatibleCount,
    currentPage,
    isLoading,
    isLoadingMore,
    cv,
    activeSearch,
    workplaceFilter,
    sourceFilter,
    areaFilter,
    showAllJobs,
    applyPrefsInAllMode,
    preferences
  ]);

  // Continuous infinite scroll pagination when viewing all jobs
  useEffect(() => {
    if (!showAllJobs || viewTab !== 'matches' || !data?.hasMore || isLoading || isLoadingMore) {
      return;
    }
    const target = loadMoreSentinelRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMoreJobs();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [showAllJobs, viewTab, data?.hasMore, isLoading, isLoadingMore, loadMoreJobs]);

  const toggleCountry = (id: string) => {
    const resolved = resolveCountryEntry(id)?.code || id;
    if (showAllJobs) setApplyPrefsInAllMode(true);
    setPreferences((prev) => {
      const exists = prev.countries.some((c) => (resolveCountryEntry(c)?.code || c) === resolved);
      const nextCountries = exists
        ? prev.countries.filter((c) => (resolveCountryEntry(c)?.code || c) !== resolved)
        : [...prev.countries, resolved];
      return {
        ...prev,
        countries: nextCountries,
        provinces: exists ? [] : prev.provinces
      };
    });
  };

  const handleSelectPrimaryCountry = (code: string) => {
    if (!code) {
      setPreferences((prev) => ({ ...prev, countries: [], provinces: [] }));
      return;
    }
    if (showAllJobs) setApplyPrefsInAllMode(true);
    const resolved = resolveCountryEntry(code)?.code || code;
    setPreferences((prev) => {
      const keepRemote = resolved !== 'remoto_global' && prev.countries.includes('remoto_global') ? ['remoto_global'] : [];
      return {
        ...prev,
        countries: resolved === 'remoto_global' ? ['remoto_global'] : [resolved, ...keepRemote],
        provinces: []
      };
    });
  };

  const handleSelectProvince = (provinceName: string) => {
    if (showAllJobs && provinceName) setApplyPrefsInAllMode(true);
    setPreferences((prev) => ({
      ...prev,
      provinces: provinceName ? [provinceName] : []
    }));
  };

  const handleApplyCustomProvince = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customProvinceInput.trim();
    if (!clean) {
      handleSelectProvince('');
      return;
    }
    handleSelectProvince(clean);
  };

  const toggleContractType = (id: string) => {
    if (showAllJobs) setApplyPrefsInAllMode(true);
    setPreferences((prev) => {
      const exists = prev.contractTypes.includes(id);
      return {
        ...prev,
        contractTypes: exists
          ? prev.contractTypes.filter((t) => t !== id)
          : [...prev.contractTypes, id]
      };
    });
  };

  const toggleTargetRole = (roleLabel: string) => {
    const trimmed = roleLabel.trim();
    if (!trimmed) return;
    setPreferences((prev) => {
      const exists = prev.targetRoles.some((r) => r.toLowerCase() === trimmed.toLowerCase());
      return {
        ...prev,
        targetRoles: exists
          ? prev.targetRoles.filter((r) => r.toLowerCase() !== trimmed.toLowerCase())
          : [...prev.targetRoles, trimmed]
      };
    });
  };

  const handleAddCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customRoleInput.trim();
    if (!cleaned) return;
    setPreferences((prev) => {
      if (prev.targetRoles.some((r) => r.toLowerCase() === cleaned.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        targetRoles: [...prev.targetRoles, cleaned]
      };
    });
    setCustomRoleInput('');
  };

  const handleResetPreferences = () => {
    setCustomProvinceInput('');
    setApplyPrefsInAllMode(false);
    setPreferences({ countries: [], provinces: [], targetRoles: [], contractTypes: [] });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleTailorForJob = async (job: MatchedRadarJob, targetTab: 'ats' | 'ai' = 'ats') => {
    setTailoringJobId(job.id);
    try {
      let fullDescription = job.descriptionSnippet ? String(job.descriptionSnippet).trim() : '';

      if (
        !fullDescription &&
        (job.sourcePortal === 'radar' || job.sourcePortal === 'linkedin' || !job.sourcePortal)
      ) {
        try {
          const res = await authorizedFetch(`/api/jobs/detail?id=${encodeURIComponent(job.id)}`);
          if (res.ok) {
            const detail = await res.json();
            if (detail?.description) {
              fullDescription = String(detail.description)
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            }
          }
        } catch {
          // Fallback cleanly below
        }
      }

      const skillsLine = [...(job.skills || []), ...(job.tags || [])]
        .filter(Boolean)
        .slice(0, 12)
        .join(', ');
      const headerBlock = [
        `${ui.tailorHeader.role} ${job.title}`,
        `${ui.tailorHeader.company} ${job.company}`,
        `${ui.tailorHeader.portal} ${job.sourceName}`,
        `${ui.tailorHeader.workplace} ${ui.workplaces[job.workplace as keyof typeof ui.workplaces] || job.workplace}`,
        job.locations?.length ? `${ui.tailorHeader.location} ${job.locations.join(', ')}` : '',
        skillsLine ? `${ui.tailorHeader.skills} ${skillsLine}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const combinedText = fullDescription
        ? `${headerBlock}\n\n${ui.tailorHeader.description}\n${fullDescription.slice(0, 4000)}`
        : `${headerBlock}\n\n${ui.tailorHeader.criteria} ${job.matchedKeywords.join(', ')}.`;

      onApplyJobToTailor(combinedText, targetTab);
    } finally {
      setTailoringJobId(null);
    }
  };

  const handleUpsertTrackedApp = async (app: JobApplication) => {
    const normalized = normalizeJobApplication(app, trackerOwnerId);
    setTrackedApps((prev) => {
      const rest = prev.filter((item) => item.id !== normalized.id);
      return [normalized, ...rest];
    });
    if (firebaseUser?.uid) {
      await upsertRemoteApplication(firebaseUser.uid, normalized);
    }
  };

  const handleUpdateTrackedStatus = async (id: string, status: ApplicationStatus) => {
    const nowIso = new Date().toISOString();
    setTrackedApps((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              appliedAt: status === 'applied' && !item.appliedAt ? nowIso.slice(0, 10) : item.appliedAt,
              updatedAt: nowIso
            }
          : item
      )
    );
    if (firebaseUser?.uid) {
      const existing = trackedApps.find((item) => item.id === id);
      await patchRemoteApplication(firebaseUser.uid, id, {
        status,
        ...(status === 'applied' && !existing?.appliedAt ? { appliedAt: nowIso.slice(0, 10) } : {})
      });
    }
  };

  const handleDeleteTrackedApp = async (id: string) => {
    setTrackedApps((prev) => prev.filter((item) => item.id !== id));
    if (firebaseUser?.uid) {
      await deleteRemoteApplication(firebaseUser.uid, id);
    }
  };

  const handleSaveJobToTracker = (job: MatchedRadarJob, status: ApplicationStatus = 'saved') => {
    const appId = createApplicationId(job.id);
    const nowIso = new Date().toISOString();
    const salaryText =
      typeof job.salary === 'string'
        ? job.salary
        : typeof job.salary === 'number'
        ? String(job.salary)
        : job.salary && (job.salary.min || job.salary.max)
        ? `${job.salary.currency || ''} ${job.salary.min || ''}${job.salary.min && job.salary.max ? '–' : ''}${job.salary.max || ''}`.trim()
        : undefined;
    const app = normalizeJobApplication(
      {
        id: appId,
        title: job.title,
        company: job.company,
        status,
        workplace:
          job.workplace === 'remote' || job.workplace === 'hybrid' || job.workplace === 'onsite'
            ? job.workplace
            : 'unknown',
        location: Array.isArray(job.locations) ? job.locations.slice(0, 2).join(', ') : undefined,
        salary: salaryText,
        applyUrl: job.applyUrl,
        sourceName: job.sourceName,
        matchScore: job.matchScore,
        appliedAt: status === 'applied' ? nowIso.slice(0, 10) : undefined,
        resumeTitle: cv.personalDetails?.title || undefined,
        jobDescription: job.descriptionSnippet ? String(job.descriptionSnippet).slice(0, 3800) : undefined,
        createdAt: nowIso,
        updatedAt: nowIso
      },
      trackerOwnerId
    );
    void handleUpsertTrackedApp(app);
    if (status === 'saved') {
      showSuccess(trackerCopy.savedToastTitle, `${job.title} — ${job.company}`);
    }
  };

  const handleMarkAsApplied = (job: MatchedRadarJob) => {
    setAppliedJobs((prev) => {
      if (prev.some((item) => item.id === job.id)) return prev;
      return [
        {
          id: job.id,
          title: job.title,
          company: job.company,
          sourceName: job.sourceName,
          applyUrl: job.applyUrl,
          appliedAt: new Date().toISOString(),
          matchScore: job.matchScore
        },
        ...prev
      ];
    });
    handleSaveJobToTracker(job, 'applied');
  };

  const handleAnalyzeJobLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPaidPlan) {
      if (!isAuthenticated) {
        onOpenAuthModal?.(applyUi.authRequiredPrompt);
      } else {
        onOpenPricingModal?.(analyzerUi.paidPlanRequiredMsg);
      }
      return;
    }
    const cleanUrl = jobUrlInput.trim();
    const cleanText = pastedJobText.trim();
    if (!cleanUrl && cleanText.length < 20) {
      setUrlAnalysisError(analyzerUi.errEmpty);
      return;
    }

    setIsAnalyzingJob(true);
    setUrlAnalysisError(null);
    setHasAppliedUrlAdaptation(false);
    try {
      const res = await authorizedFetch('/api/jobs/analyze-url', {
        method: 'POST',
        body: JSON.stringify({
          jobUrl: cleanUrl || undefined,
          pastedJobText: cleanText || undefined,
          cvData: cv,
          language: siteLanguage,
          adaptCv: true
        })
      });
      const json = await res.json().catch(() => ({}));

      if (res.status === 401) {
        if (onOpenAuthModal) onOpenAuthModal(analyzerUi.subtitle);
        return;
      }
      if (res.status === 402 || res.status === 403) {
        if (onOpenPricingModal) {
          onOpenPricingModal(json?.error || analyzerUi.subtitle);
        } else {
          setUrlAnalysisError(json?.error || analyzerUi.errGeneric);
        }
        return;
      }
      if (res.status === 429) {
        window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
        setUrlAnalysisError(json?.error || analyzerUi.errGeneric);
        return;
      }
      if (json?.needsManualPaste) {
        setShowPasteField(true);
        setUrlAnalysisError(json?.reason || json?.error || analyzerUi.errGeneric);
        return;
      }
      if (!res.ok) {
        throw new Error(json?.error || analyzerUi.errGeneric);
      }

      window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
      const result = json as UrlJobAnalysisResult;
      setUrlAnalysisResult(result);
      if (result.cleanedJobDescription && onSetJobDescription) {
        onSetJobDescription(result.cleanedJobDescription);
      }
    } catch (err: any) {
      setUrlAnalysisError(err?.message || analyzerUi.errGeneric);
    } finally {
      setIsAnalyzingJob(false);
    }
  };

  const handleApplyUrlAdaptationToCv = () => {
    if (!urlAnalysisResult?.adaptedCV) return;
    const adapted = urlAnalysisResult.adaptedCV;
    const nextSummary =
      typeof adapted.summary === 'string' && adapted.summary.trim()
        ? adapted.summary.trim()
        : cv.summary;
    const nextComps =
      Array.isArray(adapted.competencies) && adapted.competencies.length > 0
        ? adapted.competencies
            .filter((c) => c && (c.category || c.description))
            .map((c, idx) => ({
              id: cv.competencies[idx]?.id || `comp-job-${Date.now()}-${idx}`,
              category: String(c.category || ''),
              description: String(c.description || '')
            }))
        : cv.competencies;

    const expPatchMap = new Map<number, string[]>();
    if (Array.isArray(adapted.experiences)) {
      for (const item of adapted.experiences) {
        if (typeof item?.index === 'number' && Array.isArray(item.highlights) && item.highlights.length > 0) {
          expPatchMap.set(item.index, item.highlights.map(String).filter(Boolean));
        }
      }
    }
    const nextExperiences = cv.experiences.map((exp, idx) => {
      const patched = expPatchMap.get(idx);
      return patched ? { ...exp, highlights: patched } : exp;
    });

    if (onUpdateCV) {
      onUpdateCV({
        ...cv,
        summary: nextSummary,
        competencies: nextComps,
        experiences: nextExperiences
      });
    }
    if (urlAnalysisResult.cleanedJobDescription && onSetJobDescription) {
      onSetJobDescription(urlAnalysisResult.cleanedJobDescription);
    }
    setHasAppliedUrlAdaptation(true);
    showSuccess(analyzerUi.adaptedToastTitle, analyzerUi.adaptedToastMsg);
  };

  const appliedJobIds = useMemo(() => new Set(appliedJobs.map((j) => j.id)), [appliedJobs]);
  const trackedAppIds = useMemo(() => new Set(trackedApps.map((a) => a.id)), [trackedApps]);
  const dueFollowUpsCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return trackedApps.filter(
      (a) =>
        Boolean(a.followUpDate) &&
        a.followUpDate! <= today &&
        a.status !== 'rejected' &&
        a.status !== 'offer'
    ).length;
  }, [trackedApps]);

  const activePrefCount =
    preferences.countries.length +
    preferences.provinces.length +
    preferences.targetRoles.length +
    preferences.contractTypes.length;

  const compatibleCount = data?.compatibleCount ?? 0;
  const totalCompatibleAllSources = data?.totalCompatibleAllSources ?? compatibleCount;
  const totalPlatformJobs = data?.totalPlatformJobs ?? 0;
  const jobs = data?.matchedJobs ?? [];
  const sourceCounts = data?.sourceCounts ?? {};
  const sectorCounts = data?.sectorCounts ?? {};
  const sectorLabels = JOB_SECTOR_LABELS[siteLanguage] || JOB_SECTOR_LABELS.en;
  const totalAllSectorsCount = Object.values(sectorCounts).reduce(
    (sum, n) => sum + (Number.isFinite(Number(n)) ? Number(n) : 0),
    0
  );

  return (
    <div className="space-y-4">
      {/* HERO CONVERSION FEATURE: APLICAR A VAGAS POR LINK OU TEXTO */}
      <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/70 rounded-xl p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{analyzerUi.badge}</span>
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-slate-950 dark:text-white tracking-tight">
            {analyzerUi.title}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {analyzerUi.subtitle}
          </p>
        </div>

        <form onSubmit={handleAnalyzeJobLink} className="space-y-2.5">
          <div className="relative flex items-center">
            <Link2 className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="url"
              value={jobUrlInput}
              onChange={(e) => setJobUrlInput(e.target.value)}
              placeholder={analyzerUi.urlPh}
              className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPasteField((prev) => !prev)}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 underline"
            >
              {showPasteField ? analyzerUi.pasteHide : analyzerUi.pasteToggle}
            </button>
          </div>

          {showPasteField && (
            <textarea
              rows={4}
              value={pastedJobText}
              onChange={(e) => setPastedJobText(e.target.value)}
              placeholder={analyzerUi.pastePh}
              className="w-full text-xs p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          )}

          {urlAnalysisError && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{urlAnalysisError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!hasPaidPlan || isAnalyzingJob}
            className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-xs touch-manipulation ${
              !hasPaidPlan
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white'
            }`}
          >
            {!hasPaidPlan ? (
              <Lock className="w-4 h-4 shrink-0" />
            ) : isAnalyzingJob ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Wand2 className="w-4 h-4 shrink-0" />
            )}
            <span>{isAnalyzingJob ? analyzerUi.analyzingBtn : analyzerUi.analyzeBtn}</span>
          </button>

          {!hasPaidPlan && (
            <button
              type="button"
              onClick={handleLockedJobClick}
              className="w-full py-2 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
              <span>{analyzerUi.paidPlanUnlockCta}</span>
            </button>
          )}
        </form>

        {urlAnalysisResult && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-950 dark:text-white truncate">
                  {urlAnalysisResult.jobTitle}
                </p>
                {(urlAnalysisResult.company || urlAnalysisResult.location) && (
                  <p className="text-xs text-slate-500 truncate">
                    {[urlAnalysisResult.company, urlAnalysisResult.location].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-mono font-bold tabular-nums shrink-0">
                {analyzerUi.compatLabel}: {urlAnalysisResult.compatibilityScore}/100
              </div>
            </div>

            {urlAnalysisResult.matchingKeywords.length > 0 && (
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-emerald-700 block">
                  {analyzerUi.matchedTitle}
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {urlAnalysisResult.matchingKeywords.slice(0, 8).join(', ')}
                </p>
              </div>
            )}

            {urlAnalysisResult.missingKeywords.length > 0 && (
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-amber-700 block">
                  {analyzerUi.missingTitle}
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {urlAnalysisResult.missingKeywords.slice(0, 8).join(', ')}
                </p>
              </div>
            )}

            {urlAnalysisResult.suggestions.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {urlAnalysisResult.suggestions.slice(0, 3).map((tip, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}

            {urlAnalysisResult.adaptedCV && onUpdateCV && (
              <button
                type="button"
                onClick={handleApplyUrlAdaptationToCv}
                disabled={hasAppliedUrlAdaptation}
                className={`w-full min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                  hasAppliedUrlAdaptation
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {hasAppliedUrlAdaptation ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {hasAppliedUrlAdaptation ? analyzerUi.adaptedDoneBtn : analyzerUi.adaptNowBtn}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const nowIso = new Date().toISOString();
                const app = normalizeJobApplication(
                  {
                    id: createApplicationId(`${urlAnalysisResult.company}-${urlAnalysisResult.jobTitle}-${jobUrlInput || ''}`),
                    title: urlAnalysisResult.jobTitle,
                    company: urlAnalysisResult.company || 'Target Company',
                    location: urlAnalysisResult.location || undefined,
                    applyUrl: jobUrlInput.trim() || undefined,
                    status: 'saved',
                    matchScore: urlAnalysisResult.compatibilityScore,
                    resumeTitle: cv.personalDetails?.title || undefined,
                    jobDescription: (urlAnalysisResult.cleanedJobDescription || pastedJobText || '').slice(0, 3800),
                    createdAt: nowIso,
                    updatedAt: nowIso
                  },
                  trackerOwnerId
                );
                void handleUpsertTrackedApp(app);
                showSuccess(trackerCopy.savedToastTitle, `${app.title} — ${app.company}`);
              }}
              className="w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{trackerCopy.saveToTrackerBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* 3-Step Guided Application Helper (Visible in Guided Mode) */}
      {guideMode === 'guided' && (
        <div className="bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
            <LightbulbStepBadge step={1} active />
            <span className="leading-snug">{applyUi.guide1}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
            <LightbulbStepBadge step={2} active />
            <span className="leading-snug">{applyUi.guide2}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
            <LightbulbStepBadge step={3} active />
            <span className="leading-snug">{applyUi.guide3}</span>
          </div>
        </div>
      )}

      {/* Clean View Switcher: Matched Jobs vs My Applications */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
        <button
          type="button"
          onClick={() => setViewTab('matches')}
          className={`flex-1 py-1.5 px-3 rounded-lg font-semibold transition-colors whitespace-nowrap tabular-nums ${
            viewTab === 'matches'
              ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-bold'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950'
          }`}
        >
          {applyUi.tabMatches} ({compatibleCount})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('applied')}
          className={`flex-1 py-1.5 px-3 rounded-lg font-semibold transition-colors whitespace-nowrap tabular-nums ${
            viewTab === 'applied'
              ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-bold'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950'
          }`}
        >
          {trackerCopy.heading} ({trackedApps.length})
          {dueFollowUpsCount > 0 && (
            <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold">
              {dueFollowUpsCount}
            </span>
          )}
        </button>
      </div>

      {viewTab === 'applied' ? (
        <JobApplicationTracker
          applications={trackedApps}
          isCloudSynced={isTrackerCloudSynced}
          onUpsert={handleUpsertTrackedApp}
          onUpdateStatus={handleUpdateTrackedStatus}
          onDelete={handleDeleteTrackedApp}
          onDiscoverJobs={() => setViewTab('matches')}
          onTailorForApplication={(desc, tab) => onApplyJobToTailor(desc, tab)}
          activeResumeLabel={cv.personalDetails?.title || undefined}
        />
      ) : (
        <>
      {/* Header & Live Multi-Portal Count Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
              <h2 className="text-sm font-bold text-slate-950 dark:text-white tracking-tight">
                {ui.title}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {ui.subtitlePrefix}{' '}
              <span className="font-semibold text-slate-800">
                LinkedIn, Jobartis, AngoEmprego, {ui.sources.radar}, Remotive, Himalayas, Arbeitnow, Jobicy, RemoteOK &amp; Working Nomads
              </span>{' '}
              {ui.subtitleMiddle}{' '}
              <span className="font-semibold text-slate-900">
                {preferences.targetRoles.length > 0
                  ? preferences.targetRoles.join(', ')
                  : [
                      ...(cv.experiences || []).slice(0, 2).map((e) => e.role).filter(Boolean),
                      ...(cv.educations || []).slice(0, 1).map((ed) => ed.degree).filter(Boolean)
                    ].join(' · ') ||
                    cv.personalDetails?.title ||
                    ui.subtitleDefaultProfile}
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => void fetchMatches()}
            disabled={isLoading}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{ui.refreshBtn}</span>
          </button>
        </div>

        {/* Quantitative Readout Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-slate-100 pt-3 gap-3">
          <div>
            <span className="text-[11px] font-medium text-slate-500 block">
              {ui.compatibleJobs}
            </span>
            <span className="text-xl font-extrabold text-slate-950 tabular-nums">
              {isLoading && !data ? '—' : compatibleCount.toLocaleString(intlLocale)}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-medium text-slate-500 block">
              {ui.indexedPool}
            </span>
            <span className="text-xl font-bold text-slate-800 tabular-nums">
              {totalPlatformJobs > 0 ? totalPlatformJobs.toLocaleString(intlLocale) : '—'}
            </span>
            {data?.isWarmingUpCatalog && (
              <span className="block text-[10px] text-blue-600 font-medium mt-0.5">
                A indexar portais em tempo real...
              </span>
            )}
          </div>

          <div className="col-span-2 sm:col-span-1">
            <span className="text-[11px] font-medium text-slate-500 block">
              {ui.analyzedCriteria}
            </span>
            <span className="text-xs font-medium text-slate-700 line-clamp-1 mt-1">
              {data?.profileQueriesUsed?.length
                ? data.profileQueriesUsed.join(', ')
                : cv.personalDetails?.title || ui.fullProfile}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Configuration Panel: Countries, Roles & Contract Types */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70">
          <button
            type="button"
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className="flex items-center gap-2 text-left min-w-0 flex-1"
          >
            <SlidersHorizontal className="w-4 h-4 text-slate-800 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-950 block">
                {ui.configTitle}
              </span>
              <span className="text-[11px] text-slate-500 block truncate">
                {activePrefCount > 0
                  ? `${preferences.countries.length} ${ui.configSummaryCountries} · ${preferences.targetRoles.length} ${ui.configSummaryRoles} · ${preferences.contractTypes.length} ${ui.configSummaryContracts} ${ui.configSummaryAuto}`
                  : ui.configSummaryEmpty}
              </span>
            </div>
            {isConfigOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0 ml-auto" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 ml-auto" />
            )}
          </button>

          {activePrefCount > 0 && (
            <button
              type="button"
              onClick={handleResetPreferences}
              className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              title={ui.clearTitle}
            >
              <RotateCcw className="w-3 h-3" />
              <span>{ui.clearBtn}</span>
            </button>
          )}
        </div>

        {isConfigOpen && (
          <div className="p-4 border-t border-slate-200 space-y-4">
            {/* 1. Target Roles */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                {ui.targetRolesLabel}
              </label>

              <form onSubmit={handleAddCustomRole} className="flex items-center gap-2">
                <input
                  type="text"
                  value={customRoleInput}
                  onChange={(e) => setCustomRoleInput(e.target.value)}
                  placeholder={ui.rolePlaceholder}
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:bg-white"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{ui.addBtn}</span>
                </button>
              </form>

              {(preferences.targetRoles.length > 0 || suggestedRoles.length > 0) && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {preferences.targetRoles.map((role) => (
                    <button
                      key={`active-role-${role}`}
                      type="button"
                      onClick={() => toggleTargetRole(role)}
                      className="px-2.5 py-1 bg-slate-900 text-white rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors hover:bg-slate-800"
                    >
                      <span>{role}</span>
                      <X className="w-3 h-3 text-slate-300" />
                    </button>
                  ))}

                  {suggestedRoles
                    .filter(
                      (sug) =>
                        !preferences.targetRoles.some(
                          (r) => r.toLowerCase() === sug.toLowerCase()
                        )
                    )
                    .map((sug) => (
                      <button
                        key={`sug-role-${sug}`}
                        type="button"
                        onClick={() => toggleTargetRole(sug)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3 text-slate-500" />
                        <span>{sug}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* 2. Preferred Countries & Provinces Worldwide */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                {ui.countriesLabel}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COUNTRY_CODES.map((countryCode) => {
                  const selected = preferences.countries.some(
                    (c) => (resolveCountryEntry(c)?.code || c) === countryCode
                  );
                  return (
                    <button
                      key={countryCode}
                      type="button"
                      onClick={() => toggleCountry(countryCode)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {getCountryDisplayName(countryCode, siteLanguage)}
                    </button>
                  );
                })}
              </div>

              {/* Any Extra Selected Countries outside quick shortcuts */}
              {preferences.countries.some((c) => {
                const resolved = resolveCountryEntry(c)?.code || c;
                return !(QUICK_COUNTRY_CODES as readonly string[]).includes(resolved);
              }) && (
                <div className="flex flex-wrap gap-1.5">
                  {preferences.countries
                    .filter((c) => {
                      const resolved = resolveCountryEntry(c)?.code || c;
                      return !(QUICK_COUNTRY_CODES as readonly string[]).includes(resolved);
                    })
                    .map((c) => (
                      <button
                        key={`extra-country-${c}`}
                        type="button"
                        onClick={() => toggleCountry(c)}
                        className="px-2.5 py-1 bg-slate-900 text-white rounded-md text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
                      >
                        <span>{getCountryDisplayName(c, siteLanguage)}</span>
                        <X className="w-3 h-3 text-slate-300" />
                      </button>
                    ))}
                </div>
              )}

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) toggleCountry(e.target.value);
                }}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-slate-400"
              >
                <option value="">{locUi.addAnyCountryLabel}</option>
                {sortedWorldCountries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {siteLanguage === 'pt' ? c.namePt : c.nameEn}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Preferred Contract Types */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                {ui.contractsLabel}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CONTRACT_TYPE_IDS.map((ctId) => {
                  const selected = preferences.contractTypes.includes(ctId);
                  return (
                    <button
                      key={ctId}
                      type="button"
                      onClick={() => toggleContractType(ctId)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {ui.contracts[ctId] || ctId}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filter & Search Bar + Global Country/Province Filter + Portal Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        {/* View Scope Toggle: Adapted to Work Experience & Education vs View All Jobs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              {scopeUi.scopeLabel}
            </span>
            <span className="text-[11px] text-slate-600 block">
              {showAllJobs ? scopeUi.allJobsHint : scopeUi.adaptedHint}
            </span>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowAllJobs(false);
                setAreaFilter('all');
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                !showAllJobs
                  ? 'bg-white text-slate-950 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {scopeUi.adaptedBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAllJobs(true);
                setApplyPrefsInAllMode(false);
                setAreaFilter('all');
                setSourceFilter('all');
                setWorkplaceFilter('all');
                setSearchInput('');
                setActiveSearch('');
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                showAllJobs
                  ? 'bg-blue-600 text-white shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {scopeUi.allJobsBtn}
            </button>
          </div>
        </div>

        {showAllJobs &&
          (preferences.countries.length > 0 ||
            preferences.provinces.length > 0 ||
            preferences.contractTypes.length > 0) && (
            <div
              className={`px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                applyPrefsInAllMode
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-blue-50/70 border-blue-200'
              }`}
            >
              <span className={applyPrefsInAllMode ? 'text-amber-900 font-medium' : 'text-blue-900 font-medium'}>
                {applyPrefsInAllMode
                  ? preferences.countries.length > 0
                    ? isPtUi
                      ? `Filtro de país/região ativo (${preferences.countries.map((c) => getCountryDisplayName(c, siteLanguage)).join(', ')}) a limitar as vagas mostradas.`
                      : `Country/region filter active (${preferences.countries.map((c) => getCountryDisplayName(c, siteLanguage)).join(', ')}) limiting displayed roles.`
                    : isPtUi
                    ? 'Filtros de localização/contrato ativos a limitar as vagas mostradas.'
                    : 'Location/contract filters are currently limiting displayed roles.'
                  : isPtUi
                  ? 'A mostrar vagas de todo o mundo (os filtros de país/contrato foram ignorados para exibir todas as vagas).'
                  : 'Showing worldwide jobs (country and contract filters paused so all open roles appear).'}
              </span>
              <button
                type="button"
                onClick={() => setApplyPrefsInAllMode((prev) => !prev)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-md text-[11px] font-bold whitespace-nowrap transition-colors"
              >
                {applyPrefsInAllMode
                  ? isPtUi ? 'Ver todo o mundo' : 'Show worldwide'
                  : isPtUi ? 'Aplicar o meu filtro de país' : 'Apply my country filter'}
              </button>
            </div>
          )}

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={ui.searchPlaceholder}
              className="w-full min-h-[42px] pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[42px] px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {ui.filterBtn}
          </button>
          {activeSearch && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveSearch('');
              }}
              className="min-h-[42px] px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap shrink-0"
            >
              {ui.clearFilterBtn}
            </button>
          )}
        </form>

        {/* Visible World Country + Province / State Cascading Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {locUi.countryLabel}
            </label>
            <select
              value={activePrimaryCountryCode}
              onChange={(e) => handleSelectPrimaryCountry(e.target.value)}
              aria-label={locUi.countryLabel}
              className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium focus:outline-none focus:border-blue-600 focus:bg-white"
            >
              <option value="">{locUi.allCountries}</option>
              <optgroup label={locUi.popularGroup}>
                {QUICK_COUNTRY_CODES.map((code) => (
                  <option key={`pop-${code}`} value={code}>
                    {getCountryDisplayName(code, siteLanguage)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={locUi.allCountriesGroup}>
                {sortedWorldCountries.map((country) => (
                  <option key={`all-${country.code}`} value={country.code}>
                    {siteLanguage === 'pt' ? country.namePt : country.nameEn}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {locUi.provinceLabel}
            </label>
            <select
              value={availableProvinces.includes(preferences.provinces[0] || '') ? preferences.provinces[0] : ''}
              onChange={(e) => {
                setCustomProvinceInput('');
                handleSelectProvince(e.target.value);
              }}
              aria-label={locUi.provinceLabel}
              className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium focus:outline-none focus:border-blue-600 focus:bg-white"
            >
              <option value="">{locUi.allProvinces}</option>
              {availableProvinces.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Custom Province / City Search */}
        <form onSubmit={handleApplyCustomProvince} className="flex items-center gap-2">
          <input
            type="text"
            value={customProvinceInput}
            onChange={(e) => setCustomProvinceInput(e.target.value)}
            placeholder={locUi.customProvPh}
            className="flex-1 min-w-0 min-h-[38px] px-3 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:bg-white"
          />
          <button
            type="submit"
            className="min-h-[38px] px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {locUi.applyCustomProv}
          </button>
          {preferences.provinces.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCustomProvinceInput('');
                handleSelectProvince('');
              }}
              className="min-h-[38px] px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              ✕
            </button>
          )}
        </form>

        {/* Professional Area / Sector Filter Bar */}
        <div className="space-y-1.5 border-t border-slate-100 pt-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            {locUi.areaLabel}
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {JOB_SECTOR_ORDER.map((sectorId) => {
              const countVal =
                sectorId === 'all' ? totalAllSectorsCount : sectorCounts[sectorId] ?? 0;
              return (
                <button
                  key={sectorId}
                  type="button"
                  onClick={() => setAreaFilter(sectorId)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    areaFilter === sectorId
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sectorLabels[sectorId]}
                  {data && countVal > 0 ? ` (${countVal})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {SOURCE_IDS.map((tabId) => {
            const countVal =
              tabId === 'all' ? totalCompatibleAllSources : sourceCounts[tabId] ?? 0;
            if (tabId !== 'all' && data && countVal === 0 && sourceFilter !== tabId) {
              return null;
            }
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setSourceFilter(tabId)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  sourceFilter === tabId
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {ui.sources[tabId] || tabId}
                {data ? ` (${countVal})` : ''}
              </button>
            );
          })}
        </div>

        {/* Workplace Filter */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-t border-slate-100 pt-2">
          {(['all', 'remote', 'hybrid', 'onsite'] as const).map((wpId) => (
            <button
              key={wpId}
              type="button"
              onClick={() => setWorkplaceFilter(wpId)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                workplaceFilter === wpId
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {ui.workplaces[wpId]}
            </button>
          ))}
        </div>
      </div>

      {/* Results List / States */}
      {error ? (
        <div className="bg-white border border-rose-200 rounded-xl p-5 text-center space-y-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => void fetchMatches()}
            className="px-3.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            {ui.retryBtn}
          </button>
        </div>
      ) : isLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="p-4 space-y-2 animate-pulse">
              <div className="flex items-center justify-between gap-4">
                <div className="h-4 bg-slate-200 rounded w-2/3" />
                <div className="h-4 bg-slate-200 rounded w-16" />
              </div>
              <div className="h-3 bg-slate-100 rounded w-1/2" />
              <div className="h-3 bg-slate-100 rounded w-3/4" />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
          <Globe className="w-6 h-6 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900">
              {ui.emptyTitle}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {ui.emptyDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!showAllJobs && (
              <button
                type="button"
                onClick={() => {
                  setShowAllJobs(true);
                  setApplyPrefsInAllMode(false);
                  setAreaFilter('all');
                  setSourceFilter('all');
                  setWorkplaceFilter('all');
                  setSearchInput('');
                  setActiveSearch('');
                }}
                className="px-3.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
              >
                {scopeUi.allJobsBtn}
              </button>
            )}
            {(activeSearch || workplaceFilter !== 'all' || sourceFilter !== 'all' || areaFilter !== 'all' || activePrefCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveSearch('');
                  setWorkplaceFilter('all');
                  setSourceFilter('all');
                  setAreaFilter('all');
                  handleResetPreferences();
                }}
                className="px-3.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                {ui.resetFiltersBtn}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {selectedForPilotMap.size > 0 && (
            <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-xl bg-slate-950 text-white border border-blue-500/40 shadow-lg">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <CheckSquare className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="tabular-nums">
                  {selectedForPilotMap.size}{' '}
                  {isPtUi
                    ? selectedForPilotMap.size === 1
                      ? 'vaga selecionada para preparação automática'
                      : 'vagas selecionadas para preparação automática'
                    : selectedForPilotMap.size === 1
                    ? 'job selected for assisted preparation'
                    : 'jobs selected for assisted preparation'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedForPilotMap(new Map())}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  {isPtUi ? 'Limpar' : 'Clear'}
                </button>
                <button
                  type="button"
                  onClick={handleSendSelectedToPilot}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isPtUi ? 'Preparar no CareerPilot AI' : 'Prepare in CareerPilot AI'}
                  </span>
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {jobs.map((job, idx) => {
            const scoreTone =
              job.matchScore >= 72
                ? 'text-emerald-700'
                : job.matchScore >= 52
                ? 'text-amber-700'
                : 'text-slate-700';
            const wpLabel = ui.workplaces[job.workplace as keyof typeof ui.workplaces] || String(job.workplace || '');
            const locationText =
              job.locations && job.locations.length > 0
                ? job.locations.slice(0, 2).map((l) => String(l)).join(', ')
                : wpLabel || ui.workplaces.remote;
            const contractLabel = job.employmentType
              ? ui.contracts[job.employmentType] || String(job.employmentType)
              : null;
            const salaryLabel = formatSalaryDisplay(job.salary, ui.periodUnits, intlLocale);

            return (
              <article
                key={`${job.id}::${idx}`}
                className="p-4 hover:bg-slate-50/70 transition-colors space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {hasPaidPlan ? (
                      <a
                        href={getSafeExternalHttpUrl(job.applyUrl)}
                        onClick={handleExternalLinkClick}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-bold text-slate-950 hover:text-blue-700 transition-colors leading-snug block"
                      >
                        {String(job.title || '')}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleLockedJobClick}
                        className="text-left text-sm font-bold text-slate-950 hover:text-amber-700 transition-colors leading-snug block"
                      >
                        {String(job.title || '')}
                      </button>
                    )}
                    <p className="text-xs text-slate-600 mt-1">
                      <span className="font-semibold text-slate-800">{String(job.company || '')}</span>
                      {job.sector ? (
                        <>
                          {' · '}
                          <span className="font-semibold text-blue-700">
                            {getJobSectorLabel(job.sector, siteLanguage)}
                          </span>
                        </>
                      ) : null}
                      {' · '}
                      <span className="font-semibold text-slate-700">{String(job.sourceName || '')}</span>
                      {' · '}
                      <span>{wpLabel}</span>
                      {contractLabel ? (
                        <>
                          {' · '}
                          <span>{contractLabel}</span>
                        </>
                      ) : null}
                      {' · '}
                      <span>{locationText}</span>
                      {' · '}
                      <span className="tabular-nums">{formatRelativeDate(job.postedAt, ui, intlLocale)}</span>
                      {showAllJobs && typeof job.isAdaptedToProfile === 'boolean' && (
                        <>
                          {' · '}
                          <span
                            className={`font-semibold ${
                              job.isAdaptedToProfile ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {job.isAdaptedToProfile ? scopeUi.badgeAdapted : scopeUi.badgeOtherArea}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-sm font-extrabold tabular-nums block ${scoreTone}`}>
                      {job.matchScore}%
                    </span>
                    <span className="text-[11px] text-slate-500 block">{ui.matchLabel}</span>
                  </div>
                </div>

                {(job.matchedKeywords.length > 0 || salaryLabel) && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {job.matchedKeywords.length > 0 && (
                      <span>
                        <span className="font-semibold text-slate-800">{ui.inYourCvLabel}</span>{' '}
                        {job.matchedKeywords.map((k) => String(k)).join(', ')}
                      </span>
                    )}
                    {job.matchedKeywords.length > 0 && salaryLabel ? ' · ' : ''}
                    {salaryLabel && (
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {ui.salaryLabel} {salaryLabel}
                      </span>
                    )}
                  </p>
                )}

                {(job.languageNote || job.locationNote) && (
                  <p className="text-[11px] text-amber-800/90 leading-snug">
                    {[job.locationNote, job.languageNote].filter(Boolean).join(' · ')}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {hasPaidPlan ? (
                      <a
                        href={getSafeExternalHttpUrl(job.applyUrl)}
                        onClick={handleExternalLinkClick}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          appliedJobIds.has(job.id)
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-2xs'
                        }`}
                      >
                        {appliedJobIds.has(job.id) ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{applyUi.appliedBadge}</span>
                          </>
                        ) : (
                          <>
                            {guideMode === 'guided' && <Lightbulb className="w-3.5 h-3.5" />}
                            <span>{applyUi.applyNowBtn}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </>
                        )}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleLockedJobClick}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-2xs"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{applyUi.applyNowBtn}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(() => {
                      const isPilotSelected = selectedForPilotMap.has(job.id);
                      return (
                        <button
                          type="button"
                          onClick={() => toggleSelectForPilot(job)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                            isPilotSelected
                              ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-blue-300'
                          }`}
                          title={
                            isPtUi
                              ? 'Selecionar vaga para o agente CareerPilot AI preparar (para antes do Submit)'
                              : 'Select job for CareerPilot AI preparation (stops before Submit)'
                          }
                        >
                          {isPilotSelected ? (
                            <CheckSquare className="w-3.5 h-3.5" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>
                            {isPilotSelected
                              ? isPtUi
                                ? 'Selecionada'
                                : 'Selected'
                              : isPtUi
                              ? 'Selecionar'
                              : 'Select'}
                          </span>
                        </button>
                      );
                    })()}

                    {(() => {
                      const isTracked = trackedAppIds.has(createApplicationId(job.id));
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            isTracked ? setViewTab('applied') : handleSaveJobToTracker(job, 'saved')
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                            isTracked
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isTracked ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>{trackerCopy.savedInTrackerBtn}</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>{trackerCopy.saveToTrackerBtn}</span>
                            </>
                          )}
                        </button>
                      );
                    })()}

                    <button
                      type="button"
                      disabled={tailoringJobId === job.id}
                      onClick={() => void handleTailorForJob(job, 'ats')}
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {tailoringJobId === job.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Target className="w-3.5 h-3.5 text-amber-600" />
                      )}
                      <span>{ui.adaptAtsBtn}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Auto-scroll Sentinel & Pagination / Load More Footer */}
          {data?.hasMore && <div ref={loadMoreSentinelRef} className="h-1 w-full" aria-hidden="true" />}
          <div className="p-4 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-600 tabular-nums">
              {isPtUi ? 'A mostrar' : 'Showing'}{' '}
              <strong className="text-slate-900">{jobs.length.toLocaleString(intlLocale)}</strong>{' '}
              {isPtUi ? 'de' : 'of'}{' '}
              <strong className="text-slate-900">{compatibleCount.toLocaleString(intlLocale)}</strong>{' '}
              {isPtUi ? 'vagas sincronizadas' : 'synced jobs'}
              {totalPlatformJobs > compatibleCount
                ? ` · ${isPtUi ? 'Total nos portais' : 'Total across portals'}: ${totalPlatformJobs.toLocaleString(intlLocale)}`
                : ''}
            </span>

            {data?.hasMore && (
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => void loadMoreJobs()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isLoadingMore ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {isLoadingMore
                    ? isPtUi ? 'A carregar mais vagas...' : 'Loading more jobs...'
                    : showAllJobs
                    ? isPtUi ? 'Carregar próximo lote (+500 vagas)' : 'Load next batch (+500 jobs)'
                    : isPtUi ? 'Carregar mais vagas' : 'Load more jobs'}
                </span>
              </button>
            )}
          </div>
        </div>
        </div>
      )}
        </>
      )}

      {/* 2-Step Quick Apply Assistant Modal */}
      {quickApplyJob && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-2 min-w-0">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-sm font-bold text-slate-950 dark:text-white truncate">
                  {applyUi.modalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickApplyJob(null)}
                aria-label={applyUi.closeBtn}
                className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Role summary header */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                    {quickApplyJob.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {quickApplyJob.company} · {quickApplyJob.sourceName}
                  </p>
                </div>
                <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                  {quickApplyJob.matchScore}%
                </span>
              </div>

              {/* 2-Step Lightbulb Stepper */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickApplyStep(1)}
                  className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                    quickApplyStep === 1
                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-400 text-slate-950 dark:text-white font-bold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <LightbulbStepBadge step={1} active={quickApplyStep === 1} completed={quickApplyStep === 2} />
                  <span className="truncate">{applyUi.step1Heading}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickApplyStep(2)}
                  className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                    quickApplyStep === 2
                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-400 text-slate-950 dark:text-white font-bold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <LightbulbStepBadge step={2} active={quickApplyStep === 2} completed={appliedJobIds.has(quickApplyJob.id)} />
                  <span className="truncate">{applyUi.step2Heading}</span>
                </button>
              </div>

              {quickApplyStep === 1 ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {applyUi.step1Desc}
                  </p>

                  {quickApplyJob.matchedKeywords.length > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{ui.inYourCvLabel}</span>{' '}
                      {quickApplyJob.matchedKeywords.join(', ')}
                    </p>
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={tailoringJobId === quickApplyJob.id}
                      onClick={() => {
                        const targetJob = quickApplyJob;
                        setQuickApplyJob(null);
                        void handleTailorForJob(targetJob, 'ai');
                      }}
                      className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Wand2 className="w-4 h-4 shrink-0" />
                      <span>{applyUi.tailorWithAiBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuickApplyStep(2)}
                      className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>{applyUi.useCurrentCvBtn}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {applyUi.step2Desc}
                  </p>

                  <div className="space-y-2 pt-1">
                    {hasPaidPlan ? (
                      <a
                        href={getSafeExternalHttpUrl(quickApplyJob.applyUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>{applyUi.openOfficialLinkBtn} ({quickApplyJob.sourceName})</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleLockedJobClick}
                        className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>{applyUi.openOfficialLinkBtn} ({quickApplyJob.sourceName})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        handleMarkAsApplied(quickApplyJob);
                        setQuickApplyJob(null);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                        appliedJobIds.has(quickApplyJob.id)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900'
                      }`}
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>
                        {appliedJobIds.has(quickApplyJob.id)
                          ? applyUi.alreadyAppliedBtn
                          : applyUi.markAppliedBtn}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuickApplyStep(1)}
                      className="w-full py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      {applyUi.backToStep1Btn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
