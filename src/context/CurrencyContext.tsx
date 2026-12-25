import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import {
  SupportedCurrencyCode,
  LOCALE_MANUAL_CURRENCY_KEY,
  LOCALE_EVENT_COUNTRY_SELECTED,
  defaultCurrencyForLanguage,
  detectLocaleFromBrowser,
  fetchServerGeoHint,
  isValidSupportedCurrency,
  resolveLocaleFromCountry
} from '../utils/localeDetection';
import { SiteLanguageCode } from '../i18n/siteTranslations';

export type SupportedCurrency = SupportedCurrencyCode;

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  name: string;
  flag: string;
  exchangeRateToUSD: number; // 1 USD = X in this currency
  checkoutCurrency: 'USD' | 'BRL'; // Real settlement currency supported by card/Pix gateways
  format: (amountInUSD: number) => string;
}

const formatDecimal = (val: number) => {
  const num = Number(val);
  const safeVal = Number.isFinite(num) ? Math.max(0, num) : 0;
  const rounded = Math.round(safeVal * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2);
};

const formatWholeGrouped = (val: number, locale = 'pt-PT') => {
  const num = Number(val);
  const safeVal = Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  try {
    return safeVal.toLocaleString(locale);
  } catch {
    return `${safeVal}`;
  }
};

export const CURRENCIES: Record<SupportedCurrency, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar (USD)',
    flag: '🇺🇸',
    exchangeRateToUSD: 1,
    checkoutCurrency: 'USD',
    format: (amt) => `$${formatDecimal(amt)}`
  },
  BRL: {
    code: 'BRL',
    symbol: 'R$',
    name: 'Real Brasileiro (BRL)',
    flag: '🇧🇷',
    exchangeRateToUSD: 5.4,
    checkoutCurrency: 'BRL',
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `R$ ${formatDecimal(safeAmt * 5.4)}`;
    }
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro (EUR)',
    flag: '🇪🇺',
    exchangeRateToUSD: 0.92,
    checkoutCurrency: 'USD',
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `€${formatDecimal(safeAmt * 0.92)}`;
    }
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound (GBP)',
    flag: '🇬🇧',
    exchangeRateToUSD: 0.79,
    checkoutCurrency: 'USD',
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `£${formatDecimal(safeAmt * 0.79)}`;
    }
  },
  AOA: {
    code: 'AOA',
    symbol: 'Kz',
    name: 'Kwanza Angolano (AOA)',
    flag: '🇦🇴',
    exchangeRateToUSD: 920,
    checkoutCurrency: 'USD',
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `Kz ${formatWholeGrouped(safeAmt * 920, 'pt-AO')}`;
    }
  },
  MZN: {
    code: 'MZN',
    symbol: 'MT',
    name: 'Metical (MZN)',
    flag: '🇲🇿',
    exchangeRateToUSD: 63.9,
    checkoutCurrency: 'USD',
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `${formatWholeGrouped(safeAmt * 63.9, 'pt-MZ')} MT`;
    }
  }
};

export function getCheckoutCurrency(currency: SupportedCurrency): 'USD' | 'BRL' {
  return CURRENCIES[currency]?.checkoutCurrency || 'USD';
}

interface CurrencyContextType {
  currency: SupportedCurrency;
  setCurrency: (c: SupportedCurrency, options?: { manual?: boolean }) => void;
  config: CurrencyConfig;
  checkoutCurrency: 'USD' | 'BRL';
  isAutoDetectedCurrency: boolean;
  formatPrice: (amountInUSD: number) => string;
  convertFromUSD: (amountInUSD: number, targetCurrency?: SupportedCurrency) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

function readInitialCurrency(): { currency: SupportedCurrency; isManual: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCurr = params.get('currency');
    if (isValidSupportedCurrency(urlCurr)) {
      return { currency: urlCurr.toUpperCase() as SupportedCurrency, isManual: true };
    }
    const urlCountry = params.get('country');
    const countryLocale = resolveLocaleFromCountry(urlCountry);
    if (countryLocale) {
      return { currency: countryLocale.currency, isManual: false };
    }

    const saved = localStorage.getItem('saas_currency');
    const manualFlag = localStorage.getItem(LOCALE_MANUAL_CURRENCY_KEY) === '1';
    if (isValidSupportedCurrency(saved) && manualFlag) {
      return { currency: saved.toUpperCase() as SupportedCurrency, isManual: true };
    }
    if (isValidSupportedCurrency(saved)) {
      // Honor prior saved selection only if explicit manual flag wasn't cleared
      return { currency: saved.toUpperCase() as SupportedCurrency, isManual: false };
    }
  } catch {
    // ignore storage errors
  }
  const detected = detectLocaleFromBrowser();
  return { currency: detected.currency, isManual: false };
}

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [initial] = useState(readInitialCurrency);
  const [currency, setCurrencyState] = useState<SupportedCurrency>(initial.currency);
  const [isManual, setIsManual] = useState<boolean>(initial.isManual);

  const setCurrency = useCallback(
    (c: SupportedCurrency, options?: { manual?: boolean }) => {
      const safeCurrency: SupportedCurrency = isValidSupportedCurrency(c)
        ? (c.toUpperCase() as SupportedCurrency)
        : 'USD';
      const manual = options?.manual !== false;
      setCurrencyState(safeCurrency);
      if (manual) {
        setIsManual(true);
      }
      try {
        localStorage.setItem('saas_currency', safeCurrency);
        if (manual) {
          localStorage.setItem(LOCALE_MANUAL_CURRENCY_KEY, '1');
        }
        if (user?.id) {
          localStorage.setItem(`pref_currency_${user.id}`, safeCurrency);
        }
      } catch {
        // ignore storage restrictions
      }
    },
    [user?.id]
  );

  // Sync account-level preferred currency on login (when no manual local override exists)
  useEffect(() => {
    if (!user?.id || isManual) return;
    try {
      const userPref =
        user.preferredCurrency || localStorage.getItem(`pref_currency_${user.id}`);
      if (isValidSupportedCurrency(userPref)) {
        const next = userPref.toUpperCase() as SupportedCurrency;
        setCurrencyState(next);
        localStorage.setItem('saas_currency', next);
      }
    } catch {
      // ignore
    }
  }, [user?.id, user?.preferredCurrency, isManual]);

  // Refine with edge geo header (Vercel/Cloudflare) on first visit when user has not locked currency
  useEffect(() => {
    if (isManual) return;
    let active = true;
    fetchServerGeoHint().then((hint) => {
      if (!active || !hint) return;
      try {
        if (localStorage.getItem(LOCALE_MANUAL_CURRENCY_KEY) === '1') return;
        const params = new URLSearchParams(window.location.search);
        if (params.get('currency') || params.get('country')) return;
      } catch {
        // ignore
      }
      setCurrencyState(hint.currency);
      try {
        localStorage.setItem('saas_currency', hint.currency);
      } catch {
        // ignore
      }
    });
    return () => {
      active = false;
    };
  }, [isManual]);

  // Harmonize currency automatically when user picks a country/language (unless currency was manually locked)
  useEffect(() => {
    const handler = (evt: Event) => {
      if (isManual) return;
      const detail = (evt as CustomEvent<{ countryCode?: string; language?: SiteLanguageCode }>).detail;
      if (!detail) return;
      const fromCountry = detail.countryCode ? resolveLocaleFromCountry(detail.countryCode) : null;
      const nextCurrency =
        fromCountry?.currency ||
        (detail.language ? defaultCurrencyForLanguage(detail.language) : null);
      if (nextCurrency && isValidSupportedCurrency(nextCurrency)) {
        setCurrencyState(nextCurrency);
        try {
          localStorage.setItem('saas_currency', nextCurrency);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener(LOCALE_EVENT_COUNTRY_SELECTED, handler as EventListener);
    return () => window.removeEventListener(LOCALE_EVENT_COUNTRY_SELECTED, handler as EventListener);
  }, [isManual]);

  const config = CURRENCIES[currency] || CURRENCIES.USD;
  const checkoutCurrency = getCheckoutCurrency(currency);

  const formatPrice = (amountInUSD: number) => {
    return config.format(amountInUSD);
  };

  const convertFromUSD = (amountInUSD: number, targetCurrency?: SupportedCurrency) => {
    const target = targetCurrency || currency;
    const rate = CURRENCIES[target]?.exchangeRateToUSD ?? 1;
    const safeAmt = Number.isFinite(Number(amountInUSD)) ? Number(amountInUSD) : 0;
    return Math.round(safeAmt * rate * 100) / 100;
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        config,
        checkoutCurrency,
        isAutoDetectedCurrency: !isManual,
        formatPrice,
        convertFromUSD
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};
