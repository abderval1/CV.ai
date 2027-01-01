export type CareerPilotStatus =
  | 'new'
  | 'analyzing'
  | 'qualified'
  | 'not_qualified'
  | 'preparing'
  | 'awaiting_review'
  | 'approved'
  | 'submitted'
  | 'confirmation_pending'
  | 'under_review'
  | 'interview'
  | 'rejected'
  | 'withdrawn';

export const CAREERPILOT_STATUSES: CareerPilotStatus[] = [
  'new',
  'analyzing',
  'qualified',
  'not_qualified',
  'preparing',
  'awaiting_review',
  'approved',
  'submitted',
  'confirmation_pending',
  'under_review',
  'interview',
  'rejected',
  'withdrawn'
];

export const CAREERPILOT_PLATFORMS = [
  'Workday',
  'Oracle Recruiting',
  'SAP SuccessFactors',
  'Greenhouse',
  'Lever',
  'iCIMS',
  'SmartRecruiters',
  'LinkedIn Jobs',
  'UN / International Portal',
  'Generic HTML'
] as const;

export interface CareerPilotBreakdown {
  essentialMatch: number;
  desirableMatch: number;
  experienceRelevance: number;
  educationRelevance: number;
  skillsRelevance: number;
  languageMatch: number;
}

export interface CareerPilotScreeningAnswer {
  question: string;
  answer: string;
  traceableSource: string;
  requiresConfirmation: boolean;
}

export interface CareerPilotMappedField {
  fieldLabel: string;
  category: string;
  mappedValue: string;
  confidence: 'verified' | 'partial' | 'unresolved';
  sourceFact: string;
  requiresUserInput: boolean;
  reason: string;
}

export interface CareerPilotAuditEntry {
  at: string;
  event: string;
  detail: string;
}

export interface CareerPilotApplication {
  id: string;
  userId: string;
  organization: string;
  positionTitle: string;
  jobUrl?: string;
  location?: string;
  country?: string;
  contractType?: string;
  grade?: string;
  salary?: string;
  deadline?: string;
  platform?: string;
  language?: string;
  status: CareerPilotStatus;
  compatibilityScore: number;
  compatibilityBreakdown?: CareerPilotBreakdown;
  jobDescription?: string;
  resumeTitle?: string;
  responsibilities?: string[];
  essentialQualifications?: string[];
  desirableQualifications?: string[];
  technicalSkills?: string[];
  missingRequirements?: string[];
  disqualifyingRisks?: string[];
  verifiedMatches?: string[];
  needsUserConfirmation?: string[];
  applicationQuestions?: string[];
  tailoredSummary?: string;
  motivationStatement?: string;
  coverLetter?: string;
  screeningAnswers?: CareerPilotScreeningAnswer[];
  mappedFields?: CareerPilotMappedField[];
  approvedAt?: string;
  submittedAt?: string;
  confirmationRef?: string;
  notes?: string;
  auditLog?: CareerPilotAuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CareerPilotStatusResponse {
  hasAccess: boolean;
  plan: string;
  gmailIntegration: {
    mode: 'oauth_only';
    passwordStorageAllowed: boolean;
    serverMailConfigured: boolean;
    googleIdentityConfigured: boolean;
    note: string;
  };
  supportedPlatforms: string[];
  humanApprovalRequired: boolean;
  autoSubmitEnabled: boolean;
}

export type CareerPilotDocCategory =
  | 'cv'
  | 'cover_letter'
  | 'degree'
  | 'certificate'
  | 'id_passport'
  | 'work_auth'
  | 'references'
  | 'portfolio'
  | 'other';

export interface CareerPilotDocumentItem {
  id: string;
  label: string;
  category: CareerPilotDocCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  addedAt: string;
}

export interface CareerPilotQueuedJob {
  id: string;
  title: string;
  company: string;
  url: string;
  location?: string;
  description?: string;
  platform?: string;
  sourceName?: string;
  selected: boolean;
  addedAt: string;
  preparedAppId?: string;
  prepStage?: 'pending' | 'identifying' | 'analyzing' | 'tailoring' | 'mapping' | 'pending_submit' | 'error';
  prepError?: string;
}

