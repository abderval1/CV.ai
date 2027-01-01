import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { authorizedFetch } from '../utils/authHeaders';
import type { CVData } from '../types/cv';
import type {
  CareerPilotApplication,
  CareerPilotAuditEntry,
  CareerPilotMappedField,
  CareerPilotScreeningAnswer,
  CareerPilotStatusResponse
} from '../types/careerpilot';

const STORAGE_PREFIX = 'resumespec_careerpilot_apps_';

function readLocalApps(userId: string): CareerPilotApplication[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalApps(userId: string, list: CareerPilotApplication[]) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(list.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

function cleanForFirestore<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function appendAudit(
  existing: CareerPilotAuditEntry[] | undefined,
  event: string,
  detail: string
): CareerPilotAuditEntry[] {
  const entry: CareerPilotAuditEntry = {
    at: new Date().toISOString(),
    event: String(event).slice(0, 80),
    detail: String(detail).slice(0, 320)
  };
  return [...(Array.isArray(existing) ? existing : []), entry].slice(-60);
}

export function detectDuplicateApplication(
  list: CareerPilotApplication[],
  candidate: { organization?: string; positionTitle?: string; jobUrl?: string; excludeId?: string }
): CareerPilotApplication | null {
  const norm = (s?: string) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const cUrl = String(candidate.jobUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  const cOrg = norm(candidate.organization);
  const cTitle = norm(candidate.positionTitle);

  for (const app of list) {
    if (candidate.excludeId && app.id === candidate.excludeId) continue;
    const aUrl = String(app.jobUrl || '').trim().toLowerCase().replace(/\/+$/, '');
    if (cUrl && aUrl && cUrl === aUrl) return app;
    if (cOrg && cTitle && norm(app.organization) === cOrg && norm(app.positionTitle) === cTitle) {
      return app;
    }
  }
  return null;
}

export async function listCareerPilotApplications(userId: string): Promise<CareerPilotApplication[]> {
  if (!userId) return [];
  try {
    const colRef = collection(db, 'users', userId, 'careerpilotApplications');
    const snap = await getDocs(query(colRef, orderBy('updatedAt', 'desc')));
    const items = snap.docs.map((d) => d.data() as CareerPilotApplication);
    writeLocalApps(userId, items);
    return items;
  } catch {
    return readLocalApps(userId);
  }
}

export async function saveCareerPilotApplication(
  userId: string,
  app: CareerPilotApplication
): Promise<CareerPilotApplication> {
  const payload: CareerPilotApplication = {
    ...app,
    id: app.id || `cp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userId,
    organization: String(app.organization || '').slice(0, 160),
    positionTitle: String(app.positionTitle || 'Untitled Role').slice(0, 180),
    jobUrl: app.jobUrl ? String(app.jobUrl).slice(0, 1000) : '',
    jobDescription: app.jobDescription ? String(app.jobDescription).slice(0, 16000) : '',
    compatibilityScore: Math.max(0, Math.min(100, Math.round(Number(app.compatibilityScore) || 0))),
    auditLog: (app.auditLog || []).slice(-60),
    updatedAt: new Date().toISOString(),
    createdAt: app.createdAt || new Date().toISOString()
  };

  try {
    const docRef = doc(db, 'users', userId, 'careerpilotApplications', payload.id);
    await setDoc(docRef, cleanForFirestore(payload));
  } catch (err) {
    console.warn('CareerPilot Firestore save fallback:', err);
  }

  const current = readLocalApps(userId);
  const idx = current.findIndex((a) => a.id === payload.id);
  const next = idx >= 0 ? current.map((a) => (a.id === payload.id ? payload : a)) : [payload, ...current];
  writeLocalApps(userId, next);
  return payload;
}

export async function deleteCareerPilotApplication(userId: string, appId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', userId, 'careerpilotApplications', appId));
  } catch {
    // non-fatal local fallback
  }
  const next = readLocalApps(userId).filter((a) => a.id !== appId);
  writeLocalApps(userId, next);
}

export async function deleteAllCareerPilotApplications(userId: string, apps: CareerPilotApplication[]): Promise<void> {
  for (const app of apps) {
    await deleteCareerPilotApplication(userId, app.id);
  }
  writeLocalApps(userId, []);
}

export async function fetchCareerPilotStatus(): Promise<CareerPilotStatusResponse | null> {
  try {
    const res = await authorizedFetch('/api/careerpilot/status', { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as CareerPilotStatusResponse;
  } catch {
    return null;
  }
}

export async function fetchCareerPilotAgentSessionToken(): Promise<{ apiOrigin: string; authToken: string } | null> {
  try {
    const res = await authorizedFetch('/api/careerpilot/agent-session', { method: 'POST', body: '{}' });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    if (!data?.agentToken) return null;
    return {
      apiOrigin: typeof window !== 'undefined' ? window.location.origin : '',
      authToken: String(data.agentToken)
    };
  } catch {
    return null;
  }
}

export async function analyzeJobWithCareerPilot(params: {
  jobUrl: string;
  jobDescription: string;
  cvData: CVData;
  language: string;
}): Promise<any> {
  const res = await authorizedFetch('/api/careerpilot/analyze-job', {
    method: 'POST',
    body: JSON.stringify(params)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to analyze job.');
  }
  return data;
}

export async function generateAnswersWithCareerPilot(params: {
  jobAnalysis: Partial<CareerPilotApplication>;
  jobDescription: string;
  cvData: CVData;
  questions: string[];
  targetLanguage: string;
}): Promise<{
  tailoredSummary: string;
  motivationStatement: string;
  coverLetter: string;
  screeningAnswers: CareerPilotScreeningAnswer[];
  warnings: string[];
}> {
  const res = await authorizedFetch('/api/careerpilot/generate-answers', {
    method: 'POST',
    body: JSON.stringify(params)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to generate application answers.');
  }
  return data;
}

export async function mapFormFieldsWithCareerPilot(params: {
  platform: string;
  formFieldsText: string;
  cvData: CVData;
  language: string;
}): Promise<{
  platform: string;
  mappedFields: CareerPilotMappedField[];
}> {
  const res = await authorizedFetch('/api/careerpilot/map-form', {
    method: 'POST',
    body: JSON.stringify(params)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to map form fields.');
  }
  return data;
}

export function buildApplicationPacketText(app: CareerPilotApplication): string {
  const lines: string[] = [
    `CAREERPILOT AI — APPLICATION PACKET`,
    `====================================`,
    `Position: ${app.positionTitle}`,
    `Organization: ${app.organization || '—'}`,
    `Location: ${app.location || '—'} (${app.country || '—'})`,
    `Platform: ${app.platform || 'Generic HTML'}`,
    `Portal URL: ${app.jobUrl || '—'}`,
    `Status: ${app.status}`,
    `Compatibility Score: ${app.compatibilityScore}/100 (NOT a hiring probability)`,
    `CV Version: ${app.resumeTitle || 'Active CV'}`,
    `Approved At: ${app.approvedAt || 'Not approved yet'}`,
    `Confirmation Ref: ${app.confirmationRef || '—'}`,
    ``
  ];
  if (app.tailoredSummary) {
    lines.push(`TAILORED SUMMARY`, `----------------`, app.tailoredSummary, ``);
  }
  if (app.motivationStatement) {
    lines.push(`MOTIVATION STATEMENT`, `--------------------`, app.motivationStatement, ``);
  }
  if (app.coverLetter) {
    lines.push(`COVER LETTER`, `------------`, app.coverLetter, ``);
  }
  if (Array.isArray(app.screeningAnswers) && app.screeningAnswers.length > 0) {
    lines.push(`SCREENING ANSWERS`, `-----------------`);
    app.screeningAnswers.forEach((sa, idx) => {
      lines.push(
        `Q${idx + 1}: ${sa.question}`,
        `A: ${sa.answer}`,
        `Source: ${sa.traceableSource}${sa.requiresConfirmation ? ' [REQUIRES CONFIRMATION]' : ''}`,
        ``
      );
    });
  }
  if (Array.isArray(app.mappedFields) && app.mappedFields.length > 0) {
    lines.push(`MAPPED FORM FIELDS`, `------------------`);
    app.mappedFields.forEach((f) => {
      lines.push(
        `- ${f.fieldLabel} [${f.category}] => ${f.mappedValue || '(USER INPUT REQUIRED)'} (${f.confidence})${
          f.reason ? ` — ${f.reason}` : ''
        }`
      );
    });
    lines.push(``);
  }
  if (app.notes) {
    lines.push(`NOTES`, `-----`, app.notes, ``);
  }
  return lines.join('\n');
}
