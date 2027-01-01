import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  User as UserIcon,
  Award,
  CreditCard,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  ExternalLink,
  FolderOpen,
  LogOut,
  Lock,
  Receipt,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
  Ban,
  Clock,
  ArrowUpRight,
  Bell,
  Download,
  Trash2,
  Star,
  AlertTriangle,
  Mail
} from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../config/contact';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { auth } from '../lib/firebase';
import { getClientAuthToken } from '../utils/authHeaders';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { SaaSOrder } from '../types/cv';
import {
  fetchUserOrders,
  cancelUserSubscription,
  reactivateUserSubscription,
  fetchSubscriptionDetails,
  setDefaultCard,
  detachCard,
  StripeSubscriptionDetails
} from '../services/saasDbService';
import { getStoredPlatformSettingsSync, submitGdprRequest } from '../services/adminModulesService';
import {
  formatCycleLabel,
  formatCycleWithDiscount,
  formatPaidMonthsText,
  getPixKeyTypeLabel
} from '../utils/billingCycles';
import { BILLING_UI_TRANSLATIONS } from '../i18n/billingUiTranslations';
import { getIntlLocale } from '../i18n/toolsUiTranslations';
import { downloadSupportAttachment } from '../services/supportChatService';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPricing: () => void;
  onOpenMyResumes: () => void;
  onOpenNotificationPreferences?: () => void;
}

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  onOpenPricing,
  onOpenMyResumes,
  onOpenNotificationPreferences
}) => {
  const { user, logout, hasActivePlan, refreshUser } = useAuth();
  const { formatPrice } = useCurrency();
  const { siteLanguage } = useLanguage();
  const { showSuccess, showError, showInfo } = useToast();

  const billingDict = BILLING_UI_TRANSLATIONS[siteLanguage] || BILLING_UI_TRANSLATIONS.en;
  const ui = billingDict.profileModal;
  const shortPlanNames = billingDict.plans.shortNames;
  const intlLocale = getIntlLocale(siteLanguage);

  const [activeTab, setActiveTab] = useState<'profile' | 'billing'>('profile');
  const [orders, setOrders] = useState<SaaSOrder[]>([]);
  const [subDetails, setSubDetails] = useState<StripeSubscriptionDetails | null>(null);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [isCanceling, setIsCanceling] = useState<boolean>(false);
  const [isReactivating, setIsReactivating] = useState<boolean>(false);
  const [cardBusyId, setCardBusyId] = useState<string | null>(null);
  const [cardRemoveWarning, setCardRemoveWarning] = useState<{ id: string; warning: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState<boolean>(false);
  const [isSubmittingGdpr, setIsSubmittingGdpr] = useState<boolean>(false);
  const [confirmCancelStep, setConfirmCancelStep] = useState<boolean>(false);
  const [billingPortalUrl, setBillingPortalUrl] = useState<string | null>(null);
  const [platformSettings, setPlatformSettings] = useState(() => getStoredPlatformSettingsSync());

  useEffect(() => {
    const sync = () => setPlatformSettings(getStoredPlatformSettingsSync());
    window.addEventListener('admin-config-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('admin-config-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const pixKey = (platformSettings.pixKey || '').trim();
  const pixKeyLabel = getPixKeyTypeLabel(platformSettings.pixKeyType, siteLanguage);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setIsLoadingOrders(true);
    try {
      const [list, details] = await Promise.all([
        fetchUserOrders(user.id, user.email),
        fetchSubscriptionDetails().catch(() => null)
      ]);
      setOrders(list);
      if (details) setSubDetails(details);
    } catch (err) {
      console.warn('Erro ao carregar faturas:', err);
    } finally {
      setIsLoadingOrders(false);
    }
  }, [user]);

  // Load orders & live subscription details when modal opens or switches to billing tab
  useEffect(() => {
    if (isOpen && activeTab === 'billing' && user) {
      loadOrders();
    }
  }, [isOpen, activeTab, user, loadOrders]);

  if (!isOpen || !user) return null;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    showSuccess(ui.toastCopiedTitle, `${label}${ui.toastCopiedSubSuffix}`);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleCopyPix = () => {
    navigator.clipboard.writeText(pixKey);
    setCopiedPix(true);
    showSuccess(ui.toastPixCopiedTitle, `${ui.toastPixCopiedSubPrefix}${pixKeyLabel}`);
    setTimeout(() => setCopiedPix(false), 2500);
  };

  const handleCancelSubscription = async () => {
    setIsCanceling(true);
    try {
      const targetSubId = subDetails?.stripeSubscriptionId || user.stripeSubscriptionId;
      const res = await cancelUserSubscription(user.id, targetSubId || undefined);
      if (res.success) {
        setConfirmCancelStep(false);
        showSuccess(ui.toastCanceledTitle, res.message);
        await refreshUser().catch(() => null);
        await loadOrders();
      } else {
        showError(ui.toastCancelErrTitle, res.message);
      }
    } catch (err: any) {
      showError(ui.toastCancelErrTitle, err.message || ui.toastCancelErrFallback);
    } finally {
      setIsCanceling(false);
    }
  };

  const pModal = (map: Record<'pt' | 'en' | 'es' | 'fr' | 'de' | 'it' | 'zh', string>) =>
    map[siteLanguage] || map.en;

  const handleReactivateSubscription = async () => {
    setIsReactivating(true);
    try {
      const targetSubId = subDetails?.stripeSubscriptionId || user.stripeSubscriptionId;
      const res = await reactivateUserSubscription(user.id, targetSubId || undefined);
      if (res.success) {
        showSuccess(
          pModal({
            pt: 'Renovação reativada',
            en: 'Renewal reactivated',
            es: 'Renovación reactivada',
            fr: 'Renouvellement réactivé',
            de: 'Verlängerung reaktiviert',
            it: 'Rinnovo riattivato',
            zh: '自动续费已重新开启'
          }),
          res.message
        );
        await refreshUser().catch(() => null);
        await loadOrders();
      } else {
        showError(
          pModal({
            pt: 'Não foi possível reativar',
            en: 'Could not reactivate',
            es: 'No se pudo reactivar',
            fr: 'Impossible de réactiver',
            de: 'Reaktivierung fehlgeschlagen',
            it: 'Impossibile riattivare',
            zh: '无法重新开启自动续费'
          }),
          res.message
        );
      }
    } catch (err: any) {
      showError(
        pModal({
          pt: 'Erro ao reativar',
          en: 'Reactivation error',
          es: 'Error al reactivar',
          fr: 'Erreur de réactivation',
          de: 'Fehler bei der Reaktivierung',
          it: 'Errore di riattivazione',
          zh: '开启自动续费出错'
        }),
        err?.message ||
          pModal({
            pt: 'Tente novamente mais tarde.',
            en: 'Please try again later.',
            es: 'Inténtalo de nuevo más tarde.',
            fr: 'Veuillez réessayer plus tard.',
            de: 'Bitte versuchen Sie es später erneut.',
            it: 'Riprova più tardi.',
            zh: '请稍后再试。'
          })
      );
    } finally {
      setIsReactivating(false);
    }
  };

  const handleSetDefaultCard = async (pmId: string) => {
    setCardBusyId(pmId);
    try {
      const res = await setDefaultCard(pmId);
      if (res.success) {
        showSuccess(
          pModal({
            pt: 'Cartão principal',
            en: 'Default card updated',
            es: 'Tarjeta principal actualizada',
            fr: 'Carte par défaut mise à jour',
            de: 'Standardkarte aktualisiert',
            it: 'Carta predefinita aggiornata',
            zh: '默认银行卡已更新'
          }),
          res.message
        );
        await loadOrders();
      } else {
        showError(
          pModal({
            pt: 'Erro no cartão',
            en: 'Card error',
            es: 'Error en la tarjeta',
            fr: 'Erreur de carte',
            de: 'Kartenfehler',
            it: 'Errore carta',
            zh: '银行卡操作失败'
          }),
          res.message
        );
      }
    } finally {
      setCardBusyId(null);
    }
  };

  const handleRemoveCard = async (pmId: string, forceRemove = false) => {
    setCardBusyId(pmId);
    try {
      const res = await detachCard(pmId, forceRemove);
      if (res.requiresConfirmation && res.warning) {
        setCardRemoveWarning({ id: pmId, warning: res.warning });
        return;
      }
      setCardRemoveWarning(null);
      if (res.success) {
        showSuccess(
          pModal({
            pt: 'Cartão removido',
            en: 'Card removed',
            es: 'Tarjeta eliminada',
            fr: 'Carte supprimée',
            de: 'Karte entfernt',
            it: 'Carta rimossa',
            zh: '银行卡已移除'
          }),
          res.message
        );
        await loadOrders();
      } else {
        showError(
          pModal({
            pt: 'Erro ao remover cartão',
            en: 'Error removing card',
            es: 'Error al eliminar la tarjeta',
            fr: 'Erreur lors de la suppression',
            de: 'Fehler beim Entfernen der Karte',
            it: 'Errore nella rimozione della carta',
            zh: '移除银行卡失败'
          }),
          res.message
        );
      }
    } finally {
      setCardBusyId(null);
    }
  };

  const handleOpenStripePortal = async () => {
    if (!user.stripeCustomerId) {
      showInfo(ui.toastBillingTitle, ui.toastBillingDirect);
      return;
    }
    try {
      const token = getClientAuthToken();
      let fbToken: string | null = null;
      if (auth.currentUser) {
        try {
          fbToken = await auth.currentUser.getIdToken();
        } catch {
          fbToken = null;
        }
      }
      const res = await fetch('/api/stripe/customer-portal', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(fbToken ? { 'x-firebase-id-token': fbToken } : {})
        },
        body: JSON.stringify({
          customerId: user.stripeCustomerId,
          returnUrl: window.location.href
        })
      });
      const data = await res.json();
      const safeUrl = getSafeExternalUrl(data.url);
      if (safeUrl) {
        setBillingPortalUrl(safeUrl);
        const anchor = document.createElement('a');
        anchor.href = safeUrl;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        showInfo(ui.toastPortalTitle, ui.toastPortalRedirect);
      } else {
        showInfo(ui.toastBillingTitle, ui.toastBillingPlatform);
      }
    } catch {
      showInfo(ui.toastBillingTitle, ui.toastBillingPlatform);
    }
  };

  const handleSubmitGdpr = async (type: 'export_data' | 'delete_account') => {
    setIsSubmittingGdpr(true);
    try {
      await submitGdprRequest(
        type,
        type === 'export_data'
          ? 'Solicitação de portabilidade de dados enviada pelo titular via Área do Utilizador.'
          : 'Solicitação de eliminação definitiva de conta e histórico conforme Art. 17 RGPD.'
      );
      showSuccess(
        type === 'export_data' ? ui.toastGdprExportTitle : ui.toastGdprDeleteTitle,
        ui.toastGdprDesc
      );
    } catch (err: any) {
      showError(ui.toastGdprErrTitle, err?.message || ui.toastGdprErrFallback);
    } finally {
      setIsSubmittingGdpr(false);
    }
  };

  const effectivePeriodEnd = subDetails?.currentPeriodEnd || user.subscriptionExpiresAt || null;
  const isSubscriptionExpired = Boolean(
    effectivePeriodEnd && Date.parse(effectivePeriodEnd) <= Date.now()
  );
  const isCancelScheduled = Boolean(
    subDetails?.cancelAtPeriodEnd || user.cancelAtPeriodEnd || user.stripeStatus === 'canceled'
  );
  const isSubscriptionCanceled = isCancelScheduled;
  const isPastDue = subDetails?.stripeStatus === 'past_due' || user.stripeStatus === 'past_due';
  const isSubscriptionActive =
    hasActivePlan && !isCancelScheduled && !isSubscriptionExpired && !isPastDue;
  const canReactivate = Boolean(
    isCancelScheduled &&
      !isSubscriptionExpired &&
      (subDetails?.stripeSubscriptionId || user.stripeSubscriptionId)
  );

  const planLabel =
    user.plan === 'executive'
      ? shortPlanNames.executive
      : user.plan === 'pro'
      ? shortPlanNames.pro
      : shortPlanNames.free;

  const planBadgeColor =
    user.plan === 'executive'
      ? 'bg-slate-900 text-amber-400 border-slate-800'
      : user.plan === 'pro'
      ? 'bg-amber-100 text-amber-900 border-amber-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="relative w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[94dvh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 font-black flex items-center justify-center text-base shadow-xs">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">{user.name}</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {user.role === 'admin' ? ui.roleAdmin : ui.roleMember}
                </span>
              </div>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
            aria-label={ui.closeAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation Header */}
        <div className="flex border-b border-slate-200 bg-slate-50/80 px-6 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 pb-2.5 px-3 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'profile'
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>{ui.tabProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('billing');
              loadOrders();
            }}
            className={`flex items-center gap-2 pb-2.5 px-3 text-xs font-bold border-b-2 transition-all relative ${
              activeTab === 'billing'
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Receipt className="w-3.5 h-3.5 text-slate-700" />
            <span>{ui.tabBilling}</span>
            {isSubscriptionActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
            )}
            {isSubscriptionCanceled && (
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 flex-1 min-h-0 overflow-y-auto space-y-6">
          {activeTab === 'profile' ? (
            /* TAB 1: PROFILE & ACCESS OVERVIEW */
            <div className="space-y-6">
              {/* Subscription Status Card */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    {ui.subAccessLabel}
                  </span>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${planBadgeColor}`}
                  >
                    {planLabel}
                  </span>
                </div>

                {/* Download License Permission Status */}
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    hasActivePlan
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      hasActivePlan
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-slate-950 font-black'
                    }`}
                  >
                    {hasActivePlan ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      {hasActivePlan ? ui.unlockedTitle : ui.lockedTitle}
                    </p>
                    <p className="text-[11px] leading-relaxed opacity-90">
                      {hasActivePlan ? ui.unlockedDesc : ui.lockedDesc}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <p className="text-slate-400">{ui.billingCycleLabel}</p>
                    <p className="font-semibold text-slate-800">
                      {formatCycleWithDiscount(user.billingCycle, siteLanguage)}
                      {user.plan !== 'free' && (
                        <span className="text-slate-500 font-normal">
                          {' '}
                          · {formatPaidMonthsText(user.monthsPaid, siteLanguage, user.billingCycle)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">{ui.aiCreditsLabel}</p>
                    <p className="font-semibold text-slate-800 tabular-nums">
                      {hasActivePlan
                        ? `${user.dailyAiCallsCount ?? 0} / ${user.plan === 'executive' ? 50 : 5}`
                        : '0 / 0'}
                    </p>
                  </div>
                </div>

                {user.stripeCustomerId && (
                  <div className="pt-2 border-t border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2 text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                      {ui.renewMethodCard}
                    </span>
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {ui.paymentConfigured}
                    </span>
                  </div>
                )}

                {/* Upgrade / Change Plan CTA */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPricing();
                    }}
                    className={`w-full py-2.5 px-4 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-2xs ${
                      !hasActivePlan
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shadow-sm'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {!hasActivePlan
                        ? ui.ctaActivate
                        : user.plan === 'pro'
                        ? ui.ctaUpgradeVip
                        : ui.ctaManagePlan}
                    </span>
                  </button>
                </div>
              </div>

              {/* Quick Shortcuts */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {ui.quickAccessLabel}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMyResumes();
                    }}
                    className="p-3 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors flex items-center gap-3 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{ui.myResumesTitle}</p>
                      <p className="text-[11px] text-slate-500">{ui.myResumesSub}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('billing');
                      loadOrders();
                    }}
                    className="p-3 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors flex items-center gap-3 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{ui.txHistoryTitle}</p>
                      <p className="text-[11px] text-slate-500">{ui.txHistorySub}</p>
                    </div>
                  </button>

                  {onOpenNotificationPreferences && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenNotificationPreferences();
                      }}
                      className="sm:col-span-2 p-3 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">{ui.notifPrefsTitle}</p>
                          <p className="text-[11px] text-slate-500">
                            {ui.notifPrefsSub}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  )}
                </div>
              </div>

              {/* Pix Key Instant Reference */}
              {pixKey && (
                <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-2xl text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-teal-950 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-teal-700" />
                      {ui.pixOfficialPrefix}{pixKeyLabel})
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="text-[11px] font-semibold text-teal-800 hover:text-teal-950 underline flex items-center gap-1"
                    >
                      {copiedPix ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedPix ? ui.copiedBtn : ui.copyKeyBtn}</span>
                    </button>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-teal-200 font-mono text-[11px] text-slate-800 select-all break-all shadow-2xs">
                    {pixKey}
                  </div>
                </div>
              )}

              {/* RGPD Privacy & Data Rights */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-slate-700" />
                  <span>{ui.gdprTitle}</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {ui.gdprDesc}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSubmittingGdpr}
                    onClick={() => handleSubmitGdpr('export_data')}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold rounded-lg text-[11px] transition-colors disabled:opacity-50"
                  >
                    {ui.gdprExportBtn}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingGdpr}
                    onClick={() => handleSubmitGdpr('delete_account')}
                    className="px-3 py-1.5 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-semibold rounded-lg text-[11px] transition-colors disabled:opacity-50"
                  >
                    {ui.gdprDeleteBtn}
                  </button>
                </div>
                <a
                  href={SUPPORT_MAILTO}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>{SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>
          ) : (
            /* TAB 2: SUBSCRIPTION DETAILS & TRANSACTION HISTORY (STRIPE + FIRESTORE) */
            <div className="space-y-6 animate-in fade-in duration-150">
              {/* 1. Subscription Status & Management Card */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-slate-700" />
                      <span>{ui.subStatusTitle}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {ui.subStatusSub}
                    </p>
                  </div>

                  {/* Status Pill */}
                  <div>
                    {isSubscriptionActive ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{ui.statusActive}</span>
                      </span>
                    ) : isPastDue ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        <span>Pagamento pendente</span>
                      </span>
                    ) : isSubscriptionCanceled ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        <Ban className="w-3.5 h-3.5 text-amber-700" />
                        <span>{isSubscriptionExpired ? 'Expirada' : 'Cancelamento agendado'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                        <span>{ui.statusInactive}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Subscription Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{ui.currentPlanLabel}</span>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-slate-900 text-sm capitalize">
                        {user.plan === 'executive'
                          ? shortPlanNames.executiveFull
                          : user.plan === 'pro'
                          ? shortPlanNames.pro
                          : shortPlanNames.free}
                      </span>
                      {user.plan !== 'free' && subDetails && subDetails.priceAmount > 0 && (
                        <span className="font-mono text-xs font-bold text-slate-700">
                          {subDetails.currency === 'BRL'
                            ? `R$ ${subDetails.priceAmount.toFixed(2)}`
                            : `$${subDetails.priceAmount.toFixed(2)} ${subDetails.currency}`}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 block">
                      {ui.cyclePrefix}
                      <strong className="text-slate-700">
                        {formatCycleLabel(user.billingCycle, siteLanguage)}
                      </strong>
                      {user.plan !== 'free' && (
                        <span>
                          {' '}
                          ({formatPaidMonthsText(user.monthsPaid, siteLanguage, user.billingCycle)})
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      {isSubscriptionCanceled || isSubscriptionExpired ? 'Benefícios pagos até' : ui.nextRenewLabel}
                    </span>
                    <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {effectivePeriodEnd
                        ? new Date(effectivePeriodEnd).toLocaleDateString(intlLocale)
                        : ui.continuousRenew}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      {isSubscriptionCanceled || isSubscriptionExpired
                        ? 'Sem novas cobranças. Os seus CVs ficam guardados.'
                        : ui.autoBillingActive}
                    </span>
                  </div>
                </div>

                {/* Clear notice when auto-renewal is canceled */}
                {isCancelScheduled && !isSubscriptionExpired && effectivePeriodEnd && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      A renovação automática está cancelada. Os seus benefícios do plano{' '}
                      <strong className="capitalize">{planLabel}</strong> permanecem ativos até{' '}
                      <strong>{new Date(effectivePeriodEnd).toLocaleDateString(intlLocale)}</strong>.
                      Após essa data, a conta regressa automaticamente ao plano Free sem apagar os seus CVs ou dados.
                    </p>
                  </div>
                )}

                {/* Saved Cards (masked only, powered by Stripe) */}
                {(subDetails?.paymentMethods?.length || 0) > 0 && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Cartões associados (geridos na Stripe)
                    </span>
                    <div className="space-y-2">
                      {subDetails!.paymentMethods.map((pm) => (
                        <div
                          key={pm.id}
                          className="p-3 bg-white rounded-xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <CreditCard className="w-4 h-4 text-slate-700 shrink-0" />
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{pm.brand} •••• {pm.last4}</span>
                                {pm.isDefault && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase">
                                    Principal
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500">
                                Validade {String(pm.expMonth).padStart(2, '0')}/{pm.expYear}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {!pm.isDefault && (
                              <button
                                type="button"
                                disabled={cardBusyId === pm.id}
                                onClick={() => handleSetDefaultCard(pm.id)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-semibold text-[11px] flex items-center gap-1 disabled:opacity-50"
                              >
                                <Star className="w-3 h-3" />
                                <span>Principal</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={cardBusyId === pm.id}
                              onClick={() => handleRemoveCard(pm.id, false)}
                              className="px-2.5 py-1 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-semibold text-[11px] flex items-center gap-1 disabled:opacity-50"
                              title="Remover cartão"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remover</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {cardRemoveWarning && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-2">
                        <p className="text-rose-900 font-medium leading-relaxed flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>{cardRemoveWarning.warning}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={cardBusyId === cardRemoveWarning.id}
                            onClick={() => handleRemoveCard(cardRemoveWarning.id, true)}
                            className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-[11px] disabled:opacity-50"
                          >
                            Remover mesmo assim
                          </button>
                          <button
                            type="button"
                            onClick={() => setCardRemoveWarning(null)}
                            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-lg text-[11px]"
                          >
                            Manter cartão
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(subDetails?.stripeCustomerId || user.stripeCustomerId) && (subDetails?.paymentMethods?.length || 0) === 0 && (
                  <div className="p-3 bg-white/80 rounded-xl border border-slate-200 text-xs flex items-center justify-between text-slate-600">
                    <span>{ui.renewMethodActiveLabel} <strong className="text-slate-800">{ui.renewMethodCard.split(': ').pop() || ui.cardWord}</strong></span>
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {ui.verifiedLabel}
                    </span>
                  </div>
                )}

                {/* Action Buttons: Billing Portal, Cancel & Reactivate Subscription */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {(subDetails?.stripeCustomerId || user.stripeCustomerId) && (
                      <button
                        type="button"
                        onClick={handleOpenStripePortal}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                        <span>{ui.manageCardInvoicesBtn}</span>
                      </button>
                    )}

                    {canReactivate && (
                      <button
                        type="button"
                        onClick={handleReactivateSubscription}
                        disabled={isReactivating}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-2xs"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isReactivating ? 'animate-spin' : ''}`} />
                        <span>{isReactivating ? 'A reativar...' : 'Reativar renovação automática'}</span>
                      </button>
                    )}

                    {isSubscriptionActive && !confirmCancelStep && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelStep(true)}
                        disabled={isCanceling}
                        className="px-4 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-600" />
                        <span>{ui.cancelRenewBtn}</span>
                      </button>
                    )}

                    {!hasActivePlan && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPricing();
                        }}
                        className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>{ui.activatePlanBtn}</span>
                      </button>
                    )}
                  </div>

                  {confirmCancelStep && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2.5 text-xs">
                      <p className="text-rose-900 leading-relaxed font-medium">
                        {effectivePeriodEnd
                          ? `Tem a certeza? O seu plano continuará ativo até ${new Date(effectivePeriodEnd).toLocaleDateString(intlLocale)} sem novas cobranças. Após essa data reverte para Free e todos os seus CVs permanecem guardados.`
                          : ui.cancelConfirmText}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCancelSubscription}
                          disabled={isCanceling}
                          className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-xs transition-colors disabled:opacity-50"
                        >
                          {isCanceling ? ui.cancelingBtn : ui.confirmCancelBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelStep(false)}
                          disabled={isCanceling}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-lg text-xs transition-colors"
                        >
                          {ui.keepSubBtn}
                        </button>
                      </div>
                    </div>
                  )}

                  {billingPortalUrl && getSafeExternalUrl(billingPortalUrl) && (
                    <p className="text-[11px] text-slate-600">
                      {ui.portalReadyPrefix}
                      <a
                        href={getSafeExternalUrl(billingPortalUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-slate-900 underline"
                      >
                        {ui.portalOpenLink}
                      </a>
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Transaction & Invoices History from Firestore */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-slate-700" />
                      <span>{ui.invoicesTitle}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {ui.invoicesSub}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadOrders}
                    disabled={isLoadingOrders}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                    title={ui.reloadTitle}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Orders Content */}
                {isLoadingOrders ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-slate-700 mx-auto" />
                    <p className="text-xs text-slate-500 font-medium">{ui.loadingInvoices}</p>
                  </div>
                ) : orders.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                    <div className="w-12 h-12 bg-white rounded-2xl border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                      <Receipt className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">{ui.emptyInvoicesTitle}</h4>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto mt-0.5">
                        {ui.emptyInvoicesDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPricing();
                      }}
                      className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <Award className="w-3.5 h-3.5 text-amber-400" />
                      <span>{ui.viewPlansBtn}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map((order) => {
                      const isStripe = order.paymentMethod === 'stripe' || order.paymentMethod === 'card';
                      const isPix = order.paymentMethod === 'pix';

                      return (
                        <div
                          key={order.id}
                          className="p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                                  isStripe
                                    ? 'bg-slate-100 text-slate-800 border border-slate-200'
                                    : isPix
                                    ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                                }`}
                              >
                                {isStripe ? (
                                  <CreditCard className="w-4 h-4" />
                                ) : isPix ? (
                                  <QrCode className="w-4 h-4" />
                                ) : (
                                  <Receipt className="w-4 h-4" />
                                )}
                              </div>
                              <div>
                                <span className="font-mono text-xs font-bold text-slate-900">
                                  {order.orderNumber}
                                </span>
                                <span className="text-[11px] text-slate-400 block flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {new Date(order.createdAt).toLocaleDateString(intlLocale)} {ui.atWord}{' '}
                                  {new Date(order.createdAt).toLocaleTimeString(intlLocale, {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </span>
                              </div>
                            </div>

                            <div className="text-right">
                              <span className="font-mono font-bold text-xs text-slate-900 block">
                                {order.currency === 'BRL'
                                  ? `R$ ${order.amount.toFixed(2)}`
                                  : `$${order.amount} ${order.currency}`}
                              </span>
                              <span
                                className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.2 rounded-full border ${
                                  order.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : order.status === 'refunded'
                                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                                    : order.status === 'failed'
                                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {order.status === 'paid'
                                  ? ui.statusPaid
                                  : order.status === 'refunded'
                                  ? ui.statusRefunded
                                  : order.status === 'failed'
                                  ? ui.statusFailed
                                  : ui.statusPending}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                            <span>
                              {ui.planPrefix}
                              <strong className="text-slate-800 capitalize">
                                {order.plan === 'executive' ? shortPlanNames.executive : shortPlanNames.pro}
                              </strong>{' '}
                              · {formatCycleLabel(order.billingCycle, siteLanguage)} ·{' '}
                              <span>
                                {isPix
                                  ? 'Pix'
                                  : order.paymentMethod === 'multicaixa'
                                  ? 'Multicaixa Express'
                                  : order.paymentMethod === 'transfer'
                                  ? 'Transferência IBAN'
                                  : ui.cardWord}
                              </span>
                            </span>

                            <div className="flex items-center gap-3">
                              {order.invoicePdfUrl && getSafeExternalUrl(order.invoicePdfUrl) && (
                                <a
                                  href={getSafeExternalUrl(order.invoicePdfUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-700 hover:text-slate-950 font-semibold flex items-center gap-1"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>PDF</span>
                                </a>
                              )}
                              {order.receiptUrl &&
                                (getSafeExternalUrl(order.receiptUrl) ? (
                                  <a
                                    href={getSafeExternalUrl(order.receiptUrl)!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-slate-800 hover:text-slate-950 font-semibold flex items-center gap-1"
                                  >
                                    <span>{ui.viewReceipt}</span>
                                    <ArrowUpRight className="w-3 h-3" />
                                  </a>
                                ) : order.receiptUrl.startsWith('/api/orders/') ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void downloadSupportAttachment(
                                        order.receiptUrl!,
                                        order.receiptFileName || `comprovante-${order.orderNumber}`,
                                        { orderId: order.id }
                                      ).catch((err: unknown) => {
                                        showError(
                                          ui.viewReceipt,
                                          err instanceof Error
                                            ? err.message
                                            : 'Não foi possível baixar o comprovativo.'
                                        );
                                      });
                                    }}
                                    className="text-slate-800 hover:text-slate-950 font-semibold flex items-center gap-1"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>{ui.viewReceipt}</span>
                                  </button>
                                ) : null)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-400">{ui.protectedSession}</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="flex items-center gap-1.5 text-rose-600 hover:text-rose-700 font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{ui.logoutBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
