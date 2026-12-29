import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  orderBy,
  limit
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  User,
  SaaSOrder,
  SaaSCoupon,
  SubscriptionPlan,
  OrderStatus,
  UserRole,
  BillingCycle
} from '../types/cv';
import {
  addCalendarMonths,
  formatPaidMonthsText,
  getCycleMonths,
  getCyclePriceUSD,
  normalizeBillingCycle
} from '../utils/billingCycles';
import { recordAuditLog } from './auditLogService';

export const ADMIN_EMAILS = [
  'gugurai923@gmail.com',
  'admin@resume2job.vercel.app',
  'mballoaliou2000@yahoo.fr'
];

export function isUserAdmin(email?: string | null, role?: UserRole): boolean {
  if (role === 'admin') return true;
  if (!email) return false;
  return ADMIN_EMAILS.some((adm) => adm.toLowerCase() === email.trim().toLowerCase());
}

function getAuthToken(): string | null {
  try {
    return localStorage.getItem('curriculopro_auth_token') || sessionStorage.getItem('curriculopro_auth_token');
  } catch {
    return null;
  }
}

async function apiRequest<T = any>(url: string, options: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (auth.currentUser && !headers['x-firebase-id-token']) {
    try {
      const fbIdToken = await auth.currentUser.getIdToken();
      if (fbIdToken) headers['x-firebase-id-token'] = fbIdToken;
    } catch {
      // ignore token fetch failure
    }
  }
  const res = await fetch(url, {
    cache: 'no-store',
    ...options,
    credentials: 'include',
    headers
  });
  const rawText = await res.text().catch(() => '');
  let data: T = {} as T;
  let validJson = false;
  if (rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
    try {
      data = JSON.parse(rawText) as T;
      validJson = true;
    } catch {
      validJson = false;
    }
  }
  if (res.ok && !validJson) {
    return { ok: false, status: 502, data: {} as T };
  }
  return { ok: res.ok, status: res.status, data };
}

function normalizeUserRecord(id: string, data: any): User {
  return {
    id,
    name: data.name || 'Sem Nome',
    email: data.email || '',
    role: data.role || (isUserAdmin(data.email) ? 'admin' : 'user'),
    status: data.status || 'active',
    plan: (data.plan as SubscriptionPlan) || 'free',
    avatarUrl: data.avatarUrl,
    phone: data.phone || '',
    company: data.company || '',
    targetRole: data.targetRole || '',
    creditsRemaining: data.creditsRemaining ?? 5,
    creditsUsed: data.creditsUsed ?? 0,
    totalCvGenerated: data.totalCvGenerated ?? 0,
    billingCycle: data.billingCycle || 'monthly',
    monthsPaid:
      typeof data.monthsPaid === 'number' && data.monthsPaid > 0
        ? Math.round(data.monthsPaid)
        : undefined,
    subscriptionExpiresAt: data.subscriptionExpiresAt || undefined,
    stripeCustomerId: data.stripeCustomerId,
    stripeSubscriptionId: data.stripeSubscriptionId,
    stripeStatus: data.stripeStatus || undefined,
    cancelAtPeriodEnd: typeof data.cancelAtPeriodEnd === 'boolean' ? data.cancelAtPeriodEnd : undefined,
    canceledAt: data.canceledAt || undefined,
    cardBrand: data.cardBrand || undefined,
    cardLast4: data.cardLast4 || undefined,
    cardExpMonth: typeof data.cardExpMonth === 'number' ? data.cardExpMonth : undefined,
    cardExpYear: typeof data.cardExpYear === 'number' ? data.cardExpYear : undefined,
    syncStatus: data.syncStatus || undefined,
    syncError: data.syncError || undefined,
    lastSyncAt: data.lastSyncAt || undefined,
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || undefined,
    planUpdatedAt: typeof data.planUpdatedAt === 'number' ? data.planUpdatedAt : undefined,
    notes: data.notes || ''
  };
}

// -------------------------------------------------------------
// USERS MANAGEMENT
// -------------------------------------------------------------
function isManualCustomerId(id: string): boolean {
  return id.startsWith('usr-') || id.startsWith('usr_');
}

function getRecordTimestamp(raw: any): number {
  const candidates = [raw?.updatedAt, raw?.createdAt, raw?.lastLoginAt];
  for (const val of candidates) {
    if (!val) continue;
    const ms = Date.parse(String(val));
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  return 0;
}

export async function fetchAllUsers(): Promise<User[]> {
  const usersByEmail = new Map<string, User>();
  const usersById = new Map<string, User>();
  const recordTimestampById = new Map<string, number>();
  const recordSourceById = new Map<string, 'server' | 'firestore'>();

  const upsertUserRecord = (incoming: User, incomingTs: number, source: 'server' | 'firestore') => {
    const emailKey = incoming.email.trim().toLowerCase();
    const existing = usersById.get(incoming.id) || (emailKey ? usersByEmail.get(emailKey) : undefined);

    if (!existing) {
      usersById.set(incoming.id, incoming);
      recordTimestampById.set(incoming.id, incomingTs);
      recordSourceById.set(incoming.id, source);
      if (emailKey) usersByEmail.set(emailKey, incoming);
      return;
    }

    const existingTs = recordTimestampById.get(existing.id) || 0;
    const existingSource = recordSourceById.get(existing.id) || 'server';
    const sameId = existing.id === incoming.id;
    const existingIsManual = isManualCustomerId(existing.id);
    const incomingIsManual = isManualCustomerId(incoming.id);

    // Firestore is always authoritative over backend /tmp caches for identity/role/status.
    // Between two records from the same source, prefer Firebase UID over manual usr- IDs and newer updatedAt.
    let preferIncoming = false;
    if (source !== existingSource) {
      preferIncoming = source === 'firestore';
    } else if (sameId) {
      preferIncoming = incomingTs >= existingTs;
    } else if (existingIsManual !== incomingIsManual) {
      preferIncoming = !incomingIsManual;
    } else {
      preferIncoming = incomingTs >= existingTs;
    }

    const primary = preferIncoming ? incoming : existing;
    const secondary = preferIncoming ? existing : incoming;
    const canonicalId = sameId
      ? incoming.id
      : existingIsManual && !incomingIsManual
      ? incoming.id
      : !existingIsManual && incomingIsManual
      ? existing.id
      : primary.id;

    // Only keep a server-side paid plan upgrade if it is strictly newer than the Firestore admin record
    const serverSidePaidUpgradeIsNewer =
      source === 'firestore' &&
      existingSource === 'server' &&
      existing.plan !== 'free' &&
      existing.stripeStatus === 'active' &&
      (existing.planUpdatedAt || existingTs) > incomingTs;

    const merged: User = {
      ...secondary,
      ...primary,
      id: canonicalId,
      // Role and status always come from the authoritative Firestore record (or newer Firestore doc)
      role: primary.role,
      status: primary.status,
      ...(serverSidePaidUpgradeIsNewer
        ? {
            plan: existing.plan,
            creditsRemaining: existing.creditsRemaining,
            billingCycle: existing.billingCycle,
            subscriptionExpiresAt: existing.subscriptionExpiresAt,
            stripeStatus: existing.stripeStatus
          }
        : {}),
      totalCvGenerated: Math.max(existing.totalCvGenerated || 0, incoming.totalCvGenerated || 0),
      cancelAtPeriodEnd:
        typeof primary.cancelAtPeriodEnd === 'boolean'
          ? primary.cancelAtPeriodEnd
          : secondary.cancelAtPeriodEnd,
      canceledAt: primary.canceledAt || secondary.canceledAt,
      cardBrand: primary.cardBrand || secondary.cardBrand,
      cardLast4: primary.cardLast4 || secondary.cardLast4,
      cardExpMonth: primary.cardExpMonth || secondary.cardExpMonth,
      cardExpYear: primary.cardExpYear || secondary.cardExpYear,
      syncStatus: primary.syncStatus || secondary.syncStatus,
      syncError: primary.syncError || secondary.syncError,
      lastSyncAt: primary.lastSyncAt || secondary.lastSyncAt,
      notes: primary.notes || secondary.notes
    };

    if (existing.id !== merged.id) {
      usersById.delete(existing.id);
      recordTimestampById.delete(existing.id);
      recordSourceById.delete(existing.id);
    }
    usersById.set(merged.id, merged);
    recordTimestampById.set(merged.id, source === 'firestore' ? incomingTs : Math.max(existingTs, incomingTs));
    recordSourceById.set(merged.id, source === 'firestore' || existingSource === 'firestore' ? 'firestore' : 'server');
    if (emailKey) usersByEmail.set(emailKey, merged);
  };

  try {
    const { ok, data } = await apiRequest<{ users?: any[] }>('/api/admin/overview', { method: 'GET' });
    if (ok && Array.isArray(data?.users)) {
      for (const u of data.users) {
        if (!u?.id) continue;
        const normalized = normalizeUserRecord(u.id, u);
        upsertUserRecord(normalized, getRecordTimestamp(u), 'server');
      }
    }
  } catch (e) {
    console.warn('Aviso ao consultar utilizadores no servidor:', e);
  }

  if (auth.currentUser) {
    try {
      const usersCol = collection(db, 'users');
      const snapshot = await getDocs(usersCol);
      snapshot.docs.forEach((d) => {
        const raw = d.data();
        const normalized = normalizeUserRecord(d.id, raw);
        upsertUserRecord(normalized, getRecordTimestamp(raw), 'firestore');
      });
    } catch (error: any) {
      if (String(error?.code || '').includes('permission-denied')) {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } else {
        console.warn('Aviso Firestore fetchAllUsers:', error);
      }
    }
  }

  return Array.from(usersById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export type AdminUserUpdates = Omit<Partial<User>, 'subscriptionExpiresAt' | 'stripeStatus'> & {
  email?: string;
  name?: string;
  subscriptionExpiresAt?: string | null;
  stripeStatus?: User['stripeStatus'] | null;
};

export async function updateUserManagement(
  userId: string,
  updates: AdminUserUpdates
): Promise<void> {
  const { ok, status, data } = await apiRequest<{ error?: string }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates)
  });

  if (auth.currentUser) {
    const nowIso = new Date().toISOString();
    const allowedFirestoreKeys = new Set([
      'name', 'email', 'role', 'status', 'plan', 'targetRole', 'phone', 'company',
      'avatarUrl', 'creditsRemaining', 'creditsUsed', 'totalCvGenerated', 'billingCycle',
      'subscriptionExpiresAt', 'stripeCustomerId', 'stripeSubscriptionId', 'stripeStatus',
      'notes', 'lastLoginAt'
    ]);
    const cleanPatch: Record<string, any> = { updatedAt: nowIso };
    for (const [k, v] of Object.entries(updates)) {
      if (allowedFirestoreKeys.has(k) && v !== undefined) {
        cleanPatch[k] = v;
      }
    }

    let resolvedEmail = String(updates.email || '').trim();
    const targetDocIds = new Set<string>([userId]);

    const applySanitizedUpdate = async (docId: string, patchBase: Record<string, any>) => {
      const ref = doc(db, 'users', docId);
      const snap = await getDoc(ref).catch(() => null);
      if (!snap || !snap.exists()) {
        throw Object.assign(new Error('not-found'), { code: 'not-found' });
      }
      const existingData = snap.data() || {};
      if (!resolvedEmail && existingData.email) {
        resolvedEmail = String(existingData.email).trim();
      }
      const safePatch: Record<string, any> = { ...patchBase };
      // Repair legacy invalid fields that could violate firestore.rules isValidUser() on update
      if (existingData.billingCycle === null || (existingData.billingCycle !== undefined && !['monthly', 'quarterly', 'semiannual', 'yearly'].includes(existingData.billingCycle))) {
        safePatch.billingCycle = 'monthly';
      }
      if (existingData.stripeStatus === '') {
        safePatch.stripeStatus = null;
      }
      if (typeof existingData.notes === 'string' && existingData.notes.length > 1000 && safePatch.notes === undefined) {
        safePatch.notes = existingData.notes.slice(0, 1000);
      }
      await updateDoc(ref, safePatch);
    };

    try {
      await applySanitizedUpdate(userId, cleanPatch);
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'not-found') {
        try {
          const userDocRef = doc(db, 'users', userId);
          await setDoc(userDocRef, {
            id: userId,
            name: updates.name || resolvedEmail.split('@')[0] || 'Utilizador',
            email: resolvedEmail,
            role: updates.role || 'user',
            status: updates.status || 'active',
            plan: updates.plan || 'free',
            creditsRemaining: updates.creditsRemaining ?? (updates.plan === 'executive' ? 9999 : updates.plan === 'pro' ? 100 : 5),
            createdAt: nowIso,
            ...cleanPatch
          });
        } catch (createErr: any) {
          if (String(createErr?.code || '').includes('permission-denied')) {
            handleFirestoreError(createErr, OperationType.CREATE, `users/${userId}`);
          } else if (!ok) {
            throw createErr;
          }
        }
      } else if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      } else if (!ok) {
        throw error;
      }
    }

    // Propagate updates to any duplicate Firestore user docs sharing the same email
    if (resolvedEmail && resolvedEmail.includes('@')) {
      const emailCandidates = Array.from(new Set([resolvedEmail, resolvedEmail.toLowerCase()]));
      for (const candidateEmail of emailCandidates) {
        try {
          const dupSnap = await getDocs(
            query(collection(db, 'users'), where('email', '==', candidateEmail), limit(10))
          );
          for (const dupDoc of dupSnap.docs) {
            targetDocIds.add(dupDoc.id);
            if (dupDoc.id === userId) continue;
            await applySanitizedUpdate(dupDoc.id, cleanPatch).catch(() => {});
          }
        } catch {
          // non-blocking duplicate sync
        }
      }
    }

    // Sync Firestore /admins registry when admin grants or revokes admin/moderator access
    if (updates.role === 'admin' || updates.role === 'user') {
      for (const targetId of targetDocIds) {
        try {
          const adminDocRef = doc(db, 'admins', targetId);
          if (updates.role === 'admin') {
            await setDoc(adminDocRef, {
              id: targetId,
              email: resolvedEmail,
              grantedAt: nowIso
            });
          } else {
            await deleteDoc(adminDocRef).catch(() => {});
          }
        } catch {
          // non-blocking for non-root admins
        }
      }
      if (updates.role === 'user' && resolvedEmail && resolvedEmail.includes('@')) {
        try {
          const adminSnap = await getDocs(
            query(collection(db, 'admins'), where('email', '==', resolvedEmail.toLowerCase()), limit(10))
          );
          for (const aDoc of adminSnap.docs) {
            await deleteDoc(doc(db, 'admins', aDoc.id)).catch(() => {});
          }
        } catch {
          // non-blocking cleanup
        }
      }
    }
    return;
  }

  if (!ok && status !== 404) {
    throw new Error(data?.error || 'Não foi possível atualizar o utilizador no servidor.');
  }
}

export async function createManualCustomer(
  user: Partial<User> & { password?: string }
): Promise<User> {
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Por favor, indique um endereço de e-mail válido.');
  }

  let createdUser: User = {
    id: user.id || `usr-${Date.now()}`,
    name: user.name?.trim() || cleanEmail.split('@')[0] || 'Cliente',
    email: cleanEmail,
    role: user.role || 'user',
    status: user.status || 'active',
    plan: user.plan || 'pro',
    phone: user.phone || '',
    creditsRemaining: user.creditsRemaining ?? (user.plan === 'free' ? 5 : 9999),
    creditsUsed: 0,
    totalCvGenerated: 0,
    billingCycle: user.billingCycle || 'monthly',
    createdAt: new Date().toISOString(),
    notes: user.notes || 'Registado manualmente pela equipa administrativa'
  };

  const apiPayload = {
    ...createdUser,
    ...(typeof user.password === 'string' && user.password.trim()
      ? { password: user.password.trim() }
      : {})
  };

  const { ok, data } = await apiRequest<{ user?: User; error?: string }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(apiPayload)
  });

  if (ok && data?.user) {
    createdUser = normalizeUserRecord(data.user.id, data.user);
  } else if (!auth.currentUser) {
    throw new Error(data?.error || 'Não foi possível registar o cliente no servidor.');
  }

  if (auth.currentUser) {
    try {
      const userDocRef = doc(db, 'users', createdUser.id);
      await setDoc(userDocRef, createdUser);
    } catch (error: any) {
      if (String(error?.code || '').includes('permission-denied')) {
        handleFirestoreError(error, OperationType.CREATE, `users/${createdUser.id}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  return createdUser;
}

// -------------------------------------------------------------
// ORDERS & BILLING TRANSACTIONS
// -------------------------------------------------------------
function isRealStripePaymentRef(ref?: string | null): boolean {
  if (!ref || typeof ref !== 'string') return false;
  return /^(pi|in|ch|cs)_/.test(ref.trim());
}

export async function fetchAllOrders(options?: {
  onError?: (msg: string) => void;
}): Promise<SaaSOrder[]> {
  const ordersMap = new Map<string, SaaSOrder>();
  const errors: string[] = [];

  try {
    const { ok, status, data } = await apiRequest<{ orders?: SaaSOrder[] }>('/api/admin/overview', { method: 'GET' });
    if (ok && Array.isArray(data?.orders)) {
      data.orders.forEach((o) => {
        if (o?.id) ordersMap.set(o.id, o);
      });
    } else if (!ok && status !== 404) {
      errors.push(`Servidor (/api/admin/overview) respondeu HTTP ${status}.`);
    }
  } catch (e) {
    console.warn('Aviso ao consultar ordens no servidor:', e);
    errors.push('Falha ao consultar pedidos no servidor.');
  }

  if (auth.currentUser) {
    try {
      const ordersCol = collection(db, 'orders');
      let snapshot;
      try {
        snapshot = await getDocs(query(ordersCol, orderBy('createdAt', 'desc'), limit(250)));
      } catch (orderErr) {
        console.warn('Aviso Firestore fetchAllOrders (orderBy fallback):', orderErr);
        snapshot = await getDocs(query(ordersCol, limit(250)));
      }

      snapshot.docs.forEach((d) => {
        const data = d.data();
        const existing = ordersMap.get(d.id);
        const firestoreStatus = (data.status as OrderStatus) || 'paid';
        const resolvedStatus =
          existing?.status === 'paid' || existing?.status === 'refunded'
            ? existing.status
            : firestoreStatus;
        const order: SaaSOrder = {
          id: d.id,
          orderNumber: data.orderNumber || existing?.orderNumber || `FAT-${d.id.slice(0, 6).toUpperCase()}`,
          userId: data.userId || existing?.userId || 'anon',
          userName: data.userName || existing?.userName || 'Cliente',
          userEmail: data.userEmail || existing?.userEmail || '',
          plan: data.plan || existing?.plan || 'pro',
          billingCycle: data.billingCycle || existing?.billingCycle || 'monthly',
          monthsPaid: existing?.monthsPaid || getCycleMonths(data.billingCycle || existing?.billingCycle),
          amount: Number(data.amount) || existing?.amount || 0,
          currency: data.currency || existing?.currency || 'USD',
          paymentMethod: data.paymentMethod || existing?.paymentMethod || 'stripe',
          status: resolvedStatus,
          stripeSubscriptionId: data.stripeSubscriptionId || existing?.stripeSubscriptionId,
          stripePaymentIntentId: data.stripePaymentIntentId || existing?.stripePaymentIntentId,
          receiptUrl: existing?.receiptUrl || data.receiptUrl,
          invoicePdfUrl: existing?.invoicePdfUrl,
          cardBrand: existing?.cardBrand,
          cardLast4: existing?.cardLast4,
          syncStatus: existing?.syncStatus,
          syncError: existing?.syncError,
          createdAt: data.createdAt || existing?.createdAt || new Date().toISOString(),
          activatedAt: existing?.activatedAt,
          subscriptionExpiresAt: existing?.subscriptionExpiresAt,
          notes: existing?.notes || data.notes || ''
        };
        ordersMap.set(order.id, order);
      });
    } catch (error: any) {
      const code = String(error?.code || '');
      console.warn('Aviso Firestore fetchAllOrders:', error);
      errors.push(
        code.includes('permission-denied')
          ? 'Permissão negada ao listar pedidos no Firestore. Confirme o login com e-mail verificado de Administrador.'
          : 'Não foi possível sincronizar todos os pedidos do Firestore neste momento.'
      );
    }
  } else {
    errors.push('Sessão Firebase não detetada no painel Admin — exibindo apenas pedidos do servidor atual.');
  }

  if (errors.length > 0 && options?.onError) {
    options.onError(errors.join(' '));
  }

  const dedupedByPaymentRef = new Map<string, SaaSOrder>();
  Array.from(ordersMap.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .forEach((o) => {
      // Only deduplicate by stripePaymentIntentId for real Stripe IDs (never collapse manual MCX/CV ref codes)
      const refKey = isRealStripePaymentRef(o.stripePaymentIntentId)
        ? `pi:${o.stripePaymentIntentId}`
        : `id:${o.id}`;
      const existing = dedupedByPaymentRef.get(refKey);
      if (!existing) {
        dedupedByPaymentRef.set(refKey, o);
      } else if (existing.status !== 'paid' && o.status === 'paid') {
        dedupedByPaymentRef.set(refKey, { ...existing, ...o });
      }
    });

  return Array.from(dedupedByPaymentRef.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

const ALLOWED_FIRESTORE_ORDER_KEYS = [
  'id',
  'orderNumber',
  'userId',
  'userName',
  'userEmail',
  'plan',
  'billingCycle',
  'amount',
  'currency',
  'paymentMethod',
  'status',
  'stripeSubscriptionId',
  'stripePaymentIntentId',
  'receiptUrl',
  'createdAt',
  'updatedAt',
  'notes'
] as const;

const VALID_FIRESTORE_PAYMENT_METHODS = new Set([
  'multicaixa', 'card', 'transfer', 'pix', 'stripe', 'manual'
]);

const VALID_FIRESTORE_ORDER_STATUSES = new Set(['paid', 'pending', 'refunded', 'failed']);

function sanitizeOrderForFirestore(order: Partial<SaaSOrder> & Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const key of ALLOWED_FIRESTORE_ORDER_KEYS) {
    const val = order[key];
    if (val === undefined || val === null) continue;
    if (key === 'id' && typeof val === 'string') {
      clean[key] = val.trim().slice(0, 128);
    } else if (key === 'userId' && typeof val === 'string') {
      clean[key] = val.trim().slice(0, 128);
    } else if (key === 'notes' && typeof val === 'string') {
      clean[key] = val.slice(0, 500);
    } else if (key === 'receiptUrl' && typeof val === 'string') {
      clean[key] = val.slice(0, 500);
    } else if (key === 'userName' && typeof val === 'string') {
      clean[key] = val.slice(0, 120);
    } else if (key === 'userEmail' && typeof val === 'string') {
      clean[key] = val.trim().slice(0, 180);
    } else if (key === 'orderNumber' && typeof val === 'string') {
      clean[key] = (val.trim() || `FAT-${String(order.id || 'ORDER').slice(0, 6).toUpperCase()}`).slice(0, 60);
    } else if (key === 'currency' && typeof val === 'string') {
      clean[key] = (val.trim().toUpperCase() || 'USD').slice(0, 10);
    } else if (key === 'status') {
      const st = String(val).toLowerCase();
      clean[key] = VALID_FIRESTORE_ORDER_STATUSES.has(st) ? st : 'pending';
    } else if (key === 'paymentMethod') {
      const pm = String(val).toLowerCase();
      clean[key] = VALID_FIRESTORE_PAYMENT_METHODS.has(pm) ? pm : 'card';
    } else if (key === 'billingCycle') {
      clean[key] = normalizeBillingCycle(String(val));
    } else if (key === 'plan') {
      clean[key] = val === 'executive' ? 'executive' : val === 'pro' ? 'pro' : 'free';
    } else if (key === 'amount') {
      const num = Number(val);
      clean[key] = Number.isFinite(num) ? Math.max(0, num) : 0;
    } else if (key === 'stripeSubscriptionId' && typeof val === 'string') {
      clean[key] = val.slice(0, 128);
    } else if (key === 'stripePaymentIntentId' && typeof val === 'string') {
      clean[key] = val.slice(0, 128);
    } else if ((key === 'createdAt' || key === 'updatedAt') && typeof val === 'string') {
      clean[key] = val.slice(0, 50);
    } else {
      clean[key] = val;
    }
  }
  if (!clean.orderNumber) {
    clean.orderNumber = `FAT-${String(clean.id || 'ORDER').slice(0, 6).toUpperCase()}`;
  }
  if (!clean.status) {
    clean.status = 'pending';
  }
  if (typeof clean.amount !== 'number' || !Number.isFinite(clean.amount)) {
    clean.amount = 0;
  }
  return clean;
}

export interface StripeReconciliationReport {
  stripeConfigured: boolean;
  reconciledAt: string;
  summary: {
    stripeSubscriptionsFound: number;
    stripeSessionsFound: number;
    stripeInvoicesFound: number;
    paidUsersCount: number;
    ordersCount: number;
    upgradedUsersCount: number;
  };
  usersUpdatedInFirestore: number;
  ordersSavedInFirestore: number;
  users: User[];
  orders: SaaSOrder[];
}

export async function reconcileAllStripePaymentsAndSyncFirestore(): Promise<StripeReconciliationReport> {
  const { ok, status, data } = await apiRequest<{
    success?: boolean;
    error?: string;
    stripeConfigured?: boolean;
    reconciledAt?: string;
    summary?: StripeReconciliationReport['summary'];
    users?: any[];
    orders?: SaaSOrder[];
  }>('/api/admin/stripe/reconcile-all', {
    method: 'POST',
    body: JSON.stringify({})
  });

  if (!ok) {
    throw new Error(data?.error || `Falha ao reconciliar pagamentos (HTTP ${status}).`);
  }

  const serverUsers = Array.isArray(data?.users)
    ? data.users.map((u) => normalizeUserRecord(String(u.id), u))
    : [];
  const serverOrders = Array.isArray(data?.orders) ? data.orders : [];
  let usersUpdatedInFirestore = 0;
  let ordersSavedInFirestore = 0;

  if (auth.currentUser) {
    const nowIso = new Date().toISOString();
    // 1. Load existing Firestore users & orders to match by email/paymentIntentId without duplicates
    const fsUsersByEmail = new Map<string, Array<{ id: string; data: Record<string, any> }>>();
    const fsUsersById = new Map<string, Record<string, any>>();
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      usersSnap.docs.forEach((d) => {
        const raw = d.data() || {};
        fsUsersById.set(d.id, raw);
        const em = String(raw.email || '').trim().toLowerCase();
        if (em) {
          const arr = fsUsersByEmail.get(em) || [];
          arr.push({ id: d.id, data: raw });
          fsUsersByEmail.set(em, arr);
        }
      });
    } catch (err) {
      console.warn('Aviso ao ler utilizadores do Firestore na reconciliação:', err);
    }

    const fsOrdersById = new Map<string, Record<string, any>>();
    const fsOrderIdByRef = new Map<string, string>();
    try {
      const ordersSnap = await getDocs(query(collection(db, 'orders'), limit(250)));
      ordersSnap.docs.forEach((d) => {
        const raw = d.data() || {};
        fsOrdersById.set(d.id, raw);
        if (raw.stripePaymentIntentId) {
          fsOrderIdByRef.set(`pi:${raw.stripePaymentIntentId}`, d.id);
        }
      });
    } catch (err) {
      console.warn('Aviso ao ler faturas do Firestore na reconciliação:', err);
    }

    // 2. Sync paid users to Firestore (only upgrading free/older/incomplete records; preserving admin role)
    for (const srvUser of serverUsers) {
      if (srvUser.plan === 'free') continue;
      const expMs = srvUser.subscriptionExpiresAt ? Date.parse(srvUser.subscriptionExpiresAt) : 0;
      if (Number.isFinite(expMs) && expMs > 0 && expMs <= Date.now()) continue;

      const emailKey = srvUser.email.trim().toLowerCase();
      const targetDocs: Array<{ id: string; data: Record<string, any> }> = [];
      const exactDoc = fsUsersById.get(srvUser.id);
      if (exactDoc) {
        targetDocs.push({ id: srvUser.id, data: exactDoc });
      }
      const emailDocs = fsUsersByEmail.get(emailKey) || [];
      for (const ed of emailDocs) {
        if (!targetDocs.some((t) => t.id === ed.id)) {
          targetDocs.push(ed);
        }
      }

      if (targetDocs.length === 0) {
        // Create Firestore user doc so CRM displays them immediately
        try {
          await setDoc(doc(db, 'users', srvUser.id), {
            id: srvUser.id,
            name: (srvUser.name || emailKey.split('@')[0] || 'Assinante').slice(0, 120),
            email: emailKey.slice(0, 180),
            role: srvUser.role === 'admin' ? 'admin' : 'user',
            status: 'active',
            plan: srvUser.plan,
            billingCycle: normalizeBillingCycle(srvUser.billingCycle),
            creditsRemaining: 9999,
            creditsUsed: Number(srvUser.creditsUsed) || 0,
            totalCvGenerated: Number(srvUser.totalCvGenerated) || 0,
            ...(srvUser.subscriptionExpiresAt ? { subscriptionExpiresAt: srvUser.subscriptionExpiresAt.slice(0, 50) } : {}),
            ...(srvUser.stripeCustomerId ? { stripeCustomerId: srvUser.stripeCustomerId.slice(0, 128) } : {}),
            ...(srvUser.stripeSubscriptionId ? { stripeSubscriptionId: srvUser.stripeSubscriptionId.slice(0, 128) } : {}),
            stripeStatus: srvUser.stripeStatus || 'active',
            createdAt: (srvUser.createdAt || nowIso).slice(0, 50),
            updatedAt: nowIso
          });
          usersUpdatedInFirestore += 1;
        } catch (err) {
          console.warn(`Aviso ao criar utilizador ${emailKey} no Firestore:`, err);
        }
        continue;
      }

      for (const target of targetDocs) {
        const fsPlan = String(target.data.plan || 'free');
        const fsExpMs = target.data.subscriptionExpiresAt ? Date.parse(String(target.data.subscriptionExpiresAt)) : 0;
        const planRank = (p: string) => (p === 'executive' ? 2 : p === 'pro' ? 1 : 0);
        const needsUpgrade =
          planRank(srvUser.plan) > planRank(fsPlan) ||
          (planRank(srvUser.plan) === planRank(fsPlan) && expMs > fsExpMs) ||
          (srvUser.stripeSubscriptionId && !target.data.stripeSubscriptionId) ||
          (srvUser.stripeCustomerId && !target.data.stripeCustomerId) ||
          (target.data.stripeStatus !== 'active' && target.data.stripeStatus !== 'trialing');

        if (!needsUpgrade) continue;

        const patch: Record<string, any> = {
          plan: srvUser.plan,
          billingCycle: normalizeBillingCycle(srvUser.billingCycle),
          creditsRemaining: Math.max(Number(target.data.creditsRemaining) || 0, 9999),
          stripeStatus: srvUser.stripeStatus || 'active',
          status: target.data.status === 'suspended' ? 'suspended' : 'active',
          updatedAt: nowIso
        };
        if (srvUser.subscriptionExpiresAt) {
          patch.subscriptionExpiresAt = srvUser.subscriptionExpiresAt.slice(0, 50);
        }
        if (srvUser.stripeCustomerId) {
          patch.stripeCustomerId = srvUser.stripeCustomerId.slice(0, 128);
        }
        if (srvUser.stripeSubscriptionId) {
          patch.stripeSubscriptionId = srvUser.stripeSubscriptionId.slice(0, 128);
        }
        // Repair legacy invalid fields that could violate firestore.rules isValidUser()
        if (target.data.billingCycle === null || (target.data.billingCycle !== undefined && !['monthly', 'quarterly', 'semiannual', 'yearly'].includes(target.data.billingCycle))) {
          patch.billingCycle = normalizeBillingCycle(srvUser.billingCycle);
        }
        if (typeof target.data.notes === 'string' && target.data.notes.length > 1000) {
          patch.notes = target.data.notes.slice(0, 1000);
        }

        try {
          await updateDoc(doc(db, 'users', target.id), patch);
          usersUpdatedInFirestore += 1;
        } catch (err) {
          console.warn(`Aviso ao atualizar plano de ${target.id} no Firestore:`, err);
        }
      }
    }

    // 3. Sync reconciled orders to Firestore (avoiding duplicates by paymentIntentId)
    for (const order of serverOrders) {
      if (!order?.id || !order?.orderNumber) continue;
      const matchedFsId =
        (fsOrdersById.has(order.id) ? order.id : undefined) ||
        (order.stripePaymentIntentId ? fsOrderIdByRef.get(`pi:${order.stripePaymentIntentId}`) : undefined);
      const emailKey = String(order.userEmail || '').trim().toLowerCase();
      const canonicalUserId =
        (emailKey && fsUsersByEmail.get(emailKey)?.[0]?.id) ||
        order.userId ||
        'manual';
      const payload = sanitizeOrderForFirestore({
        ...order,
        userId: String(canonicalUserId).slice(0, 128),
        updatedAt: nowIso
      });
      if (!payload.id || !payload.orderNumber || !payload.userId || !payload.plan || !payload.status) continue;
      try {
        if (matchedFsId) {
          const existingDoc = fsOrdersById.get(matchedFsId);
          if (existingDoc?.status !== 'paid' && order.status === 'paid') {
            await updateDoc(doc(db, 'orders', matchedFsId), {
              status: 'paid',
              ...(payload.receiptUrl ? { receiptUrl: payload.receiptUrl } : {}),
              ...(payload.stripeSubscriptionId ? { stripeSubscriptionId: payload.stripeSubscriptionId } : {}),
              updatedAt: nowIso
            });
            ordersSavedInFirestore += 1;
          }
        } else {
          await setDoc(doc(db, 'orders', order.id), payload);
          fsOrdersById.set(order.id, payload);
          if (payload.stripePaymentIntentId) {
            fsOrderIdByRef.set(`pi:${payload.stripePaymentIntentId}`, order.id);
          }
          ordersSavedInFirestore += 1;
        }
      } catch (err) {
        console.warn(`Aviso ao gravar fatura ${order.orderNumber} no Firestore:`, err);
      }
    }
  }

  return {
    stripeConfigured: Boolean(data?.stripeConfigured),
    reconciledAt: data?.reconciledAt || new Date().toISOString(),
    summary: data?.summary || {
      stripeSubscriptionsFound: 0,
      stripeSessionsFound: 0,
      stripeInvoicesFound: 0,
      paidUsersCount: serverUsers.length,
      ordersCount: serverOrders.length,
      upgradedUsersCount: 0
    },
    usersUpdatedInFirestore,
    ordersSavedInFirestore,
    users: serverUsers,
    orders: serverOrders
  };
}

export async function createSaaSOrder(
  order: Partial<SaaSOrder> & { adminManual?: boolean }
): Promise<SaaSOrder> {
  const orderId = order.id || `ord-${Date.now()}`;
  const now = new Date();
  let orderNumber = order.orderNumber;
  if (!orderNumber) {
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const ymPrefix = `INV-${ym}-`;
    let maxSeq = 0;
    const scanOrderNumber = (num?: unknown) => {
      const s = String(num || '');
      if (!s.startsWith(ymPrefix)) return;
      const tail = s.slice(ymPrefix.length);
      if (/^\d+$/.test(tail)) {
        const parsed = Number(tail);
        // Ignore legacy 4-digit random suffixes until sequential numbers reach 1000
        if (Number.isFinite(parsed) && parsed > 0 && parsed < 1000 && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    };
    getLocalCachedOrders().forEach((o) => scanOrderNumber(o.orderNumber));
    if (auth.currentUser && isUserAdmin(auth.currentUser.email)) {
      try {
        const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(250)));
        snap.docs.forEach((d) => scanOrderNumber(d.data()?.orderNumber));
      } catch {
        // fallback to local scan
      }
    }
    orderNumber = `${ymPrefix}${maxSeq + 1}`;
  }

  const billingCycle: BillingCycle = normalizeBillingCycle(order.billingCycle);
  const monthsPaid = Math.max(
    1,
    Math.round(Number(order.monthsPaid) > 0 ? Number(order.monthsPaid) : getCycleMonths(billingCycle))
  );
  const defaultExpiresAt = addCalendarMonths(now, monthsPaid).toISOString();
  const resolvedOrderExpiresAt =
    order.subscriptionExpiresAt && Date.parse(order.subscriptionExpiresAt) > Date.now()
      ? order.subscriptionExpiresAt
      : defaultExpiresAt;
  const planId = order.plan || 'pro';
  const defaultAmount = getCyclePriceUSD({ id: planId }, billingCycle);
  const monthsSummary = formatPaidMonthsText(monthsPaid, 'pt', billingCycle);

  const newOrder: SaaSOrder = {
    id: orderId,
    orderNumber,
    userId: order.userId || 'guest',
    userName: order.userName || 'Cliente',
    userEmail: order.userEmail || '',
    plan: planId,
    billingCycle,
    monthsPaid,
    amount: order.amount ?? defaultAmount,
    currency: order.currency || 'USD',
    paymentMethod: order.paymentMethod || 'stripe',
    status: order.status || 'paid',
    stripeSubscriptionId: order.stripeSubscriptionId,
    stripePaymentIntentId: order.stripePaymentIntentId,
    receiptUrl: order.receiptUrl,
    createdAt: now.toISOString(),
    activatedAt: order.status === 'paid' || !order.status ? now.toISOString() : undefined,
    subscriptionExpiresAt:
      order.status === 'paid' || !order.status ? resolvedOrderExpiresAt : undefined,
    notes: order.notes || `Subscrição SaaS registada com sucesso (${monthsSummary})`
  };

  saveOrderToLocalCache(newOrder);

  const authToken = getAuthToken();
  let backendOrderSaved = Boolean(order.stripeSubscriptionId && newOrder.status === 'paid');
  let backendOrderResult: SaaSOrder | null = null;
  if (authToken || auth.currentUser) {
    const endpoint = order.adminManual ? '/api/admin/orders' : '/api/orders';
    try {
      const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) reqHeaders.Authorization = `Bearer ${authToken}`;
      if (auth.currentUser) {
        try {
          const fbIdToken = await auth.currentUser.getIdToken();
          if (fbIdToken) reqHeaders['x-firebase-id-token'] = fbIdToken;
        } catch {
          // ignore
        }
      }
      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: reqHeaders,
        body: JSON.stringify(newOrder)
      });
      if (resp.ok) {
        backendOrderSaved = true;
        const json = await resp.json().catch(() => null);
        if (json?.order) {
          backendOrderResult = json.order as SaaSOrder;
          saveOrderToLocalCache(backendOrderResult);
        }
      }
    } catch {
      // non-fatal
    }
  }

  const finalOrder: SaaSOrder = backendOrderResult ? { ...newOrder, ...backendOrderResult } : newOrder;

  if (!auth.currentUser) {
    return finalOrder;
  }

  // Non-admin paid card/promo orders are already persisted authoritatively by the Stripe backend;
  // Firestore security rules restrict status='paid' client writes to admins only.
  const isAdminClient = isUserAdmin(auth.currentUser.email);
  if (!order.adminManual && finalOrder.status === 'paid' && !isAdminClient) {
    return finalOrder;
  }

  try {
    const orderDocRef = doc(db, 'orders', orderId);
    await setDoc(orderDocRef, sanitizeOrderForFirestore(finalOrder));

    if (finalOrder.status === 'paid' && finalOrder.userId && finalOrder.userId !== 'guest' && finalOrder.userId !== 'manual') {
      const userDocRef = doc(db, 'users', finalOrder.userId);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        const existingData = userSnap.data() || {};
        const existingExpiresMs = existingData.subscriptionExpiresAt
          ? Date.parse(String(existingData.subscriptionExpiresAt))
          : 0;
        const hasFuturePaidPlan =
          Number.isFinite(existingExpiresMs) &&
          existingExpiresMs > Date.now() &&
          existingData.plan !== 'free';
        const computedExpiry = backendOrderResult?.subscriptionExpiresAt
          ? backendOrderResult.subscriptionExpiresAt
          : hasFuturePaidPlan
          ? addCalendarMonths(existingExpiresMs, monthsPaid).toISOString()
          : resolvedOrderExpiresAt;

        await updateDoc(userDocRef, {
          plan: finalOrder.plan,
          creditsRemaining: 9999,
          billingCycle: finalOrder.billingCycle,
          subscriptionExpiresAt: computedExpiry,
          stripeSubscriptionId: finalOrder.stripeSubscriptionId || null,
          stripeStatus: 'active',
          status: 'active',
          updatedAt: new Date().toISOString()
        });
      }
    }

    return finalOrder;
  } catch (error: any) {
    if (!order.adminManual && finalOrder.status === 'paid' && backendOrderSaved) {
      return finalOrder;
    }
    if (String(error?.code || '').includes('permission-denied')) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
    return finalOrder;
  }
}

const LOCAL_STORAGE_ORDERS_KEY = 'curriculopro_local_orders';

export function saveOrderToLocalCache(order: SaaSOrder) {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    const list: SaaSOrder[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((o) => o.id === order.id);
    if (idx === -1) {
      list.unshift(order);
    } else {
      list[idx] = { ...list[idx], ...order };
    }
    localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch (e) {
    console.warn('Erro ao guardar pedido em cache local:', e);
  }
}

export interface PendingOrderFirestoreSyncResult {
  ok: boolean;
  reason?: 'no_firebase_auth' | 'invalid_order' | 'already_exists' | 'permission_denied' | 'write_error';
  error?: string;
}

const VALID_FIRESTORE_ORDER_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Mirrors a submitted pending manual order (Multicaixa Express / IBAN / Pix) into Firestore `orders/{orderId}`
 * so the Admin CRM always sees it even across different browsers, instances, or server restarts.
 */
export async function savePendingManualOrderToFirestore(
  order: SaaSOrder
): Promise<PendingOrderFirestoreSyncResult> {
  if (!auth.currentUser?.uid) {
    return {
      ok: false,
      reason: 'no_firebase_auth',
      error: 'Sessão Firebase não disponível para sincronizar pedido na nuvem.'
    };
  }
  const cleanId = String(order?.id || '').trim();
  if (!cleanId || !VALID_FIRESTORE_ORDER_ID_RE.test(cleanId)) {
    return {
      ok: false,
      reason: 'invalid_order',
      error: 'Identificador do pedido inválido para o Firestore.'
    };
  }
  try {
    const orderRef = doc(db, 'orders', cleanId);
    const existingSnap = await getDoc(orderRef).catch(() => null);
    if (existingSnap?.exists()) {
      return { ok: true, reason: 'already_exists' };
    }
    const cleanOrder = sanitizeOrderForFirestore({
      ...order,
      id: cleanId,
      userId: auth.currentUser.uid,
      status: 'pending',
      createdAt: order.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(orderRef, cleanOrder);
    return { ok: true };
  } catch (err: any) {
    const code = String(err?.code || '');
    console.warn('Aviso ao sincronizar pedido manual pendente no Firestore:', err);
    return {
      ok: false,
      reason: code.includes('permission-denied') ? 'permission_denied' : 'write_error',
      error: err?.message || 'Erro ao gravar pedido pendente no Firestore.'
    };
  }
}

export function getLocalCachedOrders(userId?: string, userEmail?: string): SaaSOrder[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    if (!raw) return [];
    const list: SaaSOrder[] = JSON.parse(raw);
    if (!userId && !userEmail) return list;
    return list.filter(
      (o) =>
        (userId && o.userId === userId) ||
        (userEmail && o.userEmail?.toLowerCase() === userEmail.toLowerCase())
    );
  } catch {
    return [];
  }
}

export async function fetchUserOrders(userId: string, userEmail?: string): Promise<SaaSOrder[]> {
  const localOrders = getLocalCachedOrders(userId, userEmail);
  const ordersMap = new Map<string, SaaSOrder>();
  localOrders.forEach((o) => ordersMap.set(o.id, o));

  try {
    const authToken = getAuthToken();
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (auth.currentUser) {
      try {
        const fbIdToken = await auth.currentUser.getIdToken();
        if (fbIdToken) headers['x-firebase-id-token'] = fbIdToken;
      } catch {
        // ignore
      }
    }
    if (headers.Authorization || headers['x-firebase-id-token']) {
      const res = await fetch('/api/orders?sync=1', {
        credentials: 'include',
        headers
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.orders)) {
          (json.orders as SaaSOrder[]).forEach((o) => {
            if (o?.id) {
              ordersMap.set(o.id, o);
              saveOrderToLocalCache(o);
            }
          });
        }
      }
    }
  } catch {
    // ignore backend fetch failure
  }

  if (!auth.currentUser) {
    const allOrders = Array.from(ordersMap.values());
    return allOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const firestoreOrderIds = new Set<string>();
  let firestoreListSucceeded = false;

  try {
    const ordersCol = collection(db, 'orders');
    const candidateUid = auth.currentUser.uid || userId;
    if (candidateUid) {
      const qUserId = query(ordersCol, where('userId', '==', candidateUid), limit(50));
      const snapUserId = await getDocs(qUserId);
      firestoreListSucceeded = true;
      snapUserId.docs.forEach((d) => {
        firestoreOrderIds.add(d.id);
        const data = d.data();
        const order: SaaSOrder = {
          id: d.id,
          orderNumber: data.orderNumber || `FAT-${d.id.slice(0, 6).toUpperCase()}`,
          userId: data.userId || candidateUid,
          userName: data.userName || 'Cliente',
          userEmail: data.userEmail || userEmail || '',
          plan: data.plan || 'pro',
          billingCycle: data.billingCycle || 'monthly',
          amount: Number(data.amount) || 0,
          currency: data.currency || 'USD',
          paymentMethod: data.paymentMethod || 'stripe',
          status: (data.status as OrderStatus) || 'paid',
          stripeSubscriptionId: data.stripeSubscriptionId,
          stripePaymentIntentId: data.stripePaymentIntentId,
          receiptUrl: data.receiptUrl,
          createdAt: data.createdAt || new Date().toISOString(),
          notes: data.notes || ''
        };
        ordersMap.set(order.id, order);
        saveOrderToLocalCache(order);
      });
    }

    if (userId && userId !== candidateUid) {
      try {
        const qLegacyUserId = query(ordersCol, where('userId', '==', userId), limit(50));
        const snapLegacy = await getDocs(qLegacyUserId);
        snapLegacy.docs.forEach((d) => {
          firestoreOrderIds.add(d.id);
          const data = d.data();
          const order: SaaSOrder = {
            id: d.id,
            orderNumber: data.orderNumber || `FAT-${d.id.slice(0, 6).toUpperCase()}`,
            userId: data.userId || userId,
            userName: data.userName || 'Cliente',
            userEmail: data.userEmail || userEmail || '',
            plan: data.plan || 'pro',
            billingCycle: data.billingCycle || 'monthly',
            amount: Number(data.amount) || 0,
            currency: data.currency || 'USD',
            paymentMethod: data.paymentMethod || 'stripe',
            status: (data.status as OrderStatus) || 'paid',
            stripeSubscriptionId: data.stripeSubscriptionId,
            stripePaymentIntentId: data.stripePaymentIntentId,
            receiptUrl: data.receiptUrl,
            createdAt: data.createdAt || new Date().toISOString(),
            notes: data.notes || ''
          };
          ordersMap.set(order.id, order);
          saveOrderToLocalCache(order);
        });
      } catch {
        // ignore if legacy uid differs from auth.uid under strict rules
      }
    }

    if (userEmail && userEmail.includes('@')) {
      try {
        const qEmail = query(ordersCol, where('userEmail', '==', userEmail), limit(50));
        const snapEmail = await getDocs(qEmail);
        snapEmail.docs.forEach((d) => {
          firestoreOrderIds.add(d.id);
          const data = d.data();
          const order: SaaSOrder = {
            id: d.id,
            orderNumber: data.orderNumber || `FAT-${d.id.slice(0, 6).toUpperCase()}`,
            userId: data.userId || candidateUid || userId,
            userName: data.userName || 'Cliente',
            userEmail: data.userEmail || userEmail,
            plan: data.plan || 'pro',
            billingCycle: data.billingCycle || 'monthly',
            amount: Number(data.amount) || 0,
            currency: data.currency || 'USD',
            paymentMethod: data.paymentMethod || 'stripe',
            status: (data.status as OrderStatus) || 'paid',
            stripeSubscriptionId: data.stripeSubscriptionId,
            stripePaymentIntentId: data.stripePaymentIntentId,
            receiptUrl: data.receiptUrl,
            createdAt: data.createdAt || new Date().toISOString(),
            notes: data.notes || ''
          };
          ordersMap.set(order.id, order);
          saveOrderToLocalCache(order);
        });
      } catch (e) {
        console.warn('Consulta secundária de pedidos por email:', e);
      }
    }
  } catch (error) {
    console.warn('Aviso ao consultar pedidos no Firestore, utilizando cache:', error);
  }

  // Self-healing backfill: mirror any pending manual order from local cache / backend
  // that does not yet exist in Firestore so Admin CRM immediately sees it.
  if (firestoreListSucceeded && auth.currentUser?.uid) {
    const missingPending = Array.from(ordersMap.values())
      .filter(
        (o) =>
          o?.id &&
          !firestoreOrderIds.has(o.id) &&
          o.status === 'pending' &&
          ['pix', 'multicaixa', 'transfer'].includes(String(o.paymentMethod || '').toLowerCase())
      )
      .slice(0, 10);
    if (missingPending.length > 0) {
      void Promise.allSettled(missingPending.map((o) => savePendingManualOrderToFirestore(o)));
    }
  }

  const allOrders = Array.from(ordersMap.values());
  return allOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export interface StripeCardSummary {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export interface StripeInvoiceSummary {
  id: string;
  number: string;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  plan: string;
  billingCycle: string;
}

export interface StripeSubscriptionDetails {
  plan: string;
  billingCycle: string;
  priceAmount: number;
  currency: string;
  status: string;
  stripeStatus: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  currentPeriodEnd: string | null;
  nextBillingDate: string | null;
  hasActiveSubscription: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  paymentMethods: StripeCardSummary[];
  invoices: StripeInvoiceSummary[];
  portalAvailable: boolean;
}

export async function fetchSubscriptionDetails(): Promise<StripeSubscriptionDetails | null> {
  const { ok, data } = await apiRequest<StripeSubscriptionDetails>('/api/stripe/subscription-details', {
    method: 'GET'
  });
  return ok && data ? data : null;
}

export async function setDefaultCard(
  paymentMethodId: string
): Promise<{ success: boolean; message: string }> {
  const { ok, data } = await apiRequest<{ success?: boolean; message?: string; error?: string }>(
    '/api/stripe/set-default-payment-method',
    {
      method: 'POST',
      body: JSON.stringify({ paymentMethodId })
    }
  );
  return {
    success: Boolean(ok && data?.success),
    message: data?.message || data?.error || (ok ? 'Cartão principal atualizado.' : 'Falha ao atualizar cartão.')
  };
}

export async function detachCard(
  paymentMethodId: string,
  forceRemove = false
): Promise<{ success: boolean; requiresConfirmation?: boolean; warning?: string; message: string }> {
  const { ok, status, data } = await apiRequest<{
    success?: boolean;
    requiresConfirmation?: boolean;
    warning?: string;
    message?: string;
    error?: string;
  }>('/api/stripe/detach-payment-method', {
    method: 'POST',
    body: JSON.stringify({ paymentMethodId, forceRemove })
  });
  if (status === 409 && data?.requiresConfirmation) {
    return {
      success: false,
      requiresConfirmation: true,
      warning: data.warning || 'Este cartão está associado a uma subscrição ativa.',
      message: data.warning || 'Confirmação necessária.'
    };
  }
  return {
    success: Boolean(ok && data?.success),
    message: data?.message || data?.error || (ok ? 'Cartão removido.' : 'Não foi possível remover o cartão.')
  };
}

export async function cancelUserSubscription(
  userId: string,
  subscriptionId?: string
): Promise<{ success: boolean; message: string; subscriptionExpiresAt?: string }> {
  try {
    let backendRes: {
      success?: boolean;
      message?: string;
      error?: string;
      token?: string;
      subscriptionExpiresAt?: string;
    } | null = null;
    let backendOk = false;

    if (subscriptionId) {
      const res = await apiRequest<{
        success?: boolean;
        message?: string;
        error?: string;
        token?: string;
        subscriptionExpiresAt?: string;
      }>('/api/stripe/cancel-subscription', {
        method: 'POST',
        body: JSON.stringify({ subscriptionId })
      });
      backendOk = res.ok;
      backendRes = res.data;
      if (res.ok && res.data?.token) {
        try {
          localStorage.setItem('curriculopro_auth_token', res.data.token);
        } catch {
          // ignore
        }
      }
      if (!res.ok && res.status >= 400 && res.status < 500 && res.data?.error) {
        return { success: false, message: res.data.error };
      }
    }

    if (!backendOk) {
      const authToken = getAuthToken();
      if (authToken) {
        const syncRes = await fetch('/api/auth/sync-plan', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ stripeStatus: 'canceled' })
        }).catch(() => null);
        if (syncRes?.ok) {
          const syncJson = await syncRes.json().catch(() => null);
          if (syncJson?.token) {
            try {
              localStorage.setItem('curriculopro_auth_token', syncJson.token);
            } catch {
              // ignore
            }
          }
        }
      }
    }

    if (auth.currentUser) {
      const userDocRef = doc(db, 'users', userId);
      await updateDoc(userDocRef, {
        stripeStatus: 'canceled',
        notes: `Renovação automática cancelada pelo cliente em ${new Date().toLocaleDateString('pt-PT')}`,
        updatedAt: new Date().toISOString()
      });
    }

    void recordAuditLog({
      actorUserId: userId,
      actorEmail: auth.currentUser?.email || 'user',
      actorRole: 'user',
      action: 'subscription_canceled',
      category: 'subscription',
      severity: 'warning',
      status: 'success',
      targetResource: `users/${userId}`,
      details: subscriptionId
        ? `Renovação automática da subscrição ${subscriptionId} cancelada pelo cliente.`
        : 'Renovação automática cancelada pelo cliente.',
      metadata: subscriptionId ? { subscriptionId } : undefined
    });

    return {
      success: true,
      subscriptionExpiresAt: backendRes?.subscriptionExpiresAt,
      message:
        backendRes?.message ||
        'Renovação automática cancelada com sucesso. O seu plano permanecerá ativo até ao final do período pago sem novas cobranças.'
    };
  } catch (err: any) {
    if (auth.currentUser && String(err?.code || '').includes('permission-denied')) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
    return {
      success: false,
      message: err.message || 'Não foi possível cancelar a renovação automática no momento.'
    };
  }
}

export async function reactivateUserSubscription(
  userId: string,
  subscriptionId?: string
): Promise<{ success: boolean; message: string; subscriptionExpiresAt?: string }> {
  try {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      token?: string;
      subscriptionExpiresAt?: string;
    }>('/api/stripe/reactivate-subscription', {
      method: 'POST',
      body: JSON.stringify({ subscriptionId })
    });

    if (!res.ok) {
      return {
        success: false,
        message: res.data?.error || 'Não foi possível reativar a renovação automática.'
      };
    }

    if (res.data?.token) {
      try {
        localStorage.setItem('curriculopro_auth_token', res.data.token);
      } catch {
        // ignore
      }
    }

    if (auth.currentUser) {
      const userDocRef = doc(db, 'users', userId);
      await updateDoc(userDocRef, {
        stripeStatus: 'active',
        notes: `Renovação automática reativada pelo cliente em ${new Date().toLocaleDateString('pt-PT')}`,
        updatedAt: new Date().toISOString()
      }).catch(() => {});
    }

    return {
      success: true,
      subscriptionExpiresAt: res.data?.subscriptionExpiresAt,
      message:
        res.data?.message ||
        'Renovação automática reativada com sucesso. O seu plano continuará ativo sem interrupções.'
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Não foi possível reativar a renovação automática.'
    };
  }
}

export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus,
  notes?: string,
  orderMeta?: Partial<SaaSOrder>
): Promise<void> {
  const { ok, data } = await apiRequest<{ error?: string; order?: SaaSOrder; user?: User }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, ...(notes ? { notes } : {}) })
    }
  );

  if (data?.order) {
    saveOrderToLocalCache(data.order);
  }

  if (auth.currentUser) {
    try {
      const orderDocRef = doc(db, 'orders', orderId);
      await updateDoc(orderDocRef, {
        status: newStatus,
        ...(notes ? { notes: notes.slice(0, 500) } : {}),
        updatedAt: new Date().toISOString()
      });

      if (newStatus === 'paid' && orderMeta) {
        const cycle = normalizeBillingCycle(data?.order?.billingCycle || orderMeta.billingCycle);
        const monthsPaid = Math.max(
          1,
          Math.round(
            Number(data?.order?.monthsPaid ?? orderMeta.monthsPaid) > 0
              ? Number(data?.order?.monthsPaid ?? orderMeta.monthsPaid)
              : getCycleMonths(cycle)
          )
        );
        const authoritativeExpiresIso =
          data?.user?.subscriptionExpiresAt || data?.order?.subscriptionExpiresAt;

        const computeNextExpiresForUser = (existingData?: Record<string, any>): string => {
          if (authoritativeExpiresIso && Date.parse(authoritativeExpiresIso) > Date.now()) {
            return authoritativeExpiresIso;
          }
          if (
            orderMeta.activatedAt &&
            orderMeta.subscriptionExpiresAt &&
            Date.parse(orderMeta.subscriptionExpiresAt) > Date.now()
          ) {
            return orderMeta.subscriptionExpiresAt;
          }
          const existingExpiresMs = existingData?.subscriptionExpiresAt
            ? Date.parse(String(existingData.subscriptionExpiresAt))
            : 0;
          const hasFuturePaidPlan =
            Number.isFinite(existingExpiresMs) &&
            existingExpiresMs > Date.now() &&
            existingData?.plan !== 'free';
          const baseDate = hasFuturePaidPlan ? existingExpiresMs : Date.now();
          return addCalendarMonths(baseDate, monthsPaid).toISOString();
        };

        const buildPlanUpdatePayload = (existingData?: Record<string, any>) => ({
          plan: data?.order?.plan || orderMeta.plan || 'pro',
          creditsRemaining: 9999,
          billingCycle: cycle,
          subscriptionExpiresAt: computeNextExpiresForUser(existingData),
          stripeStatus: 'active' as const,
          status: 'active' as const,
          updatedAt: new Date().toISOString()
        });

        let activatedDirect = false;
        if (
          orderMeta.userId &&
          orderMeta.userId !== 'guest' &&
          orderMeta.userId !== 'manual' &&
          !orderMeta.userId.startsWith('pending_')
        ) {
          const userDocRef = doc(db, 'users', orderMeta.userId);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            await updateDoc(userDocRef, buildPlanUpdatePayload(userSnap.data()));
            activatedDirect = true;
          }
        }

        if (!activatedDirect && orderMeta.userEmail && orderMeta.userEmail.includes('@')) {
          const cleanEmail = orderMeta.userEmail.trim().toLowerCase();
          const usersCol = collection(db, 'users');
          const snapByEmail = await getDocs(query(usersCol, where('email', '==', cleanEmail), limit(5)));
          await Promise.all(
            snapByEmail.docs.map((uDoc) => updateDoc(doc(db, 'users', uDoc.id), buildPlanUpdatePayload(uDoc.data())))
          );
        }
      }
      return;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'not-found' && ok) return;
      if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  if (!ok) {
    throw new Error(data?.error || 'Não foi possível atualizar a fatura.');
  }
}

// -------------------------------------------------------------
// COUPONS & DISCOUNT MANAGEMENT
// -------------------------------------------------------------
export async function fetchAllCoupons(): Promise<SaaSCoupon[]> {
  const couponsMap = new Map<string, SaaSCoupon>();

  try {
    const { ok, data } = await apiRequest<{ coupons?: SaaSCoupon[] }>('/api/coupons/public', { method: 'GET' });
    if (ok && Array.isArray(data?.coupons)) {
      data.coupons.forEach((c) => {
        if (c?.id) {
          couponsMap.set(c.id, {
            ...c,
            code: String(c.code || '').trim().toUpperCase(),
            discountPercent: Number.isFinite(Number(c.discountPercent)) ? Math.min(100, Math.max(0, Number(c.discountPercent))) : 0,
            maxUses: Number.isFinite(Number(c.maxUses)) && Number(c.maxUses) >= 0 ? Math.floor(Number(c.maxUses)) : 100,
            usedCount: Number.isFinite(Number(c.usedCount)) && Number(c.usedCount) >= 0 ? Math.floor(Number(c.usedCount)) : 0
          });
        }
      });
    }
  } catch {
    // ignore public fetch error
  }

  if (auth.currentUser) {
    try {
      const couponsCol = collection(db, 'coupons');
      const snapshot = await getDocs(couponsCol);
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const existing = couponsMap.get(d.id);
        const remoteUsed = Number.isFinite(Number(data.usedCount)) && Number(data.usedCount) >= 0 ? Math.floor(Number(data.usedCount)) : 0;
        const rawMax = Number(data.maxUses);
        const item: SaaSCoupon = {
          id: d.id,
          code: String(data.code || '').trim().toUpperCase(),
          discountPercent: Number.isFinite(Number(data.discountPercent)) ? Math.min(100, Math.max(0, Number(data.discountPercent))) : 0,
          maxUses: Number.isFinite(rawMax) && rawMax >= 0 ? Math.floor(rawMax) : 100,
          usedCount: Math.max(existing?.usedCount ?? 0, remoteUsed),
          expiresAt: data.expiresAt || '',
          active: Boolean(data.active),
          createdAt: data.createdAt || new Date().toISOString()
        };
        couponsMap.set(item.id, item);
      });
    } catch (error: any) {
      if (String(error?.code || '').includes('permission-denied')) {
        handleFirestoreError(error, OperationType.LIST, 'coupons');
      } else {
        console.warn('Aviso Firestore fetchAllCoupons:', error);
      }
    }
  }

  return Array.from(couponsMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export interface CouponValidationResult {
  valid: boolean;
  reason?: 'applied' | 'invalid' | 'expired' | 'limit_reached';
  error?: string;
  coupon?: SaaSCoupon;
}

export async function validateCouponCode(rawCode: string): Promise<CouponValidationResult> {
  const codeClean = String(rawCode || '').trim().toUpperCase();
  if (!codeClean) {
    return { valid: false, reason: 'invalid', error: 'Informe um código de cupom.' };
  }

  try {
    const { ok, data } = await apiRequest<{
      valid?: boolean;
      reason?: 'applied' | 'invalid' | 'expired' | 'limit_reached';
      error?: string;
      coupon?: SaaSCoupon;
    }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: codeClean })
    });
    if (ok && data) {
      if (data.valid && data.coupon) {
        return {
          valid: true,
          reason: 'applied',
          coupon: {
            ...data.coupon,
            code: String(data.coupon.code || codeClean).trim().toUpperCase(),
            discountPercent: Math.min(100, Math.max(0, Number(data.coupon.discountPercent) || 0)),
            maxUses: Number.isFinite(Number(data.coupon.maxUses)) && Number(data.coupon.maxUses) >= 0 ? Math.floor(Number(data.coupon.maxUses)) : 100,
            usedCount: Number.isFinite(Number(data.coupon.usedCount)) && Number(data.coupon.usedCount) >= 0 ? Math.floor(Number(data.coupon.usedCount)) : 0
          }
        };
      }
      if (data.reason && data.reason !== 'invalid') {
        return { valid: false, reason: data.reason, error: data.error };
      }
    }
  } catch {
    // fallback to client coupon check below
  }

  const coupons = await fetchAllCoupons();
  const matches = coupons.filter((c) => c.code.toUpperCase() === codeClean);
  const activeMatches = matches.filter((c) => c.active);
  if (activeMatches.length === 0) {
    return { valid: false, reason: 'invalid' };
  }
  const now = Date.now();
  const validMatch = activeMatches.find((c) => {
    const expMs = c.expiresAt ? Date.parse(c.expiresAt) : NaN;
    const isExpired = Number.isFinite(expMs) && expMs < now;
    const isLimit = c.maxUses > 0 && c.usedCount >= c.maxUses;
    return !isExpired && !isLimit && c.discountPercent > 0;
  });
  if (validMatch) {
    return { valid: true, reason: 'applied', coupon: validMatch };
  }
  const first = activeMatches[0];
  const expMs = first.expiresAt ? Date.parse(first.expiresAt) : NaN;
  if (Number.isFinite(expMs) && expMs < now) {
    return { valid: false, reason: 'expired' };
  }
  if (first.maxUses > 0 && first.usedCount >= first.maxUses) {
    return { valid: false, reason: 'limit_reached' };
  }
  return { valid: false, reason: 'invalid' };
}

export async function createCoupon(coupon: Partial<SaaSCoupon>): Promise<SaaSCoupon> {
  const couponId = coupon.id || `cup-${Date.now()}`;
  const code = (coupon.code || 'PROMO').toUpperCase().trim().slice(0, 40);
  const rawPct = Number(coupon.discountPercent);
  const discountPercent = Number.isFinite(rawPct) ? Math.min(100, Math.max(1, Math.round(rawPct))) : 20;
  const rawMax = Number(coupon.maxUses);
  const maxUses = Number.isFinite(rawMax) && rawMax >= 0 ? Math.floor(rawMax) : 100;

  const newCoupon: SaaSCoupon = {
    id: couponId,
    code,
    discountPercent,
    maxUses,
    usedCount: 0,
    expiresAt: coupon.expiresAt || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    active: coupon.active ?? true,
    createdAt: new Date().toISOString()
  };

  const { ok, status, data } = await apiRequest<{ error?: string }>('/api/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(newCoupon)
  });

  if (!ok && status === 409) {
    throw new Error(data?.error || `Já existe um cupom ativo com o código ${code}.`);
  }

  if (auth.currentUser) {
    try {
      const couponDocRef = doc(db, 'coupons', couponId);
      await setDoc(couponDocRef, newCoupon);
      return newCoupon;
    } catch (error: any) {
      if (String(error?.code || '').includes('permission-denied')) {
        handleFirestoreError(error, OperationType.CREATE, `coupons/${couponId}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  if (!ok) {
    throw new Error(data?.error || 'Não foi possível criar o cupom.');
  }

  return newCoupon;
}

export async function toggleCouponActive(couponId: string, currentActive: boolean): Promise<void> {
  const { ok, data } = await apiRequest<{ error?: string }>(`/api/admin/coupons/${encodeURIComponent(couponId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ active: !currentActive })
  });

  if (auth.currentUser) {
    try {
      const couponDocRef = doc(db, 'coupons', couponId);
      await updateDoc(couponDocRef, {
        active: !currentActive,
        updatedAt: new Date().toISOString()
      });
      return;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'not-found' && ok) return;
      if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.UPDATE, `coupons/${couponId}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  if (!ok) {
    throw new Error(data?.error || 'Não foi possível atualizar o cupom.');
  }
}

export async function deleteCoupon(couponId: string): Promise<void> {
  const { ok, data } = await apiRequest<{ error?: string }>(`/api/admin/coupons/${encodeURIComponent(couponId)}`, {
    method: 'DELETE'
  });

  if (auth.currentUser) {
    try {
      const couponDocRef = doc(db, 'coupons', couponId);
      await deleteDoc(couponDocRef);
      return;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'not-found' && ok) return;
      if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.DELETE, `coupons/${couponId}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  if (!ok) {
    throw new Error(data?.error || 'Não foi possível eliminar o cupom.');
  }
}

export async function incrementCouponUsage(couponId: string, currentUsed: number): Promise<void> {
  try {
    await apiRequest(`/api/coupons/${encodeURIComponent(couponId)}/use`, { method: 'POST' });
  } catch {
    // ignore backend error
  }

  if (auth.currentUser) {
    try {
      const couponDocRef = doc(db, 'coupons', couponId);
      await updateDoc(couponDocRef, {
        usedCount: (currentUsed || 0) + 1,
        updatedAt: new Date().toISOString()
      });
    } catch {
      // client may not have admin Firestore coupon write access; server endpoint handles persistence
    }
  }
}

export async function anonymizeUserRecord(userId: string): Promise<void> {
  const { ok, data } = await apiRequest<{ error?: string }>(`/api/admin/users/${encodeURIComponent(userId)}/anonymize`, {
    method: 'POST'
  });

  if (auth.currentUser) {
    try {
      const userDocRef = doc(db, 'users', userId);
      await updateDoc(userDocRef, {
        name: 'Utilizador Anonimizado (RGPD)',
        email: `anon-${userId.slice(0, 8)}@eliminado.rgpd`,
        phone: '',
        status: 'suspended',
        plan: 'free',
        creditsRemaining: 0,
        notes: `Conta anonimizada conforme Art. 17 RGPD em ${new Date().toISOString()}`,
        updatedAt: new Date().toISOString()
      });
      return;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'not-found' && ok) return;
      if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      } else if (!ok) {
        throw error;
      }
    }
  }

  if (!ok) {
    throw new Error(data?.error || 'Não foi possível anonimizar o utilizador.');
  }
}

export async function deleteUserAccountRecord(userId: string, userEmail?: string): Promise<void> {
  const cleanEmail = String(userEmail || '').trim();
  const deleteUrl = `/api/admin/users/${encodeURIComponent(userId)}${
    cleanEmail ? `?email=${encodeURIComponent(cleanEmail)}` : ''
  }`;
  const { ok, status, data } = await apiRequest<{ error?: string }>(deleteUrl, {
    method: 'DELETE'
  });

  if (auth.currentUser) {
    try {
      const idsToDelete = new Set<string>([userId]);
      if (cleanEmail) {
        const emailCandidates = Array.from(new Set([cleanEmail, cleanEmail.toLowerCase()]));
        for (const candidateEmail of emailCandidates) {
          try {
            const snap = await getDocs(query(collection(db, 'users'), where('email', '==', candidateEmail), limit(10)));
            snap.docs.forEach((d) => idsToDelete.add(d.id));
          } catch {
            // fallback to direct id deletion
          }
        }
      }
      for (const docId of idsToDelete) {
        if (!docId) continue;
        await deleteDoc(doc(db, 'users', docId));
      }
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code.includes('permission-denied')) {
        handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
      } else if (code !== 'not-found' && !ok) {
        throw error;
      }
    }
  }

  if (!ok && status !== 404) {
    throw new Error(data?.error || 'Não foi possível eliminar o utilizador.');
  }
}

export interface AdminUserResumeSummary {
  id: string;
  title: string;
  targetJob: string;
  updatedAt: string;
}

export async function fetchAdminUserResumes(userId: string): Promise<AdminUserResumeSummary[]> {
  const byId = new Map<string, AdminUserResumeSummary>();
  try {
    const { ok, data } = await apiRequest<{ resumes?: any[] }>(
      `/api/admin/users/${encodeURIComponent(userId)}/resumes`,
      { method: 'GET' }
    );
    if (ok && Array.isArray(data?.resumes)) {
      data.resumes.forEach((r) => {
        if (!r?.id || r.id === 'resume-default') return;
        byId.set(r.id, {
          id: String(r.id),
          title: String(r.title || 'Currículo sem título'),
          targetJob: String(r.targetJob || r.data?.personalDetails?.title || ''),
          updatedAt: String(r.updatedAt || '')
        });
      });
    }
  } catch {
    // ignore transient backend error
  }

  if (auth.currentUser) {
    try {
      const snap = await getDocs(query(collection(db, 'users', userId, 'resumes'), limit(25)));
      snap.docs.forEach((d) => {
        if (d.id === 'resume-default') return;
        const raw = d.data() || {};
        if (!byId.has(d.id)) {
          byId.set(d.id, {
            id: d.id,
            title: String(raw.title || 'Currículo sem título'),
            targetJob: String(raw.targetJob || raw.data?.personalDetails?.title || ''),
            updatedAt: String(raw.updatedAt || '')
          });
        }
      });
    } catch {
      // ignore if Firebase doc path differs from backend ID
    }
  }

  return Array.from(byId.values());
}


