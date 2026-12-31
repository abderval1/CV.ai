import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { db, buildFirestoreErrorInfo, OperationType, sanitizeForFirestore } from '../lib/firebase';
import type { JobApplication, ApplicationStatus, ApplicationWorkplace } from '../types/applicationTracker';

export const TRACKER_STORAGE_KEY = 'resumespec_job_applications_v1';
const LEGACY_APPLIED_KEY = 'cv_applied_jobs_v1';

function sanitizeSafeId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 100);
  return cleaned || `app_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createApplicationId(seed?: string): string {
  if (seed) {
    // Deterministic safe hash-like suffix to prevent duplicates when saving the same job twice
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    const base = sanitizeSafeId(seed.slice(0, 48));
    return `app_${base}_${Math.abs(hash).toString(36)}`.slice(0, 120);
  }
  return `app_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function normalizeUrl(val: unknown): string | undefined {
  const s = clampString(val, 600);
  if (!s) return undefined;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 600);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function normalizeWorkplace(val: unknown): ApplicationWorkplace {
  const lower = String(val || '').trim().toLowerCase();
  if (lower === 'remote' || lower === 'remoto') return 'remote';
  if (lower === 'hybrid' || lower === 'hibrido' || lower === 'híbrido') return 'hybrid';
  if (lower === 'onsite' || lower === 'presencial' || lower === 'on-site') return 'onsite';
  return 'unknown';
}

function normalizeStatus(val: unknown): ApplicationStatus {
  if (
    val === 'saved' ||
    val === 'applied' ||
    val === 'interview' ||
    val === 'offer' ||
    val === 'rejected'
  ) {
    return val;
  }
  return 'saved';
}

export function normalizeJobApplication(
  raw: Partial<JobApplication>,
  userId: string
): JobApplication {
  const nowIso = new Date().toISOString();
  const id = sanitizeSafeId(raw.id || createApplicationId(`${raw.company || ''}-${raw.title || ''}-${Date.now()}`));
  const score =
    typeof raw.matchScore === 'number' && Number.isFinite(raw.matchScore)
      ? Math.max(0, Math.min(100, Math.round(raw.matchScore)))
      : undefined;

  const base: JobApplication = {
    id,
    userId: clampString(userId, 128) || 'guest',
    title: clampString(raw.title, 160) || 'Untitled Role',
    company: clampString(raw.company, 140) || 'Unknown Company',
    status: normalizeStatus(raw.status),
    workplace: normalizeWorkplace(raw.workplace),
    createdAt: clampString(raw.createdAt, 50) || nowIso,
    updatedAt: clampString(raw.updatedAt, 50) || nowIso
  };

  const optionalFields: Array<keyof JobApplication> = [];
  void optionalFields;

  const location = clampString(raw.location, 140);
  if (location) base.location = location;
  const salary = clampString(raw.salary, 100);
  if (salary) base.salary = salary;
  const applyUrl = normalizeUrl(raw.applyUrl);
  if (applyUrl) base.applyUrl = applyUrl;
  const sourceName = clampString(raw.sourceName, 80);
  if (sourceName) base.sourceName = sourceName;
  if (typeof score === 'number') base.matchScore = score;
  const appliedAt = clampString(raw.appliedAt, 50);
  if (appliedAt) base.appliedAt = appliedAt;
  const followUpDate = clampString(raw.followUpDate, 20);
  if (followUpDate && /^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) {
    base.followUpDate = followUpDate;
  }
  const resumeId = clampString(raw.resumeId, 128);
  if (resumeId) base.resumeId = resumeId;
  const resumeTitle = clampString(raw.resumeTitle, 150);
  if (resumeTitle) base.resumeTitle = resumeTitle;
  const contactName = clampString(raw.contactName, 120);
  if (contactName) base.contactName = contactName;
  const contactEmail = clampString(raw.contactEmail, 180);
  if (contactEmail) base.contactEmail = contactEmail;
  const notes = clampString(raw.notes, 2000);
  if (notes) base.notes = notes;
  const jobDescription = clampString(raw.jobDescription, 4000);
  if (jobDescription) base.jobDescription = jobDescription;

  return base;
}

export function loadLocalApplications(userId = 'guest'): JobApplication[] {
  const byId = new Map<string, JobApplication>();
  try {
    const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object' && item.title) {
            const norm = normalizeJobApplication(item, userId);
            byId.set(norm.id, norm);
          }
        }
      }
    }
  } catch {
    // ignore corrupted local storage
  }

  // Seamlessly migrate legacy applied job records from JobMatchesPanel
  try {
    const legacyRaw = localStorage.getItem(LEGACY_APPLIED_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (Array.isArray(legacy)) {
        for (const item of legacy) {
          if (!item || typeof item !== 'object' || !item.title) continue;
          const id = createApplicationId(String(item.id || `${item.company}-${item.title}`));
          if (byId.has(id)) continue;
          const migrated = normalizeJobApplication(
            {
              id,
              title: String(item.title),
              company: String(item.company || 'Unknown Company'),
              sourceName: item.sourceName ? String(item.sourceName) : undefined,
              applyUrl: item.applyUrl ? String(item.applyUrl) : undefined,
              matchScore: typeof item.matchScore === 'number' ? item.matchScore : undefined,
              status: 'applied',
              appliedAt: item.appliedAt ? String(item.appliedAt) : new Date().toISOString(),
              createdAt: item.appliedAt ? String(item.appliedAt) : new Date().toISOString(),
              updatedAt: item.appliedAt ? String(item.appliedAt) : new Date().toISOString()
            },
            userId
          );
          byId.set(migrated.id, migrated);
        }
      }
    }
  } catch {
    // ignore
  }

  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)
  );
}

export function saveLocalApplications(apps: JobApplication[]): void {
  try {
    localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify(apps));
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeToUserApplications(
  firebaseUid: string,
  onUpdate: (apps: JobApplication[]) => void
): Unsubscribe {
  const ref = collection(db, 'users', firebaseUid, 'applications');
  return onSnapshot(
    ref,
    (snapshot) => {
      const list: JobApplication[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as Partial<JobApplication>;
        list.push(normalizeJobApplication({ ...data, id: d.id }, firebaseUid));
      });
      list.sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
      onUpdate(list);
    },
    (err) => {
      console.error(
        'Firestore Error (applications listener): ',
        JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, `users/${firebaseUid}/applications`))
      );
    }
  );
}

export async function upsertRemoteApplication(
  firebaseUid: string,
  app: JobApplication
): Promise<void> {
  const normalized = normalizeJobApplication(app, firebaseUid);
  const docRef = doc(db, 'users', firebaseUid, 'applications', normalized.id);
  try {
    await setDoc(docRef, sanitizeForFirestore(normalized));
  } catch (err) {
    console.error(
      'Firestore Error (upsert application): ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.WRITE, `users/${firebaseUid}/applications/${normalized.id}`))
    );
    throw err;
  }
}

export async function patchRemoteApplication(
  firebaseUid: string,
  applicationId: string,
  patch: Partial<JobApplication>
): Promise<void> {
  const safeId = sanitizeSafeId(applicationId);
  const docRef = doc(db, 'users', firebaseUid, 'applications', safeId);
  const safePatch = sanitizeForFirestore({
    ...patch,
    updatedAt: new Date().toISOString()
  });
  // Never alter immutable keys during partial updates
  delete (safePatch as Record<string, unknown>).id;
  delete (safePatch as Record<string, unknown>).userId;
  delete (safePatch as Record<string, unknown>).createdAt;
  try {
    await updateDoc(docRef, safePatch);
  } catch (err) {
    console.error(
      'Firestore Error (update application): ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.UPDATE, `users/${firebaseUid}/applications/${safeId}`))
    );
    throw err;
  }
}

export async function deleteRemoteApplication(
  firebaseUid: string,
  applicationId: string
): Promise<void> {
  const safeId = sanitizeSafeId(applicationId);
  const docRef = doc(db, 'users', firebaseUid, 'applications', safeId);
  try {
    await deleteDoc(docRef);
  } catch (err) {
    console.error(
      'Firestore Error (delete application): ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.DELETE, `users/${firebaseUid}/applications/${safeId}`))
    );
    throw err;
  }
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function exportApplicationsToCsv(apps: JobApplication[]): void {
  const headers = [
    'Company',
    'Role',
    'Status',
    'Workplace',
    'Location',
    'Salary',
    'Match %',
    'Applied Date',
    'Follow-Up Date',
    'Resume Version',
    'Source',
    'Contact Name',
    'Contact Email',
    'Job URL',
    'Notes'
  ];

  const rows = apps.map((a) =>
    [
      a.company,
      a.title,
      a.status,
      a.workplace || '',
      a.location || '',
      a.salary || '',
      typeof a.matchScore === 'number' ? a.matchScore : '',
      a.appliedAt ? a.appliedAt.slice(0, 10) : '',
      a.followUpDate || '',
      a.resumeTitle || '',
      a.sourceName || '',
      a.contactName || '',
      a.contactEmail || '',
      a.applyUrl || '',
      a.notes || ''
    ]
      .map(csvSafeCell)
      .join(',')
  );

  const csv = [headers.map(csvSafeCell).join(','), ...rows].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `resumespec-job-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
