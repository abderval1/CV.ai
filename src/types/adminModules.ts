import { SubscriptionPlan, UserRole } from './cv';

// -------------------------------------------------------------
// 1. Dashboard Financeiro e Métricas SaaS
// -------------------------------------------------------------
export interface FinancialMetrics {
  mrr: number; // Monthly Recurring Revenue
  arr: number; // Annual Run Rate
  oneOffDownloadsRevenue: number; // Vendas avulsas / downloads avulsos
  averageTicket: number; // Ticket Médio
  churnRate: number; // Taxa de Cancelamento em %
  arpu: number; // Average Revenue Per User
  estimatedLtv: number; // Lifetime Value estimado
  cacRatio: number; // LTV / CAC ratio
  activeTrialConversion: number; // Taxa de conversão de teste/free para pago (%)
  grossMarginPercent: number; // Margem de contribuição bruta
  monthlyGrowthRate: number; // Taxa de crescimento MoM (%)
  cohortRetention: Array<{
    month: string;
    newUsers: number;
    retainedMonth1: number;
    retainedMonth2: number;
    retainedMonth3: number;
  }>;
  actionableInsights: Array<{
    id: string;
    type: 'opportunity' | 'risk' | 'growth' | 'efficiency';
    title: string;
    description: string;
    impact: string;
    recommendedAction: string;
  }>;
  conversionFunnel: {
    accountsCreated: number;
    resumesStarted: number;
    checkoutReached: number;
    purchasesCompleted: number;
  };
  apiCostTracking: {
    todayCostUsd: number;
    monthCostUsd: number;
    totalRevenueUsd: number;
    costToRevenuePercent: number;
    highUsageAlerts: Array<{
      userId: string;
      userName: string;
      userEmail: string;
      callsCount: number;
      costUsd: number;
      flaggedReason: string;
    }>;
  };
}

// -------------------------------------------------------------
// 2. Gestão de Inteligência Artificial e Prompts
// -------------------------------------------------------------
export type AiTaskKey =
  | 'coverLetter'
  | 'resumeSummary'
  | 'experienceOptimizer'
  | 'atsScanner'
  | 'interviewSim'
  | 'translateDoc';

export interface PromptTemplateConfig {
  id: AiTaskKey;
  name: string;
  category: 'Candidatura' | 'Otimização' | 'Tradução' | 'Simulador';
  description: string;
  systemInstruction: string;
  userPromptTemplate: string;
  variables: string[];
  temperature: number;
  preferredModel: string;
  fallbackModel: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AiModelRoutingConfig {
  primaryModel: string;
  fallbackModel: string;
  costSavingModel: string; // ex: for spell check and simple tasks
  advancedReasoningModel: string; // ex: for ATS match and career advice
  maxRetries: number;
  timeoutMs: number;
  healthStatus: Record<string, { status: 'healthy' | 'degraded' | 'down'; latencyMs: number }>;
}

export interface PlanCreditQuota {
  planId: SubscriptionPlan;
  planName: string;
  monthlyCredits: number;
  unlimited: boolean;
  maxResumes: number;
  allowAiTailor: boolean;
  allowInterviewSim: boolean;
  allowCoverLetter: boolean;
  allowAtsRadar: boolean;
}

// -------------------------------------------------------------
// 3. Gestão de Templates e Conteúdo
// -------------------------------------------------------------
export interface TemplateAdminItem {
  id: string;
  name: string;
  shortName: string;
  category: 'with_photo' | 'without_photo' | 'hybrid';
  hasPhoto: boolean;
  tierRequired: 'free' | 'pro' | 'executive';
  isActive: boolean;
  displayOrder: number;
  atsScore: number;
  badge: string;
}

export interface ProfessionSnippetExample {
  id: string;
  profession: string;
  area: 'Tecnologia' | 'Gestão & Executivo' | 'Finanças' | 'Operações' | 'Comercial' | 'Saúde' | 'Engenharia';
  sampleTitle: string;
  sampleSummary: string;
  sampleBullets: string[];
  sampleSkills: string[];
}

export interface SystemLocaleTranslation {
  languageCode: 'pt' | 'en' | 'es' | 'fr' | 'de';
  languageName: string;
  flag: string;
  sectionSummary: string;
  sectionExperiences: string;
  sectionEducations: string;
  sectionCompetencies: string;
  sectionLanguages: string;
  sectionTrainings: string;
  sectionReferences: string;
  lastUpdated: string;
}

// -------------------------------------------------------------
// 4. Gestão de Utilizadores e Suporte
// -------------------------------------------------------------
export interface ImpersonationAuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  targetUserId: string;
  targetUserEmail: string;
  action: 'started' | 'ended' | 'viewed_resume' | 'modified_resume';
  details: string;
  timestamp: string;
}

// -------------------------------------------------------------
// 5. Monetização, Planos e Marketing
// -------------------------------------------------------------
export interface SystemAnnouncementBanner {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'promo' | 'maintenance';
  active: boolean;
  targetAudience: 'all' | 'free_only' | 'paid_only';
  actionUrl?: string;
  actionLabel?: string;
  startsAt: string;
  expiresAt: string;
  dismissible: boolean;
}

// -------------------------------------------------------------
// 6. Monitorização Técnica e Segurança
// -------------------------------------------------------------
export interface TechnicalGenerationErrorLog {
  id: string;
  timestamp: string;
  userId?: string;
  userEmail?: string;
  operationType: 'pdf_export' | 'docx_export' | 'gemini_ai_call' | 'translation_api' | 'stripe_webhook';
  errorMessage: string;
  errorStack?: string;
  modelUsed?: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface GdprDataRequest {
  id: string;
  userId: string;
  userEmail: string;
  requestType: 'export_data' | 'delete_account' | 'anonymize';
  status: 'pending' | 'processing' | 'completed' | 'rejected';
  requestedAt: string;
  completedAt?: string;
  notes?: string;
}

export interface AdminRolePermission {
  role: 'super_admin' | 'support_agent' | 'content_manager';
  title: string;
  description: string;
  canViewFinances: boolean;
  canEditPrompts: boolean;
  canManageTemplates: boolean;
  canImpersonateUsers: boolean;
  canRefundOrders: boolean;
  canManagePrices: boolean;
  canViewErrorLogs: boolean;
  canProcessGdpr: boolean;
}

export const DEFAULT_RBAC_PERMISSIONS: AdminRolePermission[] = [
  {
    role: 'super_admin',
    title: 'Super Administrador (CEO / CTO)',
    description: 'Acesso total irrestrito a todos os módulos financeiros, IA, prompts, utilizadores, códigos e infraestrutura.',
    canViewFinances: true,
    canEditPrompts: true,
    canManageTemplates: true,
    canImpersonateUsers: true,
    canRefundOrders: true,
    canManagePrices: true,
    canViewErrorLogs: true,
    canProcessGdpr: true
  },
  {
    role: 'support_agent',
    title: 'Agente de Suporte e CX',
    description: 'Gestão de tickets, créditos cortesia, reembolsos autorizados, auditoria e personificação de conta para suporte técnico.',
    canViewFinances: false,
    canEditPrompts: false,
    canManageTemplates: false,
    canImpersonateUsers: true,
    canRefundOrders: true,
    canManagePrices: false,
    canViewErrorLogs: true,
    canProcessGdpr: true
  },
  {
    role: 'content_manager',
    title: 'Gestor de Conteúdo & Modelos',
    description: 'Edição de prompts sem código, catálogo de modelos de CV, biblioteca de frases e textos dos 5 idiomas.',
    canViewFinances: false,
    canEditPrompts: true,
    canManageTemplates: true,
    canImpersonateUsers: false,
    canRefundOrders: false,
    canManagePrices: false,
    canViewErrorLogs: false,
    canProcessGdpr: false
  }
];

// -------------------------------------------------------------
// 7. Planos Editáveis ao Vivo, Telemetria Frontend & Governança Global
// -------------------------------------------------------------
export interface EditablePlanConfig {
  id: 'pro' | 'executive' | 'careerpilot';
  name: string;
  tagline: string;
  priceMonthlyValue: number;
  priceQuarterlyValue?: number;
  priceSemiannualValue?: number;
  priceYearlyValue: number;
  badgeText: string;
  isPopular: boolean;
  active: boolean;
  features: string[];
  updatedAt: string;
}

export interface PlatformSettingsConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowNewRegistrations: boolean;
  enableBotProtection?: boolean;
  requirePaidPlanForExport: boolean;
  enableAiFeaturesGlobally: boolean;
  maxDailyFreeAiCalls: number;
  pixKey?: string;
  pixKeyType?: 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp';
  pixBeneficiaryName?: string;
  pixCity?: string;
  pixStaticQrImage?: string;
  pixActivationHours?: string;
  pixSupportWhatsApp?: string;
  ibanNumber?: string;
  ibanBeneficiaryName?: string;
  multicaixaExpressLabel?: string;
  stripePaymentLinks?: Record<string, string>;
  stripePaymentLinkIds?: Record<string, string>;
  updatedAt: string;
  updatedBy: string;
}

export type DeviceCategory = 'mobile' | 'desktop' | 'tablet';

export interface FunnelStepsTelemetry {
  home: number;
  rawImport: number;
  step1Personal: number;
  step2Experience: number;
  step3Education: number;
  step4Finish: number;
  completed: number;
  wordExported: number;
  pdfExported: number;
  authOpened: number;
  checkoutOpened: number;
}

export interface UxFeedbackItem {
  id: string;
  rating: number;
  category: string;
  comment: string;
  device: DeviceCategory;
  stage: string;
  createdAt: string;
  userType: 'visitor' | 'free' | 'paid';
}

export interface TrackedSessionSummary {
  sessionId: string;
  visitorId: string;
  userType?: 'guest' | 'free' | 'paid' | 'admin';
  userEmail?: string;
  userName?: string;
  ip?: string;
  country?: string;
  countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown';
  region?: string;
  city?: string;
  postal?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  isp?: string;
  org?: string;
  asn?: string;
  connectionType?: string;
  screenResolution?: string;
  language?: string;
  source?: string;
  referrer?: string;
  utmCampaign?: string;
  device: DeviceCategory;
  os: string;
  browser: string;
  startedAt: string;
  lastActiveAt: string;
  lastStage: string;
  currentPage?: string;
  lastAction?: string;
  stagesReached?: string[];
  pageViewsCount?: number;
  clicksCount?: number;
  recentClicks?: string[];
  registered: boolean;
  startedCv: boolean;
  completedCv: boolean;
  exportedWord: boolean;
  exportedPdf: boolean;
  openedCheckout?: boolean;
  abandoned: boolean;
  dropOffReason?: string;
  durationSec: number;
  isOnline?: boolean;
}

export interface TelemetryCountryStat {
  code: string;
  visits: number;
  uniqueVisitors: number;
  guests: number;
  registered: number;
  checkouts: number;
  exports: number;
  lastVisitAt: string;
  topCity?: string;
}

export interface TelemetryClickAggregate {
  count: number;
  category: string;
  label: string;
  lastClickedAt: string;
}

export interface TelemetryClickEvent {
  id: string;
  timestamp: string;
  sessionId: string;
  visitorId: string;
  userType: 'guest' | 'free' | 'paid' | 'admin';
  userEmail?: string;
  ip: string;
  country: string;
  city?: string;
  target: string;
  category: string;
  page: string;
  label: string;
}

export interface TelemetryTimeBucket {
  visits: number;
  clicks: number;
  guests: number;
  registered: number;
  checkouts?: number;
  exports?: number;
}

export interface BlockedUploadAttempt {
  id: string;
  timestamp: string;
  ip: string;
  country: string;
  reason: string;
  mimeType: string;
  fileName?: string;
}

export interface LivePresenceSnapshot {
  onlineNow: number;
  onlineGuests: number;
  onlineFree: number;
  onlinePaid: number;
  onlineAdmins: number;
  onlineByCountry: Record<string, number>;
  onlineByPage: Record<string, number>;
  activeVisitors: TrackedSessionSummary[];
  updatedAt: string;
}

export interface AnalyticsHistoryEvent {
  id: string;
  sessionId: string;
  visitorId: string;
  type: 'visit' | 'page_view' | 'click' | 'stage' | 'checkout' | 'export' | 'registered' | 'feedback' | 'session_end';
  timestamp: string;
  page: string;
  target?: string;
  label?: string;
  category?: string;
  ip?: string;
  country?: string;
  city?: string;
}

export interface GroupedVisitorSummary {
  groupKey: string;
  visitorIds: string[];
  displayName: string;
  userEmail?: string;
  userType: 'guest' | 'free' | 'paid' | 'admin';
  isOnline: boolean;
  firstSeenAt: string;
  lastActiveAt: string;
  totalSessions: number;
  totalDurationSec: number;
  totalClicks: number;
  totalPageViews: number;
  countries: string[];
  regions: string[];
  cities: string[];
  ips: string[];
  isps: string[];
  asns: string[];
  timezones: string[];
  connectionTypes: string[];
  screenResolutions: string[];
  sources: string[];
  referrers: string[];
  utmCampaigns: string[];
  devices: string[];
  osList: string[];
  browsers: string[];
  languages: string[];
  lastPage: string;
  lastAction?: string;
  stagesReached: string[];
  registered: boolean;
  startedCv: boolean;
  completedCv: boolean;
  openedCheckout: boolean;
  exportedWord: boolean;
  exportedPdf: boolean;
  topClicks: Array<{ label: string; count: number }>;
  sessions: TrackedSessionSummary[];
}

export interface FrontendTelemetryData {
  resumesStartedCount: number;
  resumesCompletedCount: number;
  resumesAbandonedCount: number;
  checkoutOpenedCount: number;
  wordExportsCount: number;
  pdfExportsCount: number;
  siteVisitsCount: number;
  uniqueVisitorsCount: number;
  guestSessionsCount?: number;
  registeredSessionsCount?: number;
  totalClicksCount?: number;
  aiCallsCount: number;
  todayAiCallsDate?: string;
  todayAiCallsCount?: number;
  estimatedTokensUsed: number;
  templateSelections: Record<string, number>;
  languageSelections: Record<string, number>;
  devices: {
    mobile: number;
    desktop: number;
    tablet: number;
  };
  operatingSystems: Record<string, number>;
  browsers: Record<string, number>;
  countries?: Record<string, TelemetryCountryStat>;
  topRegions?: Record<string, number>;
  topCities?: Record<string, number>;
  topIsps?: Record<string, number>;
  connectionTypes?: Record<string, number>;
  trafficSources?: Record<string, number>;
  utmCampaigns?: Record<string, number>;
  pageViews?: Record<string, number>;
  clickEvents?: Record<string, TelemetryClickAggregate>;
  recentClicks?: TelemetryClickEvent[];
  hourlyTraffic?: Record<string, TelemetryTimeBucket>;
  dailyTraffic?: Record<string, TelemetryTimeBucket>;
  blockedMaliciousUploads?: number;
  recentBlockedUploads?: BlockedUploadAttempt[];
  livePresence?: LivePresenceSnapshot;
  dbSyncStatus?: {
    connected: boolean;
    sessionsCount: number;
    error?: string;
    lastSyncedAt: string;
  };
  funnelSteps: FunnelStepsTelemetry;
  dropOffReasons: Record<string, number>;
  sessionDurationsSec: {
    totalSec: number;
    count: number;
  };
  uxFeedback: {
    totalRatings: number;
    sumRatings: number;
    ratingDistribution: Record<string, number>;
    positiveCount: number;
    negativeCount: number;
    recentComments: UxFeedbackItem[];
  };
  recentSessions: TrackedSessionSummary[];
  featureUsage: {
    aiTailor: number;
    atsRadar: number;
    coverLetter: number;
    interviewSim: number;
    rawImport: number;
  };
  lastUpdated: string;
}

// -------------------------------------------------------------
// 8. Logs de Auditoria de Segurança e Ações Sensíveis (Firestore)
// -------------------------------------------------------------
export type AuditLogCategory = 'subscription' | 'cv_export' | 'profile' | 'security' | 'admin';
export type AuditLogSeverity = 'info' | 'warning' | 'critical';
export type AuditLogStatus = 'success' | 'blocked' | 'failure';

export type AuditLogAction =
  | 'subscription_upgraded'
  | 'subscription_canceled'
  | 'subscription_plan_sync_blocked'
  | 'payment_order_created'
  | 'payment_order_status_changed'
  | 'cv_exported_pdf'
  | 'cv_exported_docx'
  | 'cv_exported_json'
  | 'cv_export_blocked_unauthorized'
  | 'profile_updated'
  | 'password_changed'
  | 'account_login'
  | 'account_registered'
  | 'gdpr_request_submitted'
  | 'unauthorized_access_attempt'
  | 'admin_user_modified'
  | 'impersonation_event';

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: 'user' | 'admin' | 'anonymous' | 'system';
  action: AuditLogAction;
  category: AuditLogCategory;
  severity: AuditLogSeverity;
  status: AuditLogStatus;
  targetResource: string;
  details: string;
  metadata?: Record<string, string | number | boolean>;
  userAgent?: string;
  ipAddress?: string;
}
