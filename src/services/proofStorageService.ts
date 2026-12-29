import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const MAX_PROOF_BYTES = 2 * 1024 * 1024;
const MAX_CHUNKS = 5;
// Stay comfortably under Firestore's 1 MiB document size limit after field overhead
const BASE64_CHUNK_SIZE = 700_000;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const ALLOWED_PROOF_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp'
]);

export interface ProofBinaryPayload {
  name: string;
  mimeType: string;
  base64Data: string; // data URL OR raw base64
  size?: number;
}

export interface ProofUploadResult {
  ok: boolean;
  chunksWritten: number;
  error?: string;
}

export interface ProofDownloadResult {
  blobUrl: string;
  mimeType: string;
  fileName: string;
  size: number;
}

export interface ProofDownloadDiagResult {
  result: ProofDownloadResult | null;
  reason?: 'no_firebase_auth' | 'invalid_id' | 'not_found' | 'missing_chunk' | 'empty' | 'permission_denied' | 'error';
  error?: string;
}

interface StoredProofChunkDoc {
  index: number;
  totalChunks: number;
  mimeType: string;
  fileName: string;
  size: number;
  ownerId: string;
  data: string;
  createdAt: string;
}

function stripDataUrlPrefix(input: string): string {
  const trimmed = String(input || '').trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx >= 0) {
    return trimmed.slice(commaIdx + 1).replace(/\s+/g, '');
  }
  return trimmed.replace(/\s+/g, '');
}

function normalizeProofMime(rawMime?: string, fileName?: string): string | null {
  const m = String(rawMime || '').toLowerCase().trim().split(';')[0];
  if (ALLOWED_PROOF_MIMES.has(m)) {
    return m === 'image/jpg' ? 'image/jpeg' : m;
  }
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return null;
}

function sanitizeFileName(name?: string, mimeType?: string): string {
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
      ? 'webp'
      : 'jpg';
  const cleaned = String(name || `comprovativo.${ext}`)
    .replace(/[^\w.\-() ]+/g, '_')
    .trim()
    .slice(0, 150);
  return cleaned || `comprovativo.${ext}`;
}

function estimateBase64Bytes(rawBase64: string): number {
  const len = rawBase64.length;
  const padding = rawBase64.endsWith('==') ? 2 : rawBase64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((len * 3) / 4) - padding);
}

function base64ToBlob(rawBase64: string, mimeType: string): Blob {
  const binStr = atob(rawBase64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function uploadChunksToSubcollection(
  collectionSegments: string[],
  proof: ProofBinaryPayload
): Promise<ProofUploadResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return { ok: false, chunksWritten: 0, error: 'Sessão Firebase não iniciada.' };
  }
  const mimeType = normalizeProofMime(proof?.mimeType, proof?.name);
  if (!mimeType) {
    return { ok: false, chunksWritten: 0, error: 'Formato de comprovativo não suportado.' };
  }
  const rawBase64 = stripDataUrlPrefix(proof?.base64Data || '');
  if (!rawBase64) {
    return { ok: false, chunksWritten: 0, error: 'Ficheiro vazio.' };
  }
  const decodedBytes = estimateBase64Bytes(rawBase64);
  const approxBytes = decodedBytes > 0 ? decodedBytes : Math.round(Number(proof.size) || 0);
  if (approxBytes <= 0 || approxBytes > MAX_PROOF_BYTES) {
    return { ok: false, chunksWritten: 0, error: 'O comprovativo excede o limite de 2 MB.' };
  }

  const chunks: string[] = [];
  for (let offset = 0; offset < rawBase64.length; offset += BASE64_CHUNK_SIZE) {
    chunks.push(rawBase64.slice(offset, offset + BASE64_CHUNK_SIZE));
  }
  if (chunks.length === 0 || chunks.length > MAX_CHUNKS) {
    return { ok: false, chunksWritten: 0, error: 'O comprovativo excede o número máximo de segmentos.' };
  }

  const safeName = sanitizeFileName(proof.name, mimeType);
  const createdAt = new Date().toISOString();

  try {
    let written = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      const chunkId = `chunk_${i}`;
      const ref = doc(db, collectionSegments[0], ...collectionSegments.slice(1), chunkId);
      const existing = await getDoc(ref).catch(() => null);
      if (existing?.exists()) {
        written += 1;
        continue;
      }
      const payload: StoredProofChunkDoc = {
        index: i,
        totalChunks: chunks.length,
        mimeType,
        fileName: safeName,
        size: Math.min(approxBytes, MAX_PROOF_BYTES),
        ownerId: uid,
        data: chunks[i],
        createdAt
      };
      await setDoc(ref, payload);
      written += 1;
    }
    return { ok: true, chunksWritten: written };
  } catch (err: any) {
    const code = String(err?.code || '').trim();
    console.warn('[ProofStorage] Falha ao guardar segmentos no Firestore:', code, err);
    return {
      ok: false,
      chunksWritten: 0,
      error: code
        ? `Erro na nuvem (${code}): ${err?.message || 'falha ao guardar comprovativo.'}`
        : err?.message || 'Erro ao guardar comprovativo na nuvem.'
    };
  }
}

async function downloadChunksFromSubcollectionWithDiag(
  collectionSegments: string[]
): Promise<ProofDownloadDiagResult> {
  if (!auth.currentUser) {
    return {
      result: null,
      reason: 'no_firebase_auth',
      error: 'Sessão Firebase não iniciada para ler o comprovativo da nuvem.'
    };
  }
  try {
    const firstRef = doc(db, collectionSegments[0], ...collectionSegments.slice(1), 'chunk_0');
    const firstSnap = await getDoc(firstRef);
    if (!firstSnap.exists()) {
      return {
        result: null,
        reason: 'not_found',
        error: 'Anexo não encontrado na nuvem (o utilizador pode não ter enviado via sessão Google ou o upload foi interrompido).'
      };
    }

    const first = firstSnap.data() as StoredProofChunkDoc;
    const total = Math.max(1, Math.min(MAX_CHUNKS, Number(first.totalChunks) || 1));
    const ordered: StoredProofChunkDoc[] = [first];

    if (total > 1) {
      const restSnaps = await Promise.all(
        Array.from({ length: total - 1 }, (_, idx) => {
          const ref = doc(db, collectionSegments[0], ...collectionSegments.slice(1), `chunk_${idx + 1}`);
          return getDoc(ref);
        })
      );
      for (const snap of restSnaps) {
        if (!snap.exists()) {
          return {
            result: null,
            reason: 'missing_chunk',
            error: 'Comprovativo incompleto na nuvem (segmento em falta).'
          };
        }
        ordered.push(snap.data() as StoredProofChunkDoc);
      }
    }

    ordered.sort((a, b) => (Number(a.index) || 0) - (Number(b.index) || 0));
    const combinedBase64 = ordered.map((c) => String(c.data || '')).join('');
    if (!combinedBase64) {
      return { result: null, reason: 'empty', error: 'Comprovativo vazio na nuvem.' };
    }

    const mimeType = normalizeProofMime(first.mimeType, first.fileName) || 'application/octet-stream';
    const blob = base64ToBlob(combinedBase64, mimeType);
    const blobUrl = URL.createObjectURL(blob);
    return {
      result: {
        blobUrl,
        mimeType,
        fileName: sanitizeFileName(first.fileName, mimeType),
        size: Number(first.size) || blob.size
      }
    };
  } catch (err: any) {
    const code = String(err?.code || '').trim();
    console.warn('[ProofStorage] Falha ao carregar segmentos no Firestore:', code, err);
    return {
      result: null,
      reason: code.includes('permission-denied') ? 'permission_denied' : 'error',
      error: code
        ? `Falha ao ler comprovativo na nuvem (${code}).`
        : err?.message || 'Erro ao ler comprovativo na nuvem.'
    };
  }
}

export async function uploadOrderReceiptToFirestore(
  orderId: string,
  proof: ProofBinaryPayload
): Promise<ProofUploadResult> {
  const cleanOrderId = String(orderId || '').trim();
  if (!VALID_ID_RE.test(cleanOrderId)) {
    return { ok: false, chunksWritten: 0, error: 'Identificador de pedido inválido.' };
  }
  return uploadChunksToSubcollection(['orders', cleanOrderId, 'receiptChunks'], proof);
}

export async function downloadOrderReceiptWithDiag(
  orderId: string
): Promise<ProofDownloadDiagResult> {
  const cleanOrderId = String(orderId || '').trim();
  if (!VALID_ID_RE.test(cleanOrderId)) {
    return { result: null, reason: 'invalid_id', error: 'Identificador de pedido inválido.' };
  }
  return downloadChunksFromSubcollectionWithDiag(['orders', cleanOrderId, 'receiptChunks']);
}

export async function downloadOrderReceiptFromFirestore(
  orderId: string
): Promise<ProofDownloadResult | null> {
  const diag = await downloadOrderReceiptWithDiag(orderId);
  return diag.result;
}

export async function uploadSupportAttachmentToFirestore(
  threadId: string,
  messageId: string,
  proof: ProofBinaryPayload
): Promise<ProofUploadResult> {
  const cleanThreadId = String(threadId || '').trim();
  const cleanMessageId = String(messageId || '').trim();
  if (!VALID_ID_RE.test(cleanThreadId) || !VALID_ID_RE.test(cleanMessageId)) {
    return { ok: false, chunksWritten: 0, error: 'Identificador de mensagem inválido.' };
  }
  return uploadChunksToSubcollection(
    ['supportThreads', cleanThreadId, 'messages', cleanMessageId, 'attachmentChunks'],
    proof
  );
}

export async function downloadSupportAttachmentWithDiag(
  threadId: string,
  messageId: string
): Promise<ProofDownloadDiagResult> {
  const cleanThreadId = String(threadId || '').trim();
  const cleanMessageId = String(messageId || '').trim();
  if (!VALID_ID_RE.test(cleanThreadId) || !VALID_ID_RE.test(cleanMessageId)) {
    return { result: null, reason: 'invalid_id', error: 'Identificador de mensagem inválido.' };
  }
  return downloadChunksFromSubcollectionWithDiag([
    'supportThreads',
    cleanThreadId,
    'messages',
    cleanMessageId,
    'attachmentChunks'
  ]);
}

export async function downloadSupportAttachmentFromFirestore(
  threadId: string,
  messageId: string
): Promise<ProofDownloadResult | null> {
  const diag = await downloadSupportAttachmentWithDiag(threadId, messageId);
  return diag.result;
}
