export type ApplicationStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export type ApplicationWorkplace = 'remote' | 'hybrid' | 'onsite' | 'unknown';

export interface JobApplication {
  id: string;
  userId: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  workplace?: ApplicationWorkplace;
  location?: string;
  salary?: string;
  applyUrl?: string;
  sourceName?: string;
  matchScore?: number;
  appliedAt?: string;
  followUpDate?: string;
  resumeId?: string;
  resumeTitle?: string;
  contactName?: string;
  contactEmail?: string;
  notes?: string;
  jobDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export const APPLICATION_STATUS_ORDER: readonly ApplicationStatus[] = [
  'saved',
  'applied',
  'interview',
  'offer',
  'rejected'
];
