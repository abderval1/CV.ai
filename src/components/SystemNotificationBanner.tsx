import React, { useState, useEffect } from 'react';
import { fetchSystemBanners } from '../services/adminModulesService';
import { SystemAnnouncementBanner } from '../types/adminModules';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BILLING_UI_TRANSLATIONS } from '../i18n/billingUiTranslations';
import { localizeBannerCopy } from '../utils/notificationI18n';
import { Info, AlertTriangle, Tag, Wrench, X, ArrowRight } from 'lucide-react';

const BANNER_TRANSLATION_STORAGE_KEY = 'rs_banner_tr_v1';

interface TranslatedBannerFields {
  title: string;
  message: string;
  actionLabel?: string;
}

function readBannerTranslationCache(): Record<string, TranslatedBannerFields> {
  try {
    const raw = localStorage.getItem(BANNER_TRANSLATION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeBannerTranslationCache(key: string, value: TranslatedBannerFields) {
  try {
    const cache = readBannerTranslationCache();
    cache[key] = value;
    const keys = Object.keys(cache);
    if (keys.length > 60) {
      delete cache[keys[0]];
    }
    localStorage.setItem(BANNER_TRANSLATION_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

interface SystemNotificationBannerProps {
  onOpenPricing?: () => void;
  onNavigateTab?: (tab: any) => void;
}

export const SystemNotificationBanner: React.FC<SystemNotificationBannerProps> = ({
  onOpenPricing,
  onNavigateTab
}) => {
  const { isPro, isExecutive } = useAuth();
  const { siteLanguage } = useLanguage();
  const closeTitle = (BILLING_UI_TRANSLATIONS[siteLanguage] || BILLING_UI_TRANSLATIONS.en).pricingModal.closeAria;
  const [banners, setBanners] = useState<SystemAnnouncementBanner[]>([]);
  const [dynamicTranslations, setDynamicTranslations] = useState<Record<string, TranslatedBannerFields>>(() =>
    readBannerTranslationCache()
  );
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('curriculopro_dismissed_banners');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const loadBanners = () => {
    fetchSystemBanners().then((list) => {
      const now = new Date().toISOString();
      const active = list.filter((b) => {
        if (!b.active) return false;
        if (b.startsAt && b.startsAt > now) return false;
        if (b.expiresAt && b.expiresAt < now) return false;
        if (b.targetAudience === 'free_only' && (isPro || isExecutive)) return false;
        if (b.targetAudience === 'paid_only' && !isPro && !isExecutive) return false;
        return true;
      });
      setBanners(active);
    });
  };

  useEffect(() => {
    loadBanners();
    const handler = () => loadBanners();
    window.addEventListener('admin-config-updated', handler);
    return () => window.removeEventListener('admin-config-updated', handler);
  }, [isPro, isExecutive]);

  const visibleBanners = banners.filter((b) => !dismissedIds.includes(b.id));
  const current = visibleBanners[0];

  const instant = current
    ? localizeBannerCopy(
        { title: current.title, message: current.message, actionLabel: current.actionLabel },
        siteLanguage
      )
    : null;

  const translationCacheKey = current
    ? `${siteLanguage}|${current.title}|${current.message}|${current.actionLabel || ''}`
    : '';

  useEffect(() => {
    if (!current || !instant || instant.matched || siteLanguage === 'pt') return;
    if (dynamicTranslations[translationCacheKey]) return;

    let cancelled = false;
    fetch('/api/translate-banner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: current.title,
        message: current.message,
        actionLabel: current.actionLabel,
        targetLang: siteLanguage
      })
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || data.fallback) return;
        const translated: TranslatedBannerFields = {
          title: String(data.title || instant.title),
          message: String(data.message || instant.message),
          actionLabel: data.actionLabel ? String(data.actionLabel) : instant.actionLabel
        };
        writeBannerTranslationCache(translationCacheKey, translated);
        setDynamicTranslations((prev) => ({ ...prev, [translationCacheKey]: translated }));
      })
      .catch(() => {
        // Keep instant/original text silently on network errors
      });

    return () => {
      cancelled = true;
    };
  }, [current, instant?.matched, siteLanguage, translationCacheKey, dynamicTranslations]);

  const handleDismiss = (id: string) => {
    const next = [...dismissedIds, id];
    setDismissedIds(next);
    try {
      localStorage.setItem('curriculopro_dismissed_banners', JSON.stringify(next));
    } catch (e) {
      console.warn('Erro ao guardar banner descartado:', e);
    }
  };

  if (!current || !instant) return null;

  const resolvedCopy =
    !instant.matched && dynamicTranslations[translationCacheKey]
      ? dynamicTranslations[translationCacheKey]
      : instant;

  const displayTitle = resolvedCopy.title;
  const displayMessage = resolvedCopy.message;
  const displayActionLabel = resolvedCopy.actionLabel;

  const getStyle = () => {
    switch (current.type) {
      case 'warning':
        return 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200';
      case 'maintenance':
        return 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200';
      case 'promo':
        return 'bg-amber-50 border-amber-200 text-amber-950';
      default:
        return 'bg-blue-500/10 border-blue-500/30 text-blue-900 dark:text-blue-200';
    }
  };

  const getIcon = () => {
    switch (current.type) {
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'maintenance':
        return <Wrench className="w-4 h-4 text-rose-600 shrink-0" />;
      case 'promo':
        return <Tag className="w-4 h-4 text-amber-600 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-blue-600 shrink-0" />;
    }
  };

  return (
    <div
      className={`no-print w-full border-b px-3 sm:px-4 py-2 text-xs flex items-center justify-between gap-2.5 animate-in fade-in duration-200 ${getStyle()}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 max-w-5xl mx-auto flex-1 justify-center sm:justify-start text-center sm:text-left">
        {getIcon()}
        <span className="font-bold">{displayTitle}:</span>
        <span className="opacity-90 line-clamp-2 sm:line-clamp-1">{displayMessage}</span>
        {displayActionLabel && (
          <button
            type="button"
            onClick={() => {
              const target = (current.actionUrl || '').trim();
              if (target === '#pricing') onOpenPricing?.();
              else if ((target === '#templates' || target === '#editor') && onNavigateTab) onNavigateTab('editor');
              else if (target === '#jobs' && onNavigateTab) onNavigateTab('jobs');
              else if (target === '#cover_letter' && onNavigateTab) onNavigateTab('cover_letter');
              else if (onOpenPricing) onOpenPricing();
            }}
            className="font-bold underline underline-offset-2 flex items-center gap-1 shrink-0 hover:opacity-80"
          >
            <span>{displayActionLabel}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {current.dismissible && (
        <button
          type="button"
          onClick={() => handleDismiss(current.id)}
          className="p-1 hover:bg-black/5 rounded-md text-slate-500 hover:text-slate-800 transition-colors shrink-0"
          title={closeTitle}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
