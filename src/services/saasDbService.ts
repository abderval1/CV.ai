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
export async function fetchAllOrders(): Promise<SaaSOrder[]> {
  const ordersMap = new Map<string, SaaSOrder>();

  try {
    const { ok, data } = await apiRequest<{ orders?: SaaSOrder[] }>('/api/admin/overview', { method: 'GET' });
    if (ok && Array.isArray(data?.orders)) {
      data.orders.forEach((o) => {
        if (o?.id) ordersMap.set(o.id, o);
      });
    }
  } catch (e) {
    console.warn('Aviso ao consultar ordens no servidor:', e);
  }

  if (auth.currentUser) {
    try {
      const ordersCol = collection(db, 'orders');
      const q = query(ordersCol, limit(100));
      const snapshot = await getDocs(q);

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
          createdAt: data.createdAt || existing?.createdAt || new Date().toISOString(),
          activatedAt: existing?.activatedAt,
          subscriptionExpiresAt: existing?.subscriptionExpiresAt,
          notes: existing?.notes || data.notes || ''
        };
        ordersMap.set(order.id, order);
      });
    } catch (error: any) {
      if (String(error?.code || '').includes('permission-denied')) {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } else {
        console.warn('Aviso Firestore fetchAllOrders:', error);
      }
    }
  }

  return Array.from(ordersMap.values()).sort(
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

function sanitizeOrderForFirestore(order: Partial<SaaSOrder> & Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const key of ALLOWED_FIRESTORE_ORDER_KEYS) {
    const val = order[key];
    if (val === undefined) continue;
    if (key === 'notes' && typeof val === 'string') {
      clean[key] = val.slice(0, 500);
    } else if (key === 'receiptUrl' && typeof val === 'string') {
      clean[key] = val.slice(0, 500);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

export async function createSaaSOrder(
  order: Partial<SaaSOrder> & { adminManual?: boolean }
): Promise<SaaSOrder> {
  const orderId = order.id || `ord-${Date.now()}`;
  const now = new Date();
  const sequence = String(Math.floor(1000 + Math.random() * 9000));
  const orderNumber =
    order.orderNumber ||
    `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${sequence}`;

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
    const idx = list.findIndex((o) => o.id === order.id || o.orderNumber === order.orderNumber);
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
    if (authToken) {
      const res = await fetch('/api/orders', {
        credentials: 'include',
        headers: { Authorization: `Bearer ${authToken}` }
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

  try {
    const ordersCol = collection(db, 'orders');
    if (userId) {
      const qUserId = query(ordersCol, where('userId', '==', userId), limit(50));
      const snapUserId = await getDocs(qUserId);
      snapUserId.docs.forEach((d) => {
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
    }

    if (userEmail && userEmail.includes('@')) {
      try {
        const qEmail = query(ordersCol, where('userEmail', '==', userEmail), limit(50));
        const snapEmail = await getDocs(qEmail);
        snapEmail.docs.forEach((d) => {
          const data = d.data();
          const order: SaaSOrder = {
            id: d.id,
            orderNumber: data.orderNumber || `FAT-${d.id.slice(0, 6).toUpperCase()}`,
            userId: data.userId || userId,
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

  const allOrders = Array.from(ordersMap.values());
  return allOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function cancelUserSubscription(
  userId: string,
  subscriptionId?: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (subscriptionId) {
      try {
        await apiRequest('/api/stripe/cancel-subscription', {
          method: 'POST',
          body: JSON.stringify({ subscriptionId })
        });
      } catch (e) {
        console.warn('Falha na chamada da API de cancelamento:', e);
      }
    }

    const authToken = getAuthToken();
    if (authToken) {
      await fetch('/api/auth/sync-plan', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ stripeStatus: 'canceled' })
      }).catch(() => {});
    }

    if (auth.currentUser) {
      const userDocRef = doc(db, 'users', userId);
      await updateDoc(userDocRef, {
        stripeStatus: 'canceled',
        notes: `Assinatura cancelada pelo cliente em ${new Date().toLocaleDateString('pt-PT')}`,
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
        ? `Subscrição ${subscriptionId} cancelada pelo cliente.`
        : 'Subscrição cancelada pelo cliente.',
      metadata: subscriptionId ? { subscriptionId } : undefined
    });

    return {
      success: true,
      message: 'Assinatura cancelada com sucesso. O seu plano permanecerá válido até ao final do período pago.'
    };
  } catch (err: any) {
    if (auth.currentUser && String(err?.code || '').includes('permission-denied')) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
    return {
      success: false,
      message: err.message || 'Não foi possível cancelar a assinatura no momento.'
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
        if (c?.id) couponsMap.set(c.id, c);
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
        const item: SaaSCoupon = {
          id: d.id,
          code: data.code || '',
          discountPercent: Number(data.discountPercent) || 0,
          maxUses: Number(data.maxUses) || 100,
          usedCount: Number(data.usedCount) || 0,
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

export async function createCoupon(coupon: Partial<SaaSCoupon>): Promise<SaaSCoupon> {
  const couponId = coupon.id || `cup-${Date.now()}`;
  const code = (coupon.code || 'PROMO').toUpperCase().trim();

  const newCoupon: SaaSCoupon = {
    id: couponId,
    code,
    discountPercent: Number(coupon.discountPercent) || 20,
    maxUses: Number(coupon.maxUses) || 100,
    usedCount: 0,
    expiresAt: coupon.expiresAt || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    active: coupon.active ?? true,
    createdAt: new Date().toISOString()
  };

  const { ok, data } = await apiRequest<{ error?: string }>('/api/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(newCoupon)
  });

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


