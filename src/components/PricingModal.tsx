import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import { SAAS_PLANS } from '../data/initialCV';
import { useAuth } from '../context/AuthContext';
import { useCurrency, CURRENCIES } from '../context/CurrencyContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { SubscriptionPlan, PaymentMethod, BillingCycle } from '../types/cv';
import { createSaaSOrder, fetchAllCoupons, saveOrderToLocalCache, savePendingManualOrderToFirestore, validateCouponCode } from '../services/saasDbService';
import { uploadOrderReceiptToFirestore } from '../services/proofStorageService';
import { syncPaymentProofToSupportFirestore } from '../services/supportChatService';
import { prepareCompressedProofFile } from '../utils/proofCompression';
import { auth } from '../lib/firebase';
import { getClientAuthToken } from '../utils/authHeaders';
import {
  fetchEditablePlans,
  fetchPlatformSettings,
  getStoredPlansSync,
  getStoredPlatformSettingsSync,
  trackFrontendTelemetry
} from '../services/adminModulesService';
import { trackConversionEvent } from '../utils/conversionEvents';
import {
  BILLING_CYCLES,
  BILLING_CYCLE_META,
  addCalendarMonths,
  normalizeBillingCycle,
  getCycleMonths,
  formatCycleLabel,
  formatPaidMonthsText,
  getCyclePriceUSD,
  getMonthlyEquivalentUSD,
  detectPixKeyType,
  getPixKeyTypeLabel,
  generatePixBRCode,
  PixKeyType
} from '../utils/billingCycles';
import { BILLING_UI_TRANSLATIONS } from '../i18n/billingUiTranslations';
import { getIntlLocale } from '../i18n/toolsUiTranslations';
import {
  CONVERSION_COPY,
  getPerDayPriceUSD,
  getCycleSavingsUSD
} from '../i18n/conversionCopy';
import {
  X,
  Check,
  ShieldCheck,
  Zap,
  CreditCard,
  Tag,
  ArrowRight,
  CheckCircle2,
  QrCode,
  Smartphone,
  Lock,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Calendar,
  Copy,
  Info,
  Clock,
  Upload,
  KeyRound,
  FileCheck2,
  Mail,
  MessageCircle,
  Landmark
} from 'lucide-react';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  promptMessage?: string;
  initialPlan?: SubscriptionPlan;
  initialCycle?: BillingCycle;
  onRequireAuth?: (
    promptMessage: string,
    mode: 'login' | 'register',
    pendingCheckout: { plan: SubscriptionPlan; cycle: BillingCycle }
  ) => void;
  onOpenSupport?: (prefillDraft?: string) => void;
}

// Chave Pix oficial (CPF padrão configurado diretamente no sistema + sobrescrevível no Painel Admin)
export const OFFICIAL_PIX_KEY = '092.033.758.99';
export const OFFICIAL_PIX_KEY_TYPE: PixKeyType = 'cpf';
export const DEFAULT_IBAN_NUMBER = '0040.0000.5481.7076.1016.6';
export const DEFAULT_IBAN_BENEFICIARY = 'Agostinho do Rosario';
export const MAX_PROOF_FILE_BYTES = 2 * 1024 * 1024;

interface GatewayConfigResponse {
  cardEnabled: boolean;
  checkoutReady?: boolean;
  configured?: boolean;
  isTestMode?: boolean;
  paymentLinksCount?: number;
  publishableKey?: string;
  stripePaymentLinks?: Record<string, string>;
  pixConfig?: {
    pixKey: string;
    pixKeyType: PixKeyType;
    pixBeneficiaryName: string;
    pixCity: string;
    pixStaticQrImage?: string;
    pixActivationHours?: string;
    pixSupportWhatsApp?: string;
  };
  ibanConfig?: {
    iban: string;
    beneficiaryName: string;
    multicaixaExpressLabel?: string;
    activationHours?: string;
  };
}

function generatePixRefCode(prefix = 'CV'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = prefix;
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function readProofFileUnder2Mb(file: File): Promise<{
  name: string;
  mimeType: string;
  base64Data: string;
  size: number;
  compressed: boolean;
}> {
  const prepared = await prepareCompressedProofFile(file, 'comprovativo');
  return {
    name: prepared.name,
    mimeType: prepared.mimeType,
    base64Data: prepared.base64Data,
    size: prepared.size,
    compressed: prepared.compressed
  };
}

function getPaymentAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getClientAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function ensurePaymentAuthHeaders(
  ensureSessionFn?: () => Promise<any>
): Promise<Record<string, string>> {
  let headers = getPaymentAuthHeaders();
  if (!headers.Authorization && ensureSessionFn) {
    await ensureSessionFn().catch(() => null);
    headers = getPaymentAuthHeaders();
  }
  if (auth.currentUser) {
    try {
      const fbIdToken = await auth.currentUser.getIdToken();
      if (fbIdToken) {
        headers['x-firebase-id-token'] = fbIdToken;
      }
    } catch {
      // ignore Firebase token error
    }
  }
  return headers;
}

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  promptMessage,
  initialPlan,
  initialCycle,
  onRequireAuth,
  onOpenSupport
}) => {
  const { user, upgradePlan, refreshUser } = useAuth();
  const { currency, setCurrency, config: currencyConfig, formatPrice } = useCurrency();
  const { siteLanguage } = useLanguage();
  const { showSuccess, showError, showInfo } = useToast();

  const isPt = siteLanguage === 'pt';
  const billingDict = BILLING_UI_TRANSLATIONS[siteLanguage] || BILLING_UI_TRANSLATIONS.en;
  const ui = billingDict.pricingModal;
  const shortPlanNames = billingDict.plans.shortNames;
  const intlLocale = getIntlLocale(siteLanguage);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>(() =>
    normalizeBillingCycle(initialCycle)
  );
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>(
    initialPlan === 'careerpilot' ? 'careerpilot' : initialPlan === 'executive' ? 'executive' : 'pro'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('stripe');

  // Card Gateway State (External Hosted Checkout / Payment Links only)
  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfigResponse | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  // Personal Pix & Multicaixa Express / IBAN States
  const [copiedPixKey, setCopiedPixKey] = useState<boolean>(false);
  const [copiedPixPayload, setCopiedPixPayload] = useState<boolean>(false);
  const [copiedPixRef, setCopiedPixRef] = useState<boolean>(false);
  const [copiedIban, setCopiedIban] = useState<boolean>(false);
  const [showRawPixCode, setShowRawPixCode] = useState<boolean>(false);
  const [pixRefCode, setPixRefCode] = useState<string>(() => generatePixRefCode());
  const [pixAccountEmail, setPixAccountEmail] = useState<string>(user?.email || '');
  const [pixSenderName, setPixSenderName] = useState<string>(user?.name || '');
  const [pixTxId, setPixTxId] = useState<string>('');
  const [pixReceiptFile, setPixReceiptFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    size?: number;
  } | null>(null);
  const [isCompressingProof, setIsCompressingProof] = useState<boolean>(false);
  const [pixError, setPixError] = useState<string | null>(null);
  const [pixQrDataUrl, setPixQrDataUrl] = useState<string>('');

  // Coupons
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>('');
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isCheckingCoupon, setIsCheckingCoupon] = useState<boolean>(false);
  const [publicCoupons, setPublicCoupons] = useState<Array<{ id: string; code: string; discountPercent: number }>>([]);

  // Processing & Completion States
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [upgradeSuccess, setUpgradeSuccess] = useState<boolean>(false);
  const [successDetails, setSuccessDetails] = useState<{
    orderNumber: string;
    subscriptionId?: string;
    nextBillingDate?: string;
    amount: number;
    currencyLabel: string;
    billingCycle: BillingCycle;
    monthsPaid?: number;
    receiptUrl?: string;
    paymentMethodUsed?: string;
  } | null>(null);

  const [pixPendingDetails, setPixPendingDetails] = useState<{
    orderId?: string;
    orderNumber: string;
    pollToken?: string;
    accountEmail: string;
    amount: number;
    currencyLabel: string;
    billingCycle: BillingCycle;
    monthsPaid?: number;
    plan: SubscriptionPlan;
    paymentMethod: 'pix' | 'multicaixa' | 'transfer';
    destinationLabel: string;
    destinationValue: string;
    beneficiaryName?: string;
    txId: string;
    receiptUploaded?: boolean;
    forwardedToSupport?: boolean;
    activationHours?: string;
  } | null>(null);
  const [billingPortalUrl, setBillingPortalUrl] = useState<string | null>(null);
  const [hostedCheckoutPending, setHostedCheckoutPending] = useState<{
    sessionId: string;
    url: string;
    plan: SubscriptionPlan;
    billingCycle: BillingCycle;
    amount: number;
    currency: string;
  } | null>(null);
  const [isCheckingHostedStatus, setIsCheckingHostedStatus] = useState<boolean>(false);
  const [pendingHostedReturn, setPendingHostedReturn] = useState<{
    sessionId: string;
    plan: SubscriptionPlan;
    cycle: BillingCycle;
  } | null>(null);
  const [hostedReturnError, setHostedReturnError] = useState<string | null>(null);
  const [showPaymentLinkQr, setShowPaymentLinkQr] = useState<boolean>(false);
  const [paymentLinkQrDataUrl, setPaymentLinkQrDataUrl] = useState<string>('');
  const verifiedHostedSessionIdsRef = useRef<Set<string>>(new Set());
  const verifyingHostedSessionRef = useRef<string | null>(null);
  const silentVerifyInFlightRef = useRef<boolean>(false);
  const hostedVerifyBackoffMsRef = useRef<number>(6000);

  const isInsideIframe = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const [adminPlans, setAdminPlans] = useState(() => getStoredPlansSync());
  const [platformSettings, setPlatformSettings] = useState(() => getStoredPlatformSettingsSync());

  useEffect(() => {
    setPixAccountEmail(user?.email || '');
    if (user?.name) {
      setPixSenderName((prev) => prev || user.name);
    }
  }, [user?.name, user?.email]);

  // Reset transient checkout state cleanly when modal closes so reopening starts fresh
  useEffect(() => {
    if (isOpen) return;
    setUpgradeSuccess(false);
    setSuccessDetails(null);
    setCardError(null);
    setPixError(null);
    setIsCompressingProof(false);
    setPixPendingDetails(null);
    setHostedCheckoutPending(null);
    setIsProcessing(false);
  }, [isOpen]);

  useEffect(() => {
    const syncConfigs = () => {
      setAdminPlans(getStoredPlansSync());
      setPlatformSettings(getStoredPlatformSettingsSync());
    };
    window.addEventListener('admin-config-updated', syncConfigs);
    window.addEventListener('storage', syncConfigs);
    return () => {
      window.removeEventListener('admin-config-updated', syncConfigs);
      window.removeEventListener('storage', syncConfigs);
    };
  }, []);

  // Load Gateway, Plans & Pix Config from Server + Firestore
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    fetchPlatformSettings()
      .then((liveSettings) => {
        if (active && liveSettings) {
          setPlatformSettings(liveSettings);
        }
      })
      .catch(() => {});

    fetchEditablePlans()
      .then((livePlans) => {
        if (active && Array.isArray(livePlans) && livePlans.length > 0) {
          setAdminPlans(livePlans);
        }
      })
      .catch(() => {});

    fetch('/api/payments/config', { cache: 'no-store' })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.toLowerCase().includes('application/json')) {
          return null;
        }
        return (await res.json()) as GatewayConfigResponse;
      })
      .then((cfg: GatewayConfigResponse | null) => {
        if (!active || !cfg) return;
        const envPublishableKey = String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();
        const serverPublishableKey = String(cfg.publishableKey || '').trim();
        const effectivePk = serverPublishableKey || envPublishableKey;
        setGatewayConfig({
          ...cfg,
          publishableKey: effectivePk,
          cardEnabled: Boolean(cfg.cardEnabled || cfg.checkoutReady || effectivePk)
        });
      })
      .catch(() => {
        // ignore network error; fallback links or manual methods remain usable
      });

    fetchAllCoupons()
      .then((list) => {
        if (!active) return;
        const now = Date.now();
        const available = list
          .filter((c) => {
            if (!c?.active) return false;
            const expMs = c.expiresAt ? Date.parse(c.expiresAt) : NaN;
            if (Number.isFinite(expMs) && expMs < now) return false;
            if (c.maxUses > 0 && c.usedCount >= c.maxUses) return false;
            return c.discountPercent > 0;
          })
          .slice(0, 4)
          .map((c) => ({ id: c.id, code: c.code, discountPercent: c.discountPercent }));
        setPublicCoupons(available);
      })
      .catch(() => {
        // ignore non-critical promo fetch error
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const mergedPlans = useMemo(() => {
    const safeAdminPlans = Array.isArray(adminPlans) ? adminPlans : [];
    const adminMap = new Map(safeAdminPlans.filter((p) => p && p.id).map((p) => [p.id, p]));
    return SAAS_PLANS.map((basePlan) => {
      const cfg = adminMap.get(basePlan.id as 'pro' | 'executive' | 'careerpilot');
      const localizedPlan =
        basePlan.id === 'careerpilot'
          ? {
              name: isPt ? 'CareerPilot AI' : 'CareerPilot AI',
              tagline: isPt
                ? 'Agente inteligente de candidaturas internacionais com mapeamento verificado e aprovação humana obrigatória.'
                : 'Intelligent international application agent with verified form mapping & mandatory human approval.',
              ctaText: isPt ? 'Ativar CareerPilot AI' : 'Activate CareerPilot AI',
              features: basePlan.features
            }
          : basePlan.id === 'executive'
          ? billingDict.plans.executive
          : basePlan.id === 'pro'
          ? billingDict.plans.pro
          : billingDict.plans.free;
      const cfgFeatures = Array.isArray(cfg?.features)
        ? cfg.features.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        : [];
      const locFeatures = Array.isArray(localizedPlan?.features) ? localizedPlan.features : basePlan.features;

      return {
        ...basePlan,
        name: siteLanguage === 'pt' && cfg?.name ? cfg.name : localizedPlan.name,
        tagline: siteLanguage === 'pt' && cfg?.tagline ? cfg.tagline : localizedPlan.tagline,
        ctaText: localizedPlan.ctaText || basePlan.ctaText,
        priceMonthlyValue:
          Number.isFinite(Number(cfg?.priceMonthlyValue)) && Number(cfg?.priceMonthlyValue) > 0
            ? Number(cfg?.priceMonthlyValue)
            : basePlan.priceMonthlyValue,
        priceQuarterlyValue:
          Number.isFinite(Number(cfg?.priceQuarterlyValue)) && Number(cfg?.priceQuarterlyValue) > 0
            ? Number(cfg?.priceQuarterlyValue)
            : basePlan.priceQuarterlyValue,
        priceSemiannualValue:
          Number.isFinite(Number(cfg?.priceSemiannualValue)) && Number(cfg?.priceSemiannualValue) > 0
            ? Number(cfg?.priceSemiannualValue)
            : basePlan.priceSemiannualValue,
        priceYearlyValue:
          Number.isFinite(Number(cfg?.priceYearlyValue)) && Number(cfg?.priceYearlyValue) > 0
            ? Number(cfg?.priceYearlyValue)
            : basePlan.priceYearlyValue,
        isPopular: cfg?.isPopular ?? basePlan.isPopular,
        features: siteLanguage === 'pt' && cfgFeatures.length > 0 ? cfgFeatures : locFeatures
      };
    });
  }, [adminPlans, billingDict.plans, siteLanguage]);

  // Sync pre-selected plan & cycle from Landing/Showcase triggers (skip when returning from Stripe Checkout)
  useEffect(() => {
    if (!isOpen) return;
    const queryParams = new URLSearchParams(window.location.search);
    if (queryParams.get('stripe_status') === 'success') return;

    if (initialPlan === 'pro' || initialPlan === 'executive' || initialPlan === 'careerpilot') {
      setSelectedPlan(initialPlan);
    }
    if (initialCycle) {
      setBillingCycle(normalizeBillingCycle(initialCycle));
    }
  }, [isOpen, initialPlan, initialCycle]);

  // Capture Hosted Checkout Return Query Parameters on Open (waits for auth hydration before verifying)
  useEffect(() => {
    if (!isOpen) return;
    trackFrontendTelemetry({ type: 'checkout_opened' });
    trackConversionEvent('pricing_viewed', {
      source: 'pricing_modal',
      plan: initialPlan || selectedPlan
    });

    const queryParams = new URLSearchParams(window.location.search);
    const checkoutStatus = queryParams.get('stripe_status');
    const sessionId = queryParams.get('session_id');
    const returnPlan = (queryParams.get('plan') as SubscriptionPlan) || 'pro';
    const returnCycle = normalizeBillingCycle(queryParams.get('cycle'));

    if (checkoutStatus === 'success' && sessionId) {
      if (!verifiedHostedSessionIdsRef.current.has(sessionId)) {
        setPendingHostedReturn({ sessionId, plan: returnPlan, cycle: returnCycle });
        if (returnPlan === 'pro' || returnPlan === 'executive') {
          setSelectedPlan(returnPlan);
        }
        setBillingCycle(returnCycle);
      }
    } else if (checkoutStatus === 'canceled') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [isOpen]);

  const handleHostedReturnVerification = async (
    sessionId: string,
    plan: SubscriptionPlan,
    cycle: BillingCycle,
    silent = false
  ): Promise<boolean> => {
    if (verifiedHostedSessionIdsRef.current.has(sessionId)) return true;
    if (silent && silentVerifyInFlightRef.current) return false;
    if (silent) {
      silentVerifyInFlightRef.current = true;
    } else {
      setIsProcessing(true);
      setHostedReturnError(null);
    }
    if (silent) {
      setIsCheckingHostedStatus(true);
    }
    try {
      const headers = await ensurePaymentAuthHeaders(refreshUser);
      const res = await fetch('/api/stripe/verify-session', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ sessionId })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.verified) {
        if (silent && res.status === 402) {
          hostedVerifyBackoffMsRef.current = 6000;
          return false;
        }
        if (silent && res.status === 429) {
          const retryAfterSec = Number(res.headers.get('Retry-After'));
          const nextDelay =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(60_000, Math.max(10_000, retryAfterSec * 1000))
              : Math.min(60_000, Math.max(15_000, hostedVerifyBackoffMsRef.current * 2));
          hostedVerifyBackoffMsRef.current = nextDelay;
          return false;
        }
        console.error('[Stripe Diagnostics] Falha ao verificar sessão em /api/stripe/verify-session:', {
          status: res.status,
          sessionId,
          silent,
          error: data?.error
        });
        throw new Error(data?.error || ui.errHostedVerify);
      }
      hostedVerifyBackoffMsRef.current = 6000;

      verifiedHostedSessionIdsRef.current.add(sessionId);
      setPendingHostedReturn(null);
      setHostedReturnError(null);
      setHostedCheckoutPending(null);
      window.history.replaceState({}, '', window.location.pathname);

      const subId = data.subscriptionId || `sub_${sessionId.slice(0, 12)}`;
      const verifiedCycle = normalizeBillingCycle(data.billingCycle || cycle);
      const verifiedMonths = Math.max(
        1,
        Math.round(
          Number(data.monthsPaid || data.order?.monthsPaid) > 0
            ? Number(data.monthsPaid || data.order?.monthsPaid)
            : getCycleMonths(verifiedCycle)
        )
      );
      const nextBilling =
        data.nextBillingDate ||
        data.user?.subscriptionExpiresAt ||
        data.order?.subscriptionExpiresAt ||
        addCalendarMonths(new Date(), verifiedMonths).toISOString();
      if (data?.token) {
        try {
          localStorage.setItem('curriculopro_auth_token', data.token);
        } catch {
          // ignore storage quota errors
        }
      }
      const verifiedPlan = (
        data.plan === 'executive' ? 'executive' : data.plan === 'pro' ? 'pro' : plan
      ) as SubscriptionPlan;
      const verifiedCurrency = String(data.currency || 'USD').toUpperCase();
      const verifiedAmount =
        typeof data.amount === 'number'
          ? data.amount
          : getCyclePriceUSD({ id: verifiedPlan }, verifiedCycle);

      await upgradePlan(verifiedPlan, {
        billingCycle: verifiedCycle,
        monthsPaid: verifiedMonths,
        subscriptionExpiresAt: nextBilling,
        stripeSubscriptionId: subId,
        stripeCustomerId: data.customerId
      });
      await refreshUser().catch(() => null);

      const order = data.order
        ? (saveOrderToLocalCache(data.order), data.order)
        : await createSaaSOrder({
            userId: user?.id || data.customerId || 'client-user',
            userName: user?.name || ui.subscriberFallback,
            userEmail: user?.email || data.customerEmail || '',
            plan: verifiedPlan,
            billingCycle: verifiedCycle,
            monthsPaid: verifiedMonths,
            subscriptionExpiresAt: nextBilling,
            amount: verifiedAmount,
            currency: verifiedCurrency,
            paymentMethod: 'card',
            status: 'paid',
            stripeSubscriptionId: subId,
            receiptUrl: data.receiptUrl,
            notes: `${ui.orderNoteHostedPrefix}${formatCycleLabel(verifiedCycle, siteLanguage).toLowerCase()} (${formatPaidMonthsText(verifiedMonths, siteLanguage, verifiedCycle)}).`
          });

      setSelectedPlan(verifiedPlan);
      setBillingCycle(verifiedCycle);
      setSuccessDetails({
        orderNumber: order.orderNumber,
        subscriptionId: subId,
        nextBillingDate: nextBilling,
        amount: order.amount,
        currencyLabel: verifiedCurrency,
        billingCycle: verifiedCycle,
        monthsPaid: verifiedMonths,
        receiptUrl: order.receiptUrl,
        paymentMethodUsed: ui.methodCardAuto
      });
      setUpgradeSuccess(true);
      trackConversionEvent('payment_completed', {
        plan: verifiedPlan,
        cycle: verifiedCycle,
        value: order.amount,
        currency: verifiedCurrency,
        method: 'stripe_card'
      });
      showSuccess(
        ui.toastSubActiveTitle,
        `${ui.toastSubActiveSubPrefix}${verifiedPlan === 'careerpilot' ? 'CareerPilot AI' : verifiedPlan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro}${ui.toastSubActiveSubSuffix}`
      );
      return true;
    } catch (e: any) {
      if (!silent) {
        const msg = e?.message || ui.errHostedVerify;
        setHostedReturnError(msg);
        showError(ui.errPendingValTitle, msg);
      }
      return false;
    } finally {
      verifyingHostedSessionRef.current = null;
      if (!silent) {
        setIsProcessing(false);
      } else {
        silentVerifyInFlightRef.current = false;
        setIsCheckingHostedStatus(false);
      }
    }
  };

  // Run Hosted Checkout / Payment Link verification only after user/token hydration completes
  useEffect(() => {
    if (!isOpen || !pendingHostedReturn) return;
    const hasAuth = Boolean(user?.id || getPaymentAuthHeaders().Authorization || auth.currentUser);
    if (!hasAuth) return;

    const attemptKey = `${pendingHostedReturn.sessionId}:${user?.id || 'auth'}`;
    if (verifyingHostedSessionRef.current === attemptKey) return;
    verifyingHostedSessionRef.current = attemptKey;

    const { sessionId, plan, cycle } = pendingHostedReturn;
    void handleHostedReturnVerification(sessionId, plan, cycle);
  }, [isOpen, pendingHostedReturn, user?.id]);

  // Auto-poll Hosted Checkout session when opened in an external tab from iframe preview
  // Uses backoff + visibility awareness to avoid HTTP 429 rate-limit collisions.
  useEffect(() => {
    if (!isOpen || upgradeSuccess || !hostedCheckoutPending?.sessionId) return;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const startedAt = Date.now();
    const maxPollDurationMs = 10 * 60 * 1000;
    hostedVerifyBackoffMsRef.current = 6000;

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      if (Date.now() - startedAt >= maxPollDurationMs) return;
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(async () => {
        if (cancelled) return;
        if (typeof document !== 'undefined' && document.hidden) {
          scheduleNext(hostedVerifyBackoffMsRef.current);
          return;
        }
        const ok = await handleHostedReturnVerification(
          hostedCheckoutPending.sessionId,
          hostedCheckoutPending.plan,
          hostedCheckoutPending.billingCycle,
          true
        );
        if (!ok && !cancelled) {
          scheduleNext(hostedVerifyBackoffMsRef.current);
        }
      }, delayMs);
    };

    const handleVisibilityChange = () => {
      if (!cancelled && typeof document !== 'undefined' && !document.hidden) {
        if (timerId) clearTimeout(timerId);
        scheduleNext(800);
      }
    };

    scheduleNext(6000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [isOpen, upgradeSuccess, hostedCheckoutPending]);

  // Pricing Math
  const activePlanObj = mergedPlans.find((p) => p.id === selectedPlan) || mergedPlans[0];
  const basePriceUSD = getCyclePriceUSD(activePlanObj, billingCycle);
  const safeDiscount = Number.isFinite(Number(appliedDiscount)) ? Math.max(0, Math.min(100, Number(appliedDiscount))) : 0;
  const discountAmountUSD = (basePriceUSD * safeDiscount) / 100;
  const rawFinalUSD = Math.max(0, Math.round((basePriceUSD - discountAmountUSD) * 100) / 100);
  const finalPriceUSD = Number.isFinite(rawFinalUSD) ? rawFinalUSD : 0;
  const exchangeRate = Number.isFinite(Number(currencyConfig?.exchangeRateToUSD)) ? Number(currencyConfig.exchangeRateToUSD) : 1;
  const convertedFinalPrice = Math.round(finalPriceUSD * exchangeRate * 100) / 100;

  const priceBRL = useMemo(() => {
    if (currency === 'BRL') return Number.isFinite(convertedFinalPrice) ? convertedFinalPrice : 0;
    const calc = Math.round(finalPriceUSD * 5.4 * 100) / 100;
    return Number.isFinite(calc) ? calc : 0;
  }, [currency, convertedFinalPrice, finalPriceUSD]);

  const activeStripePaymentLinkHref = useMemo(() => {
    if (selectedPlan === 'free') return null;
    const key = `${selectedPlan}_${billingCycle}`;
    const rawUrl =
      platformSettings?.stripePaymentLinks?.[key] ||
      gatewayConfig?.stripePaymentLinks?.[key] ||
      '';
    if (!rawUrl) return null;
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (host !== 'buy.stripe.com' && host !== 'donate.stripe.com') return null;
      if (user?.email) parsed.searchParams.set('prefilled_email', user.email);
      if (user?.id) parsed.searchParams.set('client_reference_id', user.id);
      return parsed.toString();
    } catch {
      return null;
    }
  }, [selectedPlan, billingCycle, platformSettings?.stripePaymentLinks, gatewayConfig?.stripePaymentLinks, user?.email, user?.id]);

  useEffect(() => {
    if (!isOpen || !showPaymentLinkQr || !activeStripePaymentLinkHref) {
      setPaymentLinkQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(activeStripePaymentLinkHref, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setPaymentLinkQrDataUrl(url);
      })
      .catch(() => {
        if (active) setPaymentLinkQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, showPaymentLinkQr, activeStripePaymentLinkHref]);

  // Live Personal Pix Configuration (Admin Governance > Server Config > Official CPF Fallback)
  const effectivePixKey = (
    String(platformSettings?.pixKey || '').trim() ||
    String(gatewayConfig?.pixConfig?.pixKey || '').trim() ||
    OFFICIAL_PIX_KEY
  ).trim();
  const effectivePixKeyType = (
    String(platformSettings?.pixKey || '').trim()
      ? platformSettings?.pixKeyType || detectPixKeyType(effectivePixKey)
      : String(gatewayConfig?.pixConfig?.pixKey || '').trim()
      ? gatewayConfig?.pixConfig?.pixKeyType || detectPixKeyType(effectivePixKey)
      : OFFICIAL_PIX_KEY_TYPE
  ) as PixKeyType;
  const effectivePixBeneficiary =
    platformSettings?.pixBeneficiaryName ||
    gatewayConfig?.pixConfig?.pixBeneficiaryName ||
    'CURRICULO ESTRATEGICO';
  const effectivePixCity =
    platformSettings?.pixCity || gatewayConfig?.pixConfig?.pixCity || 'SAO PAULO';
  const effectivePixStaticQrImage = useMemo(() => {
    const raw =
      platformSettings?.pixStaticQrImage ||
      gatewayConfig?.pixConfig?.pixStaticQrImage ||
      '';
    const trimmed = String(raw).trim();
    if (!trimmed) return '';
    if (
      /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed) ||
      /^https:\/\//i.test(trimmed)
    ) {
      return trimmed;
    }
    return '';
  }, [platformSettings?.pixStaticQrImage, gatewayConfig?.pixConfig?.pixStaticQrImage]);

  const effectivePixActivationHours = (
    platformSettings?.pixActivationHours ||
    gatewayConfig?.pixConfig?.pixActivationHours ||
    'Ativação manual após envio do comprovativo no Suporte e conferência no extrato.'
  ).trim();

  const effectiveIban = (
    platformSettings?.ibanNumber ||
    gatewayConfig?.ibanConfig?.iban ||
    DEFAULT_IBAN_NUMBER
  ).trim();

  const effectiveIbanBeneficiary = (
    platformSettings?.ibanBeneficiaryName ||
    gatewayConfig?.ibanConfig?.beneficiaryName ||
    DEFAULT_IBAN_BENEFICIARY
  ).trim();

  const effectivePixWhatsAppUrl = useMemo(() => {
    const raw =
      platformSettings?.pixSupportWhatsApp ||
      gatewayConfig?.pixConfig?.pixSupportWhatsApp ||
      '';
    const digits = String(raw).replace(/\D/g, '');
    if (digits.length < 10) return null;
    const planLabel = selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? 'Executivo VIP' : 'Profissional Pro';
    const text = encodeURIComponent(
      `Olá! Fiz um pagamento Pix de R$ ${priceBRL.toFixed(2)} para o plano ${planLabel} (${formatCycleLabel(billingCycle, siteLanguage)}). E-mail cadastrado: ${pixAccountEmail || user?.email || ''}. Código: ${pixRefCode}. Segue o comprovante:`
    );
    return `https://wa.me/${digits}?text=${text}`;
  }, [
    platformSettings?.pixSupportWhatsApp,
    gatewayConfig?.pixConfig?.pixSupportWhatsApp,
    selectedPlan,
    priceBRL,
    billingCycle,
    siteLanguage,
    pixAccountEmail,
    user?.email,
    pixRefCode
  ]);

  const pixKeyTypeLabel = getPixKeyTypeLabel(effectivePixKeyType, siteLanguage);

  const pixBRCode = useMemo(() => {
    return generatePixBRCode(
      effectivePixKey,
      priceBRL,
      effectivePixBeneficiary,
      effectivePixCity,
      effectivePixKeyType,
      pixRefCode
    );
  }, [effectivePixKey, priceBRL, effectivePixBeneficiary, effectivePixCity, effectivePixKeyType, pixRefCode]);

  // Render QR Code locally using qrcode library (no external HTTP dependency)
  useEffect(() => {
    if (!pixBRCode) {
      setPixQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(pixBRCode, {
      width: 260,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then((url) => {
        if (!cancelled) setPixQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [pixBRCode]);

  // Silent Auto-Polling for Pending Admin Approval of Personal Pix
  useEffect(() => {
    if (!isOpen || upgradeSuccess) return;
    const pollOrderId = pixPendingDetails?.orderId;
    if (!pollOrderId) return;

    let stopped = false;
    const interval = setInterval(async () => {
      if (stopped) return;
      try {
        const ptQuery = pixPendingDetails?.pollToken
          ? `?pt=${encodeURIComponent(pixPendingDetails.pollToken)}`
          : '';
        const res = await fetch(`/api/payments/pix/status/${encodeURIComponent(pollOrderId)}${ptQuery}`, {
          credentials: 'include',
          headers: getPaymentAuthHeaders()
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.status === 'paid') {
          stopped = true;
          clearInterval(interval);
          if (user?.id) {
            await refreshUser();
          }
          const paidOrder = data.order;
          const usedPlan = (paidOrder?.plan || pixPendingDetails?.plan || selectedPlan) as SubscriptionPlan;
          const usedCycle = normalizeBillingCycle(paidOrder?.billingCycle || pixPendingDetails?.billingCycle || billingCycle);
          const usedMonths = Math.max(
            1,
            Math.round(
              Number(paidOrder?.monthsPaid || pixPendingDetails?.monthsPaid) > 0
                ? Number(paidOrder?.monthsPaid || pixPendingDetails?.monthsPaid)
                : getCycleMonths(usedCycle)
            )
          );
          const nextBilling =
            data.user?.subscriptionExpiresAt ||
            paidOrder?.subscriptionExpiresAt ||
            addCalendarMonths(new Date(), usedMonths).toISOString();
          const wasManualIban =
            paidOrder?.paymentMethod === 'multicaixa' ||
            paidOrder?.paymentMethod === 'transfer' ||
            pixPendingDetails?.paymentMethod === 'multicaixa' ||
            pixPendingDetails?.paymentMethod === 'transfer';
          setSelectedPlan(usedPlan);
          setPixPendingDetails(null);
          setPixRefCode(generatePixRefCode());
          setSuccessDetails({
            orderNumber: paidOrder?.orderNumber || pixPendingDetails?.orderNumber || 'APROVADO',
            nextBillingDate: nextBilling,
            amount: Number(paidOrder?.amount ?? pixPendingDetails?.amount ?? priceBRL),
            currencyLabel: String(paidOrder?.currency || pixPendingDetails?.currencyLabel || 'BRL').toUpperCase(),
            billingCycle: usedCycle,
            monthsPaid: usedMonths,
            receiptUrl: paidOrder?.receiptUrl,
            paymentMethodUsed: wasManualIban
              ? 'Multicaixa Express / IBAN Confirmado'
              : ui.methodPixConfirmed
          });
          setUpgradeSuccess(true);
          trackConversionEvent('payment_completed', {
            plan: usedPlan,
            cycle: usedCycle,
            value: Number(paidOrder?.amount ?? pixPendingDetails?.amount ?? priceBRL),
            currency: String(paidOrder?.currency || pixPendingDetails?.currencyLabel || 'BRL').toUpperCase(),
            method: wasManualIban ? 'multicaixa_iban' : 'pix'
          });
          showSuccess(ui.toastPixApprovedTitle, ui.toastPixApprovedDesc);
        } else if (data?.status === 'failed') {
          stopped = true;
          clearInterval(interval);
          setPixPendingDetails(null);
          const rejectCopy = {
            pt: {
              title: 'Pagamento Não Aprovado',
              msg: 'Comprovativo recusado ou não confirmado no extrato. Verifique e envie novamente no Suporte.'
            },
            en: {
              title: 'Payment Not Approved',
              msg: 'Receipt declined or not confirmed on the statement. Please check and resend it via Support.'
            },
            es: {
              title: 'Pago No Aprobado',
              msg: 'Comprobante rechazado o no confirmado en el extracto. Revísalo y vuelve a enviarlo por Soporte.'
            },
            fr: {
              title: 'Paiement non approuvé',
              msg: 'Justificatif refusé ou non confirmé. Vérifiez et renvoyez-le via le Support.'
            },
            de: {
              title: 'Zahlung nicht bestätigt',
              msg: 'Beleg abgelehnt oder nicht im Kontoauszug bestätigt. Bitte prüfen und erneut über den Support senden.'
            },
            it: {
              title: 'Pagamento non approvato',
              msg: 'Ricevuta rifiutata o non confermata. Verifica e inviala di nuovo tramite il Supporto.'
            },
            zh: {
              title: '付款未获批准',
              msg: '付款凭证未通过核对或尚未到账。请检查后通过客服聊天重新提交。'
            }
          }[siteLanguage] || {
            title: 'Payment Not Approved',
            msg: 'Receipt declined or not confirmed on the statement. Please check and resend it via Support.'
          };
          setPixError(rejectCopy.msg);
          showError(rejectCopy.title, rejectCopy.msg);
        }
      } catch {
        // ignore transient polling errors
      }
    }, 5000);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [isOpen, upgradeSuccess, pixPendingDetails, user?.id]);

  if (!isOpen) return null;

  const handleSelectPlan = (planId: SubscriptionPlan) => {
    setSelectedPlan(planId);
  };

  const handleCopyPixKey = async () => {
    try {
      await navigator.clipboard.writeText(effectivePixKey);
      setCopiedPixKey(true);
      setTimeout(() => setCopiedPixKey(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = effectivePixKey;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedPixKey(true);
      setTimeout(() => setCopiedPixKey(false), 2500);
    }
  };

  const handleCopyPixPayload = async () => {
    if (!pixBRCode) return;
    try {
      await navigator.clipboard.writeText(pixBRCode);
      setCopiedPixPayload(true);
      setTimeout(() => setCopiedPixPayload(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = pixBRCode;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedPixPayload(true);
      setTimeout(() => setCopiedPixPayload(false), 2500);
    }
  };

  const handleCopyPixRef = async () => {
    try {
      await navigator.clipboard.writeText(pixRefCode);
      setCopiedPixRef(true);
      setTimeout(() => setCopiedPixRef(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleCopyIban = async () => {
    try {
      await navigator.clipboard.writeText(effectiveIban);
      setCopiedIban(true);
      setTimeout(() => setCopiedIban(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = effectiveIban;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedIban(true);
      setTimeout(() => setCopiedIban(false), 2500);
    }
  };

  const handleOpenSupportForProof = (mode: 'pix' | 'multicaixa' | 'transfer', explicitOrderNum?: string) => {
    if (!user?.id && onRequireAuth) {
      onRequireAuth(
        'Entre ou crie a sua conta para enviar o comprovativo (PDF ou foto < 2 MB) diretamente no Chat de Suporte.',
        'login',
        { plan: selectedPlan, cycle: billingCycle }
      );
      return;
    }
    const planLabel = selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? 'Executivo VIP' : 'Profissional Pro';
    const cycleLabel = formatCycleLabel(billingCycle, siteLanguage);
    const monthsTxt = formatPaidMonthsText(getCycleMonths(billingCycle), siteLanguage, billingCycle);
    const isPix = mode === 'pix';
    const amountTxt = isPix
      ? `R$ ${priceBRL.toFixed(2)} BRL`
      : currency === 'BRL'
      ? `R$ ${priceBRL.toFixed(2)} BRL`
      : `$${finalPriceUSD} USD`;
    const draftMsg = [
      `Olá! Segue o meu comprovativo de pagamento via ${
        isPix ? 'Pix' : 'Multicaixa Express / Transferência Bancária (IBAN)'
      }:`,
      `• Plano: ${planLabel} (${cycleLabel} · ${monthsTxt})`,
      `• Valor: ${amountTxt}`,
      explicitOrderNum ? `• Pedido: ${explicitOrderNum}` : `• Código de ref.: ${pixRefCode}`,
      !isPix ? `• IBAN destino: ${effectiveIban} (${effectiveIbanBeneficiary})` : '',
      `• E-mail da conta: ${pixAccountEmail || user?.email || ''}`
    ]
      .filter(Boolean)
      .join('\n');

    onClose();
    if (onOpenSupport) {
      onOpenSupport(draftMsg);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-support-chat', { detail: { prefillDraft: draftMsg } }));
    }
  };

  const handleProcessPixReceiptFile = async (file: File) => {
    setIsCompressingProof(true);
    setPixError(null);
    try {
      const prepared = await readProofFileUnder2Mb(file);
      setPixReceiptFile({
        name: prepared.name || `comprovativo-${pixRefCode}.${prepared.mimeType === 'application/pdf' ? 'pdf' : 'jpg'}`,
        mimeType: prepared.mimeType,
        base64Data: prepared.base64Data,
        size: prepared.size
      });
      setPixError(null);
    } catch (err: any) {
      setPixError(err?.message || 'Formato inválido. Envie apenas PDF ou foto com menos de 2 MB.');
    } finally {
      setIsCompressingProof(false);
    }
  };

  const handleSelectPixReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void handleProcessPixReceiptFile(file);
  };

  const handlePastePixReceipt = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          void handleProcessPixReceiptFile(
            new File([blob], `print-pix-${pixRefCode}.png`, { type: blob.type || 'image/png' })
          );
          break;
        }
      }
    }
  };

  const applyCouponByCode = async (rawCode: string) => {
    const codeClean = rawCode.trim().toUpperCase();
    if (!codeClean) return;
    setCouponCode(codeClean);
    setIsCheckingCoupon(true);
    setCouponError(null);
    setCouponSuccess(null);

    try {
      const result = await validateCouponCode(codeClean);
      if (result.valid && result.coupon) {
        setAppliedCouponCode(result.coupon.code);
        setAppliedDiscount(result.coupon.discountPercent);
        setCouponSuccess(
          `${ui.couponAppliedPrefix}${result.coupon.code}${ui.couponAppliedMiddle}${result.coupon.discountPercent}%.`
        );
      } else if (result.reason === 'expired') {
        setCouponError(ui.couponExpired);
        setAppliedCouponCode('');
        setAppliedDiscount(0);
      } else if (result.reason === 'limit_reached') {
        setCouponError(ui.couponLimit);
        setAppliedCouponCode('');
        setAppliedDiscount(0);
      } else {
        setCouponError(result.error || ui.couponInvalid);
        setAppliedCouponCode('');
        setAppliedDiscount(0);
      }
    } catch {
      setCouponError(ui.couponError);
      setAppliedCouponCode('');
      setAppliedDiscount(0);
    } finally {
      setIsCheckingCoupon(false);
    }
  };

  const handleApplyCoupon = async () => {
    await applyCouponByCode(couponCode);
  };

  const handleClearCoupon = () => {
    setCouponCode('');
    setAppliedCouponCode('');
    setAppliedDiscount(0);
    setCouponSuccess(null);
    setCouponError(null);
  };

  // Primary Checkout / Upgrade Handler
  const handleProcessSubscription = async () => {
    if (selectedPlan === 'free') {
      await upgradePlan('free');
      onClose();
      return;
    }
    trackConversionEvent('subscribe_clicked', {
      source: 'pricing_modal',
      plan: selectedPlan,
      cycle: billingCycle,
      method: paymentMethod
    });

    setCardError(null);
    setPixError(null);

    // 1. MANUAL PENDING PAYMENTS: Pix OR Multicaixa Express / IBAN
    // NEVER auto-activate — only Stripe card payments activate automatically.
    const isManualFlow =
      paymentMethod === 'pix' || paymentMethod === 'multicaixa' || paymentMethod === 'transfer';
    if (isManualFlow && appliedDiscount < 100) {
      const manualMethod: 'pix' | 'multicaixa' | 'transfer' =
        paymentMethod === 'multicaixa'
          ? 'multicaixa'
          : paymentMethod === 'transfer'
          ? 'transfer'
          : 'pix';

      if (manualMethod === 'pix' && !effectivePixKey && !effectivePixStaticQrImage) {
        setPixError('Chave Pix ainda não configurada pela administração. Utilize Cartão ou Multicaixa Express / IBAN.');
        return;
      }

      const accountEmailClean = (pixAccountEmail || user?.email || '').trim().toLowerCase();
      if (!accountEmailClean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accountEmailClean)) {
        setPixError('Informe o e-mail cadastrado no site para que possamos ativar o seu plano após conferir o extrato.');
        return;
      }
      const payerClean =
        pixSenderName.trim() ||
        user?.name?.trim() ||
        accountEmailClean.split('@')[0] ||
        '';
      if (payerClean.length < 2) {
        setPixError(ui.errPixName);
        return;
      }
      if (!pixReceiptFile) {
        setPixError('Anexe o comprovativo (PDF ou foto com menos de 2 MB) abaixo ou envie diretamente no Chat de Suporte.');
        return;
      }
      const cleanTxRef = pixTxId.trim();

      setIsProcessing(true);
      try {
        const authHeaders = await ensurePaymentAuthHeaders(refreshUser);
        const submitEndpoint =
          manualMethod === 'pix' ? '/api/payments/pix/submit' : '/api/payments/manual/submit';
        const submitRes = await fetch(submitEndpoint, {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify({
            paymentMethod: manualMethod,
            currency: manualMethod === 'pix' ? 'BRL' : currency === 'BRL' ? 'BRL' : 'USD',
            email: accountEmailClean,
            plan: selectedPlan,
            billingCycle,
            payerName: payerClean,
            txId: cleanTxRef,
            pixRefCode,
            couponCode: appliedCouponCode || undefined,
            receiptMimeType: pixReceiptFile.mimeType,
            receiptBase64Data: pixReceiptFile.base64Data,
            receiptFileName: pixReceiptFile.name
          })
        });
        const submitData = await submitRes.json().catch(() => null);
        if (!submitRes.ok || !submitData?.order) {
          throw new Error(submitData?.error || ui.errPixSave);
        }

        saveOrderToLocalCache(submitData.order);
        const fsSync = await savePendingManualOrderToFirestore(submitData.order);
        const isPix = manualMethod === 'pix';
        let proofMirroredToCloud = false;
        let proofCloudError: string | undefined;
        let supportMirroredToCloud = Boolean(submitData.forwardedToSupport);

        if (auth.currentUser?.uid && pixReceiptFile) {
          if (fsSync.ok) {
            const chunkUpload = await uploadOrderReceiptToFirestore(submitData.order.id, {
              name: pixReceiptFile.name,
              mimeType: pixReceiptFile.mimeType,
              base64Data: pixReceiptFile.base64Data,
              size: pixReceiptFile.size
            });
            proofMirroredToCloud = chunkUpload.ok;
            if (!chunkUpload.ok) {
              proofCloudError = chunkUpload.error;
            }
          } else {
            proofCloudError = fsSync.error;
          }

          const methodTitle =
            manualMethod === 'multicaixa'
              ? 'Multicaixa Express'
              : manualMethod === 'transfer'
              ? 'Transferência IBAN'
              : 'Pix';
          const summaryText = [
            `Comprovativo de pagamento (${methodTitle}) — Pedido ${submitData.order.orderNumber}`,
            `Plano: ${selectedPlan.toUpperCase()} (${billingCycle})`,
            `Valor: ${isPix ? `R$ ${Number(submitData.order.amount ?? priceBRL).toFixed(2)} BRL` : `$${submitData.order.amount ?? finalPriceUSD} ${String(submitData.order.currency || 'USD').toUpperCase()}`}`,
            !isPix ? `IBAN destino: ${effectiveIban} · ${effectiveIbanBeneficiary}` : `Ref. Pix: ${pixRefCode}`,
            cleanTxRef ? `TxID/Hora: ${cleanTxRef}` : ''
          ]
            .filter(Boolean)
            .join('\n');

          const chatMirrorRes = await syncPaymentProofToSupportFirestore({
            orderId: submitData.order.id,
            orderNumber: submitData.order.orderNumber,
            summaryText,
            userPlan: user?.plan,
            userName: payerClean,
            userEmail: accountEmailClean,
            userAvatarUrl: user?.avatarUrl,
            receiptUrl: submitData.order.receiptUrl,
            attachment: {
              name: pixReceiptFile.name,
              mimeType: pixReceiptFile.mimeType,
              base64Data: pixReceiptFile.base64Data,
              size: pixReceiptFile.size || 0
            },
            backendThread: submitData.supportThread,
            backendMessage: submitData.supportMessage,
            skipAttachmentChunks: proofMirroredToCloud
          });
          if (chatMirrorRes.ok) {
            supportMirroredToCloud = true;
          }
          if (chatMirrorRes.error) {
            proofCloudError = proofCloudError
              ? `${proofCloudError} ${chatMirrorRes.error}`
              : chatMirrorRes.error;
          }
        }

        setPixPendingDetails({
          orderId: submitData.order.id,
          orderNumber: submitData.order.orderNumber,
          pollToken: submitData.pollToken,
          accountEmail: accountEmailClean,
          amount: Number(submitData.order.amount ?? (isPix ? priceBRL : finalPriceUSD)),
          currencyLabel: String(submitData.order.currency || (isPix ? 'BRL' : 'USD')).toUpperCase(),
          billingCycle,
          monthsPaid: Number(submitData.order?.monthsPaid) || getCycleMonths(billingCycle),
          plan: selectedPlan,
          paymentMethod: manualMethod,
          destinationLabel: isPix ? `${ui.pixPendingKeyPrefix}${pixKeyTypeLabel}):` : 'IBAN Destino:',
          destinationValue: isPix ? effectivePixKey : effectiveIban,
          beneficiaryName: isPix ? effectivePixBeneficiary : effectiveIbanBeneficiary,
          txId: cleanTxRef ? `${pixRefCode} · ${cleanTxRef}` : pixRefCode,
          receiptUploaded: Boolean(submitData.receiptUploaded || proofMirroredToCloud),
          forwardedToSupport: supportMirroredToCloud,
          activationHours: effectivePixActivationHours
        });
        setPixReceiptFile(null);
        setPixTxId('');
        setPixRefCode(generatePixRefCode(isPix ? 'CV' : 'MCX'));
        if (proofCloudError) {
          showError(
            'Aviso na sincronização do anexo',
            `Pedido registado no servidor, mas houve falha ao replicar o comprovativo na nuvem: ${proofCloudError} Reenvie também no Chat de Suporte para garantir que o Admin o receba.`
          );
        } else {
          showInfo(
            'Comprovativo enviado · Aguardando Aprovação',
            !auth.currentUser?.uid
              ? 'Pedido e comprovativo enviados ao servidor. Se possível, envie também no Chat de Suporte para revisão mais rápida.'
              : supportMirroredToCloud
              ? 'Comprovativo comprimido, registado no pedido e enviado ao Suporte. O Admin irá conferir no extrato antes de ativar.'
              : `${effectivePixActivationHours}. Conferimos no extrato oficial antes de ativar.`
          );
        }
      } catch (err: any) {
        const msg = err?.message || ui.errPixSave;
        setPixError(msg);
        showError(ui.errPixSaveTitle, msg);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    if (!user?.id || !user?.email) {
      if (onRequireAuth) {
        const planLabel = selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro;
        onRequireAuth(
          `${ui.reqAuthPlanPrefix}${planLabel} (${formatCycleLabel(billingCycle, siteLanguage)}).`,
          'register',
          { plan: selectedPlan, cycle: billingCycle }
        );
        return;
      }
      const msg = ui.errAuthInline;
      setCardError(msg);
      setPixError(msg);
      showError(ui.errAuthTitle, ui.errAuthDesc);
      return;
    }

    // 100% Promo Coupon Immediate Activation (regardless of tab)
    if (appliedDiscount >= 100) {
      setIsProcessing(true);
      try {
        const authHeaders = await ensurePaymentAuthHeaders(refreshUser);
        const res = await fetch('/api/payments/create-subscription-intent', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify({
            plan: selectedPlan,
            billingCycle,
            userId: user.id,
            userName: user.name || user.email,
            userEmail: user.email,
            couponCode: appliedCouponCode || couponCode.trim().toUpperCase(),
            currency: currency === 'BRL' ? 'BRL' : 'USD'
          })
        });
        const data = await res.json();
        if (!res.ok || !data?.verified) {
          throw new Error(data?.error || ui.couponInvalid);
        }

        const promoMonths = Math.max(
          1,
          Math.round(
            Number(data.monthsPaid || data.order?.monthsPaid) > 0
              ? Number(data.monthsPaid || data.order?.monthsPaid)
              : getCycleMonths(billingCycle)
          )
        );
        const promoNextBilling =
          data.nextBillingDate ||
          data.user?.subscriptionExpiresAt ||
          data.order?.subscriptionExpiresAt ||
          addCalendarMonths(new Date(), promoMonths).toISOString();

        await upgradePlan(selectedPlan, {
          billingCycle,
          monthsPaid: promoMonths,
          subscriptionExpiresAt: promoNextBilling,
          stripeSubscriptionId: data.subscriptionId
        });
        await refreshUser().catch(() => null);

        const order = data.order
          ? (saveOrderToLocalCache(data.order), data.order)
          : await createSaaSOrder({
              userId: user.id,
              userName: user.name || user.email,
              userEmail: user.email,
              plan: selectedPlan,
              billingCycle,
              monthsPaid: promoMonths,
              subscriptionExpiresAt: promoNextBilling,
              amount: 0,
              currency: currency === 'BRL' ? 'BRL' : 'USD',
              paymentMethod: paymentMethod === 'pix' ? 'pix' : 'card',
              status: 'paid',
              stripeSubscriptionId: data.subscriptionId,
              notes: `${ui.orderNoteCouponPrefix}${formatCycleLabel(billingCycle, siteLanguage).toLowerCase()} (${(appliedCouponCode || couponCode).toUpperCase()}).`
            });

        setSuccessDetails({
          orderNumber: order.orderNumber,
          subscriptionId: data.subscriptionId,
          nextBillingDate: promoNextBilling,
          amount: 0,
          currencyLabel: currency === 'BRL' ? 'BRL' : 'USD',
          billingCycle,
          monthsPaid: promoMonths,
          paymentMethodUsed: ui.methodCoupon100
        });
        setUpgradeSuccess(true);
        trackConversionEvent('payment_completed', {
          plan: selectedPlan,
          cycle: billingCycle,
          value: 0,
          currency: currency === 'BRL' ? 'BRL' : 'USD',
          method: 'coupon_100'
        });
        showSuccess(ui.toastCouponTitle, ui.toastCouponDesc);
      } catch (err: any) {
        showError(ui.errCouponTitle, err?.message || ui.errCouponActivate);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // 1. CARD PAYMENT (External Secure Hosted Checkout / Payment Link only)
    if (paymentMethod === 'stripe' || paymentMethod === 'card') {
      setIsProcessing(true);
      try {
        const authHeaders = await ensurePaymentAuthHeaders(refreshUser);
        const res = await fetch('/api/stripe/create-checkout-session', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify({
            plan: selectedPlan,
            billingCycle,
            userId: user.id,
            userName: user.name || user.email,
            userEmail: user.email,
            couponCode: appliedCouponCode || undefined,
            currency: currency === 'BRL' ? 'BRL' : 'USD',
            originUrl: window.location.origin + window.location.pathname
          })
        });
        const contentType = res.headers.get('content-type') || '';
        const data = contentType.toLowerCase().includes('application/json')
          ? await res.json().catch(() => null)
          : null;
        if (!res.ok) {
          if (res.status === 503 && activeStripePaymentLinkHref && appliedDiscount === 0) {
            if (isInsideIframe) {
              setHostedCheckoutPending({
                sessionId: '',
                url: activeStripePaymentLinkHref,
                plan: selectedPlan,
                billingCycle,
                amount: currency === 'BRL' ? priceBRL : finalPriceUSD,
                currency: currency === 'BRL' ? 'BRL' : 'USD'
              });
              return;
            }
            window.location.href = activeStripePaymentLinkHref;
            return;
          }
          throw new Error(data?.error || ui.errCheckoutUrl);
        }

        if (data?.mode === 'coupon_100' && data?.sessionId) {
          await handleHostedReturnVerification(data.sessionId, selectedPlan, billingCycle);
          return;
        }

        if (data?.mode === 'payment_link' && data?.url) {
          const safeLinkUrl = getSafeExternalUrl(data.url);
          if (safeLinkUrl) {
            if (isInsideIframe) {
              setHostedCheckoutPending({
                sessionId: '',
                url: safeLinkUrl,
                plan: selectedPlan,
                billingCycle,
                amount: currency === 'BRL' ? priceBRL : finalPriceUSD,
                currency: currency === 'BRL' ? 'BRL' : 'USD'
              });
              return;
            }
            window.location.href = safeLinkUrl;
            return;
          }
        }

        const safeCheckoutUrl = getSafeExternalUrl(data?.url);
        if (safeCheckoutUrl) {
          if (isInsideIframe && data?.sessionId) {
            setHostedCheckoutPending({
              sessionId: data.sessionId,
              url: safeCheckoutUrl,
              plan: selectedPlan,
              billingCycle,
              amount: currency === 'BRL' ? priceBRL : finalPriceUSD,
              currency: currency === 'BRL' ? 'BRL' : 'USD'
            });
            return;
          }
          window.location.href = safeCheckoutUrl;
          return;
        }
        throw new Error(data?.error || ui.errCheckoutUrl);
      } catch (err: any) {
        setCardError(err?.message || ui.errCheckoutInit);
        showError(ui.errCheckoutTitle, err?.message || ui.errCheckoutInit);
      } finally {
        setIsProcessing(false);
      }
      return;
    }
  };

  const handleOpenBillingPortal = async () => {
    if (!user?.stripeCustomerId) {
      showError(ui.errPortalTitle, ui.errPortalNoCustomer);
      return;
    }
    try {
      const headers = await ensurePaymentAuthHeaders(refreshUser);
      const res = await fetch('/api/stripe/customer-portal', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          customerId: user.stripeCustomerId,
          returnUrl: window.location.href
        })
      });
      const data = await res.json();
      const safePortalUrl = getSafeExternalUrl(data.url);
      if (safePortalUrl) {
        setBillingPortalUrl(safePortalUrl);
        const anchor = document.createElement('a');
        anchor.href = safePortalUrl;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      } else {
        showError(ui.errPortalTitle, data?.error || ui.errPortalOpen);
      }
    } catch {
      showError(ui.errPortalTitle, ui.errPortalOpen);
    }
  };

  const safeCycleKey = normalizeBillingCycle(billingCycle);
  const cycleMeta = BILLING_CYCLE_META[safeCycleKey] || BILLING_CYCLE_META.monthly;
  const localizedCycle = billingDict.cycles[safeCycleKey] || cycleMeta;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200 overflow-x-hidden overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[94dvh] overflow-y-auto overflow-x-hidden animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-sm z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-xs shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {ui.headerTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ui.headerSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            aria-label={ui.closeAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View 1: Immediate Success (Card or 100% Coupon) */}
        {upgradeSuccess && successDetails ? (
          <div className="p-8 sm:p-12 text-center space-y-6 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto shadow-md ring-8 ring-emerald-50">
              <CheckCircle2 className="w-12 h-12" />
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                {ui.successTitle}
              </h3>
              <p className="text-xs font-mono font-bold text-slate-500">
                {ui.successInvoicePrefix}<span className="text-slate-900 font-bold">{successDetails.orderNumber}</span>
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 max-w-lg mx-auto text-left space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-600">{ui.successPlanLabel}</span>
                <span className="text-xs font-bold text-slate-900">
                  {selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? shortPlanNames.executiveFull : shortPlanNames.pro}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-600">{ui.successMethodLabel}</span>
                <span className="text-xs font-bold text-teal-700">
                  {successDetails.paymentMethodUsed || ui.methodCardAuto}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-600">{ui.successCycleLabel}</span>
                <span className="text-xs font-bold text-slate-900 uppercase">
                  {formatCycleLabel(successDetails.billingCycle, siteLanguage)} ·{' '}
                  {formatPaidMonthsText(
                    successDetails.monthsPaid,
                    siteLanguage,
                    successDetails.billingCycle
                  )}
                </span>
              </div>

              {successDetails.subscriptionId && (
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-600">{ui.successSubIdLabel}</span>
                  <span className="text-xs font-mono font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {successDetails.subscriptionId}
                  </span>
                </div>
              )}

              {successDetails.nextBillingDate && (
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-600">{ui.successNextBillingLabel}</span>
                  <span className="text-xs font-medium text-slate-700 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {new Date(successDetails.nextBillingDate).toLocaleDateString(intlLocale)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-bold text-slate-900">{ui.successAmountLabel}</span>
                <span className="text-sm font-black font-mono text-emerald-700">
                  {successDetails.currencyLabel === 'BRL'
                    ? `R$ ${Number(successDetails.amount).toFixed(2)} BRL`
                    : `$${successDetails.amount} ${successDetails.currencyLabel}`}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {ui.successBody}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] px-8 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>{ui.successStartBtn}</span>
              </button>

              {user?.stripeCustomerId && (
                <button
                  type="button"
                  onClick={handleOpenBillingPortal}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                  <span>{ui.successManageBtn}</span>
                </button>
              )}
            </div>
            {billingPortalUrl && getSafeExternalUrl(billingPortalUrl) && (
              <p className="text-xs text-slate-600">
                {ui.successPortalFallbackPrefix}
                <a
                  href={getSafeExternalUrl(billingPortalUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline"
                >
                  {ui.successPortalFallbackLink}
                </a>
                .
              </p>
            )}
          </div>
        ) : pixPendingDetails ? (
          /* View 2: Pix Pending Verification (Direct Personal Pix Transfer) */
          <div className="p-8 sm:p-12 text-center space-y-6 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-amber-100 text-amber-700 rounded-3xl flex items-center justify-center mx-auto shadow-md ring-8 ring-amber-50">
              <Clock className="w-11 h-11" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold uppercase tracking-wider">
                <Clock className="w-3.5 h-3.5" />
                <span>Status: Pendente · Aguardando Aprovação</span>
              </span>
              <h3 className="text-2xl font-black text-slate-900 pt-1">
                {ui.pixPendingTitle}
              </h3>
              <p className="text-xs font-mono font-bold text-slate-500">
                {ui.pixPendingOrderPrefix}<span className="text-slate-900">{pixPendingDetails.orderNumber}</span>
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 max-w-lg mx-auto text-left space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-600">E-mail para ativação:</span>
                <span className="font-mono font-bold text-slate-900 truncate max-w-[230px]">
                  {pixPendingDetails.accountEmail}
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-600">{ui.pixPendingPlanLabel}</span>
                <span className="font-bold text-slate-900">
                  {pixPendingDetails.plan === 'careerpilot' ? 'CareerPilot AI' : pixPendingDetails.plan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro} ·{' '}
                  {formatCycleLabel(pixPendingDetails.billingCycle, siteLanguage)} (
                  {formatPaidMonthsText(
                    pixPendingDetails.monthsPaid,
                    siteLanguage,
                    pixPendingDetails.billingCycle
                  )}
                  )
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-600">{ui.pixPendingAmountLabel}</span>
                <span className="font-black font-mono text-teal-700">
                  {pixPendingDetails.currencyLabel === 'BRL'
                    ? `R$ ${Number(pixPendingDetails.amount).toFixed(2)} BRL`
                    : `$${pixPendingDetails.amount} ${pixPendingDetails.currencyLabel}`}
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-600">{pixPendingDetails.destinationLabel}</span>
                <span className="font-mono font-semibold text-slate-800 truncate max-w-[230px]">
                  {pixPendingDetails.destinationValue}
                </span>
              </div>
              {pixPendingDetails.beneficiaryName && (
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="font-semibold text-slate-600">Titular / Beneficiário:</span>
                  <span className="font-bold text-slate-900 truncate max-w-[230px]">
                    {pixPendingDetails.beneficiaryName}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">{ui.pixPendingTxLabel}</span>
                <span className="font-mono font-bold text-slate-900">{pixPendingDetails.txId}</span>
              </div>
            </div>

            <div className="max-w-lg mx-auto p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
              <p className="font-bold">
                {pixPendingDetails.forwardedToSupport
                  ? 'Comprovativo também registado no Chat de Suporte para o Administrador baixar e conferir.'
                  : pixPendingDetails.activationHours || effectivePixActivationHours}
              </p>
              <p className="text-[11px] text-amber-800">
                Pagamentos por Pix, Multicaixa Express ou IBAN <strong>não ativam automaticamente</strong>. Assim que confirmarmos o depósito no extrato e clicarmos em <strong>Aprovar</strong>, o acesso será liberado para <strong>{pixPendingDetails.accountEmail}</strong>.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  handleOpenSupportForProof(
                    pixPendingDetails.paymentMethod,
                    pixPendingDetails.orderNumber
                  )
                }
                className="w-full sm:w-auto px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-amber-400" />
                <span>Abrir Chat do Suporte</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPixPendingDetails(null);
                  onClose();
                }}
                className="w-full sm:w-auto px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors"
              >
                {ui.pixCloseLaterBtn}
              </button>
            </div>
          </div>
        ) : (
          /* View 3: Plan Selection & Payment Checkout */
          <div className="p-5 sm:p-6 space-y-6">
            {pendingHostedReturn && !upgradeSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-950 shadow-xs">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2 font-black text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {isPt
                        ? 'Pagamento com cartão concluído — pronto para ativar'
                        : 'Card payment completed — ready to activate'}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-900 leading-snug">
                    {!(user?.id || auth.currentUser)
                      ? isPt
                        ? 'Entre ou crie uma conta com o mesmo e-mail usado no pagamento com cartão para desbloquear o seu plano imediatamente.'
                        : 'Sign in or create an account with the same email used at checkout to unlock your plan immediately.'
                      : hostedReturnError ||
                        (isPt
                          ? 'Clique para confirmar e liberar os recursos do seu plano na conta.'
                          : 'Confirm to verify your Stripe session and unlock full plan access immediately.')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!(user?.id || auth.currentUser) && onRequireAuth ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onRequireAuth(
                            isPt
                              ? 'Entre com o e-mail usado no pagamento com cartão para ativar o plano.'
                              : 'Sign in with the email used during checkout to activate your plan.',
                            'login',
                            { plan: pendingHostedReturn.plan, cycle: pendingHostedReturn.cycle }
                          )
                        }
                        className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-colors"
                      >
                        {isPt ? 'Entrar e Ativar' : 'Sign In & Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRequireAuth(
                            isPt
                              ? 'Crie sua conta com o e-mail usado no pagamento com cartão para ativar o plano.'
                              : 'Create an account with your checkout email to activate your plan.',
                            'register',
                            { plan: pendingHostedReturn.plan, cycle: pendingHostedReturn.cycle }
                          )
                        }
                        className="px-3 py-2 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-bold text-xs rounded-xl transition-colors"
                      >
                        {ui.guestCreateBtn}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        void handleHostedReturnVerification(
                          pendingHostedReturn.sessionId,
                          pendingHostedReturn.plan,
                          pendingHostedReturn.cycle
                        )
                      }
                      className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                      <span>{isPt ? 'Verificar e Ativar Plano' : 'Verify & Activate Plan'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {promptMessage && !upgradeSuccess && (
              <div className="p-4 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3.5 text-amber-950 shadow-xs animate-in fade-in duration-200">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 mt-0.5 shadow-xs font-black">
                  <Lock className="w-5 h-5 text-slate-950" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-950">
                      {ui.promptBadgeTitle}
                    </h4>
                    <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-md border border-amber-500/40 uppercase tracking-wide">
                      {ui.promptBadgeTag}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed font-medium">{promptMessage}</p>
                </div>
              </div>
            )}

            {/* Currency and 4-Cycle Billing Bar */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-3 border-b border-slate-100 pb-5">
              {/* Currency Selector */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 mr-1">{ui.currencyLabel}</span>
                <div className="flex flex-wrap items-center justify-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {Object.values(CURRENCIES).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setCurrency(c.code)}
                      className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors flex items-center gap-1 ${
                        currency === c.code
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{c.flag}</span>
                      <span>{c.code}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Recurring Billing Cycles */}
              <div className="p-1 bg-slate-100 rounded-xl flex flex-wrap items-center justify-center gap-1 text-xs font-semibold">
                {BILLING_CYCLES.map((cycleKey) => {
                  const meta = BILLING_CYCLE_META[cycleKey];
                  const locCycle = billingDict.cycles[cycleKey] || meta;
                  const badgeText = locCycle.badgeText ?? meta.badgeText;
                  const active = billingCycle === cycleKey;
                  return (
                    <button
                      key={cycleKey}
                      type="button"
                      onClick={() => setBillingCycle(cycleKey)}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{locCycle.label}</span>
                      {badgeText && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md font-bold tabular-nums">
                          {badgeText}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {mergedPlans.map((plan) => {
                const isCurrent = user?.plan === plan.id;
                const isSelected = selectedPlan === plan.id;

                const cycleUsd = getCyclePriceUSD(plan, billingCycle);
                const monthlyBaseUsd = getCyclePriceUSD(plan, 'monthly');
                const displayPrice = formatPrice(cycleUsd);
                const periodSuffix = `${ui.periodSlash}${localizedCycle.shortUnit}`;
                const monthlyEquivalent = getMonthlyEquivalentUSD(plan, billingCycle);
                const convCopy = CONVERSION_COPY[siteLanguage] || CONVERSION_COPY.en;
                const perDayUsd = getPerDayPriceUSD(cycleUsd, cycleMeta.durationDays);
                const savingsUsd = getCycleSavingsUSD(monthlyBaseUsd, cycleUsd, cycleMeta.months);

                return (
                  <div
                    key={plan.id}
                    onClick={() => handleSelectPlan(plan.id)}
                    className={`rounded-2xl p-5 sm:p-6 border cursor-pointer transition-all flex flex-col justify-between relative ${
                      isSelected
                        ? 'border-slate-900 ring-2 ring-slate-900/15 shadow-lg bg-white'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    {plan.isPopular && (
                      <div className="absolute -top-3 left-4 bg-slate-900 text-amber-400 text-[10px] font-bold px-2.5 py-0.5 rounded-md uppercase tracking-wider shadow-sm border border-slate-800">
                        {ui.popularBadge} · {convCopy.recommendedProTag}
                      </div>
                    )}

                    <div className="space-y-3">
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900">{plan.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{plan.tagline}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-0.5">
                        <div className="text-2xl font-black font-mono tabular-nums text-slate-900">
                          <span translate="no">{displayPrice}</span>
                          <span className="text-xs font-normal text-slate-500">{periodSuffix}</span>
                        </div>
                        <p className="text-xs font-semibold text-blue-700 tabular-nums">
                          {convCopy.perDayPrefix}
                          <span translate="no">{formatPrice(perDayUsd)}</span>
                          {convCopy.perDaySuffix}
                        </p>
                        <span translate="no" className="text-[11px] text-slate-500 font-mono tabular-nums block">
                          {currency === 'BRL'
                            ? `${ui.equivUsdPrefix}${cycleUsd} USD`
                            : currency === 'USD'
                            ? `${ui.equivBrlPrefix}${(cycleUsd * 5.4).toFixed(2)} BRL`
                            : `${ui.equivUsdPrefix}${cycleUsd} USD · ${(cycleUsd * 5.4).toFixed(2)} BRL`}
                        </span>
                        {monthlyEquivalent && (
                          <span className="text-[11px] text-emerald-700 font-medium block tabular-nums">
                            <span>{ui.monthlyEquivPrefix}</span>
                            <span translate="no">{formatPrice(monthlyEquivalent)}</span>
                            <span>{ui.monthlyEquivUnit}</span>
                            {savingsUsd > 0 && (
                              <span className="font-bold">
                                {' · '}
                                {convCopy.savePrefix}
                                <span translate="no">{formatPrice(savingsUsd)}</span>
                                {convCopy.saveVsMonthly}
                              </span>
                            )}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 block">
                          <span>{ui.accessDaysPrefix}</span>
                          <span>{formatPaidMonthsText(cycleMeta.months, siteLanguage, billingCycle)}</span>
                        </span>
                      </div>

                      <ul className="space-y-2 pt-2 text-xs text-slate-700">
                        {plan.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="text-[11.5px] leading-tight">{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectPlan(plan.id);
                        }}
                        className={`w-full min-h-[42px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                          isCurrent
                            ? 'bg-slate-100 text-slate-500 cursor-default'
                            : isSelected && plan.id !== 'free'
                            ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span key={isCurrent ? 'current' : isSelected ? 'selected' : 'default'}>
                          {isCurrent ? ui.currentPlanBtn : isSelected ? ui.selectedPlanBtn : plan.ctaText}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Checkout & Payment Options */}
            {selectedPlan !== 'free' && (
              <div className="bg-slate-50/80 border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5">
                {/* Summary & Price Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-slate-800" />
                      <span>{ui.summaryTitle}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {ui.summarySub}
                    </p>
                  </div>

                  <div className="text-right">
                    {appliedDiscount > 0 && (
                      <span translate="no" className="text-xs text-slate-400 line-through mr-2 font-mono">
                        {formatPrice(basePriceUSD)}
                      </span>
                    )}
                    <span
                      key={paymentMethod === 'pix' ? 'sum-pix' : 'sum-main'}
                      translate="no"
                      className="text-2xl font-black text-slate-900 font-mono tabular-nums"
                    >
                      {paymentMethod === 'pix' ? `R$ ${priceBRL.toFixed(2)}` : formatPrice(finalPriceUSD)}
                    </span>
                    <span
                      key={paymentMethod === 'pix' ? 'eq-pix' : 'eq-main'}
                      className="text-[11px] text-slate-500 block font-medium"
                    >
                      {paymentMethod === 'pix'
                        ? `${ui.pixEquivPrefix}${finalPriceUSD}${ui.pixEquivPlanPrefix}${localizedCycle.label} · ${formatPaidMonthsText(cycleMeta.months, siteLanguage, billingCycle)})`
                        : `${ui.cardEquivPrefix}${priceBRL.toFixed(2)}${ui.cardEquivCyclePrefix}${localizedCycle.label} (${formatPaidMonthsText(cycleMeta.months, siteLanguage, billingCycle)})`}
                    </span>
                  </div>
                </div>

                {/* Value Anchor & Zero-Risk Guarantee Strip */}
                {(() => {
                  const convCopy = CONVERSION_COPY[siteLanguage] || CONVERSION_COPY.en;
                  const showLocalNote =
                    paymentMethod !== 'pix' && currency !== 'USD' && currency !== 'BRL';
                  return (
                    <div className="space-y-2 border-b border-slate-200 pb-4">
                      {showLocalNote && (
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {convCopy.checkoutCurrencyNote('USD', `$${finalPriceUSD} USD`)}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{convCopy.trustFooterLine}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        <span className="font-semibold text-slate-700">{convCopy.valueAnchorLabel}: </span>
                        {convCopy.valueAnchorText}
                      </p>
                    </div>
                  );
                })()}

                {!user?.id && onRequireAuth && (
                  <div className="p-3.5 bg-slate-900 text-white rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold text-amber-400">{ui.guestTitle}</p>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {ui.guestDesc}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onRequireAuth(
                            `${ui.reqAuthGuestCreatePrefix}${selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro}.`,
                            'register',
                            { plan: selectedPlan, cycle: billingCycle }
                          )
                        }
                        className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl transition-colors whitespace-nowrap"
                      >
                        {ui.guestCreateBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRequireAuth(
                            ui.reqAuthGuestLogin,
                            'login',
                            { plan: selectedPlan, cycle: billingCycle }
                          )
                        }
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs rounded-xl transition-colors whitespace-nowrap"
                      >
                        {ui.guestLoginBtn}
                      </button>
                    </div>
                  </div>
                )}

                {/* Coupon Code Input + Active Public Promo Vouchers */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    <span>{ui.couponLabel}</span>
                  </label>
                  <div className="flex gap-2 max-w-md">
                    <input
                      type="text"
                      placeholder={ui.couponPlaceholder}
                      value={couponCode}
                      onChange={(e) => {
                        const next = e.target.value.toUpperCase();
                        setCouponCode(next);
                        if (appliedCouponCode && next.trim() !== appliedCouponCode) {
                          setAppliedCouponCode('');
                          setAppliedDiscount(0);
                          setCouponSuccess(null);
                          setCouponError(null);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleApplyCoupon();
                        }
                      }}
                      className="flex-1 min-h-[40px] px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-200 rounded-xl uppercase focus:outline-hidden focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={isCheckingCoupon || !couponCode.trim()}
                      className="min-h-[40px] px-4 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors whitespace-nowrap"
                    >
                      {isCheckingCoupon ? ui.couponChecking : ui.couponApplyBtn}
                    </button>
                    {appliedDiscount > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCoupon}
                        className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                      >
                        {ui.couponRemoveBtn}
                      </button>
                    )}
                  </div>
                  {publicCoupons.length > 0 && appliedDiscount === 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                      <span className="text-slate-500 font-medium">{ui.couponActivePromos}</span>
                      {publicCoupons.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          disabled={isCheckingCoupon}
                          onClick={() => void applyCouponByCode(c.code)}
                          className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-mono font-bold transition-colors"
                        >
                          {c.code} (-{c.discountPercent}%)
                        </button>
                      ))}
                    </div>
                  )}
                  {couponSuccess && <p className="text-[11px] font-semibold text-emerald-600">{couponSuccess}</p>}
                  {couponError && <p className="text-[11px] font-semibold text-rose-600">{couponError}</p>}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-700 block">
                    {ui.paymentMethodLabel}
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Card (Stripe Link — Only Automatic Activation) */}
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('stripe');
                        setPixError(null);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                        paymentMethod === 'stripe' || paymentMethod === 'card'
                          ? 'border-slate-900 bg-white ring-2 ring-slate-900/15 shadow-md'
                          : 'border-slate-200 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <CreditCard className="w-4 h-4 text-slate-800" />
                        <span className="text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-mono">
                          {isPt ? 'Ativação Automática' : 'Instant Activation'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">{ui.cardOptionTitle}</div>
                      <div className="text-[10px] text-slate-500">
                        {isPt ? 'Cartão & Checkout Seguro na hora' : 'Stripe Card & Instant Checkout'}
                      </div>
                    </button>

                    {/* Multicaixa Express / IBAN */}
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('multicaixa');
                        setPixError(null);
                        setCardError(null);
                        if (!pixReceiptFile && pixRefCode.startsWith('CV')) {
                          setPixRefCode(generatePixRefCode('MCX'));
                        }
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                        paymentMethod === 'multicaixa' || paymentMethod === 'transfer'
                          ? 'border-amber-600 bg-white ring-2 ring-amber-500/30 shadow-md'
                          : 'border-slate-200 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <Landmark className="w-4 h-4 text-amber-700" />
                        <span className="text-[9px] font-bold uppercase bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-mono">
                          {isPt ? 'Comprovativo Suporte' : 'Manual Receipt'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">Multicaixa Express / IBAN</div>
                      <div className="text-[10px] text-amber-800 font-semibold">
                        IBAN · Agostinho do Rosario
                      </div>
                    </button>

                    {/* Pix */}
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('pix');
                        setPixError(null);
                        setCardError(null);
                        if (!pixReceiptFile && pixRefCode.startsWith('MCX')) {
                          setPixRefCode(generatePixRefCode('CV'));
                        }
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                        paymentMethod === 'pix'
                          ? 'border-teal-600 bg-white ring-2 ring-teal-600/30 shadow-md'
                          : 'border-slate-200 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <QrCode className="w-4 h-4 text-teal-600" />
                        <span className="text-[9px] font-bold uppercase bg-teal-50 text-teal-700 px-1.5 py-0.5 rounded font-mono">
                          {isPt ? 'Comprovativo Suporte' : 'Manual Receipt'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">{ui.pixOptionTitle}</div>
                      <div className="text-[10px] text-teal-700 font-semibold">
                        {isPt ? 'Enviar comprovativo no Suporte' : 'Upload transfer receipt'}
                      </div>
                    </button>
                  </div>

                  {/* 1. CARD PAYMENT CONTAINER (Tokenized Card Element OR Hosted Checkout / Payment Links) */}
                  {(paymentMethod === 'stripe' || paymentMethod === 'card') && (
                    <div key="panel-card" className="mt-3 p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <Lock className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-bold text-slate-900">
                            {ui.cardSecurityTitle}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                          {isPt ? 'Ativação Automática Segura' : 'Stripe Secure Instant Activation'}
                        </span>
                      </div>

                      {appliedDiscount >= 100 ? (
                        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2.5">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span>
                            {ui.coupon100Notice}
                          </span>
                        </div>
                      ) : hostedCheckoutPending ? (
                        <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 text-center space-y-3">
                          <ExternalLink className="w-7 h-7 text-emerald-700 mx-auto" />
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-slate-900">
                              {isPt ? 'Checkout Seguro Pronto' : 'Stripe Secure Checkout Ready'}
                            </h4>
                            <p className="text-[11px] text-slate-600 max-w-md mx-auto">
                              {isPt
                                ? 'Clique abaixo para concluir o pagamento em uma nova aba protegida. Assim que confirmar, o seu plano será ativado automaticamente.'
                                : 'Click below to complete your card payment in a protected Stripe tab. Your plan activates automatically upon confirmation.'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <a
                              href={hostedCheckoutPending.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors"
                            >
                              <span>
                                {isPt ? 'Abrir Pagamento Seguro com Cartão' : 'Open Secure Stripe Card Checkout'}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            {hostedCheckoutPending.sessionId && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleHostedReturnVerification(
                                    hostedCheckoutPending.sessionId,
                                    hostedCheckoutPending.plan,
                                    hostedCheckoutPending.billingCycle
                                  )
                                }
                                disabled={isCheckingHostedStatus || isProcessing}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors disabled:opacity-50"
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${
                                    isCheckingHostedStatus || isProcessing ? 'animate-spin' : ''
                                  }`}
                                />
                                <span>{isPt ? 'Verificar pagamento agora' : 'Verify payment now'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2.5">
                            <CreditCard className="w-8 h-8 text-slate-700 mx-auto" />
                            <div>
                              <h4 className="text-xs font-bold text-slate-900">
                                {ui.hostedRedirectTitle}
                              </h4>
                              <p className="text-[11px] text-slate-600 max-w-md mx-auto mt-1">
                                {ui.hostedRedirectDesc}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-[10px] font-semibold text-slate-600">
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                                {isPt ? 'Cartão Crédito/Débito' : 'Credit / Debit Card'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">Apple Pay / Google Pay</span>
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                                {isPt ? 'Pagamento Express' : 'Stripe Link Express'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                                {isPt ? 'PCI-DSS Certificado' : 'PCI-DSS Level 1'}
                              </span>
                            </div>
                            {gatewayConfig && !gatewayConfig.checkoutReady && !activeStripePaymentLinkHref && (
                              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 max-w-md mx-auto">
                                {isPt
                                  ? 'O gateway de cartão aguarda configuração de produção. Enquanto isso, pode concluir via Pix ou Multicaixa Express / IBAN.'
                                  : 'Card gateway is awaiting production configuration. Meanwhile, you may pay via Pix or Multicaixa Express / IBAN.'}
                              </p>
                            )}
                          </div>

                          {activeStripePaymentLinkHref && appliedDiscount === 0 && (
                            <div className="p-3.5 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2.5">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                  <span className="text-[11px] font-bold text-indigo-950 block">
                                    Atalho: Link Direto de Pagamento
                                  </span>
                                  <span className="text-[10.5px] text-indigo-900/80 block">
                                    Link compartilhável seguro — pague na página externa protegida.
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <a
                                    href={activeStripePaymentLinkHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors"
                                  >
                                    <span>Abrir Link de Pagamento</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setShowPaymentLinkQr((prev) => !prev)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-900 text-[11px] font-semibold transition-colors"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    <span>{showPaymentLinkQr ? 'Ocultar QR' : 'QR Code'}</span>
                                  </button>
                                </div>
                              </div>

                              {showPaymentLinkQr && paymentLinkQrDataUrl && (
                                <div className="pt-2 border-t border-indigo-200/70 flex flex-col sm:flex-row items-center gap-3">
                                  <img
                                    src={paymentLinkQrDataUrl}
                                    alt="QR Code Link de Pagamento"
                                    className="w-28 h-28 rounded-lg border border-indigo-200 bg-white p-1"
                                  />
                                  <p className="text-[11px] text-indigo-900 leading-relaxed text-center sm:text-left">
                                    Aponte a câmara do seu telemóvel para abrir a página segura de pagamento.
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. MULTICAIXA EXPRESS / TRANSFERÊNCIA IBAN CONTAINER */}
                  {(paymentMethod === 'multicaixa' || paymentMethod === 'transfer') && (
                    <div
                      key="panel-multicaixa"
                      onPaste={handlePastePixReceipt}
                      className="mt-3 p-4 sm:p-5 bg-white border border-amber-200 rounded-2xl shadow-xs space-y-4 animate-in fade-in duration-200"
                    >
                      {(() => {
                        const priceAOA = Math.round(finalPriceUSD * 920);
                        return (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-100 pb-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shadow-2xs shrink-0">
                                <Landmark className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-900">
                                    1. Transferência por Multicaixa Express ou IBAN
                                  </span>
                                  <span className="text-[9px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-mono uppercase">
                                    Ativação Manual
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-500 block">
                                  Faça a transferência para o IBAN abaixo e envie o comprovativo (PDF ou foto com menos de 2 MB) no Suporte.
                                </span>
                              </div>
                            </div>

                            <div className="bg-amber-50/80 px-3 py-1.5 rounded-xl border border-amber-200 text-left sm:text-right self-start sm:self-auto shrink-0">
                              <span className="text-[10px] text-amber-800 font-bold block uppercase tracking-wider">
                                Valor a Pagar
                              </span>
                              <span className="text-sm font-black text-slate-950 font-mono tabular-nums">
                                Kz {priceAOA.toLocaleString('pt-AO')}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Official IBAN & Beneficiary Box (Without Reference) */}
                      <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                              IBAN Oficial para Transferência / Multicaixa Express
                            </span>
                            <p className="text-base sm:text-lg font-black font-mono tracking-wide text-white select-all mt-0.5">
                              {effectiveIban}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyIban}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                              copiedIban
                                ? 'bg-emerald-500 text-white'
                                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                            }`}
                          >
                            {copiedIban ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedIban ? 'IBAN Copiado!' : 'Copiar IBAN'}</span>
                          </button>
                        </div>

                        <div className="pt-2.5 border-t border-slate-800 text-xs">
                          <span className="text-[10px] text-slate-400 uppercase block">Titular / Beneficiário</span>
                          <strong className="text-sm text-white">{effectiveIbanBeneficiary}</strong>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
                        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          <strong>Importante:</strong> Apenas o pagamento com <strong>Cartão de Crédito/Débito</strong> ativa automaticamente. No Multicaixa Express / IBAN, envie o comprovativo no Suporte (PDF ou foto com menos de 2 MB) para conferência e ativação pelo Administrador. Tempo de ativação varia de 24 a 48h úteis (segunda a sexta).
                        </span>
                      </div>

                      {/* Proof Submission Form + Direct Support Button */}
                      <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-2xl space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <FileCheck2 className="w-4 h-4 text-amber-700" />
                            <span>2. Enviar Comprovativo no Suporte (PDF ou foto &lt; 2 MB)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenSupportForProof('multicaixa')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-amber-400" />
                            <span>Abrir Chat do Suporte</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-0.5">
                            <label className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-500" />
                              <span>E-mail da conta (fixo)</span>
                            </label>
                            <input
                              type="email"
                              readOnly
                              value={pixAccountEmail || user?.email || ''}
                              className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-not-allowed"
                            />
                          </div>

                          <div className="space-y-0.5">
                            <label className="text-[10.5px] font-bold text-slate-700">
                              Plano escolhido (fixo)
                            </label>
                            <div className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 flex items-center justify-between">
                              <span>{selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro}</span>
                              <span className="font-semibold text-slate-600">({formatCycleLabel(billingCycle, siteLanguage)})</span>
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <label className="text-[10.5px] font-bold text-slate-700">
                              Nome do titular que transferiu *
                            </label>
                            <input
                              type="text"
                              value={pixSenderName}
                              onChange={(e) => {
                                setPixSenderName(e.target.value);
                                setPixError(null);
                              }}
                              placeholder="Nome completo"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
                            />
                          </div>

                          <div className="space-y-0.5">
                            <label className="text-[10.5px] font-bold text-slate-700">
                              N.º de transação / Hora <span className="font-normal text-slate-400">(opcional)</span>
                            </label>
                            <input
                              type="text"
                              value={pixTxId}
                              onChange={(e) => {
                                setPixTxId(e.target.value);
                                setPixError(null);
                              }}
                              placeholder="Ex: Ref. Multicaixa ou hora"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-amber-500 bg-white hover:bg-amber-50/40 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                            {isCompressingProof ? (
                              <>
                                <RefreshCw className="w-4 h-4 text-amber-700 shrink-0 animate-spin" />
                                <span>A comprimir comprovativo...</span>
                              </>
                            ) : pixReceiptFile ? (
                              <>
                                <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="truncate max-w-[240px] text-emerald-800">
                                  {pixReceiptFile.name}
                                </span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4 text-amber-700 shrink-0" />
                                <span>Anexar comprovativo (PDF ou Foto &lt; 2 MB) *</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
                              onChange={handleSelectPixReceiptFile}
                              disabled={isCompressingProof}
                              className="hidden"
                            />
                          </label>

                          {pixReceiptFile && !isCompressingProof && (
                            <button
                              type="button"
                              onClick={() => {
                                setPixReceiptFile(null);
                                setPixError(null);
                              }}
                              className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold"
                            >
                              Remover anexo
                            </button>
                          )}
                        </div>

                        {pixReceiptFile && (
                          <div className="flex items-center gap-2.5 pt-1">
                            {pixReceiptFile.mimeType.startsWith('image/') && (
                              <img
                                src={pixReceiptFile.base64Data}
                                alt="Pré-visualização do comprovativo"
                                className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white"
                              />
                            )}
                            <span className="text-[11px] text-emerald-700 font-semibold">
                              Comprovativo pronto! Ao enviar, será registado no pedido pendente e encaminhado ao Suporte para o Admin baixar e aprovar.
                            </span>
                          </div>
                        )}
                      </div>

                      {pixError && (
                        <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{pixError}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. PIX PAYMENT CONTAINER (Display Valor + Chave Pix + QR Code Estático + Proof Form + Support Chat) */}
                  {paymentMethod === 'pix' && (
                    <div
                      key="panel-pix"
                      onPaste={handlePastePixReceipt}
                      className="mt-3 p-4 sm:p-5 bg-white border border-teal-200 rounded-2xl shadow-xs space-y-4 animate-in fade-in duration-200"
                    >
                      {/* Step 1 Header: Exact Value + ID + Key Type */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-teal-100 pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600 shadow-2xs shrink-0">
                            <QrCode className="w-5 h-5 text-teal-600" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900">1. Dados do Pix para Pagamento</span>
                              <span className="text-[9px] font-bold bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded font-mono uppercase">
                                {pixKeyTypeLabel}
                              </span>
                              <span
                                translate="no"
                                className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200"
                                title="Código incluído para identificar o seu pagamento no extrato"
                              >
                                ID: {pixRefCode}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 block">
                              Escaneie o QR Code ou copie a Chave Pix. Depois anexe o comprovativo (PDF ou foto &lt; 2 MB) ou envie no Suporte.
                            </span>
                          </div>
                        </div>

                        <div className="bg-teal-50/80 px-3 py-1.5 rounded-xl border border-teal-200 text-left sm:text-right self-start sm:self-auto shrink-0">
                          <span className="text-[10px] text-teal-700 font-bold block uppercase tracking-wider">
                            Valor Exato a Pagar
                          </span>
                          <span translate="no" className="text-sm font-black text-teal-950 font-mono tabular-nums">
                            <span>R$ {priceBRL.toFixed(2)} BRL </span>
                            <span className="text-[10px] text-slate-500 font-normal">(${finalPriceUSD} USD)</span>
                          </span>
                        </div>
                      </div>

                      {!effectivePixKey && !effectivePixStaticQrImage ? (
                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                          <div className="font-bold flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Pagamento via Pix temporariamente indisponível</span>
                          </div>
                          <p className="text-[11px] text-amber-800">
                            Nenhuma chave Pix oficial está configurada no painel administrativo no momento. Selecione <strong>Cartão</strong>, <strong>Multicaixa Express / IBAN</strong> ou fale com o Suporte.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleOpenSupportForProof('pix')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-amber-400" />
                            <span>Abrir Chat do Suporte</span>
                          </button>
                        </div>
                      ) : (
                      <div className="space-y-4">
                        {/* Visible Activation Window & Anti-Fraud Identification Tip */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                          <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-950 flex items-start gap-2">
                            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block text-amber-950">Ativação manual via Suporte</strong>
                              <span className="text-amber-900 leading-snug block">
                                Pix não ativa automaticamente (apenas Cartão). {effectivePixActivationHours}
                              </span>
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-teal-50/60 border border-teal-200 text-teal-950 flex items-start gap-2">
                            <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block text-teal-950">Identifique seu pagamento no Pix</strong>
                              <span className="text-teal-900 leading-snug block">
                                Coloque seu <strong>e-mail</strong> ou o código <strong className="font-mono">{pixRefCode}</strong> na descrição do Pix para agilizar a conferência no extrato.
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Unified Pix Details: QR Code (left) + Chave Pix with Copiar Chave & Copia e Cola (right) */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                          {/* QR Code Static Box */}
                          <div className="md:col-span-5 flex flex-col items-center justify-center bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                              {effectivePixStaticQrImage ? 'QR Code Estático do Banco' : 'QR Code Pix'}
                            </span>
                            <div className="p-2 bg-white rounded-xl shadow-xs border border-slate-200">
                              {effectivePixStaticQrImage ? (
                                <img
                                  src={effectivePixStaticQrImage}
                                  alt="QR Code Pix Estático"
                                  className="w-40 h-40 object-contain rounded-lg"
                                />
                              ) : pixQrDataUrl ? (
                                <img
                                  src={pixQrDataUrl}
                                  alt="QR Code Pix"
                                  className="w-40 h-40 object-contain rounded-lg"
                                />
                              ) : (
                                <div className="w-40 h-40 flex items-center justify-center text-xs text-slate-400">
                                  {ui.pixQrLoading}
                                </div>
                              )}
                            </div>
                            <span className="text-[10.5px] font-bold text-slate-800 flex items-center gap-1 mt-2 text-center">
                              <Smartphone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                              <span>{ui.pixScanHint}</span>
                            </span>
                            <span className="text-[10px] text-slate-500 mt-0.5 text-center">
                              {effectivePixBeneficiary} · <strong className="text-teal-800">R$ {priceBRL.toFixed(2)}</strong>
                            </span>
                          </div>

                          {/* Chave Pix + Copiar Chave + Pix Copia e Cola */}
                          <div className="md:col-span-7 flex flex-col justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                            {/* Chave Pix Direta + Botão Copiar Chave */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                                  <KeyRound className="w-3.5 h-3.5 text-teal-600" />
                                  <span>Chave Pix ({pixKeyTypeLabel})</span>
                                </span>
                                <span className="text-[10px] text-teal-700 font-bold uppercase tracking-wider">
                                  {ui.pixOfficialAccount}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 truncate select-all">
                                  {effectivePixKey}
                                </div>
                                <button
                                  type="button"
                                  onClick={handleCopyPixKey}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                                    copiedPixKey
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-teal-600 hover:bg-teal-700 text-white'
                                  }`}
                                >
                                  {copiedPixKey ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>{ui.pixKeyCopied}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Copiar Chave</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Pix Copia e Cola */}
                            <div className="space-y-1.5 pt-2 border-t border-slate-200">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-700">Ou use o Pix Copia e Cola:</span>
                                <button
                                  type="button"
                                  onClick={() => setShowRawPixCode((prev) => !prev)}
                                  className="text-teal-700 hover:text-teal-900 font-semibold underline text-[10.5px]"
                                >
                                  {showRawPixCode ? 'Ocultar código' : 'Ver código completo'}
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={handleCopyPixPayload}
                                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs ${
                                  copiedPixPayload
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white hover:bg-teal-50 text-teal-900 border border-teal-300'
                                }`}
                              >
                                {copiedPixPayload ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-white" />
                                    <span>Pix Copia e Cola copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-teal-600" />
                                    <span>Copiar Pix Copia e Cola (R$ {priceBRL.toFixed(2)})</span>
                                  </>
                                )}
                              </button>
                              {showRawPixCode && (
                                <input
                                  type="text"
                                  readOnly
                                  value={pixBRCode}
                                  onClick={handleCopyPixPayload}
                                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-[10.5px] font-mono text-slate-600 truncate cursor-pointer"
                                />
                              )}
                            </div>

                            {/* ID Ref Copy Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                              <span>
                                Código para descrição: <strong className="font-mono text-slate-900">{pixRefCode}</strong>
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyPixRef}
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[10.5px] font-mono font-bold text-teal-800"
                              >
                                {copiedPixRef ? 'ID Copiado!' : `Copiar ID: ${pixRefCode}`}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Step 2: Proof Submission Form + Support Chat */}
                        <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-2xl space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <FileCheck2 className="w-4 h-4 text-teal-600" />
                              <span>2. Enviar Comprovativo (PDF ou Foto &lt; 2 MB)</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenSupportForProof('pix')}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-amber-400" />
                                <span>Enviar no Suporte</span>
                              </button>
                              {effectivePixWhatsAppUrl && (
                                <a
                                  href={effectivePixWhatsAppUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-0.5">
                              <label className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                                <Mail className="w-3 h-3 text-slate-500" />
                                <span>E-mail da conta (fixo)</span>
                              </label>
                              <input
                                type="email"
                                readOnly
                                value={pixAccountEmail || user?.email || ''}
                                className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-not-allowed"
                              />
                            </div>

                            <div className="space-y-0.5">
                              <label className="text-[10.5px] font-bold text-slate-700">
                                Plano escolhido (fixo)
                              </label>
                              <div className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 flex items-center justify-between">
                                <span>{selectedPlan === 'careerpilot' ? 'CareerPilot AI' : selectedPlan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro}</span>
                                <span className="font-semibold text-slate-600">({formatCycleLabel(billingCycle, siteLanguage)})</span>
                              </div>
                            </div>

                            <div className="space-y-0.5">
                              <label className="text-[10.5px] font-bold text-slate-700">
                                {ui.pixSenderLabel}
                              </label>
                              <input
                                type="text"
                                value={pixSenderName}
                                onChange={(e) => {
                                  setPixSenderName(e.target.value);
                                  setPixError(null);
                                }}
                                placeholder={ui.pixSenderPlaceholder}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
                              />
                            </div>

                            <div className="space-y-0.5">
                              <label className="text-[10.5px] font-bold text-slate-700">
                                Hora ou Cód. do comprovante <span className="font-normal text-slate-400">(opcional)</span>
                              </label>
                              <input
                                type="text"
                                value={pixTxId}
                                onChange={(e) => {
                                  setPixTxId(e.target.value);
                                  setPixError(null);
                                }}
                                placeholder="Ex: 14:32 ou E12345..."
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-teal-400 bg-white hover:bg-teal-50/40 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                              {isCompressingProof ? (
                                <>
                                  <RefreshCw className="w-4 h-4 text-teal-600 shrink-0 animate-spin" />
                                  <span>A comprimir comprovativo...</span>
                                </>
                              ) : pixReceiptFile ? (
                                <>
                                  <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span className="truncate max-w-[230px] text-emerald-800">
                                    {pixReceiptFile.name}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4 text-teal-600 shrink-0" />
                                  <span>Anexar comprovativo (PDF ou Foto &lt; 2 MB) *</span>
                                </>
                              )}
                              <input
                                type="file"
                                accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
                                onChange={handleSelectPixReceiptFile}
                                disabled={isCompressingProof}
                                className="hidden"
                              />
                            </label>

                            {pixReceiptFile && !isCompressingProof && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPixReceiptFile(null);
                                  setPixError(null);
                                }}
                                className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold"
                              >
                                Remover anexo
                              </button>
                            )}
                          </div>

                          {pixReceiptFile && (
                            <div className="flex items-center gap-2.5 pt-1">
                              {pixReceiptFile.mimeType.startsWith('image/') && (
                                <img
                                  src={pixReceiptFile.base64Data}
                                  alt="Pré-visualização do comprovante"
                                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white"
                                />
                              )}
                              <span className="text-[11px] text-emerald-700 font-semibold">
                                Comprovativo anexado! Ao enviar, seu pedido fica Pendente e o comprovativo segue para o Suporte para aprovação do Admin.
                              </span>
                            </div>
                          )}
                        </div>

                        {pixError && (
                          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{pixError}</span>
                          </div>
                        )}
                      </div>
                      )}
                    </div>
                  )}
                </div>

                {cardError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{cardError}</span>
                  </div>
                )}

                {/* Final Action Button */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span key={paymentMethod === 'pix' || paymentMethod === 'multicaixa' || paymentMethod === 'transfer' ? 'note-manual' : 'note-card'}>
                      {paymentMethod === 'pix' || paymentMethod === 'multicaixa' || paymentMethod === 'transfer'
                        ? 'O plano fica Pendente e só é ativado após conferência do comprovativo pelo Administrador. Apenas Cartão ativa automaticamente.'
                        : ui.footerCardNote}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (
                        (paymentMethod === 'stripe' || paymentMethod === 'card') &&
                        hostedCheckoutPending
                      ) {
                        if (hostedCheckoutPending.sessionId) {
                          void handleHostedReturnVerification(
                            hostedCheckoutPending.sessionId,
                            hostedCheckoutPending.plan,
                            hostedCheckoutPending.billingCycle
                          );
                        } else if (hostedCheckoutPending.url) {
                          window.open(hostedCheckoutPending.url, '_blank', 'noopener,noreferrer');
                        }
                        return;
                      }
                      void handleProcessSubscription();
                    }}
                    disabled={
                      isProcessing ||
                      isCompressingProof ||
                      isCheckingHostedStatus ||
                      (paymentMethod === 'pix' && !effectivePixKey && !effectivePixStaticQrImage)
                    }
                    className={`w-full sm:w-auto min-h-[44px] px-7 py-3 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:shadow-lg disabled:opacity-50 ${
                      paymentMethod === 'pix'
                        ? 'bg-teal-600 hover:bg-teal-700'
                        : paymentMethod === 'multicaixa' || paymentMethod === 'transfer'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {isProcessing || isCheckingHostedStatus ? (
                      <React.Fragment key="btn-processing">
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>{ui.processingBtn}</span>
                      </React.Fragment>
                    ) : paymentMethod === 'multicaixa' || paymentMethod === 'transfer' ? (
                      <React.Fragment key="btn-multicaixa">
                        <FileCheck2 className="w-4 h-4 text-amber-200" />
                        <span>
                          {appliedDiscount >= 100
                            ? ui.freeActivateCouponBtn
                            : `Enviar Comprovativo IBAN (${formatPrice(finalPriceUSD)})`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                      </React.Fragment>
                    ) : paymentMethod === 'pix' ? (
                      <React.Fragment key="btn-pix">
                        <FileCheck2 className="w-4 h-4 text-amber-300" />
                        <span>
                          {appliedDiscount >= 100
                            ? ui.freeActivateCouponBtn
                            : `Enviar Comprovante Pix (R$ ${priceBRL.toFixed(2)})`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                      </React.Fragment>
                    ) : hostedCheckoutPending ? (
                      <React.Fragment key="btn-hosted-verify">
                        <RefreshCw className="w-4 h-4 text-emerald-300" />
                        <span>{isPt ? 'Verificar pagamento agora' : 'Verify payment now'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                      </React.Fragment>
                    ) : (
                      <React.Fragment key="btn-checkout">
                        <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                        <span>
                          {appliedDiscount >= 100 ? (
                            ui.freeActivateCouponBtn
                          ) : (
                            <>
                              <span>{ui.continueCheckoutPrefix}</span>
                              <span translate="no">{formatPrice(finalPriceUSD)}</span>
                              <span>)</span>
                            </>
                          )}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                      </React.Fragment>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
