import { SiteLanguageCode } from '../i18n/siteTranslations';

export type SupportedCurrencyCode = 'USD' | 'BRL' | 'EUR' | 'GBP' | 'AOA' | 'MZN';

export interface DetectedLocale {
  countryCode: string | null;
  language: SiteLanguageCode;
  currency: SupportedCurrencyCode;
}

const VALID_SITE_LANGS: readonly SiteLanguageCode[] = ['pt', 'en', 'es', 'fr', 'de', 'it', 'zh'];
const VALID_CURRENCIES: readonly SupportedCurrencyCode[] = ['USD', 'BRL', 'EUR', 'GBP', 'AOA', 'MZN'];

const COUNTRY_TO_LOCALE: Record<string, { language: SiteLanguageCode; currency: SupportedCurrencyCode }> = {
  // Lusophone
  BR: { language: 'pt', currency: 'BRL' },
  PT: { language: 'pt', currency: 'EUR' },
  AO: { language: 'pt', currency: 'AOA' },
  MZ: { language: 'pt', currency: 'MZN' },
  CV: { language: 'pt', currency: 'EUR' },
  GW: { language: 'pt', currency: 'EUR' },
  ST: { language: 'pt', currency: 'EUR' },
  TL: { language: 'pt', currency: 'USD' },

  // Spanish-speaking
  ES: { language: 'es', currency: 'EUR' },
  MX: { language: 'es', currency: 'USD' },
  AR: { language: 'es', currency: 'USD' },
  CO: { language: 'es', currency: 'USD' },
  CL: { language: 'es', currency: 'USD' },
  PE: { language: 'es', currency: 'USD' },
  UY: { language: 'es', currency: 'USD' },
  PY: { language: 'es', currency: 'USD' },
  BO: { language: 'es', currency: 'USD' },
  EC: { language: 'es', currency: 'USD' },
  VE: { language: 'es', currency: 'USD' },
  CR: { language: 'es', currency: 'USD' },
  PA: { language: 'es', currency: 'USD' },
  GT: { language: 'es', currency: 'USD' },
  DO: { language: 'es', currency: 'USD' },
  HN: { language: 'es', currency: 'USD' },
  SV: { language: 'es', currency: 'USD' },
  NI: { language: 'es', currency: 'USD' },
  PR: { language: 'es', currency: 'USD' },

  // French-speaking
  FR: { language: 'fr', currency: 'EUR' },
  BE: { language: 'fr', currency: 'EUR' },
  LU: { language: 'fr', currency: 'EUR' },
  MC: { language: 'fr', currency: 'EUR' },
  CH: { language: 'fr', currency: 'EUR' },
  SN: { language: 'fr', currency: 'EUR' },
  CI: { language: 'fr', currency: 'EUR' },
  CM: { language: 'fr', currency: 'EUR' },
  MA: { language: 'fr', currency: 'EUR' },
  DZ: { language: 'fr', currency: 'EUR' },
  TN: { language: 'fr', currency: 'EUR' },

  // German-speaking
  DE: { language: 'de', currency: 'EUR' },
  AT: { language: 'de', currency: 'EUR' },
  LI: { language: 'de', currency: 'EUR' },

  // Italian-speaking
  IT: { language: 'it', currency: 'EUR' },
  SM: { language: 'it', currency: 'EUR' },
  VA: { language: 'it', currency: 'EUR' },

  // Eurozone other countries
  NL: { language: 'en', currency: 'EUR' },
  IE: { language: 'en', currency: 'EUR' },
  FI: { language: 'en', currency: 'EUR' },
  GR: { language: 'en', currency: 'EUR' },
  SK: { language: 'en', currency: 'EUR' },
  SI: { language: 'en', currency: 'EUR' },
  EE: { language: 'en', currency: 'EUR' },
  LV: { language: 'en', currency: 'EUR' },
  LT: { language: 'en', currency: 'EUR' },
  CY: { language: 'en', currency: 'EUR' },
  MT: { language: 'en', currency: 'EUR' },
  HR: { language: 'en', currency: 'EUR' },

  // English-speaking
  GB: { language: 'en', currency: 'GBP' },
  UK: { language: 'en', currency: 'GBP' },
  US: { language: 'en', currency: 'USD' },
  CA: { language: 'en', currency: 'USD' },
  AU: { language: 'en', currency: 'USD' },
  NZ: { language: 'en', currency: 'USD' },
  ZA: { language: 'en', currency: 'USD' },
  NG: { language: 'en', currency: 'USD' },
  KE: { language: 'en', currency: 'USD' },
  IN: { language: 'en', currency: 'USD' },
  SG: { language: 'en', currency: 'USD' },

  // Chinese-speaking
  CN: { language: 'zh', currency: 'USD' },
  TW: { language: 'zh', currency: 'USD' },
  HK: { language: 'zh', currency: 'USD' },
  MO: { language: 'zh', currency: 'USD' }
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'America/Sao_Paulo': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Bahia': 'BR',
  'America/Belem': 'BR',
  'America/Manaus': 'BR',
  'America/Cuiaba': 'BR',
  'America/Campo_Grande': 'BR',
  'America/Porto_Velho': 'BR',
  'America/Boa_Vista': 'BR',
  'America/Rio_Branco': 'BR',
  'America/Araguaina': 'BR',
  'America/Maceio': 'BR',
  'America/Noronha': 'BR',
  'Europe/Lisbon': 'PT',
  'Atlantic/Azores': 'PT',
  'Atlantic/Madeira': 'PT',
  'Africa/Luanda': 'AO',
  'Africa/Maputo': 'MZ',
  'Atlantic/Cape_Verde': 'CV',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Cancun': 'MX',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Santiago': 'CL',
  'America/Lima': 'PE',
  'America/Montevideo': 'UY',
  'Europe/Paris': 'FR',
  'Europe/Brussels': 'BE',
  'Europe/Luxembourg': 'LU',
  'Europe/Zurich': 'CH',
  'Europe/Berlin': 'DE',
  'Europe/Vienna': 'AT',
  'Europe/Rome': 'IT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Amsterdam': 'NL',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Asia/Shanghai': 'CN',
  'Asia/Chongqing': 'CN',
  'Asia/Harbin': 'CN',
  'Asia/Urumqi': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Taipei': 'TW',
  'Asia/Macau': 'MO'
};

export function isValidSiteLanguage(val?: string | null): val is SiteLanguageCode {
  return typeof val === 'string' && (VALID_SITE_LANGS as readonly string[]).includes(val.toLowerCase());
}

export function isValidSupportedCurrency(val?: string | null): val is SupportedCurrencyCode {
  return typeof val === 'string' && (VALID_CURRENCIES as readonly string[]).includes(val.toUpperCase());
}

export function normalizeBaseLanguage(tag?: string | null): SiteLanguageCode | null {
  if (!tag || typeof tag !== 'string') return null;
  const base = tag.trim().toLowerCase().split(/[-_]/)[0];
  return isValidSiteLanguage(base) ? base : null;
}

export function extractRegionFromLocaleTag(tag?: string | null): string | null {
  if (!tag || typeof tag !== 'string') return null;
  const parts = tag.trim().split(/[-_]/);
  if (parts.length < 2) return null;
  const region = parts[parts.length - 1].toUpperCase();
  return /^[A-Z]{2}$/.test(region) ? region : null;
}

export function resolveLocaleFromCountry(countryCode?: string | null): DetectedLocale | null {
  if (!countryCode || typeof countryCode !== 'string') return null;
  const code = countryCode.trim().toUpperCase();
  const mapped = COUNTRY_TO_LOCALE[code];
  if (!mapped) return null;
  return { countryCode: code, language: mapped.language, currency: mapped.currency };
}

export function defaultCurrencyForLanguage(lang: SiteLanguageCode): SupportedCurrencyCode {
  switch (lang) {
    case 'pt':
      return 'BRL';
    case 'es':
    case 'fr':
    case 'de':
    case 'it':
      return 'EUR';
    default:
      return 'USD';
  }
}

export function detectLocaleFromBrowser(): DetectedLocale {
  let detectedCountry: string | null = null;
  let detectedLang: SiteLanguageCode | null = null;
  let detectedCurrency: SupportedCurrencyCode | null = null;

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      detectedCountry = TIMEZONE_TO_COUNTRY[tz];
    }
  } catch {
    // ignore Intl restrictions
  }

  try {
    const navLangs: string[] = [];
    if (typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages)) {
        navLangs.push(...navigator.languages);
      }
      if (navigator.language) {
        navLangs.push(navigator.language);
      }
    }

    for (const tag of navLangs) {
      const region = extractRegionFromLocaleTag(tag);
      const baseLang = normalizeBaseLanguage(tag);

      if (!detectedLang && baseLang) {
        detectedLang = baseLang;
      }

      if (region && COUNTRY_TO_LOCALE[region]) {
        if (!detectedCountry) {
          detectedCountry = region;
        }
        if (!detectedCurrency) {
          detectedCurrency = COUNTRY_TO_LOCALE[region].currency;
        }
      }

      if (detectedLang && detectedCurrency) break;
    }
  } catch {
    // ignore navigator restrictions
  }

  const countryLocale = resolveLocaleFromCountry(detectedCountry);
  const language: SiteLanguageCode = detectedLang || countryLocale?.language || 'en';
  const currency: SupportedCurrencyCode =
    countryLocale?.currency || detectedCurrency || defaultCurrencyForLanguage(language);

  return {
    countryCode: detectedCountry,
    language,
    currency
  };
}

let cachedGeoHintPromise: Promise<DetectedLocale | null> | null = null;

export function fetchServerGeoHint(): Promise<DetectedLocale | null> {
  if (cachedGeoHintPromise) return cachedGeoHintPromise;
  cachedGeoHintPromise = (async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/geo', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      }).finally(() => clearTimeout(timeout));
      if (!res.ok) return null;
      const data = (await res.json().catch(() => null)) as {
        countryCode?: string | null;
        acceptLanguage?: string | null;
      } | null;
      if (!data) return null;

      if (data.countryCode) {
        const fromCountry = resolveLocaleFromCountry(data.countryCode);
        if (fromCountry) return fromCountry;
      }
      if (data.acceptLanguage) {
        const firstTag = data.acceptLanguage.split(',')[0]?.split(';')[0]?.trim();
        const region = extractRegionFromLocaleTag(firstTag);
        const fromRegion = resolveLocaleFromCountry(region);
        if (fromRegion) return fromRegion;
        const lang = normalizeBaseLanguage(firstTag);
        if (lang) {
          return {
            countryCode: region,
            language: lang,
            currency: defaultCurrencyForLanguage(lang)
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  })();
  return cachedGeoHintPromise;
}

export const LOCALE_MANUAL_LANG_KEY = 'site_ui_language_manual';
export const LOCALE_MANUAL_CURRENCY_KEY = 'saas_currency_manual';
export const LOCALE_COUNTRY_KEY = 'site_detected_country';
export const LOCALE_EVENT_COUNTRY_SELECTED = 'ce:country-locale-selected';
