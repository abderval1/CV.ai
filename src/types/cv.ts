export interface PersonalDetails {
  name: string;
  title: string;
  location: string;
  phone: string;
  email: string;
  linkedin: string;
  website?: string;
  photoUrl?: string;
  showPhoto?: boolean;
}

export type TemplateStyle =
  | 'un_classic'
  | 'executive_harvard'
  | 'ats_compact'
  | 'european_modern'
  | 'european_europass'
  | 'europass_banner'
  | 'europass_sidebar'
  | 'europass_framed'
  | 'creative_split'
  | 'tech_modern'
  | 'academic_lattes'
  | 'hybrid_minimalist'
  | 'finance_wallstreet'
  | 'executive_board'
  | 'product_strategy'
  | 'modern_editorial'
  | 'engineering_blueprint'
  | 'ats_professional'
  | 'modern_professional'
  | 'reverse_chronological'
  | 'hybrid_combination'
  | 'international_standard'
  | 'executive_resume'
  | 'minimalist_professional'
  | 'skills_functional'
  | 'tech_professional'
  | 'data_science_ai'
  | 'project_based'
  | 'consulting_style'
  | 'product_manager'
  | 'business_analyst'
  | 'finance_banking'
  | 'academic_cv'
  | 'research_cv'
  | 'graduate_resume'
  | 'student_cv'
  | 'career_change_cv'
  | 'government_public'
  | 'ngo_humanitarian'
  | 'un_agency_cv'
  | 'healthcare_professional'
  | 'engineering_resume'
  | 'sales_professional'
  | 'marketing_professional'
  | 'creative_resume'
  | 'freelancer_consultant'
  | 'editorial_monochrome'
  | 'editorial_gold';

export interface Competency {
  id: string;
  category: string;
  description: string;
  level?: number; // 1 to 6 proficiency dots
  group?: 'technical' | 'personal';
}

export interface ProjectAchievement {
  id: string;
  title: string;
  period?: string;
  description: string;
  metric?: string;
  metricLabel?: string;
  iconKey?: string;
}

export interface InterestItem {
  label: string;
  iconKey?: string;
}

export interface ToolItem {
  name: string;
  iconKey?: string;
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  period: string;
  location?: string;
  donor?: string;
  highlights: string[];
}

export interface Education {
  id: string;
  degree: string;
  institution: string;
  period: string;
  gpaOrHonors?: string;
}

export interface Reference {
  id: string;
  name: string;
  institutionAndPosition: string;
  contact: string;
}

export type CVSectionKey =
  | 'summary'
  | 'competencies'
  | 'experiences'
  | 'educations'
  | 'trainings'
  | 'languages'
  | 'references';

export interface LanguageItem {
  language: string;
  level: string;
}

export interface CVData {
  personalDetails: PersonalDetails;
  summary: string;
  aboutMe?: string;
  competencies: Competency[];
  experiences: Experience[];
  educations: Education[];
  trainings: string[];
  languages: LanguageItem[];
  references: Reference[];
  projects?: ProjectAchievement[];
  tools?: ToolItem[];
  interests?: InterestItem[];
  quote?: string;
  templateStyle: TemplateStyle;
  accentColor?: string;
  headerColor?: string;
  barColor?: string;
  fontFamily?: 'garamond' | 'jakarta' | 'mono' | 'cinzel';
  sectionOrder?: CVSectionKey[];
  sectionVisibility?: Partial<Record<CVSectionKey, boolean>>;
}

export interface AtsAuditResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  quantifiableMetricsCount: number;
  strongActionVerbs: string[];
  weakPhrasesFound: string[];
  recommendations: string[];
}

export interface CoverLetterData {
  recipientName: string;
  organizationName: string;
  jobTitle: string;
  locationDate: string;
  letterBody: string;
  keySellingPoints: string[];
}

export interface InterviewQuestion {
  id: string;
  question: string;
  type: 'behavioral' | 'technical' | 'situational';
  context: string;
  keyCriteria: string[];
  suggestedStructure: string;
}

export interface InterviewAnswerEvaluation {
  questionId: string;
  score: number;
  verdict: 'Excelente' | 'Bom' | 'Precisa Melhorar' | 'Incompleto';
  strengths: string[];
  improvements: string[];
  recommendedAnswer: string;
}

export type SubscriptionPlan = 'free' | 'pro' | 'executive' | 'careerpilot';
export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'suspended';
export type BillingCycle = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
export type PaymentMethod = 'multicaixa' | 'card' | 'transfer' | 'pix' | 'stripe' | 'manual';
export type OrderStatus = 'paid' | 'pending' | 'refunded' | 'failed';

export interface User {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
  status?: UserStatus;
  plan: SubscriptionPlan;
  avatarUrl?: string;
  phone?: string;
  targetRole?: string;
  company?: string;
  creditsRemaining: number;
  creditsUsed?: number;
  dailyAiCallsDate?: string;
  dailyAiCallsCount?: number;
  dailyAiLimit?: number | null;
  totalCvGenerated?: number;
  billingCycle?: BillingCycle;
  monthsPaid?: number;
  subscriptionExpiresAt?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripeStatus?: 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete';
  stripeCurrentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: string;
  cardBrand?: string;
  cardLast4?: string;
  cardExpMonth?: number;
  cardExpYear?: number;
  syncStatus?: 'ok' | 'pending' | 'error';
  syncError?: string;
  lastSyncAt?: string;
  createdAt: string;
  updatedAt?: string;
  planUpdatedAt?: number;
  notes?: string;
  preferredLanguage?: string;
  preferredCurrency?: string;
  preferredCountry?: string;
}

export interface SavedResume {
  id: string;
  userId?: string;
  title: string;
  targetJob: string;
  updatedAt: string;
  createdAt?: string;
  data: CVData;
}

export interface PricingPlan {
  id: SubscriptionPlan;
  name: string;
  tagline: string;
  priceMonthly: string;
  priceYearly: string;
  priceMonthlyValue: number;
  priceQuarterlyValue?: number;
  priceSemiannualValue?: number;
  priceYearlyValue: number;
  currency: string;
  creditsMonthly: number;
  features: string[];
  isPopular?: boolean;
  ctaText: string;
}

export interface SaaSOrder {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
  monthsPaid?: number;
  activatedAt?: string;
  subscriptionExpiresAt?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  stripeSubscriptionId?: string;
  stripePaymentIntentId?: string;
  receiptUrl?: string;
  receiptMimeType?: string;
  receiptFileName?: string;
  receiptSize?: number;
  receiptSha256?: string;
  receiptScanStatus?: 'clean' | 'pending_scan' | 'blocked';
  receiptScannedAt?: string;
  invoicePdfUrl?: string;
  cardBrand?: string;
  cardLast4?: string;
  syncStatus?: 'ok' | 'pending' | 'error';
  syncError?: string;
  createdAt: string;
  notes?: string;
}

export interface SaaSCoupon {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
  createdAt: string;
}

export interface SaaSStats {
  mrr: number;
  arr: number;
  totalRevenue: number;
  totalUsers: number;
  proUsers: number;
  executiveUsers: number;
  freeUsers: number;
  totalOrders: number;
  totalResumesGenerated: number;
  conversionRate: number;
}

export type NotificationEventType = 'translation' | 'export' | 'resume_update';

export interface NotificationChannelConfig {
  system: boolean;
  email: boolean;
}

export interface NotificationPreferences {
  id: string;
  userId: string;
  systemEnabled: boolean;
  emailEnabled: boolean;
  events: {
    translation: NotificationChannelConfig;
    export: NotificationChannelConfig;
    resumeUpdate: NotificationChannelConfig;
  };
  updatedAt: string;
}

export interface UserNotificationItem {
  id: string;
  userId: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
  channelSystem: boolean;
  channelEmail: boolean;
  emailDeliveryStatus: 'not_requested' | 'sent' | 'queued';
  read: boolean;
  createdAt: string;
  targetResource?: string;
}

export type SupportChatSenderRole = 'user' | 'admin';
export type SupportThreadStatus = 'open' | 'resolved';

export interface SupportChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: SupportChatSenderRole;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  createdAt: string;
}

export interface SupportChatThread {
  id: string;
  userId: string;
  firebaseUid?: string;
  isVisitor?: boolean;
  visitorPage?: string;
  userName: string;
  userEmail: string;
  userAvatarUrl?: string;
  userPlan?: SubscriptionPlan;
  status: SupportThreadStatus;
  lastMessageText?: string;
  lastMessageSenderRole?: SupportChatSenderRole;
  lastMessageAt: string;
  unreadByUser: number;
  unreadByAdmin: number;
  createdAt: string;
  updatedAt: string;
  messages?: SupportChatMessage[];
}

