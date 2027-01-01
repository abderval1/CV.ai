import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  query,
  orderBy,
  limit,
  Unsubscribe
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, sanitizeForFirestore } from '../lib/firebase';
import { authorizedFetch, getClientAuthToken } from '../utils/authHeaders';
import {
  SubscriptionPlan,
  SupportChatMessage,
  SupportChatThread,
  SupportThreadStatus
} from '../types/cv';
import {
  downloadOrderReceiptWithDiag,
  downloadSupportAttachmentWithDiag,
  uploadSupportAttachmentToFirestore
} from './proofStorageService';
import { prepareCompressedProofFile } from '../utils/proofCompression';

export type SupportWsStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface SupportChatRealtimeEvent {
  type: 'support_chat_update' | 'connected' | 'pong';
  action?: string;
  thread?: SupportChatThread;
  message?: SupportChatMessage;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;

function isValidFirestoreId(val?: string | null): val is string {
  return typeof val === 'string' && VALID_ID_RE.test(val.trim());
}

function clampIso(val?: string | null): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.length >= 10 && trimmed.length <= 50) return trimmed;
  }
  return new Date().toISOString();
}

function sanitizePlan(plan?: string | null): SubscriptionPlan {
  return plan === 'pro' || plan === 'executive' ? plan : 'free';
}

function sanitizeUserName(name?: string | null, email?: string | null): string {
  const raw = String(name || '').trim();
  if (raw.length >= 1) return raw.slice(0, 120);
  const fromEmail = String(email || '').split('@')[0]?.trim();
  if (fromEmail && fromEmail.length >= 1) return fromEmail.slice(0, 120);
  return 'Utilizador';
}

function sanitizeUserEmail(email?: string | null, fallbackEmail?: string | null): string {
  const raw = String(email || fallbackEmail || '').trim();
  if (raw.length >= 3) return raw.slice(0, 180);
  return 'user@resume2job.vercel.app';
}

function sanitizeAvatarUrl(url?: string | null): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (trimmed.length >= 8 && trimmed.length <= 500) return trimmed;
  return undefined;
}

type HttpError = Error & { status?: number };

const VISITOR_CHAT_TOKEN_KEY = 'rs_visitor_chat_token';
const VISITOR_CHAT_NAME_KEY = 'rs_visitor_chat_name';
const VISITOR_CHAT_EMAIL_KEY = 'rs_visitor_chat_email';

export function getStoredVisitorChatToken(): string | null {
  try {
    const val = typeof window !== 'undefined' ? window.localStorage.getItem(VISITOR_CHAT_TOKEN_KEY) : null;
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredVisitorChatToken(token: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (token && token.trim()) {
      window.localStorage.setItem(VISITOR_CHAT_TOKEN_KEY, token.trim());
    } else {
      window.localStorage.removeItem(VISITOR_CHAT_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredVisitorProfile(): { name: string; email: string } {
  try {
    if (typeof window === 'undefined') return { name: '', email: '' };
    return {
      name: (window.localStorage.getItem(VISITOR_CHAT_NAME_KEY) || '').trim(),
      email: (window.localStorage.getItem(VISITOR_CHAT_EMAIL_KEY) || '').trim()
    };
  } catch {
    return { name: '', email: '' };
  }
}

export function setStoredVisitorProfile(profile: { name?: string; email?: string }): void {
  try {
    if (typeof window === 'undefined') return;
    if (typeof profile.name === 'string') {
      const cleanName = profile.name.trim().slice(0, 120);
      if (cleanName) window.localStorage.setItem(VISITOR_CHAT_NAME_KEY, cleanName);
      else window.localStorage.removeItem(VISITOR_CHAT_NAME_KEY);
    }
    if (typeof profile.email === 'string') {
      const cleanEmail = profile.email.trim().slice(0, 180);
      if (cleanEmail) window.localStorage.setItem(VISITOR_CHAT_EMAIL_KEY, cleanEmail);
      else window.localStorage.removeItem(VISITOR_CHAT_EMAIL_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function buildSupportAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      if (idToken) headers['x-firebase-id-token'] = idToken;
    } catch {
      // ignore firebase token failure
    }
  }
  const visitorToken = getStoredVisitorChatToken();
  if (!getClientAuthToken() && !fbUser && visitorToken) {
    headers['x-visitor-chat-token'] = visitorToken;
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text().catch(() => '');
  let data: (T & { error?: string }) | null = null;
  if (text.trim().startsWith('{') || text.trim().startsWith('[') || contentType.includes('application/json')) {
    try {
      data = JSON.parse(text) as T & { error?: string };
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Erro HTTP ${res.status}`) as HttpError;
    err.status = res.status;
    throw err;
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Servidor API indisponível ou resposta inválida (HTML recebido).');
  }
  return data;
}

function reportSupportError(
  context: string,
  err: unknown,
  op: OperationType,
  path: string,
  onError?: (msg: string) => void
): string {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Erro desconhecido');
  const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
  if (code.includes('permission-denied')) {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrappedErr: unknown) {
      const wrappedMsg = wrappedErr instanceof Error ? wrappedErr.message : rawMsg;
      console.error(`[SupportChat:${context}] Firestore permission denied on "${path}":`, wrappedMsg);
      const friendly = `Permissão Firestore recusada em ${path}. Verifique as regras ou sessão.`;
      onError?.(friendly);
      return friendly;
    }
  }
  console.error(`[SupportChat:${context}] Failed on "${path}":`, {
    code: code || undefined,
    message: rawMsg,
    error: err
  });
  const friendly = code ? `[${code}] ${rawMsg}` : rawMsg;
  onError?.(friendly);
  return friendly;
}

export const MAX_SUPPORT_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const ALLOWED_SUPPORT_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp'
]);

export interface SupportChatAttachmentPayload {
  name: string;
  mimeType: string;
  base64Data: string;
  size: number;
}

export async function prepareSupportAttachmentFile(file: File): Promise<SupportChatAttachmentPayload> {
  const prepared = await prepareCompressedProofFile(file, 'comprovativo');
  return {
    name: prepared.name.slice(0, 140),
    mimeType: prepared.mimeType,
    base64Data: prepared.base64Data,
    size: prepared.size
  };
}

const ATTACHMENT_MIME_EXT_MAP: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp'
};

export async function fetchSupportAttachmentBlobUrl(
  attachmentUrl: string,
  fallbackRef?: { threadId?: string; altThreadId?: string; messageId?: string; orderId?: string }
): Promise<{ blobUrl: string; mimeType: string }> {
  const safePath = String(attachmentUrl || '').trim();
  if (!safePath.startsWith('/api/support-chat/attachments/') && !safePath.startsWith('/api/orders/')) {
    throw new Error('URL de anexo inválido.');
  }
  const fbHeaders = await buildSupportAuthHeaders();
  let serverStatus = 0;
  let serverErrMsg: string | undefined;

  try {
    const res = await authorizedFetch(safePath, {
      method: 'GET',
      cache: 'no-store',
      headers: fbHeaders
    });
    if (res.ok) {
      const mimeType = (res.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      return { blobUrl, mimeType };
    }
    serverStatus = res.status;
    const errPayload = await res.json().catch(() => null);
    serverErrMsg = errPayload?.error;
  } catch (netErr: any) {
    serverErrMsg = netErr?.message;
  }

  let cloudDiagError: string | undefined;

  // Cloud fallback: load chunked proof binary from Firestore when the server instance lacks the file or rejects access
  if (serverStatus !== 400) {
    if (fallbackRef?.messageId) {
      const candidateThreadIds = Array.from(
        new Set(
          [fallbackRef.threadId, fallbackRef.altThreadId]
            .map((id) => String(id || '').trim())
            .filter(Boolean)
        )
      );
      for (const tid of candidateThreadIds) {
        const fsAttachDiag = await downloadSupportAttachmentWithDiag(tid, fallbackRef.messageId);
        if (fsAttachDiag.result) {
          return { blobUrl: fsAttachDiag.result.blobUrl, mimeType: fsAttachDiag.result.mimeType };
        }
        // Keep the most actionable diagnostic (prefer missing_chunk/permission_denied over not_found)
        if (!cloudDiagError || fsAttachDiag.reason === 'missing_chunk' || (fsAttachDiag.reason === 'permission_denied' && !cloudDiagError.includes('não encontrado'))) {
          cloudDiagError = fsAttachDiag.error;
        }
      }
    }

    const orderMatch = safePath.match(/^\/api\/orders\/([a-zA-Z0-9_-]{3,128})\/receipt/);
    const resolvedOrderId = fallbackRef?.orderId || (orderMatch ? orderMatch[1] : undefined);
    if (resolvedOrderId) {
      const fsReceiptDiag = await downloadOrderReceiptWithDiag(resolvedOrderId);
      if (fsReceiptDiag.result) {
        return { blobUrl: fsReceiptDiag.result.blobUrl, mimeType: fsReceiptDiag.result.mimeType };
      }
      if (!cloudDiagError || fsReceiptDiag.reason === 'permission_denied' || fsReceiptDiag.reason === 'missing_chunk') {
        cloudDiagError = fsReceiptDiag.error;
      }
    }
  }

  if (serverStatus === 404) {
    const baseMsg =
      serverErrMsg || 'Comprovativo não encontrado neste servidor.';
    throw new Error(
      cloudDiagError ? `${baseMsg} ${cloudDiagError}` : `${baseMsg} Peça ao cliente para reenviar no Chat de Suporte.`
    );
  }
  const baseErr =
    serverErrMsg || `Não foi possível carregar o comprovativo (HTTP ${serverStatus || 'erro de rede'}).`;
  throw new Error(cloudDiagError ? `${baseErr} ${cloudDiagError}` : baseErr);
}

export async function downloadSupportAttachment(
  attachmentUrl: string,
  filename?: string,
  fallbackRef?: { threadId?: string; altThreadId?: string; messageId?: string; orderId?: string }
): Promise<void> {
  const safePath = String(attachmentUrl || '').trim();
  const downloadPath = safePath.includes('?') ? `${safePath}&download=1` : `${safePath}?download=1`;
  const { blobUrl, mimeType } = await fetchSupportAttachmentBlobUrl(downloadPath, fallbackRef);
  try {
    const ext = ATTACHMENT_MIME_EXT_MAP[mimeType.toLowerCase()] || '';
    let resolvedName = (filename || 'comprovativo').trim().replace(/[^\w.\-() ]+/g, '_') || 'comprovativo';
    if (ext && !resolvedName.toLowerCase().endsWith(`.${ext}`)) {
      resolvedName = `${resolvedName}.${ext}`;
    }
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = resolvedName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
  }
}

export function mergeSupportMessagesList(
  a: SupportChatMessage[] = [],
  b: SupportChatMessage[] = []
): SupportChatMessage[] {
  const byId = new Map<string, SupportChatMessage>();
  for (const m of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!m?.id) continue;
    const prev = byId.get(m.id);
    if (!prev) {
      byId.set(m.id, m);
    } else {
      byId.set(m.id, {
        ...prev,
        ...m,
        attachmentUrl: m.attachmentUrl || prev.attachmentUrl,
        attachmentName: m.attachmentName || prev.attachmentName,
        attachmentMimeType: m.attachmentMimeType || prev.attachmentMimeType,
        attachmentSize: m.attachmentSize ?? prev.attachmentSize
      });
    }
  }
  return Array.from(byId.values()).sort(
    (x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime()
  );
}

/**
 * Syncs support message / thread snapshot to Firestore when the caller has a Firebase Auth session.
 * Writes the message subcollection doc FIRST so any `onSnapshot` listener on `supportThreads`
 * immediately sees the complete message list without race conditions.
 */
async function syncSupportToFirestoreWithDiag(
  thread: SupportChatThread,
  message?: SupportChatMessage,
  isAdminAction = false,
  throwOnError = false
): Promise<{ ok: boolean; error?: string }> {
  const fbUser = auth.currentUser;
  if (!fbUser) return { ok: false, error: 'Sessão Firebase não iniciada.' };

  const candidateId = isAdminAction
    ? thread.firebaseUid && isValidFirestoreId(thread.firebaseUid)
      ? thread.firebaseUid
      : thread.id
    : fbUser.uid;
  if (!isValidFirestoreId(candidateId)) return { ok: false, error: 'Identificador de conversa inválido.' };
  const targetThreadId = candidateId.trim();

  try {
    // 1) Write message FIRST using pure setDoc (messages rule disallows update) so listeners never miss it
    if (message && isValidFirestoreId(message.id)) {
      const attachmentNote =
        message.attachmentName && !String(message.text || '').includes(message.attachmentName)
          ? ` [Comprovativo anexado: ${message.attachmentName}]`
          : '';
      const cleanText = `${String(message.text || '').trim()}${attachmentNote}`.trim().slice(0, 2000);
      if (cleanText.length >= 1) {
        const safeAttachUrl =
          typeof message.attachmentUrl === 'string' &&
          /^\/api\/(support-chat\/attachments|orders)\/[a-zA-Z0-9_\-/]+$/.test(message.attachmentUrl.trim())
            ? message.attachmentUrl.trim().slice(0, 500)
            : undefined;
        const msgRef = doc(db, 'supportThreads', targetThreadId, 'messages', message.id.trim());
        const existingMsgSnap = await getDoc(msgRef);
        if (!existingMsgSnap.exists()) {
          const msgDocData = sanitizeForFirestore({
            id: message.id.trim(),
            threadId: targetThreadId,
            senderId: String(isAdminAction ? message.senderId || fbUser.uid : fbUser.uid).slice(0, 128),
            senderName: sanitizeUserName(
              message.senderName,
              isAdminAction ? fbUser.email : thread.userEmail || fbUser.email
            ),
            senderRole: message.senderRole === 'admin' ? 'admin' : 'user',
            text: cleanText,
            ...(safeAttachUrl ? { attachmentUrl: safeAttachUrl } : {}),
            ...(message.attachmentName ? { attachmentName: String(message.attachmentName).slice(0, 160) } : {}),
            ...(message.attachmentMimeType ? { attachmentMimeType: String(message.attachmentMimeType).slice(0, 80) } : {}),
            ...(typeof message.attachmentSize === 'number' && Number.isFinite(message.attachmentSize) && message.attachmentSize >= 0
              ? { attachmentSize: Math.round(message.attachmentSize) }
              : {}),
            createdAt: clampIso(message.createdAt)
          });
          await setDoc(msgRef, msgDocData);
        }
      }
    }

    // 2) Read existing parent thread doc cleanly so immutable fields (`id`, `userId`, `createdAt`) match rules
    const threadRef = doc(db, 'supportThreads', targetThreadId);
    const existingSnap = await getDoc(threadRef);
    const existingData = existingSnap.exists()
      ? (existingSnap.data() as Partial<SupportChatThread>)
      : null;

    const resolvedCreatedAt = clampIso(existingData?.createdAt || thread.createdAt);
    const resolvedUserId = String(
      existingData?.userId || (isAdminAction ? thread.userId || targetThreadId : fbUser.uid)
    ).slice(0, 128);
    const resolvedEmail = sanitizeUserEmail(
      thread.userEmail || existingData?.userEmail,
      isAdminAction ? undefined : fbUser.email
    );
    const resolvedName = sanitizeUserName(
      thread.userName || existingData?.userName,
      resolvedEmail
    );
    const resolvedAvatar = sanitizeAvatarUrl(
      thread.userAvatarUrl || existingData?.userAvatarUrl
    );
    const resolvedUnreadByAdmin = isAdminAction
      ? Math.max(0, Number(thread.unreadByAdmin) || 0)
      : Math.max(
          Number(thread.unreadByAdmin) || 0,
          (Number(existingData?.unreadByAdmin) || 0) + (message ? 1 : 0)
        );
    const resolvedUnreadByUser = !existingData && !isAdminAction
      ? 0
      : Math.max(0, Number(thread.unreadByUser ?? existingData?.unreadByUser ?? 0) || 0);

    const threadDocData = sanitizeForFirestore({
      id: targetThreadId,
      userId: resolvedUserId,
      userName: resolvedName,
      userEmail: resolvedEmail,
      ...(resolvedAvatar ? { userAvatarUrl: resolvedAvatar } : {}),
      userPlan: sanitizePlan(thread.userPlan || existingData?.userPlan),
      status: !existingData && !isAdminAction ? 'open' : thread.status === 'resolved' ? 'resolved' : 'open',
      lastMessageText: String(
        thread.lastMessageText || existingData?.lastMessageText || message?.text || ''
      ).slice(0, 500),
      ...(thread.lastMessageSenderRole
        ? { lastMessageSenderRole: thread.lastMessageSenderRole }
        : existingData?.lastMessageSenderRole
        ? { lastMessageSenderRole: existingData.lastMessageSenderRole }
        : {}),
      lastMessageAt: clampIso(thread.lastMessageAt || message?.createdAt),
      unreadByUser: resolvedUnreadByUser,
      unreadByAdmin: resolvedUnreadByAdmin,
      createdAt: resolvedCreatedAt,
      updatedAt: clampIso(thread.updatedAt || message?.createdAt)
    });

    // Full clean setDoc prevents stray legacy keys on older docs from failing hasOnly(...)
    await setDoc(threadRef, threadDocData);
    return { ok: true };
  } catch (error: any) {
    const code = String(error?.code || '').trim();
    const errMsg = code
      ? `Erro Firestore (${code}): ${error?.message || 'falha ao sincronizar chat.'}`
      : error?.message || 'Falha ao sincronizar chat na nuvem.';
    console.warn('[SupportChat] syncSupportToFirestore failed:', errMsg, error);
    if (code.includes('permission-denied')) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `supportThreads/${targetThreadId}`);
      } catch (wrappedErr) {
        if (throwOnError) throw wrappedErr;
      }
    } else if (throwOnError) {
      throw error;
    }
    return { ok: false, error: errMsg };
  }
}

async function syncSupportToFirestore(
  thread: SupportChatThread,
  message?: SupportChatMessage,
  isAdminAction = false,
  throwOnError = false
): Promise<boolean> {
  const res = await syncSupportToFirestoreWithDiag(thread, message, isAdminAction, throwOnError);
  return res.ok;
}

async function fetchMyFirestoreThread(
  onError?: (msg: string) => void
): Promise<{ thread: SupportChatThread | null; error?: string }> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid || !isValidFirestoreId(fbUser.uid)) {
    return { thread: null };
  }
  let lastError: string | undefined;
  try {
    const threadRef = doc(db, 'supportThreads', fbUser.uid);
    const msgsQuery = query(
      collection(db, 'supportThreads', fbUser.uid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );

    const [threadSnap, msgsSnap] = await Promise.all([
      getDoc(threadRef).catch((err) => {
        lastError = reportSupportError(
          'fetchMyFirestoreThread:doc',
          err,
          OperationType.GET,
          `supportThreads/${fbUser.uid}`,
          onError
        );
        return null;
      }),
      getDocs(msgsQuery).catch((err) => {
        lastError = reportSupportError(
          'fetchMyFirestoreThread:messages',
          err,
          OperationType.LIST,
          `supportThreads/${fbUser.uid}/messages`,
          onError
        );
        return null;
      })
    ]);

    const fsMsgs: SupportChatMessage[] = msgsSnap
      ? msgsSnap.docs.map((d) => d.data() as SupportChatMessage)
      : [];
    const fsData = threadSnap && threadSnap.exists() ? (threadSnap.data() as SupportChatThread) : null;
    if (!fsData && fsMsgs.length === 0) {
      return { thread: null, error: lastError };
    }

    const nowIso = new Date().toISOString();
    const lastMsg = fsMsgs[fsMsgs.length - 1];
    return {
      thread: {
        id: fbUser.uid,
        userId: fbUser.uid,
        userName: sanitizeUserName(fsData?.userName || fbUser.displayName, fsData?.userEmail || fbUser.email),
        userEmail: sanitizeUserEmail(fsData?.userEmail, fbUser.email),
        ...(fsData?.userAvatarUrl || fbUser.photoURL
          ? { userAvatarUrl: sanitizeAvatarUrl(fsData?.userAvatarUrl || fbUser.photoURL) }
          : {}),
        userPlan: sanitizePlan(fsData?.userPlan),
        status: fsData?.status === 'resolved' ? 'resolved' : 'open',
        lastMessageText: fsData?.lastMessageText || lastMsg?.text || '',
        lastMessageSenderRole: fsData?.lastMessageSenderRole || lastMsg?.senderRole,
        lastMessageAt: fsData?.lastMessageAt || lastMsg?.createdAt || nowIso,
        unreadByUser: Number(fsData?.unreadByUser) || 0,
        unreadByAdmin: Number(fsData?.unreadByAdmin) || 0,
        createdAt: fsData?.createdAt || lastMsg?.createdAt || nowIso,
        updatedAt: fsData?.updatedAt || lastMsg?.createdAt || nowIso,
        messages: fsMsgs
      },
      error: lastError
    };
  } catch (err) {
    lastError = reportSupportError(
      'fetchMyFirestoreThread',
      err,
      OperationType.GET,
      `supportThreads/${fbUser.uid}`,
      onError
    );
    return { thread: null, error: lastError };
  }
}

export async function fetchMySupportThread(options?: {
  onError?: (msg: string) => void;
  silentOnUnauth?: boolean;
}): Promise<SupportChatThread | null> {
  let backendError: string | undefined;
  let backendStatus: number | undefined;
  let backendSucceeded = false;
  let fsError: string | undefined;

  const fbHeaders = await buildSupportAuthHeaders();

  const [backendResult, fsRes] = await Promise.all([
    authorizedFetch('/api/support-chat/thread', {
      method: 'GET',
      cache: 'no-store',
      headers: fbHeaders
    })
      .then((res) => parseJsonResponse<{ thread?: SupportChatThread | null; isVisitor?: boolean }>(res))
      .then((data) => {
        backendSucceeded = true;
        return data?.thread?.id
          ? {
              ...data.thread,
              messages: Array.isArray(data.thread.messages) ? data.thread.messages : []
            }
          : null;
      })
      .catch((err: unknown) => {
        backendError = err instanceof Error ? err.message : String(err || 'Erro HTTP');
        backendStatus =
          typeof (err as HttpError)?.status === 'number' ? (err as HttpError).status : undefined;
        if (!(options?.silentOnUnauth && backendStatus === 401)) {
          console.warn('[SupportChat:fetchMySupportThread] HTTP /api/support-chat/thread fallback triggered:', backendError);
        }
        return null;
      }),
    fetchMyFirestoreThread((msg) => {
      fsError = msg;
    })
  ]);

  const fsThread = fsRes.thread;
  if (fsRes.error) fsError = fsRes.error;

  if (backendResult && fsThread) {
    const backendTs = new Date(backendResult.updatedAt || backendResult.lastMessageAt || 0).getTime();
    const fsTs = new Date(fsThread.updatedAt || fsThread.lastMessageAt || 0).getTime();
    const newer = fsTs >= backendTs ? fsThread : backendResult;
    const older = fsTs >= backendTs ? backendResult : fsThread;
    return {
      ...older,
      ...newer,
      id: fsThread.id || newer.id,
      userId: fsThread.userId || newer.userId,
      messages: mergeSupportMessagesList(older.messages, newer.messages)
    };
  }

  if (fsThread) {
    if (fsError) options?.onError?.(fsError);
    return fsThread;
  }
  if (backendResult) {
    if (fsError && String(fsError).includes('Permissão Firestore')) {
      options?.onError?.(fsError);
    }
    return backendResult;
  }

  if (backendSucceeded && !backendError) {
    return null;
  }

  const fbUser = auth.currentUser;
  if (fbUser?.uid) {
    if (fsError || backendError) {
      const combinedErr = fsError || backendError || 'Falha ao sincronizar histórico do chat.';
      console.error('[SupportChat:fetchMySupportThread] Could not load history from HTTP or Firestore:', {
        backendError,
        fsError
      });
      options?.onError?.(combinedErr);
    }
    const nowIso = new Date().toISOString();
    return {
      id: fbUser.uid,
      userId: fbUser.uid,
      userName: sanitizeUserName(fbUser.displayName, fbUser.email),
      userEmail: sanitizeUserEmail(fbUser.email),
      ...(fbUser.photoURL ? { userAvatarUrl: sanitizeAvatarUrl(fbUser.photoURL) } : {}),
      userPlan: 'free',
      status: 'open',
      lastMessageText: '',
      lastMessageAt: nowIso,
      unreadByUser: 0,
      unreadByAdmin: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: []
    };
  }

  const finalErr = fsError || backendError || 'Não foi possível carregar a conversa de suporte.';
  const isUnauth = backendStatus === 401 && !fsError;
  if (!(options?.silentOnUnauth && isUnauth)) {
    console.error('[SupportChat:fetchMySupportThread] All channels failed:', finalErr);
    options?.onError?.(finalErr);
  }
  const err = new Error(finalErr) as HttpError;
  if (isUnauth) {
    err.status = 401;
  }
  throw err;
}

export async function sendUserSupportMessage(
  text: string,
  userHint?: {
    id?: string;
    name?: string;
    email?: string;
    plan?: SubscriptionPlan;
    avatarUrl?: string;
    pageUrl?: string;
  },
  attachment?: SupportChatAttachmentPayload | null
): Promise<{
  thread: SupportChatThread;
  message: SupportChatMessage;
  cloudWarning?: string;
}> {
  const cleanText = text.trim().slice(0, 2000);
  if (!cleanText && !attachment) {
    throw new Error('Escreva uma mensagem ou anexe um comprovativo antes de enviar.');
  }

  const currentPageUrl =
    userHint?.pageUrl ||
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}`.slice(0, 260) : '');

  try {
    const fbHeaders = await buildSupportAuthHeaders();
    const isVisitorSender = !getClientAuthToken() && !auth.currentUser;
    const res = await authorizedFetch('/api/support-chat/messages', {
      method: 'POST',
      headers: fbHeaders,
      body: JSON.stringify({
        text: cleanText,
        ...(currentPageUrl ? { pageUrl: currentPageUrl } : {}),
        ...(isVisitorSender && userHint?.name?.trim()
          ? { visitorName: userHint.name.trim().slice(0, 120) }
          : {}),
        ...(isVisitorSender && userHint?.email?.trim()
          ? { visitorEmail: userHint.email.trim().slice(0, 180) }
          : {}),
        ...(attachment
          ? {
              attachment: {
                name: attachment.name,
                mimeType: attachment.mimeType,
                base64Data: attachment.base64Data
              }
            }
          : {})
      })
    });
    const data = await parseJsonResponse<{
      thread?: SupportChatThread;
      message?: SupportChatMessage;
      visitorToken?: string;
    }>(res);
    if (data?.visitorToken) {
      setStoredVisitorChatToken(data.visitorToken);
    }
    if (!data?.thread || !data?.message) {
      throw new Error('Não foi possível confirmar o envio da mensagem no servidor.');
    }
    const normalizedThread: SupportChatThread = {
      ...data.thread,
      messages: Array.isArray(data.thread.messages) ? data.thread.messages : [data.message]
    };
    let cloudWarning: string | undefined;
    if (auth.currentUser) {
      const fsSync = await syncSupportToFirestoreWithDiag(normalizedThread, data.message, false, false);
      let chunkErr: string | undefined;
      if (attachment && isValidFirestoreId(auth.currentUser.uid) && isValidFirestoreId(data.message.id)) {
        const chunkRes = await uploadSupportAttachmentToFirestore(auth.currentUser.uid, data.message.id, attachment);
        if (!chunkRes.ok) {
          chunkErr = chunkRes.error;
          console.warn('[SupportChat] Falha ao replicar anexo no Firestore:', chunkRes.error);
        }
      }
      if (!fsSync.ok) {
        console.warn('[SupportChat] Falha ao replicar mensagem no Firestore:', fsSync.error);
        cloudWarning = fsSync.error;
      } else if (chunkErr) {
        cloudWarning = chunkErr;
      }
    }
    return { thread: normalizedThread, message: data.message, ...(cloudWarning ? { cloudWarning } : {}) };
  } catch (err) {
    if (attachment) {
      throw err instanceof Error ? err : new Error('Não foi possível enviar o comprovativo para o servidor.');
    }
    // Direct Firestore persistence fallback when serverless backend is cold/unreachable and Firebase Auth is active
    const fbUser = auth.currentUser;
    if (!fbUser?.uid || !isValidFirestoreId(fbUser.uid)) {
      throw err;
    }

    const nowIso = new Date().toISOString();
    const msg: SupportChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      threadId: fbUser.uid,
      senderId: fbUser.uid,
      senderName: sanitizeUserName(userHint?.name || fbUser.displayName, userHint?.email || fbUser.email),
      senderRole: 'user',
      text: cleanText,
      createdAt: nowIso
    };

    const { thread: existing } = await fetchMyFirestoreThread();
    const threadSnapshot: SupportChatThread = {
      id: fbUser.uid,
      userId: fbUser.uid,
      userName: sanitizeUserName(userHint?.name || existing?.userName || fbUser.displayName, userHint?.email || fbUser.email),
      userEmail: sanitizeUserEmail(userHint?.email || existing?.userEmail, fbUser.email),
      ...(sanitizeAvatarUrl(userHint?.avatarUrl || existing?.userAvatarUrl || fbUser.photoURL)
        ? { userAvatarUrl: sanitizeAvatarUrl(userHint?.avatarUrl || existing?.userAvatarUrl || fbUser.photoURL) }
        : {}),
      userPlan: sanitizePlan(userHint?.plan || existing?.userPlan),
      status: 'open',
      lastMessageText: cleanText.slice(0, 500),
      lastMessageSenderRole: 'user',
      lastMessageAt: nowIso,
      unreadByUser: 0,
      unreadByAdmin: (Number(existing?.unreadByAdmin) || 0) + 1,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    await syncSupportToFirestore(threadSnapshot, msg, false, true);
    const msgs = mergeSupportMessagesList(existing?.messages || [], [msg]);
    return {
      thread: { ...threadSnapshot, messages: msgs },
      message: msg
    };
  }
}

/**
 * Mirrors an automatically forwarded manual payment proof into the authenticated user's Firestore Support Chat
 * thread along with chunked binary storage so Admin always receives the PDF/image across instances & restarts.
 */
export async function syncPaymentProofToSupportFirestore(params: {
  orderId: string;
  orderNumber: string;
  summaryText: string;
  userPlan?: SubscriptionPlan;
  userName?: string;
  userEmail?: string;
  userAvatarUrl?: string;
  receiptUrl?: string;
  attachment: SupportChatAttachmentPayload;
  backendThread?: SupportChatThread;
  backendMessage?: SupportChatMessage;
  skipAttachmentChunks?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid || !isValidFirestoreId(fbUser.uid)) {
    return { ok: false, error: 'Sessão Firebase não iniciada.' };
  }

  const nowIso = new Date().toISOString();
  const safeMessageId =
    params.backendMessage?.id && isValidFirestoreId(params.backendMessage.id)
      ? params.backendMessage.id
      : `msg_pay_${String(params.orderId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80)}`;

  // Reuse the single /api/orders/{orderId}/receipt URL whenever we skip duplicate support chunks
  const safeAttachmentUrl = params.skipAttachmentChunks
    ? `/api/orders/${params.orderId}/receipt`
    : params.backendMessage?.attachmentUrl &&
      /^\/api\/(support-chat\/attachments|orders)\/[a-zA-Z0-9_\-/]+$/.test(params.backendMessage.attachmentUrl)
    ? params.backendMessage.attachmentUrl
    : params.receiptUrl &&
      /^\/api\/(support-chat\/attachments|orders)\/[a-zA-Z0-9_\-/]+$/.test(params.receiptUrl)
    ? params.receiptUrl
    : `/api/orders/${params.orderId}/receipt`;

  const message: SupportChatMessage = {
    id: safeMessageId,
    threadId: fbUser.uid,
    senderId: fbUser.uid,
    senderName: sanitizeUserName(params.userName || params.backendMessage?.senderName || fbUser.displayName, params.userEmail || fbUser.email),
    senderRole: 'user',
    text: String(params.backendMessage?.text || params.summaryText).slice(0, 2000),
    attachmentUrl: safeAttachmentUrl,
    attachmentName: String(params.backendMessage?.attachmentName || params.attachment.name).slice(0, 160),
    attachmentMimeType: String(params.backendMessage?.attachmentMimeType || params.attachment.mimeType).slice(0, 80),
    attachmentSize: Number(params.backendMessage?.attachmentSize || params.attachment.size) || undefined,
    createdAt: clampIso(params.backendMessage?.createdAt || nowIso)
  };

  const thread: SupportChatThread = {
    id: fbUser.uid,
    userId: fbUser.uid,
    userName: sanitizeUserName(params.userName || params.backendThread?.userName || fbUser.displayName, params.userEmail || fbUser.email),
    userEmail: sanitizeUserEmail(params.userEmail || params.backendThread?.userEmail, fbUser.email),
    ...(sanitizeAvatarUrl(params.userAvatarUrl || params.backendThread?.userAvatarUrl || fbUser.photoURL)
      ? { userAvatarUrl: sanitizeAvatarUrl(params.userAvatarUrl || params.backendThread?.userAvatarUrl || fbUser.photoURL) }
      : {}),
    userPlan: sanitizePlan(params.userPlan || params.backendThread?.userPlan),
    status: 'open',
    lastMessageText: `Comprovativo ${params.orderNumber}: ${params.attachment.name}`.slice(0, 500),
    lastMessageSenderRole: 'user',
    lastMessageAt: message.createdAt,
    unreadByUser: 0,
    unreadByAdmin: Math.max(1, Number(params.backendThread?.unreadByAdmin) || 1),
    createdAt: clampIso(params.backendThread?.createdAt || nowIso),
    updatedAt: message.createdAt
  };

  const syncRes = await syncSupportToFirestoreWithDiag(thread, message, false, false);
  if (!syncRes.ok) {
    return { ok: false, error: syncRes.error || 'Falha ao enviar comprovativo para o Chat de Suporte na nuvem.' };
  }
  if (!params.skipAttachmentChunks) {
    const chunkRes = await uploadSupportAttachmentToFirestore(fbUser.uid, safeMessageId, params.attachment);
    if (!chunkRes.ok) {
      console.warn('[SupportChat] Falha ao guardar anexo na nuvem:', chunkRes.error);
      return { ok: true, error: chunkRes.error };
    }
  }
  return { ok: true };
}

export async function markMySupportThreadRead(): Promise<void> {
  try {
    const fbHeaders = await buildSupportAuthHeaders();
    await authorizedFetch('/api/support-chat/read', {
      method: 'POST',
      headers: fbHeaders
    });
  } catch {
    // non-critical read marker failure
  }
  const fbUser = auth.currentUser;
  if (fbUser?.uid && isValidFirestoreId(fbUser.uid)) {
    try {
      const threadRef = doc(db, 'supportThreads', fbUser.uid);
      const snap = await getDoc(threadRef);
      if (snap.exists()) {
        await updateDoc(threadRef, {
          unreadByUser: 0,
          updatedAt: new Date().toISOString()
        });
      }
    } catch {
      // ignore if rules reject or offline
    }
  }
}

export function mergeSupportThreads(
  primary: SupportChatThread[],
  secondary: SupportChatThread[]
): SupportChatThread[] {
  const map = new Map<string, SupportChatThread>();
  const emailToKey = new Map<string, string>();

  for (const th of [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])]) {
    if (!th?.id) continue;
    const normEmail = String(th.userEmail || '').trim().toLowerCase();
    const matchedEmailKey = normEmail && normEmail.includes('@') ? emailToKey.get(normEmail) : undefined;
    const key = (matchedEmailKey && map.has(matchedEmailKey) ? matchedEmailKey : th.id);
    const prev = map.get(key);

    if (!prev) {
      const normalized = { ...th, messages: Array.isArray(th.messages) ? th.messages : [] };
      map.set(key, normalized);
      if (normEmail && normEmail.includes('@')) {
        emailToKey.set(normEmail, key);
      }
    } else {
      const prevTs = new Date(prev.updatedAt || prev.lastMessageAt || 0).getTime();
      const curTs = new Date(th.updatedAt || th.lastMessageAt || 0).getTime();
      const newer = curTs >= prevTs ? th : prev;
      const older = curTs >= prevTs ? prev : th;
      // Prefer canonical non-usr_ (Firebase UID) ID when merging duplicate email threads
      const preferredId =
        !th.id.startsWith('usr') && prev.id.startsWith('usr')
          ? th.id
          : prev.id;
      const preferredUserId =
        !th.userId.startsWith('usr') && prev.userId.startsWith('usr')
          ? th.userId
          : prev.userId;

      const preferredFbUid =
        newer.firebaseUid ||
        older.firebaseUid ||
        (!th.id.startsWith('usr') ? th.id : !prev.id.startsWith('usr') ? prev.id : undefined);
      const mergedThread: SupportChatThread = {
        ...older,
        ...newer,
        id: preferredId,
        userId: preferredUserId,
        ...(preferredFbUid ? { firebaseUid: preferredFbUid } : {}),
        messages: mergeSupportMessagesList(older?.messages, newer?.messages)
      };

      if (preferredId !== key) {
        map.delete(key);
        map.set(preferredId, mergedThread);
        if (normEmail && normEmail.includes('@')) {
          emailToKey.set(normEmail, preferredId);
        }
      } else {
        map.set(key, mergedThread);
      }
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime()
  );
}

async function fetchFirestoreAdminThreads(
  onError?: (msg: string) => void
): Promise<{ threads: SupportChatThread[]; error?: string }> {
  if (!auth.currentUser) return { threads: [] };
  let lastError: string | undefined;
  try {
    const q = query(collection(db, 'supportThreads'), orderBy('lastMessageAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    const items = await Promise.all(
      snap.docs.map(async (d) => {
        const th = d.data() as SupportChatThread;
        let msgs: SupportChatMessage[] = [];
        try {
          const msgSnap = await getDocs(
            query(collection(db, 'supportThreads', d.id, 'messages'), orderBy('createdAt', 'asc'), limit(150))
          );
          msgs = msgSnap.docs.map((m) => m.data() as SupportChatMessage);
        } catch (subErr) {
          lastError = reportSupportError(
            'fetchFirestoreAdminThreads:messages',
            subErr,
            OperationType.LIST,
            `supportThreads/${d.id}/messages`,
            onError
          );
        }
        return {
          ...th,
          id: th.id || d.id,
          messages: msgs
        };
      })
    );
    return {
      threads: items.filter((t) => (t.messages && t.messages.length > 0) || Boolean(t.lastMessageText)),
      error: lastError
    };
  } catch (err) {
    lastError = reportSupportError(
      'fetchFirestoreAdminThreads',
      err,
      OperationType.LIST,
      'supportThreads',
      onError
    );
    return { threads: [], error: lastError };
  }
}

export async function fetchAdminSupportThreads(options?: {
  onError?: (msg: string) => void;
}): Promise<{
  threads: SupportChatThread[];
  unreadTotal: number;
  error?: string;
}> {
  let backendError: string | undefined;
  let fsError: string | undefined;

  const fbAdminHeaders = await buildSupportAuthHeaders();
  const [backendResult, fsRes] = await Promise.all([
    authorizedFetch('/api/admin/support-chat/threads', {
      method: 'GET',
      cache: 'no-store',
      headers: fbAdminHeaders
    })
      .then((res) => parseJsonResponse<{ threads: SupportChatThread[]; unreadTotal: number }>(res))
      .catch((err: unknown) => {
        backendError = err instanceof Error ? err.message : String(err || 'Erro HTTP');
        console.warn('[SupportChat:fetchAdminSupportThreads] HTTP /api/admin/support-chat/threads fallback triggered:', backendError);
        return { threads: [] as SupportChatThread[], unreadTotal: 0 };
      }),
    fetchFirestoreAdminThreads((msg) => {
      fsError = msg;
    })
  ]);

  if (fsRes.error) fsError = fsRes.error;
  const merged = mergeSupportThreads(backendResult.threads || [], fsRes.threads || []);
  const unreadTotal = merged.reduce((sum, t) => sum + (Number(t.unreadByAdmin) || 0), 0);

  const surfacedError =
    fsError && String(fsError).includes('Permissão Firestore')
      ? fsError
      : merged.length === 0 && (fsError || backendError)
      ? fsError || backendError
      : undefined;

  if (surfacedError) {
    options?.onError?.(surfacedError);
  }

  return { threads: merged, unreadTotal, error: surfacedError };
}

export async function sendAdminSupportReply(
  threadId: string,
  text: string,
  threadHint?: {
    userId?: string;
    userName?: string;
    userEmail?: string;
    userPlan?: SubscriptionPlan;
    userAvatarUrl?: string;
  }
): Promise<{ thread: SupportChatThread; message: SupportChatMessage }> {
  const cleanText = text.trim().slice(0, 2000);
  if (!cleanText) {
    throw new Error('Escreva uma resposta antes de enviar.');
  }

  let backendSuccess: { thread: SupportChatThread; message: SupportChatMessage } | null = null;
  let backendErr: unknown = null;

  try {
    const fbAdminHeaders = await buildSupportAuthHeaders();
    const res = await authorizedFetch(`/api/admin/support-chat/${encodeURIComponent(threadId)}/messages`, {
      method: 'POST',
      headers: fbAdminHeaders,
      body: JSON.stringify({ text: cleanText, userMeta: threadHint })
    });
    const data = await parseJsonResponse<{ thread?: SupportChatThread; message?: SupportChatMessage }>(res);
    if (!data?.thread || !data?.message) {
      throw new Error('Resposta inválida do servidor ao responder chat.');
    }
    backendSuccess = {
      thread: {
        ...data.thread,
        messages: Array.isArray(data.thread.messages) ? data.thread.messages : [data.message]
      },
      message: data.message
    };
  } catch (err) {
    backendErr = err;
  }

  const fbAdmin = auth.currentUser;

  if (backendSuccess) {
    if (fbAdmin) {
      await syncSupportToFirestore(backendSuccess.thread, backendSuccess.message, true, false);
    }
    return backendSuccess;
  }

  // Fallback direct Firestore reply when backend instance is cold/unreachable and Admin has Firebase Auth
  if (!fbAdmin || !isValidFirestoreId(threadId)) {
    throw backendErr instanceof Error ? backendErr : new Error('Não foi possível enviar a resposta.');
  }

  const nowIso = new Date().toISOString();
  const threadRef = doc(db, 'supportThreads', threadId);
  const existingSnap = await getDoc(threadRef).catch(() => null);
  const existingData = existingSnap && existingSnap.exists() ? (existingSnap.data() as SupportChatThread) : null;

  const msg: SupportChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    threadId,
    senderId: fbAdmin.uid,
    senderName: fbAdmin.displayName ? `${fbAdmin.displayName} (Admin)` : 'Equipa de Suporte',
    senderRole: 'admin',
    text: cleanText,
    createdAt: nowIso
  };

  const updatedThread: SupportChatThread = {
    id: threadId,
    userId: existingData?.userId || threadHint?.userId || threadId,
    userName: sanitizeUserName(
      existingData?.userName || threadHint?.userName,
      existingData?.userEmail || threadHint?.userEmail
    ),
    userEmail: sanitizeUserEmail(existingData?.userEmail || threadHint?.userEmail),
    ...(sanitizeAvatarUrl(existingData?.userAvatarUrl || threadHint?.userAvatarUrl)
      ? { userAvatarUrl: sanitizeAvatarUrl(existingData?.userAvatarUrl || threadHint?.userAvatarUrl) }
      : {}),
    userPlan: sanitizePlan(existingData?.userPlan || threadHint?.userPlan),
    status: 'open',
    lastMessageText: cleanText.slice(0, 500),
    lastMessageSenderRole: 'admin',
    lastMessageAt: nowIso,
    unreadByUser: (Number(existingData?.unreadByUser) || 0) + 1,
    unreadByAdmin: 0,
    createdAt: existingData?.createdAt || nowIso,
    updatedAt: nowIso
  };

  await syncSupportToFirestore(updatedThread, msg, true, true);
  const msgsSnap = await getDocs(
    query(collection(db, 'supportThreads', threadId, 'messages'), orderBy('createdAt', 'asc'), limit(150))
  ).catch(() => null);
  const fsMsgs = msgsSnap ? msgsSnap.docs.map((m) => m.data() as SupportChatMessage) : [];

  return {
    thread: {
      ...updatedThread,
      messages: mergeSupportMessagesList(fsMsgs, [msg])
    },
    message: msg
  };
}

export async function markAdminSupportThreadRead(threadId: string): Promise<void> {
  try {
    const fbAdminHeaders = await buildSupportAuthHeaders();
    await authorizedFetch(`/api/admin/support-chat/${encodeURIComponent(threadId)}/read`, {
      method: 'POST',
      headers: fbAdminHeaders
    });
  } catch {
    // non-critical read marker failure
  }
  if (auth.currentUser && isValidFirestoreId(threadId)) {
    try {
      const threadRef = doc(db, 'supportThreads', threadId);
      const snap = await getDoc(threadRef);
      if (snap.exists()) {
        await updateDoc(threadRef, {
          unreadByAdmin: 0,
          updatedAt: new Date().toISOString()
        });
      }
    } catch {
      // ignore
    }
  }
}

export async function updateAdminSupportThreadStatus(
  threadId: string,
  status: SupportThreadStatus,
  threadHint?: {
    userId?: string;
    userName?: string;
    userEmail?: string;
    userPlan?: SubscriptionPlan;
    userAvatarUrl?: string;
  }
): Promise<SupportChatThread> {
  try {
    const fbAdminHeaders = await buildSupportAuthHeaders();
    const res = await authorizedFetch(`/api/admin/support-chat/${encodeURIComponent(threadId)}`, {
      method: 'PATCH',
      headers: fbAdminHeaders,
      body: JSON.stringify({ status, userMeta: threadHint })
    });
    const data = await parseJsonResponse<{ thread?: SupportChatThread }>(res);
    if (!data?.thread || !data.thread.id) {
      throw new Error('Resposta inválida ao atualizar estado da conversa.');
    }
    const normalizedThread: SupportChatThread = {
      ...data.thread,
      messages: Array.isArray(data.thread.messages) ? data.thread.messages : []
    };
    if (auth.currentUser) {
      await syncSupportToFirestore(normalizedThread, undefined, true, false);
    }
    return normalizedThread;
  } catch (err) {
    if (!auth.currentUser || !isValidFirestoreId(threadId)) {
      throw err;
    }
    const threadRef = doc(db, 'supportThreads', threadId);
    const snap = await getDoc(threadRef);
    const nowIso = new Date().toISOString();
    if (snap.exists()) {
      await updateDoc(threadRef, {
        status,
        unreadByAdmin: 0,
        updatedAt: nowIso
      });
      const existingData = snap.data() as SupportChatThread;
      return {
        ...existingData,
        id: existingData.id || threadId,
        status,
        unreadByAdmin: 0,
        updatedAt: nowIso
      };
    }
    throw err;
  }
}

/**
 * Connects to the authoritative WebSocket server on `/ws/support-chat`
 * with handshake timeout protection and exponential backoff reconnection.
 */
export function subscribeSupportChatWebSocket(
  onEvent: (event: SupportChatRealtimeEvent) => void,
  onStatusChange?: (status: SupportWsStatus) => void,
  onError?: (msg: string) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  let ws: WebSocket | null = null;
  let closedByCaller = false;
  let hadSuccessfulOpen = false;
  let preOpenFailures = 0;
  let reconnectAttempts = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const clearTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (connectTimeoutTimer) {
      clearTimeout(connectTimeoutTimer);
      connectTimeoutTimer = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const connect = () => {
    if (closedByCaller) return;
    onStatusChange?.(reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = getClientAuthToken();
    const visitorToken = !token ? getStoredVisitorChatToken() : null;
    const qs = token
      ? `?token=${encodeURIComponent(token)}`
      : visitorToken
      ? `?visitorToken=${encodeURIComponent(visitorToken)}`
      : '';
    const url = `${protocol}//${window.location.host}/ws/support-chat${qs}`;

    try {
      ws = new WebSocket(url);
    } catch (err) {
      console.warn('[SupportChat:WS] WebSocket constructor failed, falling back to HTTP/Firestore polling:', err);
      onError?.('WebSocket indisponível; a usar sincronização HTTP/Firestore.');
      onStatusChange?.('disconnected');
      return;
    }

    let openedThisAttempt = false;

    if (connectTimeoutTimer) clearTimeout(connectTimeoutTimer);
    connectTimeoutTimer = setTimeout(() => {
      if (!openedThisAttempt && ws && ws.readyState === WebSocket.CONNECTING) {
        console.warn('[SupportChat:WS] Handshake timed out after 6000ms — switching to HTTP/Firestore fallback.');
        try {
          ws.close();
        } catch {
          // ignore close error
        }
      }
    }, 6000);

    ws.onopen = () => {
      openedThisAttempt = true;
      hadSuccessfulOpen = true;
      preOpenFailures = 0;
      reconnectAttempts = 0;
      clearTimers();
      onStatusChange?.('connected');
      heartbeatTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: 'ping' }));
          } catch {
            // ignore
          }
        }
      }, 25000);
    };

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.data || '')) as SupportChatRealtimeEvent;
        if (parsed && parsed.type) {
          onEvent(parsed);
        }
      } catch (err) {
        console.warn('[SupportChat:WS] Ignored malformed WebSocket frame:', err);
      }
    };

    ws.onclose = (evt) => {
      if (connectTimeoutTimer) {
        clearTimeout(connectTimeoutTimer);
        connectTimeoutTimer = null;
      }
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (closedByCaller) {
        onStatusChange?.('disconnected');
        return;
      }
      if (!openedThisAttempt && !hadSuccessfulOpen) {
        preOpenFailures += 1;
        console.warn(
          `[SupportChat:WS] Connection closed before opening (attempt ${preOpenFailures}, code=${evt.code || 'unknown'}).`
        );
        if (preOpenFailures >= 2) {
          // Serverless hostings (e.g. Vercel) do not support WS upgrade; fall back cleanly to HTTP/Firestore polling
          console.info('[SupportChat:WS] WebSocket unsupported on host; using HTTP/Firestore polling.');
          onStatusChange?.('disconnected');
          return;
        }
      } else {
        console.warn(`[SupportChat:WS] Socket dropped (code=${evt.code || 'unknown'}), scheduling reconnect.`);
      }
      reconnectAttempts += 1;
      onStatusChange?.('reconnecting');
      const delayMs = Math.min(15000, 1000 * Math.pow(1.6, Math.min(reconnectAttempts, 6)));
      reconnectTimer = setTimeout(connect, delayMs);
    };

    ws.onerror = (evt) => {
      console.warn('[SupportChat:WS] Socket transport error detected; fallback polling active.', evt);
    };
  };

  connect();

  return () => {
    closedByCaller = true;
    clearTimers();
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
    onStatusChange?.('disconnected');
  };
}

/**
 * Real-time Firestore mirror listener for authenticated user's own messages.
 */
export function subscribeMyFirestoreSupportMessages(
  onMessages: (messages: SupportChatMessage[]) => void,
  onError?: (msg: string) => void
): () => void {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid || !isValidFirestoreId(fbUser.uid)) return () => {};
  const path = `supportThreads/${fbUser.uid}/messages`;
  const q = query(collection(db, 'supportThreads', fbUser.uid, 'messages'), orderBy('createdAt', 'asc'), limit(150));
  const unsub: Unsubscribe = onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as SupportChatMessage);
      if (list.length > 0) {
        onMessages(list);
      }
    },
    (err) => {
      reportSupportError('subscribeMyFirestoreSupportMessages', err, OperationType.LIST, path, onError);
    }
  );
  return () => unsub();
}

/**
 * Watches the user's supportThreads document in Firestore for instant unread badge / status updates.
 */
export function subscribeMyFirestoreSupportThread(
  onThread: (thread: SupportChatThread) => void,
  onError?: (msg: string) => void
): () => void {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid || !isValidFirestoreId(fbUser.uid)) return () => {};
  const path = `supportThreads/${fbUser.uid}`;
  const ref = doc(db, 'supportThreads', fbUser.uid);
  const unsub: Unsubscribe = onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as SupportChatThread;
      if (data && data.id) {
        onThread(data);
      }
    },
    (err) => {
      reportSupportError('subscribeMyFirestoreSupportThread', err, OperationType.GET, path, onError);
    }
  );
  return () => unsub();
}

/**
 * Watches all supportThreads in Firestore for Admin Dashboard real-time inbox sync on serverless hosts.
 */
export function subscribeAdminFirestoreSupportThreads(
  onThreads: (threads: SupportChatThread[]) => void,
  onError?: (msg: string) => void
): () => void {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid) return () => {};
  const q = query(collection(db, 'supportThreads'), orderBy('lastMessageAt', 'desc'), limit(80));
  const unsub: Unsubscribe = onSnapshot(
    q,
    async (snap) => {
      try {
        const items = await Promise.all(
          snap.docs.map(async (d) => {
            const th = d.data() as SupportChatThread;
            let msgs: SupportChatMessage[] = [];
            try {
              const msgSnap = await getDocs(
                query(
                  collection(db, 'supportThreads', d.id, 'messages'),
                  orderBy('createdAt', 'asc'),
                  limit(150)
                )
              );
              msgs = msgSnap.docs.map((m) => m.data() as SupportChatMessage);
            } catch (subErr) {
              reportSupportError(
                'subscribeAdminFirestoreSupportThreads:messages',
                subErr,
                OperationType.LIST,
                `supportThreads/${d.id}/messages`,
                onError
              );
            }
            return {
              ...th,
              id: th.id || d.id,
              messages: msgs
            };
          })
        );
        const nonEmpty = items.filter((t) => (t.messages && t.messages.length > 0) || Boolean(t.lastMessageText));
        if (nonEmpty.length > 0) {
          onThreads(nonEmpty);
        }
      } catch (err) {
        reportSupportError('subscribeAdminFirestoreSupportThreads:snap', err, OperationType.LIST, 'supportThreads', onError);
      }
    },
    (err) => {
      reportSupportError('subscribeAdminFirestoreSupportThreads', err, OperationType.LIST, 'supportThreads', onError);
    }
  );
  return () => unsub();
}

/**
 * Watches messages of the currently selected support thread in real time for Admin Dashboard.
 */
export function subscribeAdminFirestoreThreadMessages(
  threadId: string,
  onMessages: (messages: SupportChatMessage[]) => void,
  onError?: (msg: string) => void
): () => void {
  if (!auth.currentUser || !isValidFirestoreId(threadId)) return () => {};
  const path = `supportThreads/${threadId}/messages`;
  const q = query(collection(db, 'supportThreads', threadId, 'messages'), orderBy('createdAt', 'asc'), limit(150));
  const unsub: Unsubscribe = onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as SupportChatMessage);
      if (list.length > 0) {
        onMessages(list);
      }
    },
    (err) => {
      reportSupportError('subscribeAdminFirestoreThreadMessages', err, OperationType.LIST, path, onError);
    }
  );
  return () => unsub();
}
