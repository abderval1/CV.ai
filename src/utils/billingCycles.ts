import { BillingCycle, SubscriptionPlan } from '../types/cv';
import { SiteLanguageCode } from '../i18n/siteTranslations';
import { BILLING_UI_TRANSLATIONS } from '../i18n/billingUiTranslations';

export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp';

export interface BillingCycleMeta {
  id: BillingCycle;
  label: string;
  shortUnit: string;
  months: number;
  durationDays: number;
  defaultDiscountPercent: number;
  badgeText?: string;
}

export const BILLING_CYCLES: BillingCycle[] = ['monthly', 'quarterly', 'semiannual', 'yearly'];

export const BILLING_CYCLE_META: Record<BillingCycle, BillingCycleMeta> = {
  monthly: {
    id: 'monthly',
    label: 'Mensal',
    shortUnit: 'mês',
    months: 1,
    durationDays: 30,
    defaultDiscountPercent: 0
  },
  quarterly: {
    id: 'quarterly',
    label: 'Trimestral',
    shortUnit: 'trimestre',
    months: 3,
    durationDays: 90,
    defaultDiscountPercent: 10,
    badgeText: '-10%'
  },
  semiannual: {
    id: 'semiannual',
    label: 'Semestral',
    shortUnit: 'semestre',
    months: 6,
    durationDays: 180,
    defaultDiscountPercent: 18,
    badgeText: '-18%'
  },
  yearly: {
    id: 'yearly',
    label: 'Anual',
    shortUnit: 'ano',
    months: 12,
    durationDays: 365,
    defaultDiscountPercent: 25,
    badgeText: '-25%'
  }
};

export function normalizeBillingCycle(value?: string | null): BillingCycle {
  if (value === 'quarterly' || value === 'semiannual' || value === 'yearly' || value === 'monthly') {
    return value;
  }
  return 'monthly';
}

export function getCycleMonths(cycle?: BillingCycle | string | null): number {
  return BILLING_CYCLE_META[normalizeBillingCycle(cycle)].months;
}

export function getCycleDurationDays(cycle?: BillingCycle | string | null): number {
  return BILLING_CYCLE_META[normalizeBillingCycle(cycle)].durationDays;
}

/**
 * Advances a date by an exact number of calendar months in UTC, clamping end-of-month dates
 * cleanly (e.g. Jan 31 + 1 month -> Feb 28/29) instead of approximating 30/90/180/365 days.
 */
export function addCalendarMonths(baseDate: Date | number | string, months: number): Date {
  const safeMonths = Math.max(1, Math.round(Number(months) || 1));
  const parsed =
    baseDate instanceof Date
      ? new Date(baseDate.getTime())
      : typeof baseDate === 'number'
      ? new Date(baseDate)
      : new Date(String(baseDate));
  const origin = Number.isFinite(parsed.getTime()) ? parsed : new Date();

  const year = origin.getUTCFullYear();
  const month = origin.getUTCMonth();
  const day = origin.getUTCDate();
  const hours = origin.getUTCHours();
  const minutes = origin.getUTCMinutes();
  const seconds = origin.getUTCSeconds();
  const ms = origin.getUTCMilliseconds();

  const totalMonths = year * 12 + month + safeMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, hours, minutes, seconds, ms));
}

export function inferCycleFromMonthsCount(months: number, fallback: BillingCycle = 'monthly'): BillingCycle {
  const m = Math.round(Number(months) || 0);
  if (m >= 12) return 'yearly';
  if (m >= 6) return 'semiannual';
  if (m >= 3) return 'quarterly';
  if (m === 1) return 'monthly';
  return fallback;
}

export function formatPaidMonthsText(
  months?: number | null,
  lang: SiteLanguageCode = 'pt',
  fallbackCycle?: BillingCycle | string | null
): string {
  const resolved = Math.max(
    1,
    Math.round(Number(months) > 0 ? Number(months) : getCycleMonths(fallbackCycle))
  );
  const isSingular = resolved === 1;
  switch (lang) {
    case 'en':
      return isSingular ? '1 month' : `${resolved} months`;
    case 'es':
      return isSingular ? '1 mes' : `${resolved} meses`;
    case 'fr':
      return `${resolved} mois`;
    case 'de':
      return isSingular ? '1 Monat' : `${resolved} Monate`;
    case 'zh':
      return `${resolved} 个月`;
    default:
      return isSingular ? '1 mês' : `${resolved} meses`;
  }
}

export function formatCycleLabel(
  cycle?: BillingCycle | string | null,
  lang: SiteLanguageCode = 'en'
): string {
  const normalized = normalizeBillingCycle(cycle);
  const dict = BILLING_UI_TRANSLATIONS[lang] || BILLING_UI_TRANSLATIONS.en;
  return dict.cycles[normalized]?.label || BILLING_CYCLE_META[normalized].label;
}

export function formatCycleWithDiscount(
  cycle?: BillingCycle | string | null,
  lang: SiteLanguageCode = 'en'
): string {
  const normalized = normalizeBillingCycle(cycle);
  const dict = BILLING_UI_TRANSLATIONS[lang] || BILLING_UI_TRANSLATIONS.en;
  const localized = dict.cycles[normalized];
  const meta = BILLING_CYCLE_META[normalized];
  const label = localized?.label || meta.label;
  const badgeText = localized?.badgeText ?? meta.badgeText;
  return badgeText ? `${label} (${badgeText})` : label;
}

export function getDefaultCyclePriceUSD(monthlyUSD: number, cycle: BillingCycle): number {
  const safeMonthly = Number.isFinite(monthlyUSD) && monthlyUSD > 0 ? monthlyUSD : 8;
  const meta = BILLING_CYCLE_META[cycle];
  if (cycle === 'monthly') return Math.round(safeMonthly * 100) / 100;
  return Math.round(safeMonthly * meta.months * (1 - meta.defaultDiscountPercent / 100) * 100) / 100;
}

export interface PlanPricingSource {
  id?: SubscriptionPlan | string;
  priceMonthlyValue?: number;
  priceQuarterlyValue?: number;
  priceSemiannualValue?: number;
  priceYearlyValue?: number;
}

export function getCyclePriceUSD(plan: PlanPricingSource | undefined, cycle: BillingCycle): number {
  const safeCycle = normalizeBillingCycle(cycle);
  const defaultMonthly =
    plan?.id === 'careerpilot' ? 30 : plan?.id === 'executive' ? 12 : 8;
  const rawMonthly = Number(plan?.priceMonthlyValue);
  const monthly = Number.isFinite(rawMonthly) && rawMonthly > 0 ? rawMonthly : defaultMonthly;

  if (safeCycle === 'monthly') return monthly;
  if (safeCycle === 'quarterly') {
    const rawQ = Number(plan?.priceQuarterlyValue);
    return Number.isFinite(rawQ) && rawQ > 0 ? rawQ : getDefaultCyclePriceUSD(monthly, 'quarterly');
  }
  if (safeCycle === 'semiannual') {
    const rawS = Number(plan?.priceSemiannualValue);
    return Number.isFinite(rawS) && rawS > 0 ? rawS : getDefaultCyclePriceUSD(monthly, 'semiannual');
  }
  const rawY = Number(plan?.priceYearlyValue);
  return Number.isFinite(rawY) && rawY > 0 ? rawY : getDefaultCyclePriceUSD(monthly, 'yearly');
}

export function getMonthlyEquivalentUSD(plan: PlanPricingSource | undefined, cycle: BillingCycle): number | null {
  const safeCycle = normalizeBillingCycle(cycle);
  if (safeCycle === 'monthly') return null;
  const total = getCyclePriceUSD(plan, safeCycle);
  const months = BILLING_CYCLE_META[safeCycle].months || 1;
  return Math.round((total / months) * 100) / 100;
}

export function detectPixKeyType(key: string): PixKeyType {
  const trimmed = String(key || '').trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return 'evp';
  if (trimmed.includes('@')) return 'email';
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+') || (digits.length >= 12 && digits.length <= 13 && digits.startsWith('55'))) {
    return 'phone';
  }
  if (digits.length === 14) return 'cnpj';
  if (digits.length === 11) return 'cpf';
  return 'evp';
}

export function getPixKeyTypeLabel(
  type?: PixKeyType | string,
  lang: SiteLanguageCode = 'en'
): string {
  const dict = BILLING_UI_TRANSLATIONS[lang] || BILLING_UI_TRANSLATIONS.en;
  const labels = dict.pixKeyTypes;
  switch (type) {
    case 'cpf':
      return labels.cpf;
    case 'cnpj':
      return labels.cnpj;
    case 'email':
      return labels.email;
    case 'phone':
      return labels.phone;
    case 'evp':
      return labels.evp;
    default:
      return labels.default;
  }
}

export function normalizePixKeyForEmv(rawKey: string, explicitType?: PixKeyType): string {
  const trimmed = String(rawKey || '').trim();
  if (!trimmed) return '';
  const detected = detectPixKeyType(trimmed);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
  const type =
    explicitType === 'evp' && !isUuid
      ? detected
      : explicitType || detected;

  if (type === 'cpf' || type === 'cnpj') {
    const digits = trimmed.replace(/\D/g, '');
    return digits || trimmed.replace(/\s+/g, '');
  }
  if (type === 'phone') {
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return trimmed.replace(/\s+/g, '');
    return digits.startsWith('55') ? `+${digits}` : `+55${digits}`;
  }
  if (type === 'email' || type === 'evp') {
    return trimmed.replace(/\s+/g, '').toLowerCase();
  }
  return trimmed.replace(/\s+/g, '');
}

function sanitizeEmvText(value: string, maxLen: number, fallback: string): string {
  const clean = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return clean || fallback;
}

function calculatePixCRC16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generatePixBRCode(
  key: string,
  amountBRL: number,
  merchantName = 'CURRICULO ESTRATEGICO',
  merchantCity = 'SAO PAULO',
  keyType?: PixKeyType,
  txId = 'CVPRO'
): string {
  const normalizedKey = normalizePixKeyForEmv(key, keyType);
  if (!normalizedKey) return '';

  const formatField = (id: string, value: string) => {
    const len = value.length.toString().padStart(2, '0');
    return `${id}${len}${value}`;
  };

  const gui = formatField('00', 'br.gov.bcb.pix');
  const pixKeyField = formatField('01', normalizedKey);
  const merchantAccount = formatField('26', `${gui}${pixKeyField}`);

  const mcc = formatField('52', '0000');
  const currencyCode = formatField('53', '986');
  const amtFormatted = amountBRL > 0 ? formatField('54', amountBRL.toFixed(2)) : '';
  const country = formatField('58', 'BR');
  const name = formatField('59', sanitizeEmvText(merchantName, 25, 'CURRICULO ESTRATEGICO'));
  const city = formatField('60', sanitizeEmvText(merchantCity, 15, 'SAO PAULO'));
  const cleanTxId = sanitizeEmvText(txId, 25, 'CVPRO').replace(/[^A-Z0-9]/g, '') || 'CVPRO';
  const addData = formatField('62', formatField('05', cleanTxId.slice(0, 25)));

  const payloadWithoutCRC = `000201${merchantAccount}${mcc}${currencyCode}${amtFormatted}${country}${name}${city}${addData}6304`;
  const checksum = calculatePixCRC16(payloadWithoutCRC);
  return `${payloadWithoutCRC}${checksum}`;
}
