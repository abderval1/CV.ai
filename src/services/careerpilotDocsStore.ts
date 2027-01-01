import type { CareerPilotDocCategory, CareerPilotDocumentItem, CareerPilotQueuedJob } from '../types/careerpilot';

const QUEUE_KEY_PREFIX = 'resumespec_cp_queue_';
const DOCS_META_PREFIX = 'resumespec_cp_docs_meta_';
const IDB_NAME = 'resumespec_careerpilot_vault_v1';
const IDB_STORE = 'documents';

function openVaultDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadQueuedJobs(userId: string): CareerPilotQueuedJob[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`${QUEUE_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQueuedJobs(userId: string, list: CareerPilotQueuedJob[]): void {
  if (!userId) return;
  try {
    localStorage.setItem(`${QUEUE_KEY_PREFIX}${userId}`, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore quota errors
  }
}

export function enqueueJobsForCareerPilot(
  userId: string,
  incoming: Array<{
    id: string;
    title: string;
    company: string;
    url: string;
    location?: string;
    description?: string;
    sourceName?: string;
  }>
): { added: number; total: number; list: CareerPilotQueuedJob[] } {
  const existing = loadQueuedJobs(userId);
  const existingUrls = new Set(
    existing.map((j) => String(j.url || '').trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean)
  );
  const existingKeys = new Set(
    existing.map((j) => `${j.title}::${j.company}`.trim().toLowerCase())
  );
  let added = 0;
  const next = [...existing];
  for (const job of incoming) {
    const cleanUrl = String(job.url || '').trim();
    const normUrl = cleanUrl.toLowerCase().replace(/\/+$/, '');
    const key = `${job.title}::${job.company}`.trim().toLowerCase();
    if ((normUrl && existingUrls.has(normUrl)) || existingKeys.has(key)) continue;
    next.unshift({
      id: job.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: String(job.title || 'Untitled Position').slice(0, 180),
      company: String(job.company || 'Organization').slice(0, 160),
      url: cleanUrl.slice(0, 1000),
      location: String(job.location || '').slice(0, 140),
      description: String(job.description || '').slice(0, 14000),
      sourceName: String(job.sourceName || '').slice(0, 80),
      selected: true,
      addedAt: new Date().toISOString(),
      prepStage: 'pending'
    });
    if (normUrl) existingUrls.add(normUrl);
    existingKeys.add(key);
    added += 1;
  }
  saveQueuedJobs(userId, next);
  return { added, total: next.length, list: next };
}

export function loadDocumentsMeta(userId: string): CareerPilotDocumentItem[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`${DOCS_META_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveDocumentsMeta(userId: string, list: CareerPilotDocumentItem[]) {
  try {
    localStorage.setItem(`${DOCS_META_PREFIX}${userId}`, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore
  }
}

export async function addSupportingDocument(
  userId: string,
  file: File,
  category: CareerPilotDocCategory,
  label: string
): Promise<CareerPilotDocumentItem[]> {
  const item: CareerPilotDocumentItem = {
    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: (label || file.name).trim().slice(0, 120),
    category,
    fileName: file.name.slice(0, 180),
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    addedAt: new Date().toISOString()
  };

  const db = await openVaultDb();
  if (db) {
    try {
      const arrayBuf = await file.arrayBuffer();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ id: item.id, userId, fileName: item.fileName, mimeType: item.mimeType, data: arrayBuf });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // metadata still kept locally
    }
  }

  const next = [item, ...loadDocumentsMeta(userId)];
  saveDocumentsMeta(userId, next);
  return next;
}

export async function removeSupportingDocument(userId: string, docId: string): Promise<CareerPilotDocumentItem[]> {
  const db = await openVaultDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(docId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    }
  }
  const next = loadDocumentsMeta(userId).filter((d) => d.id !== docId);
  saveDocumentsMeta(userId, next);
  return next;
}

export async function getSupportingDocumentBlob(docId: string): Promise<Blob | null> {
  const db = await openVaultDb();
  if (!db) return null;
  try {
    const rec: any = await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(docId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (!rec?.data) return null;
    return new Blob([rec.data], { type: rec.mimeType || 'application/octet-stream' });
  } catch {
    return null;
  }
}

export function clearAllSupportingDocuments(userId: string): void {
  saveDocumentsMeta(userId, []);
}
