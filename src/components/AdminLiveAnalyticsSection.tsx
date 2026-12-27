import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  ChevronRight,
  Clock,
  Compass,
  Database,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Globe,
  Laptop,
  Layers,
  Lightbulb,
  MapPin,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Wifi
} from 'lucide-react';
import {
  AnalyticsHistoryEvent,
  FrontendTelemetryData,
  GroupedVisitorSummary,
  TelemetryClickEvent,
  TrackedSessionSummary
} from '../types/adminModules';
import { SaaSOrder } from '../types/cv';
import { fetchVisitorEventsHistory } from '../services/adminModulesService';

export type AnalyticsSubTab = 'live' | 'geo' | 'breakdowns' | 'clicks' | 'visitors' | 'funnel';
export type VisitorGroupingMode = 'accounts' | 'sessions' | 'ip' | 'isp' | 'region' | 'country' | 'source';

interface AdminLiveAnalyticsSectionProps {
  telemetry: FrontendTelemetryData;
  ordersList: SaaSOrder[];
  registeredTotal: number;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  isRefreshingLive: boolean;
  onRefreshLive: () => void;
  children?: React.ReactNode;
}

const COUNTRY_NAMES_PT: Record<string, string> = {
  AO: 'Angola',
  PT: 'Portugal',
  BR: 'Brasil',
  MZ: 'Moçambique',
  CV: 'Cabo Verde',
  GW: 'Guiné-Bissau',
  ST: 'São Tomé e Príncipe',
  TL: 'Timor-Leste',
  GB: 'Reino Unido',
  FR: 'França',
  ES: 'Espanha',
  DE: 'Alemanha',
  IT: 'Itália',
  CH: 'Suíça',
  BE: 'Bélgica',
  NL: 'Países Baixos',
  IE: 'Irlanda',
  LU: 'Luxemburgo',
  US: 'Estados Unidos',
  CA: 'Canadá',
  ZA: 'África do Sul',
  NA: 'Namíbia',
  CD: 'RD Congo',
  NG: 'Nigéria',
  AE: 'Emirados Árabes',
  MO: 'Macau',
  AR: 'Argentina',
  AU: 'Austrália',
  ZZ: 'Desconhecido',
  XX: 'Desconhecido'
};

const PAGE_LABELS_PT: Record<string, string> = {
  home: 'Página Inicial',
  '/': 'Página Inicial',
  editor: 'Editor de CV',
  raw: 'Importação / LinkedIn',
  cover: 'Carta de Apresentação',
  ats: 'ATS Radar',
  tailor: 'Adaptar à Vaga (IA)',
  interview: 'Simulador de Entrevista',
  jobs: 'Vagas Compatíveis',
  'models-cv': 'Galeria de Modelos CV',
  'examples-cv': 'Exemplos de CV',
  'models-cover': 'Modelos de Carta',
  'examples-cover': 'Exemplos de Carta',
  profile: 'Perfil do Utilizador',
  pricing: 'Planos / Checkout',
  checkoutOpened: 'Checkout Aberto',
  step1Personal: 'Passo 1: Dados Pessoais',
  step2Experience: 'Passo 2: Experiência',
  step3Education: 'Passo 3: Formação',
  step4Finish: 'Passo 4: Revisão & Exportar',
  completed: 'CV Concluído',
  authOpened: 'Login / Registo Aberto'
};

const CATEGORY_LABELS_PT: Record<string, string> = {
  navegacao: 'Navegação',
  link: 'Link',
  exportacao: 'Exportação',
  conversao: 'Conversão / Pagamento',
  modelos: 'Modelos',
  ferramenta_ia: 'Ferramentas IA',
  autenticacao: 'Login / Conta',
  botao: 'Botão',
  interacao: 'Interação',
  entrada: 'Entrada',
  saida: 'Saída',
  funil: 'Funil',
  abandono: 'Abandono',
  ux: 'Avaliação UX',
  configuracao: 'Configuração'
};

const EVENT_TYPE_LABELS_PT: Record<AnalyticsHistoryEvent['type'], { label: string; cls: string }> = {
  visit: { label: 'Entrada', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  page_view: { label: 'Página', cls: 'bg-teal-50 text-teal-800 border-teal-200' },
  click: { label: 'Clique', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  stage: { label: 'Etapa', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  checkout: { label: 'Checkout', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  export: { label: 'Export', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  registered: { label: 'Conta', cls: 'bg-purple-50 text-purple-800 border-purple-200' },
  feedback: { label: 'Feedback', cls: 'bg-pink-50 text-pink-800 border-pink-200' },
  session_end: { label: 'Saída', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
};

function countryCodeToFlag(code?: string): string {
  const cc = (code || '').toUpperCase().trim();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ' || cc === 'XX') return '🌐';
  const offset = 127397;
  return String.fromCodePoint(cc.charCodeAt(0) + offset, cc.charCodeAt(1) + offset);
}

function getCountryName(code?: string): string {
  const cc = (code || 'ZZ').toUpperCase().trim();
  return COUNTRY_NAMES_PT[cc] || (cc === 'ZZ' || cc === 'XX' ? 'Desconhecido' : cc);
}

function getCountrySourceLabel(src?: string): { label: string; cls: string } {
  if (src === 'geoip') return { label: 'GeoIP Exacto', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  if (src === 'header') return { label: 'Header Rede/CDN', cls: 'bg-blue-50 text-blue-800 border-blue-200' };
  if (src === 'timezone') return { label: 'Fuso Horário', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  return { label: 'Não detetado', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
}

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

function formatAgo(iso?: string): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '—';
  const diffSec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (diffSec < 10) return 'agora';
  if (diffSec < 60) return `há ${diffSec}s`;
  if (diffSec < 3600) return `há ${Math.floor(diffSec / 60)}min`;
  if (diffSec < 86400) return `há ${Math.floor(diffSec / 3600)}h`;
  return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateTimeFull(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function getUserTypeBadge(type?: string, registered?: boolean): { label: string; cls: string } {
  if (type === 'admin') return { label: 'Admin', cls: 'bg-purple-100 text-purple-900 border-purple-200' };
  if (type === 'paid') return { label: 'Pago', cls: 'bg-amber-100 text-amber-900 border-amber-200' };
  if (type === 'free' || registered) return { label: 'Free', cls: 'bg-blue-100 text-blue-900 border-blue-200' };
  return { label: 'Guest', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function isRegisteredSession(sess: TrackedSessionSummary): boolean {
  if (sess.userEmail && sess.userEmail.trim()) return true;
  return sess.userType === 'paid' || sess.userType === 'admin';
}

function isBounceSession(sess: TrackedSessionSummary): boolean {
  return (
    (Number(sess.pageViewsCount) || 1) <= 1 &&
    (Number(sess.clicksCount) || 0) === 0 &&
    !sess.startedCv &&
    !sess.openedCheckout &&
    !sess.exportedPdf &&
    !sess.exportedWord
  );
}

function getSessionGroupKey(sess: TrackedSessionSummary): string {
  if (isRegisteredSession(sess)) {
    if (sess.userEmail && sess.userEmail.trim()) {
      return `reg:${sess.userEmail.trim().toLowerCase()}`;
    }
    return `reg_vis:${sess.visitorId || sess.sessionId}`;
  }
  return `guest_session:${sess.sessionId}`;
}

function userTypeRank(t?: string): number {
  if (t === 'admin') return 4;
  if (t === 'paid') return 3;
  if (t === 'free') return 2;
  return 1;
}

function getOutcomeBadge(flags: {
  exportedWord?: boolean;
  exportedPdf?: boolean;
  openedCheckout?: boolean;
  completedCv?: boolean;
  startedCv?: boolean;
}): { label: string; cls: string } {
  if (flags.exportedWord && flags.exportedPdf) {
    return { label: 'Word & PDF', cls: 'bg-emerald-100 text-emerald-900' };
  }
  if (flags.exportedPdf) return { label: 'PDF', cls: 'bg-emerald-100 text-emerald-900' };
  if (flags.exportedWord) return { label: 'Word', cls: 'bg-emerald-100 text-emerald-900' };
  if (flags.openedCheckout) return { label: 'Checkout', cls: 'bg-amber-100 text-amber-900' };
  if (flags.completedCv) return { label: 'CV Concluído', cls: 'bg-teal-100 text-teal-900' };
  if (flags.startedCv) return { label: 'A editar CV', cls: 'bg-blue-50 text-blue-800' };
  return { label: 'Explorou', cls: 'bg-slate-100 text-slate-700' };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function addUnique(set: Set<string>, value?: string) {
  const clean = String(value || '').trim();
  if (!clean || clean === '—' || clean === 'desconhecido' || clean === 'unknown' || clean === 'local') return;
  set.add(clean);
}

function buildGroupedVisitorSummaries(sessions: TrackedSessionSummary[]): GroupedVisitorSummary[] {
  const buckets = new Map<string, TrackedSessionSummary[]>();
  for (const s of sessions) {
    if (!s?.sessionId) continue;
    const key = getSessionGroupKey(s);
    const arr = buckets.get(key);
    if (arr) arr.push(s);
    else buckets.set(key, [s]);
  }

  const summaries: GroupedVisitorSummary[] = [];
  buckets.forEach((groupSessions, groupKey) => {
    const sorted = [...groupSessions].sort(
      (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
    );
    const newest = sorted[0];
    const isReg = isRegisteredSession(newest);

    const visitorIds = new Set<string>();
    const countries = new Set<string>();
    const regions = new Set<string>();
    const cities = new Set<string>();
    const ips = new Set<string>();
    const isps = new Set<string>();
    const asns = new Set<string>();
    const timezones = new Set<string>();
    const connectionTypes = new Set<string>();
    const screenResolutions = new Set<string>();
    const sources = new Set<string>();
    const referrers = new Set<string>();
    const utmCampaigns = new Set<string>();
    const devices = new Set<string>();
    const osList = new Set<string>();
    const browsers = new Set<string>();
    const languages = new Set<string>();
    const stages = new Set<string>();
    const clickLabelCounts = new Map<string, number>();

    let firstSeenMs = Number.MAX_SAFE_INTEGER;
    let lastActiveMs = 0;
    let totalDurationSec = 0;
    let totalClicks = 0;
    let totalPageViews = 0;
    let bestType: 'guest' | 'free' | 'paid' | 'admin' = isReg ? 'free' : 'guest';
    let bestEmail: string | undefined;
    let bestName: string | undefined;
    let isOnline = false;
    let startedCv = false;
    let completedCv = false;
    let openedCheckout = false;
    let exportedWord = false;
    let exportedPdf = false;

    for (const s of sorted) {
      addUnique(visitorIds, s.visitorId);
      if (s.country && s.country !== 'ZZ' && s.country !== 'XX') countries.add(s.country.toUpperCase());
      addUnique(regions, s.region);
      addUnique(cities, s.city);
      addUnique(ips, s.ip);
      addUnique(isps, s.isp);
      addUnique(asns, s.asn);
      addUnique(timezones, s.timezone);
      addUnique(connectionTypes, s.connectionType);
      addUnique(screenResolutions, s.screenResolution);
      addUnique(sources, s.source || 'Direto');
      addUnique(referrers, s.referrer);
      addUnique(utmCampaigns, s.utmCampaign);
      addUnique(devices, s.device);
      addUnique(osList, s.os);
      addUnique(browsers, s.browser);
      addUnique(languages, s.language);
      (s.stagesReached || []).forEach((st) => addUnique(stages, st));
      addUnique(stages, s.lastStage);

      (s.recentClicks || []).forEach((lbl) => {
        const clean = String(lbl || '').trim();
        if (!clean) return;
        clickLabelCounts.set(clean, (clickLabelCounts.get(clean) || 0) + 1);
      });

      const stMs = new Date(s.startedAt || s.lastActiveAt).getTime();
      const laMs = new Date(s.lastActiveAt || s.startedAt).getTime();
      if (Number.isFinite(stMs) && stMs < firstSeenMs) firstSeenMs = stMs;
      if (Number.isFinite(laMs) && laMs > lastActiveMs) lastActiveMs = laMs;

      totalDurationSec += Number(s.durationSec) || 0;
      totalClicks += Number(s.clicksCount) || 0;
      totalPageViews += Math.max(1, Number(s.pageViewsCount) || 0);

      if (userTypeRank(s.userType) > userTypeRank(bestType)) {
        if (s.userType !== 'free' || (s.userEmail && s.userEmail.trim())) {
          bestType = s.userType || bestType;
        }
      }
      if (!bestEmail && s.userEmail) bestEmail = s.userEmail;
      if (!bestName && s.userName) bestName = s.userName;
      if (s.isOnline) isOnline = true;
      if (s.startedCv) startedCv = true;
      if (s.completedCv) completedCv = true;
      if (s.openedCheckout) openedCheckout = true;
      if (s.exportedWord) exportedWord = true;
      if (s.exportedPdf) exportedPdf = true;
    }

    if (!bestEmail && bestType === 'free') {
      bestType = 'guest';
    }

    if (countries.size === 0) countries.add('ZZ');
    if (sources.size === 0) sources.add('Direto');

    const topClicks = Array.from(clickLabelCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    const displayName = isReg
      ? bestName || bestEmail || `Conta #${(newest.visitorId || '').slice(-6)}`
      : `Guest #${(newest.sessionId || newest.visitorId || '').slice(-6)}`;

    summaries.push({
      groupKey,
      visitorIds: Array.from(visitorIds),
      displayName,
      userEmail: bestEmail,
      userType: bestType,
      isOnline,
      firstSeenAt:
        Number.isFinite(firstSeenMs) && firstSeenMs < Number.MAX_SAFE_INTEGER
          ? new Date(firstSeenMs).toISOString()
          : newest.startedAt,
      lastActiveAt: lastActiveMs > 0 ? new Date(lastActiveMs).toISOString() : newest.lastActiveAt,
      totalSessions: sorted.length,
      totalDurationSec,
      totalClicks,
      totalPageViews,
      countries: Array.from(countries),
      regions: Array.from(regions),
      cities: Array.from(cities),
      ips: Array.from(ips),
      isps: Array.from(isps),
      asns: Array.from(asns),
      timezones: Array.from(timezones),
      connectionTypes: Array.from(connectionTypes),
      screenResolutions: Array.from(screenResolutions),
      sources: Array.from(sources),
      referrers: Array.from(referrers),
      utmCampaigns: Array.from(utmCampaigns),
      devices: Array.from(devices),
      osList: Array.from(osList),
      browsers: Array.from(browsers),
      languages: Array.from(languages),
      lastPage: newest.currentPage || newest.lastStage || 'home',
      lastAction: newest.lastAction,
      stagesReached: Array.from(stages),
      registered: isReg,
      startedCv,
      completedCv,
      openedCheckout,
      exportedWord,
      exportedPdf,
      topClicks,
      sessions: sorted
    });
  });

  return summaries.sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
  });
}

interface DimensionBreakdownRow {
  key: string;
  label: string;
  subLabel?: string;
  sessions: number;
  guests: number;
  registered: number;
  startedCv: number;
  completedCv: number;
  checkouts: number;
  exports: number;
  bounces: number;
  avgDurationSec: number;
  avgClicks: number;
  lastSeenAt: string;
}

function buildDimensionBreakdown(
  sessions: TrackedSessionSummary[],
  getKey: (s: TrackedSessionSummary) => { key: string; label: string; subLabel?: string }
): DimensionBreakdownRow[] {
  const map = new Map<
    string,
    {
      label: string;
      subLabel?: string;
      sessions: number;
      guests: number;
      registered: number;
      startedCv: number;
      completedCv: number;
      checkouts: number;
      exports: number;
      bounces: number;
      totalDur: number;
      totalClicks: number;
      lastSeenAt: string;
    }
  >();

  for (const s of sessions) {
    const info = getKey(s);
    const cur = map.get(info.key) || {
      label: info.label,
      subLabel: info.subLabel,
      sessions: 0,
      guests: 0,
      registered: 0,
      startedCv: 0,
      completedCv: 0,
      checkouts: 0,
      exports: 0,
      bounces: 0,
      totalDur: 0,
      totalClicks: 0,
      lastSeenAt: s.lastActiveAt || s.startedAt
    };
    const isReg = isRegisteredSession(s);
    cur.sessions += 1;
    if (isReg) cur.registered += 1;
    else cur.guests += 1;
    if (s.startedCv) cur.startedCv += 1;
    if (s.completedCv) cur.completedCv += 1;
    if (s.openedCheckout) cur.checkouts += 1;
    if (s.exportedPdf || s.exportedWord) cur.exports += 1;
    if (isBounceSession(s)) cur.bounces += 1;
    cur.totalDur += Number(s.durationSec) || 0;
    cur.totalClicks += Number(s.clicksCount) || 0;
    if ((s.lastActiveAt || s.startedAt) > cur.lastSeenAt) {
      cur.lastSeenAt = s.lastActiveAt || s.startedAt;
    }
    if (!cur.subLabel && info.subLabel) cur.subLabel = info.subLabel;
    map.set(info.key, cur);
  }

  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      label: v.label,
      subLabel: v.subLabel,
      sessions: v.sessions,
      guests: v.guests,
      registered: v.registered,
      startedCv: v.startedCv,
      completedCv: v.completedCv,
      checkouts: v.checkouts,
      exports: v.exports,
      bounces: v.bounces,
      avgDurationSec: v.sessions > 0 ? Math.round(v.totalDur / v.sessions) : 0,
      avgClicks: v.sessions > 0 ? Number((v.totalClicks / v.sessions).toFixed(1)) : 0,
      lastSeenAt: v.lastSeenAt
    }))
    .sort((a, b) => b.sessions - a.sessions);
}

interface CustomBucketSummary {
  bucketKey: string;
  title: string;
  subtitle: string;
  onlineCount: number;
  sessionsCount: number;
  guestsCount: number;
  registeredCount: number;
  checkoutsCount: number;
  exportsCount: number;
  totalClicks: number;
  avgDurationSec: number;
  lastActiveAt: string;
  sampleSession: TrackedSessionSummary;
  ipsCount: number;
  ispsCount: number;
}

function buildClusterBuckets(
  sessions: TrackedSessionSummary[],
  mode: Exclude<VisitorGroupingMode, 'accounts' | 'sessions'>
): CustomBucketSummary[] {
  const map = new Map<string, TrackedSessionSummary[]>();
  for (const s of sessions) {
    let key = '';
    if (mode === 'ip') key = s.ip || 'Sem IP capturado';
    else if (mode === 'isp') key = s.isp || 'Operadora desconhecida';
    else if (mode === 'region') {
      const cc = (s.country || 'ZZ').toUpperCase();
      key = s.region ? `${s.region} (${cc})` : s.city ? `${s.city} (${cc})` : `Sem província (${cc})`;
    } else if (mode === 'country') {
      key = (s.country || 'ZZ').toUpperCase();
    } else {
      key = s.utmCampaign ? `${s.source || 'Direto'} · ${s.utmCampaign}` : s.source || 'Direto';
    }
    const arr = map.get(key);
    if (arr) arr.push(s);
    else map.set(key, [s]);
  }

  const out: CustomBucketSummary[] = [];
  map.forEach((list, bucketKey) => {
    const sorted = [...list].sort(
      (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
    );
    const newest = sorted[0];
    const ips = new Set<string>();
    const isps = new Set<string>();
    const regions = new Set<string>();
    let onlineCount = 0;
    let guestsCount = 0;
    let registeredCount = 0;
    let checkoutsCount = 0;
    let exportsCount = 0;
    let totalClicks = 0;
    let totalDur = 0;

    for (const s of sorted) {
      if (s.ip) ips.add(s.ip);
      if (s.isp) isps.add(s.isp);
      if (s.region) regions.add(s.region);
      if (s.isOnline) onlineCount += 1;
      if (isRegisteredSession(s)) registeredCount += 1;
      else guestsCount += 1;
      if (s.openedCheckout) checkoutsCount += 1;
      if (s.exportedPdf || s.exportedWord) exportsCount += 1;
      totalClicks += Number(s.clicksCount) || 0;
      totalDur += Number(s.durationSec) || 0;
    }

    let title = bucketKey;
    let subtitle = '';
    if (mode === 'country') {
      title = `${countryCodeToFlag(bucketKey)} ${getCountryName(bucketKey)}`;
      subtitle = `${regions.size || 0} região(ões) · ${isps.size} operadora(s)`;
    } else if (mode === 'ip') {
      subtitle = [
        newest.country && newest.country !== 'ZZ' ? `${countryCodeToFlag(newest.country)} ${getCountryName(newest.country)}` : '',
        newest.region || newest.city || '',
        newest.isp || ''
      ]
        .filter(Boolean)
        .join(' · ') || 'Sem dados GeoIP';
    } else if (mode === 'isp') {
      subtitle = `${ips.size} IP(s) · ${regions.size} província(s)`;
    } else if (mode === 'region') {
      subtitle = `${isps.size} ISP(s) · ${ips.size} IP(s)`;
    } else {
      subtitle = `${ips.size} IP(s) · ${isps.size} ISP(s)`;
    }

    out.push({
      bucketKey,
      title,
      subtitle,
      onlineCount,
      sessionsCount: sorted.length,
      guestsCount,
      registeredCount,
      checkoutsCount,
      exportsCount,
      totalClicks,
      avgDurationSec: sorted.length > 0 ? Math.round(totalDur / sorted.length) : 0,
      lastActiveAt: newest.lastActiveAt || newest.startedAt,
      sampleSession: newest,
      ipsCount: ips.size,
      ispsCount: isps.size
    });
  });

  return out.sort((a, b) => {
    if (a.onlineCount !== b.onlineCount) return b.onlineCount - a.onlineCount;
    return b.sessionsCount - a.sessionsCount;
  });
}

export const AdminLiveAnalyticsSection: React.FC<AdminLiveAnalyticsSectionProps> = ({
  telemetry,
  ordersList,
  registeredTotal,
  autoRefresh,
  onToggleAutoRefresh,
  isRefreshingLive,
  onRefreshLive,
  children
}) => {
  const [subTab, setSubTab] = useState<AnalyticsSubTab>('live');

  // Global Multi-Criteria Filter Bar state
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'online' | 'guest' | 'free' | 'paid' | 'admin'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [ispFilter, setIspFilter] = useState<string>('all');
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'mobile' | 'desktop' | 'tablet'>('all');
  const [osFilter, setOsFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'exported' | 'checkout' | 'completed' | 'started' | 'bounce'>('all');
  const [visitorSearch, setVisitorSearch] = useState<string>('');
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);

  const [groupingMode, setGroupingMode] = useState<VisitorGroupingMode>('accounts');
  const [breakdownDim, setBreakdownDim] = useState<
    'region' | 'isp' | 'device' | 'os' | 'browser' | 'connection' | 'source' | 'userType' | 'page'
  >('region');
  const [clickSearch, setClickSearch] = useState<string>('');

  // Selected visitor detail view
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [visitorEvents, setVisitorEvents] = useState<AnalyticsHistoryEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(false);
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | 'click' | 'page_view' | 'conversion'>('all');

  const livePresence = telemetry.livePresence || {
    onlineNow: 0,
    onlineGuests: 0,
    onlineFree: 0,
    onlinePaid: 0,
    onlineAdmins: 0,
    onlineByCountry: {},
    onlineByPage: {},
    activeVisitors: [],
    updatedAt: telemetry.lastUpdated
  };

  // Merge activeVisitors into totalSessions so live attributes (online flag, GeoIP) are always reflected
  const allSessions = useMemo<TrackedSessionSummary[]>(() => {
    const map = new Map<string, TrackedSessionSummary>();
    for (const s of telemetry.recentSessions || []) {
      if (s?.sessionId) map.set(s.sessionId, s);
    }
    for (const v of livePresence.activeVisitors || []) {
      if (!v?.sessionId) continue;
      const prev = map.get(v.sessionId);
      map.set(v.sessionId, prev ? { ...prev, ...v, isOnline: true } : { ...v, isOnline: true });
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
    );
  }, [telemetry.recentSessions, livePresence.activeVisitors]);

  // Dynamic filter dropdown options derived from all recorded sessions
  const filterOptions = useMemo(() => {
    const countries = new Set<string>();
    const regions = new Set<string>();
    const cities = new Set<string>();
    const isps = new Set<string>();
    const osSet = new Set<string>();
    const sources = new Set<string>();
    for (const s of allSessions) {
      if (s.country && s.country !== 'ZZ' && s.country !== 'XX') countries.add(s.country.toUpperCase());
      if (s.region) regions.add(s.region);
      if (s.city) cities.add(s.city);
      if (s.isp) isps.add(s.isp);
      if (s.os) osSet.add(s.os);
      if (s.source) sources.add(s.source);
    }
    return {
      countries: Array.from(countries).sort(),
      regions: Array.from(regions).sort(),
      cities: Array.from(cities).sort(),
      isps: Array.from(isps).sort(),
      osList: Array.from(osSet).sort(),
      sources: Array.from(sources).sort()
    };
  }, [allSessions]);

  const activeFiltersCount = useMemo(() => {
    let n = 0;
    if (periodFilter !== 'all') n += 1;
    if (userTypeFilter !== 'all') n += 1;
    if (countryFilter !== 'all') n += 1;
    if (regionFilter !== 'all') n += 1;
    if (cityFilter !== 'all') n += 1;
    if (ispFilter !== 'all') n += 1;
    if (deviceFilter !== 'all') n += 1;
    if (osFilter !== 'all') n += 1;
    if (sourceFilter !== 'all') n += 1;
    if (outcomeFilter !== 'all') n += 1;
    if (visitorSearch.trim()) n += 1;
    return n;
  }, [
    periodFilter,
    userTypeFilter,
    countryFilter,
    regionFilter,
    cityFilter,
    ispFilter,
    deviceFilter,
    osFilter,
    sourceFilter,
    outcomeFilter,
    visitorSearch
  ]);

  const resetAllFilters = () => {
    setPeriodFilter('all');
    setUserTypeFilter('all');
    setCountryFilter('all');
    setRegionFilter('all');
    setCityFilter('all');
    setIspFilter('all');
    setDeviceFilter('all');
    setOsFilter('all');
    setSourceFilter('all');
    setOutcomeFilter('all');
    setVisitorSearch('');
  };

  // Filtered sessions drive all breakdowns, visitor views, and filtered KPIs
  const filteredSessions = useMemo<TrackedSessionSummary[]>(() => {
    const q = visitorSearch.trim().toLowerCase();
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    return allSessions.filter((sess) => {
      if (periodFilter !== 'all') {
        const t = new Date(sess.lastActiveAt || sess.startedAt).getTime();
        if (!Number.isFinite(t)) return false;
        if (periodFilter === 'today' && t < todayMs) return false;
        if (periodFilter === '7d' && t < nowMs - 7 * 86400000) return false;
        if (periodFilter === '30d' && t < nowMs - 30 * 86400000) return false;
      }

      const reg = isRegisteredSession(sess);
      const effectiveType = reg ? sess.userType || 'free' : 'guest';
      if (userTypeFilter === 'online' && !sess.isOnline) return false;
      if (userTypeFilter === 'guest' && reg) return false;
      if (userTypeFilter === 'free' && effectiveType !== 'free') return false;
      if (userTypeFilter === 'paid' && effectiveType !== 'paid') return false;
      if (userTypeFilter === 'admin' && effectiveType !== 'admin') return false;

      if (countryFilter !== 'all' && (sess.country || 'ZZ').toUpperCase() !== countryFilter) return false;
      if (regionFilter !== 'all' && (sess.region || '') !== regionFilter) return false;
      if (cityFilter !== 'all' && (sess.city || '') !== cityFilter) return false;
      if (ispFilter !== 'all' && (sess.isp || '') !== ispFilter) return false;
      if (deviceFilter !== 'all' && sess.device !== deviceFilter) return false;
      if (osFilter !== 'all' && sess.os !== osFilter) return false;
      if (sourceFilter !== 'all' && (sess.source || 'Direto') !== sourceFilter) return false;

      if (outcomeFilter === 'exported' && !(sess.exportedPdf || sess.exportedWord)) return false;
      if (outcomeFilter === 'checkout' && !sess.openedCheckout) return false;
      if (outcomeFilter === 'completed' && !sess.completedCv) return false;
      if (outcomeFilter === 'started' && !sess.startedCv) return false;
      if (outcomeFilter === 'bounce' && !isBounceSession(sess)) return false;

      if (!q) return true;
      return `${sess.ip || ''} ${sess.country || ''} ${getCountryName(sess.country)} ${sess.region || ''} ${sess.city || ''} ${sess.isp || ''} ${sess.org || ''} ${sess.asn || ''} ${sess.timezone || ''} ${sess.connectionType || ''} ${sess.screenResolution || ''} ${sess.userEmail || ''} ${sess.userName || ''} ${sess.source || ''} ${sess.utmCampaign || ''} ${sess.referrer || ''} ${sess.device} ${sess.os} ${sess.browser} ${sess.currentPage || ''} ${sess.lastAction || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    allSessions,
    periodFilter,
    userTypeFilter,
    countryFilter,
    regionFilter,
    cityFilter,
    ispFilter,
    deviceFilter,
    osFilter,
    sourceFilter,
    outcomeFilter,
    visitorSearch
  ]);

  const groupedVisitors = useMemo(
    () => buildGroupedVisitorSummaries(filteredSessions),
    [filteredSessions]
  );

  const allGroupedVisitors = useMemo(
    () => buildGroupedVisitorSummaries(allSessions),
    [allSessions]
  );

  const clusterBuckets = useMemo(() => {
    if (groupingMode === 'accounts' || groupingMode === 'sessions') return [];
    return buildClusterBuckets(filteredSessions, groupingMode);
  }, [filteredSessions, groupingMode]);

  const selectedVisitor = useMemo<GroupedVisitorSummary | null>(() => {
    if (!selectedGroupKey) return null;
    const direct = allGroupedVisitors.find((g) => g.groupKey === selectedGroupKey);
    if (direct) return direct;
    const matchInLive = livePresence.activeVisitors.find(
      (v) => getSessionGroupKey(v) === selectedGroupKey || `guest_session:${v.sessionId}` === selectedGroupKey
    );
    if (matchInLive) return buildGroupedVisitorSummaries([matchInLive])[0] || null;
    return null;
  }, [allGroupedVisitors, livePresence.activeVisitors, selectedGroupKey]);

  const openVisitorDetailBySession = (sess: TrackedSessionSummary) => {
    setSelectedGroupKey(getSessionGroupKey(sess));
    setEventTypeFilter('all');
  };

  const openVisitorDetailByClick = (click: TelemetryClickEvent) => {
    const matchSess = allSessions.find((s) => s.sessionId === click.sessionId);
    if (matchSess) {
      openVisitorDetailBySession(matchSess);
      return;
    }
    if (click.userEmail && click.userType !== 'guest') {
      const regKey = `reg:${click.userEmail.trim().toLowerCase()}`;
      setSelectedGroupKey(regKey);
      setEventTypeFilter('all');
      return;
    }
    setSelectedGroupKey(`guest_session:${click.sessionId}`);
    setEventTypeFilter('all');
  };

  useEffect(() => {
    let active = true;
    if (!selectedVisitor) {
      setVisitorEvents([]);
      setLoadingEvents(false);
      return;
    }
    const sessionIds = selectedVisitor.sessions.map((s) => s.sessionId);
    setLoadingEvents(true);
    fetchVisitorEventsHistory(sessionIds)
      .then((dbEvents) => {
        if (!active) return;
        setVisitorEvents(dbEvents);
      })
      .catch(() => {
        if (!active) return;
        setVisitorEvents([]);
      })
      .finally(() => {
        if (!active) return;
        setLoadingEvents(false);
      });
    return () => {
      active = false;
    };
  }, [selectedVisitor]);

  const mergedTimelineEvents = useMemo<AnalyticsHistoryEvent[]>(() => {
    if (!selectedVisitor) return [];
    const sessIdSet = new Set(selectedVisitor.sessions.map((s) => s.sessionId));
    const map = new Map<string, AnalyticsHistoryEvent>();
    for (const ev of visitorEvents) {
      map.set(ev.id, ev);
    }
    for (const c of telemetry.recentClicks || []) {
      if (!sessIdSet.has(c.sessionId)) continue;
      const syntheticKey = `live_${c.sessionId}_${c.timestamp}_${c.target}`;
      const alreadyExists = Array.from(map.values()).some(
        (ev) =>
          ev.sessionId === c.sessionId &&
          ev.type === 'click' &&
          ev.target === c.target &&
          Math.abs(new Date(ev.timestamp).getTime() - new Date(c.timestamp).getTime()) < 2000
      );
      if (!alreadyExists) {
        map.set(syntheticKey, {
          id: syntheticKey,
          sessionId: c.sessionId,
          visitorId: c.visitorId,
          type: 'click',
          timestamp: c.timestamp,
          page: c.page,
          target: c.target,
          label: c.label,
          category: c.category,
          ip: c.ip,
          country: c.country,
          city: c.city
        });
      }
    }
    const sorted = Array.from(map.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    if (eventTypeFilter === 'all') return sorted;
    if (eventTypeFilter === 'click') return sorted.filter((e) => e.type === 'click');
    if (eventTypeFilter === 'page_view') {
      return sorted.filter((e) => e.type === 'page_view' || e.type === 'visit' || e.type === 'session_end');
    }
    return sorted.filter(
      (e) => e.type === 'checkout' || e.type === 'export' || e.type === 'registered' || e.type === 'stage'
    );
  }, [eventTypeFilter, selectedVisitor, telemetry.recentClicks, visitorEvents]);

  const timelineClickSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of mergedTimelineEvents) {
      if (ev.type !== 'click') continue;
      const lbl = (ev.label || ev.target || '').trim();
      if (!lbl) continue;
      counts.set(lbl, (counts.get(lbl) || 0) + 1);
    }
    if (counts.size === 0 && selectedVisitor) {
      return selectedVisitor.topClicks;
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [mergedTimelineEvents, selectedVisitor]);

  // Filtered Statistics KPIs
  const sessionStats = useMemo(() => {
    const total = filteredSessions.length;
    let guests = 0;
    let reg = 0;
    let paid = 0;
    let started = 0;
    let completed = 0;
    let checkouts = 0;
    let exports = 0;
    let bounces = 0;
    let mobile = 0;
    let desktop = 0;
    let geoipEnriched = 0;
    let engagedDurSum = 0;
    let engagedCount = 0;
    let clicksSum = 0;
    const uniqueIps = new Set<string>();
    const uniqueIsps = new Set<string>();
    const uniqueRegions = new Set<string>();

    for (const s of filteredSessions) {
      const isReg = isRegisteredSession(s);
      if (isReg) {
        reg += 1;
        if (s.userType === 'paid') paid += 1;
      } else {
        guests += 1;
      }
      if (s.startedCv) started += 1;
      if (s.completedCv) completed += 1;
      if (s.openedCheckout) checkouts += 1;
      if (s.exportedPdf || s.exportedWord) exports += 1;
      if (isBounceSession(s)) bounces += 1;
      if (s.device === 'mobile') mobile += 1;
      else if (s.device === 'desktop') desktop += 1;
      if (s.countrySource === 'geoip' || s.isp || s.region) geoipEnriched += 1;
      if ((Number(s.durationSec) || 0) > 2) {
        engagedDurSum += Number(s.durationSec) || 0;
        engagedCount += 1;
      }
      clicksSum += Number(s.clicksCount) || 0;
      if (s.ip && s.ip !== 'local') uniqueIps.add(s.ip);
      if (s.isp) uniqueIsps.add(s.isp);
      if (s.region) uniqueRegions.add(`${s.region} (${s.country || 'ZZ'})`);
    }

    return {
      total,
      guests,
      reg,
      paid,
      started,
      completed,
      checkouts,
      exports,
      bounces,
      bounceRate: total > 0 ? Math.round((bounces / total) * 100) : 0,
      checkoutToExportRate: checkouts > 0 ? Math.round((exports / checkouts) * 100) : 0,
      visitToCheckoutRate: total > 0 ? Math.round((checkouts / total) * 100) : 0,
      mobilePct: total > 0 ? Math.round((mobile / total) * 100) : 0,
      desktopPct: total > 0 ? Math.round((desktop / total) * 100) : 0,
      geoipPct: total > 0 ? Math.round((geoipEnriched / total) * 100) : 0,
      avgDurationSec: engagedCount > 0 ? Math.round(engagedDurSum / engagedCount) : 0,
      clicksSum,
      uniqueIps: uniqueIps.size,
      uniqueIsps: uniqueIsps.size,
      uniqueRegions: uniqueRegions.size
    };
  }, [filteredSessions]);

  // Dimension breakdowns driven by filteredSessions
  const breakdowns = useMemo(() => {
    const byCountry = buildDimensionBreakdown(filteredSessions, (s) => {
      const cc = (s.country || 'ZZ').toUpperCase();
      return { key: cc, label: `${countryCodeToFlag(cc)} ${getCountryName(cc)}`, subLabel: s.city };
    });
    const byRegion = buildDimensionBreakdown(filteredSessions, (s) => {
      const cc = (s.country || 'ZZ').toUpperCase();
      if (!s.region) {
        return {
          key: `__none_${cc}`,
          label: `Sem província (${getCountryName(cc)})`,
          subLabel: s.city || 'Apenas fuso horário/proxy'
        };
      }
      return {
        key: `${s.region}|${cc}`,
        label: s.region,
        subLabel: `${countryCodeToFlag(cc)} ${getCountryName(cc)}${s.city ? ` · ${s.city}` : ''}`
      };
    });
    const byCity = buildDimensionBreakdown(filteredSessions, (s) => {
      const cc = (s.country || 'ZZ').toUpperCase();
      if (!s.city) return { key: `__nocity_${cc}`, label: `Sem cidade (${cc})` };
      return {
        key: `${s.city}|${cc}`,
        label: s.city,
        subLabel: `${s.region ? `${s.region}, ` : ''}${getCountryName(cc)}`
      };
    });
    const byIsp = buildDimensionBreakdown(filteredSessions, (s) => {
      if (!s.isp) return { key: '__noisp', label: 'ISP ainda não detetado', subLabel: 'Sessão antiga ou local' };
      return {
        key: s.isp,
        label: s.isp,
        subLabel: [s.asn, s.org && s.org !== s.isp ? s.org : ''].filter(Boolean).join(' · ')
      };
    });
    const byDevice = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.device || 'desktop',
      label: s.device === 'mobile' ? 'Telemóvel (Mobile)' : s.device === 'tablet' ? 'Tablet' : 'Computador (Desktop)'
    }));
    const byOs = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.os || 'Outro',
      label: s.os || 'Outro'
    }));
    const byBrowser = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.browser || 'Outro',
      label: s.browser || 'Outro'
    }));
    const byConnection = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.connectionType || 'desconhecida',
      label: s.connectionType ? s.connectionType.toUpperCase() : 'Não reportado pela API de rede'
    }));
    const bySource = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.utmCampaign ? `${s.source || 'Direto'}|${s.utmCampaign}` : s.source || 'Direto',
      label: s.source || 'Direto',
      subLabel: s.utmCampaign ? `Campanha: ${s.utmCampaign}` : undefined
    }));
    const byUserType = buildDimensionBreakdown(filteredSessions, (s) => {
      const reg = isRegisteredSession(s);
      const t = reg ? s.userType || 'free' : 'guest';
      const labels: Record<string, string> = {
        guest: 'Guest (Anónimo)',
        free: 'Free (Registado)',
        paid: 'Pago (Pro / VIP)',
        admin: 'Administrador'
      };
      return { key: t, label: labels[t] || t };
    });
    const byPage = buildDimensionBreakdown(filteredSessions, (s) => {
      const pg = s.currentPage || s.lastStage || 'home';
      return { key: pg, label: PAGE_LABELS_PT[pg] || pg, subLabel: pg };
    });
    const byScreen = buildDimensionBreakdown(filteredSessions, (s) => ({
      key: s.screenResolution || 'desconhecida',
      label: s.screenResolution || 'Não reportada'
    }));

    return {
      byCountry,
      byRegion,
      byCity,
      byIsp,
      byDevice,
      byOs,
      byBrowser,
      byConnection,
      bySource,
      byUserType,
      byPage,
      byScreen
    };
  }, [filteredSessions]);

  const realCountriesCount = useMemo(
    () => breakdowns.byCountry.filter((c) => c.key && c.key !== 'ZZ' && c.key !== 'XX').length,
    [breakdowns.byCountry]
  );

  const pageViewsList = useMemo(() => {
    return Object.entries(telemetry.pageViews || {})
      .sort(([, a], [, b]) => b - a)
      .slice(0, 14);
  }, [telemetry.pageViews]);

  const topClicksList = useMemo(() => {
    const entries = Object.entries(telemetry.clickEvents || {}).map(([key, val]) => ({
      key,
      count: Number(val?.count) || 0,
      category: val?.category || 'interacao',
      label: val?.label || key,
      lastClickedAt: val?.lastClickedAt || ''
    }));
    return entries.sort((a, b) => b.count - a.count).slice(0, 24);
  }, [telemetry.clickEvents]);

  const recentClicksList = useMemo<TelemetryClickEvent[]>(() => {
    const list = Array.isArray(telemetry.recentClicks) ? telemetry.recentClicks : [];
    const q = clickSearch.trim().toLowerCase();
    if (!q) return list.slice(0, 100);
    return list
      .filter((c) =>
        `${c.label} ${c.target} ${c.page} ${c.category} ${c.ip} ${c.country} ${c.userEmail || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 100);
  }, [telemetry.recentClicks, clickSearch]);

  const hourlyBars = useMemo(() => {
    const map = telemetry.hourlyTraffic || {};
    const now = new Date();
    const out: Array<{ label: string; visits: number; clicks: number; key: string }> = [];
    for (let i = 23; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 3600 * 1000);
      const ymdHour = d.toISOString().slice(0, 13);
      const bucket = map[ymdHour] || { visits: 0, clicks: 0, guests: 0, registered: 0 };
      out.push({
        key: ymdHour,
        label: `${String(d.getHours()).padStart(2, '0')}h`,
        visits: Number(bucket.visits) || 0,
        clicks: Number(bucket.clicks) || 0
      });
    }
    return out;
  }, [telemetry.hourlyTraffic]);

  const hourlyMax = Math.max(1, ...hourlyBars.map((b) => Math.max(b.visits, b.clicks > 0 ? 1 : 0)));

  const guestSessions = Number(telemetry.guestSessionsCount) || allSessions.filter((s) => !isRegisteredSession(s)).length;
  const regSessions = Number(telemetry.registeredSessionsCount) || allSessions.filter((s) => isRegisteredSession(s)).length;
  const totalClicks = Number(telemetry.totalClicksCount) || topClicksList.reduce((acc, c) => acc + c.count, 0);
  const blockedUploadsCount = Number(telemetry.blockedMaliciousUploads) || 0;
  const blockedUploadsList = telemetry.recentBlockedUploads || [];

  // Expanded Automatic Insights & Improvement Suggestions
  const insights = useMemo(() => {
    const list: Array<{ severity: 'high' | 'medium' | 'ok'; category: string; title: string; action: string }> = [];

    if (blockedUploadsCount > 0) {
      list.push({
        severity: 'high',
        category: 'Segurança',
        title: `${blockedUploadsCount} tentativa(s) de comprovativo suspeito bloqueada(s)`,
        action: 'O antivírus interno barrou ficheiros fora do padrão ou com scripts ocultos. Reveja os IPs na tabela de segurança abaixo.'
      });
    }

    const totalVisits = sessionStats.total || telemetry.siteVisitsCount || 0;
    const checkoutCount = sessionStats.checkouts || telemetry.checkoutOpenedCount || 0;
    const paidOrders = ordersList.filter((o) => o.status === 'paid').length;
    const pendingOrders = ordersList.filter((o) => o.status === 'pending' && o.receiptUrl).length;

    if (pendingOrders > 0) {
      list.push({
        severity: 'high',
        category: 'Receita',
        title: `${pendingOrders} pagamento(s) com comprovativo aguardando aprovação`,
        action: 'Abra o módulo Faturas & Pedidos e filtre por "Com comprovativo" para validar e ativar o plano do cliente.'
      });
    }

    if (checkoutCount >= 3 && paidOrders / Math.max(checkoutCount, 1) < 0.25) {
      list.push({
        severity: 'high',
        category: 'Checkout',
        title: `Taxa de conversão no checkout baixa (${Math.round((paidOrders / Math.max(checkoutCount, 1)) * 100)}%)`,
        action: 'Simplifique instruções de Multicaixa Express / IBAN / Pix, destaque ativação imediata e teste um cupão de boas-vindas.'
      });
    }

    if (sessionStats.total >= 5 && sessionStats.bounceRate >= 55) {
      list.push({
        severity: 'high',
        category: 'Retenção',
        title: `Taxa de rejeição elevada (${sessionStats.bounceRate}% saem na 1.ª página sem clicar)`,
        action: 'Teste tornar a promessa acima da dobra ainda mais direta e reduza o peso inicial das imagens/secções em redes móveis 3G/4G.'
      });
    }

    const mobileRow = breakdowns.byDevice.find((d) => d.key === 'mobile');
    const desktopRow = breakdowns.byDevice.find((d) => d.key === 'desktop');
    if (
      mobileRow &&
      desktopRow &&
      mobileRow.sessions >= 4 &&
      desktopRow.sessions >= 2 &&
      mobileRow.exports / mobileRow.sessions < (desktopRow.exports / desktopRow.sessions) * 0.5
    ) {
      list.push({
        severity: 'medium',
        category: 'Mobile UX',
        title: 'Desktop converte mais que Telemóvel em exportações',
        action: 'Reveja o tamanho do botão principal e o fluxo de upload de CV em ecrãs de 360px–390px para eliminar atrito no toque.'
      });
    } else if (sessionStats.total >= 5 && sessionStats.mobilePct >= 60) {
      list.push({
        severity: 'medium',
        category: 'Tráfego Mobile',
        title: `${sessionStats.mobilePct}% das sessões analisadas acedem por telemóvel`,
        action: 'Priorize testes em Android/iOS, botões de upload grandes e checkout simplificado para Multicaixa Express.'
      });
    }

    const slowNetSessions = filteredSessions.filter((s) => s.connectionType === '2g' || s.connectionType === '3g' || s.connectionType === 'slow-2g');
    if (slowNetSessions.length >= 2) {
      const slowBounce = Math.round((slowNetSessions.filter(isBounceSession).length / slowNetSessions.length) * 100);
      list.push({
        severity: slowBounce >= 50 ? 'high' : 'medium',
        category: 'Performance Rede',
        title: `${slowNetSessions.length} acessos em rede móvel lenta (2G/3G) — ${slowBounce}% de rejeição`,
        action: 'Considere reduzir imagens pesadas na página inicial e manter o upload de CV leve para utilizadores fora de centros urbanos.'
      });
    }

    if (totalVisits >= 8 && guestSessions / Math.max(guestSessions + regSessions, 1) >= 0.75) {
      list.push({
        severity: 'medium',
        category: 'Captação',
        title: 'Maioria dos visitantes permanece como Guest sem criar conta',
        action: 'Destaque o ganho imediato após subir o CV ("Ver a minha nota ATS grátis") para incentivar o registo gratuito.'
      });
    }

    const regionWithCheckoutNoExport = breakdowns.byRegion.find(
      (r) => !r.key.startsWith('__none_') && r.checkouts >= 2 && r.exports === 0
    );
    if (regionWithCheckoutNoExport) {
      list.push({
        severity: 'medium',
        category: 'Regional',
        title: `${regionWithCheckoutNoExport.label} teve ${regionWithCheckoutNoExport.checkouts} checkouts sem exportação`,
        action: `Verifique métodos de pagamento locais e clareza do preço para utilizadores em ${regionWithCheckoutNoExport.label}.`
      });
    }

    const topDrop = Object.entries(telemetry.dropOffReasons || {}).sort(([, a], [, b]) => b - a)[0];
    if (topDrop && topDrop[1] >= 2) {
      list.push({
        severity: 'medium',
        category: 'Funil',
        title: `Principal ponto de abandono: ${topDrop[0]} (${topDrop[1]}x)`,
        action: 'Consulte a aba Funil & UX para atuar diretamente na etapa com maior saída.'
      });
    }

    const aoSessions = allSessions.filter((s) => (s.country || '').toUpperCase() === 'AO');
    if (aoSessions.length > 0) {
      list.push({
        severity: 'ok',
        category: 'Geolocalização Angola',
        title: `GeoIP + ISP ativos (${aoSessions.length} sessão(ões) de Angola capturadas)`,
        action: 'Nota técnica: operadoras móveis angolanas (Unitel, Africell, Movicel) por vezes encaminham tráfego CGNAT de Cabinda e outras províncias através de gateways em Luanda; quando a rede usa saída regional, a província exata (ex.: Cabinda) e a operadora/ASN ficam visíveis na aba Visitantes & IP.'
      });
    }

    if (list.length === 0) {
      list.push({
        severity: 'ok',
        category: 'Monitorização',
        title: 'Telemetria avançada e GeoIP ativos na base de dados',
        action: 'Clique em qualquer sessão ou utilize os filtros acima para segmentar por província, ISP, dispositivo ou origem.'
      });
    }

    return list;
  }, [
    allSessions,
    blockedUploadsCount,
    breakdowns.byDevice,
    breakdowns.byRegion,
    filteredSessions,
    guestSessions,
    ordersList,
    regSessions,
    sessionStats,
    telemetry.checkoutOpenedCount,
    telemetry.dropOffReasons,
    telemetry.siteVisitsCount
  ]);

  const handleExportVisitorsCsv = () => {
    const headers = [
      'Online',
      'Tipo',
      'Email',
      'Nome',
      'SessionID',
      'VisitorID',
      'IP',
      'Pais',
      'FonteGeo',
      'Provincia_Regiao',
      'Cidade',
      'CodigoPostal',
      'Latitude',
      'Longitude',
      'FusoHorario',
      'ISP_Operadora',
      'Organizacao',
      'ASN',
      'TipoLigacao',
      'ResolucaoEcra',
      'Idioma',
      'Origem',
      'Referrer',
      'UTM',
      'Dispositivo',
      'SO',
      'Browser',
      'HoraEntrada',
      'UltimaAtividade',
      'PaginaAtual',
      'UltimaAcao',
      'Cliques',
      'PaginasVistas',
      'DuracaoSeg',
      'ExportouPDF',
      'ExportouWord',
      'AbriuCheckout'
    ];
    const rows = filteredSessions.map((s) => [
      s.isOnline ? 'Sim' : 'Não',
      isRegisteredSession(s) ? s.userType || 'free' : 'guest',
      s.userEmail || '',
      s.userName || '',
      s.sessionId,
      s.visitorId,
      s.ip || '',
      getCountryName(s.country),
      s.countrySource || 'unknown',
      s.region || '',
      s.city || '',
      s.postal || '',
      s.latitude ?? '',
      s.longitude ?? '',
      s.timezone || '',
      s.isp || '',
      s.org || '',
      s.asn || '',
      s.connectionType || '',
      s.screenResolution || '',
      s.language || '',
      s.source || 'Direto',
      s.referrer || '',
      s.utmCampaign || '',
      s.device,
      s.os,
      s.browser,
      s.startedAt,
      s.lastActiveAt || s.startedAt,
      s.currentPage || s.lastStage,
      s.lastAction || '',
      s.clicksCount || 0,
      s.pageViewsCount || 0,
      s.durationSec || 0,
      s.exportedPdf ? 'Sim' : 'Não',
      s.exportedWord ? 'Sim' : 'Não',
      s.openedCheckout ? 'Sim' : 'Não'
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visitantes-analytics-completo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const totalClicksSum = Math.max(1, topClicksList.reduce((acc, c) => acc + c.count, 0));
  const totalPageViewsSum = Math.max(1, pageViewsList.reduce((acc, [, v]) => acc + v, 0));
  const dbSync = telemetry.dbSyncStatus;

  const activeBreakdownRows = useMemo(() => {
    switch (breakdownDim) {
      case 'region':
        return breakdowns.byRegion;
      case 'isp':
        return breakdowns.byIsp;
      case 'device':
        return breakdowns.byDevice;
      case 'os':
        return breakdowns.byOs;
      case 'browser':
        return breakdowns.byBrowser;
      case 'connection':
        return breakdowns.byConnection;
      case 'source':
        return breakdowns.bySource;
      case 'userType':
        return breakdowns.byUserType;
      case 'page':
        return breakdowns.byPage;
      default:
        return breakdowns.byRegion;
    }
  }, [breakdownDim, breakdowns]);

  // DEDICATED VISITOR / GUEST SESSION DETAIL PAGE
  if (selectedVisitor) {
    const badge = getUserTypeBadge(selectedVisitor.userType, selectedVisitor.registered);
    const outcome = getOutcomeBadge(selectedVisitor);
    const maxClickCount = Math.max(1, ...timelineClickSummary.map((c) => c.count));
    const latestSess = selectedVisitor.sessions[0];
    const geoSrcMeta = getCountrySourceLabel(latestSess?.countrySource);
    const hasCoords =
      typeof latestSess?.latitude === 'number' &&
      typeof latestSess?.longitude === 'number' &&
      Number.isFinite(latestSess.latitude) &&
      Number.isFinite(latestSess.longitude);

    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedGroupKey(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar à Lista</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {selectedVisitor.isOnline ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Online Agora
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-mono">
                  Visto {formatAgo(selectedVisitor.lastActiveAt)}
                </span>
              )}
              <span className={`px-2 py-1 rounded border text-[11px] font-bold ${badge.cls}`}>
                {selectedVisitor.registered ? badge.label : 'Guest · Sessão Individual'}
              </span>
              <span className={`px-2 py-1 rounded text-[11px] font-bold ${outcome.cls}`}>
                {outcome.label}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="min-w-0">
              <h3 className="text-lg font-black text-slate-900 truncate">{selectedVisitor.displayName}</h3>
              <p className="text-xs text-slate-500 mt-0.5 break-all">
                {selectedVisitor.registered ? (
                  <>
                    Conta registada{selectedVisitor.userEmail ? ` · ${selectedVisitor.userEmail}` : ''} ·{' '}
                    <span className="font-semibold text-slate-700">
                      {selectedVisitor.totalSessions} sessão(ões) agrupada(s)
                    </span>
                  </>
                ) : (
                  <>
                    Visitante não registado (mantido separado de outros Guests) · Sessão:{' '}
                    <span className="font-mono text-slate-700">{latestSess?.sessionId}</span>
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase text-slate-400">Entrada</div>
                <div className="text-[11px] font-mono font-bold text-slate-900 mt-0.5 whitespace-nowrap">
                  {formatDateTimeShort(selectedVisitor.firstSeenAt)}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase text-slate-400">Tempo Total</div>
                <div className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                  {formatDurationShort(selectedVisitor.totalDurationSec)}
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase text-blue-700">Cliques</div>
                <div className="text-xs font-mono font-bold text-blue-900 mt-0.5">
                  {Math.max(selectedVisitor.totalClicks, mergedTimelineEvents.filter((e) => e.type === 'click').length)}
                </div>
              </div>
              <div className="bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase text-teal-700">Páginas</div>
                <div className="text-xs font-mono font-bold text-teal-900 mt-0.5">
                  {selectedVisitor.totalPageViews}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rich Context Info Cards (GeoIP, ISP/Operadora, Coordenadas, Rede, Origem, Hardware) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-indigo-600" />
                <span>Geolocalização Exacta</span>
              </div>
              <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold ${geoSrcMeta.cls}`}>
                {geoSrcMeta.label}
              </span>
            </div>
            <div className="text-xs text-slate-800 space-y-1">
              <div className="font-semibold">
                {selectedVisitor.countries.map((cc) => `${countryCodeToFlag(cc)} ${getCountryName(cc)}`).join(', ')}
              </div>
              <div className="text-[11px] text-slate-600">
                Província / Região:{' '}
                <strong className="text-slate-900">{selectedVisitor.regions.join(', ') || 'Não informada pelo IP'}</strong>
              </div>
              <div className="text-[11px] text-slate-600">
                Cidade: <strong className="text-slate-900">{selectedVisitor.cities.join(', ') || '—'}</strong>
                {latestSess?.postal ? ` · CP ${latestSess.postal}` : ''}
              </div>
              <div className="text-[11px] text-slate-600">
                Fuso horário:{' '}
                <span className="font-mono text-slate-800">{selectedVisitor.timezones.join(', ') || '—'}</span>
              </div>
              {hasCoords && (
                <div className="pt-0.5">
                  <a
                    href={`https://www.google.com/maps?q=${latestSess.latitude},${latestSess.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>
                      {latestSess.latitude?.toFixed(4)}, {latestSess.longitude?.toFixed(4)}
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-teal-600" />
              <span>IP, ISP / Operadora &amp; ASN</span>
            </div>
            <div className="text-xs text-slate-800 space-y-1 break-all">
              <div>
                IP:{' '}
                <span className="font-mono font-bold text-slate-900">
                  {selectedVisitor.ips.length > 0 ? selectedVisitor.ips.join(', ') : 'IP ainda não capturado'}
                </span>
              </div>
              <div className="text-[11px] text-slate-700">
                Operadora / ISP:{' '}
                <strong className="text-slate-900">{selectedVisitor.isps.join(', ') || 'Desconhecido'}</strong>
              </div>
              {latestSess?.org && latestSess.org !== latestSess.isp && (
                <div className="text-[11px] text-slate-600">Org: {latestSess.org}</div>
              )}
              <div className="text-[11px] text-slate-600">
                ASN: <span className="font-mono text-slate-800">{selectedVisitor.asns.join(', ') || '—'}</span> · Rede:{' '}
                <span className="font-mono uppercase text-slate-800">
                  {selectedVisitor.connectionTypes.join(', ') || '—'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                Visitor ID: {selectedVisitor.visitorIds.join(', ') || '—'}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-600" />
              <span>De Onde Entrou (Origem &amp; UTM)</span>
            </div>
            <div className="text-xs text-slate-800 space-y-1 break-all">
              <div className="font-semibold">{selectedVisitor.sources.join(', ')}</div>
              {selectedVisitor.referrers.length > 0 && (
                <p className="text-[11px] text-slate-500">Referrer: {selectedVisitor.referrers.join(', ')}</p>
              )}
              {selectedVisitor.utmCampaigns.length > 0 && (
                <p className="text-[11px] text-amber-700 font-semibold">
                  Campanha UTM: {selectedVisitor.utmCampaigns.join(', ')}
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                Idioma navegador: <strong className="text-slate-700">{selectedVisitor.languages.join(', ') || '—'}</strong>
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-slate-600" />
              <span>Dispositivo, SO, Browser &amp; Ecrã</span>
            </div>
            <div className="text-xs text-slate-800 space-y-0.5">
              <div className="capitalize font-semibold">{selectedVisitor.devices.join(', ') || '—'}</div>
              <div className="text-[11px] text-slate-600">SO: {selectedVisitor.osList.join(', ') || '—'}</div>
              <div className="text-[11px] text-slate-600">Browser: {selectedVisitor.browsers.join(', ') || '—'}</div>
              <div className="text-[11px] text-slate-600">
                Resolução Ecrã:{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {selectedVisitor.screenResolutions.join(', ') || '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-600" />
              <span>Datas Exatas</span>
            </div>
            <div className="text-[11px] text-slate-700 space-y-1">
              <div>
                Entrada:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatDateTimeFull(selectedVisitor.firstSeenAt)}
                </span>
              </div>
              <div>
                Última ação:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatDateTimeFull(selectedVisitor.lastActiveAt)}
                </span>
              </div>
              <div>
                Última página:{' '}
                <span className="font-semibold text-slate-900">
                  {PAGE_LABELS_PT[selectedVisitor.lastPage] || selectedVisitor.lastPage}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              <span>Etapas Alcançadas no Funil</span>
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {selectedVisitor.stagesReached.length > 0 ? (
                selectedVisitor.stagesReached.map((st) => (
                  <span
                    key={st}
                    className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-800"
                  >
                    {PAGE_LABELS_PT[st] || st}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Ranked Clicks Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <MousePointerClick className="w-4 h-4 text-blue-600" />
              <span>Onde Clicou (Resumo)</span>
            </h4>
            <span className="text-[10.5px] font-mono text-slate-500">
              {timelineClickSummary.length} ação(ões) distinta(s)
            </span>
          </div>
          {timelineClickSummary.length === 0 ? (
            <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-4 text-center">
              Nenhum clique registado para {selectedVisitor.registered ? 'esta conta' : 'esta sessão Guest'}.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {timelineClickSummary.map((item) => {
                const pct = Math.round((item.count / maxClickCount) * 100);
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-800 truncate" title={item.label}>
                        {item.label}
                      </span>
                      <span className="font-mono font-bold text-slate-900 shrink-0">{item.count}x</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(6, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* All Sessions Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              {selectedVisitor.registered
                ? `Histórico de Sessões desta Conta (${selectedVisitor.sessions.length})`
                : 'Detalhes desta Sessão Guest (Individual)'}
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                <tr>
                  <th className="py-2 pr-3">Entrada</th>
                  <th className="py-2 px-3">Última Atividade</th>
                  <th className="py-2 px-3">Origem</th>
                  <th className="py-2 px-3">IP &amp; GeoIP</th>
                  <th className="py-2 px-3">ISP / Operadora</th>
                  <th className="py-2 px-3">Dispositivo &amp; Rede</th>
                  <th className="py-2 px-3 text-right">Pág.</th>
                  <th className="py-2 px-3 text-right">Cliques</th>
                  <th className="py-2 px-3 text-right">Tempo</th>
                  <th className="py-2 pl-3">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedVisitor.sessions.map((s) => {
                  const sOutcome = getOutcomeBadge(s);
                  return (
                    <tr key={s.sessionId} className="hover:bg-slate-50/70">
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                        {formatDateTimeFull(s.startedAt)}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {s.isOnline ? (
                          <span className="text-emerald-700 font-bold">Online agora</span>
                        ) : (
                          formatDateTimeShort(s.lastActiveAt)
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-700">
                        <span className="font-semibold">{s.source || 'Direto'}</span>
                        {s.utmCampaign && <span className="block text-[10px] text-amber-700">{s.utmCampaign}</span>}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-slate-800">{s.ip || '—'}</span>
                        <span className="block text-[10px] text-slate-500">
                          {countryCodeToFlag(s.country)} {getCountryName(s.country)}
                          {s.region ? ` · ${s.region}` : ''}
                          {s.city ? ` (${s.city})` : ''}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="text-[11px] font-medium text-slate-800">{s.isp || '—'}</span>
                        {s.asn && <span className="block text-[10px] font-mono text-slate-400">{s.asn}</span>}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                        <span className="capitalize">{s.device}</span> · {s.os} · {s.browser}
                        {(s.connectionType || s.screenResolution) && (
                          <span className="block text-[10px] font-mono text-slate-400">
                            {[s.connectionType?.toUpperCase(), s.screenResolution].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.pageViewsCount || 1}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{s.clicksCount || 0}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                        {formatDurationShort(s.durationSec || 0)}
                      </td>
                      <td className="py-2 pl-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sOutcome.cls}`}>
                          {sOutcome.label}
                        </span>
                        {s.dropOffReason && (
                          <span className="block text-[10px] text-rose-600 mt-0.5">{s.dropOffReason}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Full Chronological Timeline from Firestore */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Linha do Tempo Completa ({mergedTimelineEvents.length})
              </h4>
              <p className="text-[11px] text-slate-500">
                Histórico cronológico salvo na base de dados: entrada, páginas abertas, cliques, checkout, exportação e saída.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'click', label: 'Cliques' },
                  { id: 'page_view', label: 'Páginas' },
                  { id: 'conversion', label: 'Conversão' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEventTypeFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    eventTypeFilter === f.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loadingEvents ? (
            <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>A carregar histórico completo da base de dados...</span>
            </div>
          ) : mergedTimelineEvents.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
              Ainda não há eventos detalhados gravados para esta sessão. Os próximos cliques e navegações ficarão registados aqui automaticamente.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100 sticky top-0 bg-white">
                  <tr>
                    <th className="py-2 pr-3">Data / Hora</th>
                    <th className="py-2 px-3">Evento</th>
                    <th className="py-2 px-3">Página</th>
                    <th className="py-2 px-3">Categoria</th>
                    <th className="py-2 px-3">Ação / Elemento</th>
                    <th className="py-2 pl-3">IP / País</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mergedTimelineEvents.map((ev) => {
                    const typeInfo = EVENT_TYPE_LABELS_PT[ev.type] || EVENT_TYPE_LABELS_PT.click;
                    return (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="py-1.5 pr-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formatDateTimeFull(ev.timestamp)}
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${typeInfo.cls}`}>
                            {typeInfo.label}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap text-slate-700">
                          {PAGE_LABELS_PT[ev.page] || ev.page}
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap text-[10.5px] text-slate-500">
                          {ev.category ? CATEGORY_LABELS_PT[ev.category] || ev.category : '—'}
                        </td>
                        <td className="py-1.5 px-3 font-semibold text-slate-900 max-w-[260px] truncate" title={ev.label || ev.target}>
                          {ev.label || ev.target || '—'}
                        </td>
                        <td className="py-1.5 pl-3 whitespace-nowrap text-[11px] text-slate-600 font-mono">
                          {ev.ip || '—'}
                          {ev.country && (
                            <span className="ml-1.5 font-sans">
                              {countryCodeToFlag(ev.country)} {ev.country !== 'ZZ' && ev.country !== 'XX' ? ev.country : ''}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-3">
          <div className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Analytics Avançado, GeoIP &amp; Sessões em Tempo Real
            </h3>
            <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                Atualizado às{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {new Date(livePresence.updatedAt || telemetry.lastUpdated || Date.now()).toLocaleTimeString('pt-PT')}
                </span>
              </span>
              <span>· Janela online: 3 min</span>
              {dbSync && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    dbSync.connected ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                  title={dbSync.error || 'Ligado à base de dados'}
                >
                  <Database className="w-3 h-3" />
                  {dbSync.connected
                    ? `Base de dados: ${dbSync.sessionsCount} sessões guardadas (${allSessions.length} em memória)`
                    : `Base de dados indisponível (${dbSync.error || 'verifique permissões'})`}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFiltersPanel((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 transition-colors ${
              activeFiltersCount > 0 || showFiltersPanel
                ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
              autoRefresh
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            {autoRefresh ? 'Auto 30s: Ligado' : 'Auto 30s: Desligado'}
          </button>
          <button
            type="button"
            onClick={onRefreshLive}
            disabled={isRefreshingLive}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLive ? 'animate-spin' : ''}`} />
            <span>Atualizar Agora</span>
          </button>
        </div>
      </div>

      {/* Expandable Global Multi-Criteria Filter Bar */}
      {(showFiltersPanel || activeFiltersCount > 0) && (
        <div className="bg-white rounded-xl border border-indigo-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-indigo-600" />
              <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Filtros Globais Multi-Critério
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                ({filteredSessions.length} de {allSessions.length} sessões correspondem)
              </span>
            </div>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Limpar Filtros ({activeFiltersCount})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Período</label>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as any)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todo o Histórico</option>
                <option value="today">Hoje</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Tipo de Conta</label>
              <select
                value={userTypeFilter}
                onChange={(e) => setUserTypeFilter(e.target.value as any)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todos os Tipos</option>
                <option value="online">Online Agora</option>
                <option value="guest">Guests (Anónimos)</option>
                <option value="free">Registados Free</option>
                <option value="paid">Clientes Pagos</option>
                <option value="admin">Admins</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">País</label>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todos os Países ({filterOptions.countries.length})</option>
                {filterOptions.countries.map((cc) => (
                  <option key={cc} value={cc}>
                    {countryCodeToFlag(cc)} {getCountryName(cc)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Província / Região</label>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todas as Regiões ({filterOptions.regions.length})</option>
                {filterOptions.regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Cidade</label>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todas as Cidades ({filterOptions.cities.length})</option>
                {filterOptions.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">ISP / Operadora</label>
              <select
                value={ispFilter}
                onChange={(e) => setIspFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todas as Operadoras ({filterOptions.isps.length})</option>
                {filterOptions.isps.map((isp) => (
                  <option key={isp} value={isp}>
                    {isp}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Dispositivo</label>
              <select
                value={deviceFilter}
                onChange={(e) => setDeviceFilter(e.target.value as any)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todos</option>
                <option value="mobile">Telemóvel (Mobile)</option>
                <option value="desktop">Computador (Desktop)</option>
                <option value="tablet">Tablet</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Sistema Operativo</label>
              <select
                value={osFilter}
                onChange={(e) => setOsFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todos os SO</option>
                {filterOptions.osList.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Origem / Canal</label>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Todas as Origens</option>
                {filterOptions.sources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Resultado / Funil</label>
              <select
                value={outcomeFilter}
                onChange={(e) => setOutcomeFilter(e.target.value as any)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="all">Qualquer Resultado</option>
                <option value="exported">Exportaram PDF / Word</option>
                <option value="checkout">Abriram Checkout</option>
                <option value="completed">Concluíram CV</option>
                <option value="started">Iniciaram CV</option>
                <option value="bounce">Rejeição (1 pág. s/ cliques)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Pesquisa Livre</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  placeholder="IP, nome, email, Cabinda, Unitel, ASN, UTM..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Primary KPI Grid (Expanded with Bounce, Engagement, Conversion & GeoIP Coverage) */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Online Agora</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {livePresence.onlineNow}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            {livePresence.onlineGuests} guest · {livePresence.onlineFree} free · {livePresence.onlinePaid} pago
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {activeFiltersCount > 0 ? 'Sessões Filtradas' : 'Sessões Capturadas'}
            </span>
            <Eye className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {sessionStats.total.toLocaleString()}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            {sessionStats.uniqueIps} IPs · {sessionStats.uniqueIsps} ISPs · {sessionStats.uniqueRegions} regiões
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guests vs Regist.</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {activeFiltersCount > 0 ? sessionStats.guests : guestSessions}{' '}
            <span className="text-xs font-bold text-slate-400">
              / {activeFiltersCount > 0 ? sessionStats.reg : Math.max(regSessions, registeredTotal)}
            </span>
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            {sessionStats.paid} sessões pagas · {sessionStats.geoipPct}% c/ GeoIP
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Engajamento &amp; Bounce</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {formatDurationShort(sessionStats.avgDurationSec)}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            Rejeição: <strong className="text-rose-600">{sessionStats.bounceRate}%</strong> · {totalClicks.toLocaleString()} cliques
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Funil &amp; Conversão</span>
            <TrendingUp className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {sessionStats.exports}{' '}
            <span className="text-xs font-semibold text-emerald-700">exports</span>
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            {sessionStats.checkouts} checkouts ({sessionStats.checkoutToExportRate}% conv.)
          </p>
        </div>

        <div
          className={`p-3.5 rounded-xl border ${
            blockedUploadsCount > 0 ? 'bg-rose-50 border-rose-300' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                blockedUploadsCount > 0 ? 'text-rose-700' : 'text-slate-400'
              }`}
            >
              Escudo &amp; Dispositivo
            </span>
            {blockedUploadsCount > 0 ? (
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div
            className={`text-2xl font-black font-mono tabular-nums mt-1 ${
              blockedUploadsCount > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {sessionStats.mobilePct}%{' '}
            <span className="text-xs font-semibold text-slate-500">mobile</span>
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5">
            {blockedUploadsCount > 0 ? `${blockedUploadsCount} upload(s) bloqueado(s)` : `${sessionStats.desktopPct}% PC · Sem ameaças`}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-full overflow-x-auto">
        {(
          [
            { id: 'live', label: `Online & Insights (${livePresence.onlineNow})`, icon: Activity },
            { id: 'geo', label: `Geo, Regiões & ISP (${realCountriesCount})`, icon: Globe },
            { id: 'breakdowns', label: 'Desagregação & Estatísticas', icon: Layers },
            { id: 'clicks', label: `Cliques & Páginas (${totalClicks})`, icon: MousePointerClick },
            { id: 'visitors', label: `Visitantes & IP (${filteredSessions.length})`, icon: Eye },
            { id: 'funnel', label: 'Funil & UX', icon: BarChart3 }
          ] as Array<{ id: AnalyticsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                active ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE ONLINE & ACTIONABLE INSIGHTS */}
      {subTab === 'live' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Utilizadores Online Neste Momento
                </h4>
                <p className="text-[11px] text-slate-500">
                  Clique numa linha para abrir o perfil completo: GeoIP, província, ISP/operadora, coordenadas, ecrã e cliques.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {livePresence.onlineNow} ativo(s)
              </span>
            </div>

            {livePresence.activeVisitors.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Nenhum outro visitante ativo nos últimos 3 minutos. Assim que alguém abrir o site aparecerá aqui em tempo real.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 px-3">Utilizador / Sessão</th>
                      <th className="py-2 px-3">País / Província / Cidade</th>
                      <th className="py-2 px-3">ISP / Operadora &amp; IP</th>
                      <th className="py-2 px-3">Dispositivo / Rede</th>
                      <th className="py-2 px-3">Página Atual</th>
                      <th className="py-2 px-3 text-right">Cliques</th>
                      <th className="py-2 pl-3 text-right">Atividade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {livePresence.activeVisitors.map((v) => {
                      const reg = isRegisteredSession(v);
                      const badge = getUserTypeBadge(reg ? v.userType : 'guest', reg);
                      return (
                        <tr
                          key={v.sessionId}
                          onClick={() => openVisitorDetailBySession(v)}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                        >
                          <td className="py-2 pr-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2 px-3 max-w-[180px] truncate">
                            {reg && v.userEmail ? (
                              <div className="truncate" title={v.userEmail}>
                                <span className="font-semibold text-slate-900">{v.userName || v.userEmail}</span>
                                <span className="block text-[10px] text-slate-400 truncate">{v.userEmail}</span>
                              </div>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-600">
                                Guest #{(v.sessionId || v.visitorId || '').slice(-6)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-medium text-slate-800">
                              {countryCodeToFlag(v.country)} {getCountryName(v.country)}
                            </span>
                            {(v.region || v.city) && (
                              <span className="block text-[10px] text-slate-500">
                                {[v.region, v.city].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="text-[11px] font-medium text-slate-800 block max-w-[170px] truncate">
                              {v.isp || '—'}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">{v.ip || '—'}</span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                            <span className="capitalize">{v.device}</span> · {v.os}
                            {(v.connectionType || v.screenResolution) && (
                              <span className="block text-[10px] font-mono text-slate-400">
                                {[v.connectionType?.toUpperCase(), v.screenResolution].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap font-medium text-slate-800">
                            {PAGE_LABELS_PT[v.currentPage || v.lastStage] || v.currentPage || v.lastStage}
                            <span className="block text-[10px] text-slate-400">{v.source || 'Direto'}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                            {v.clicksCount || 0}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono text-[11px] text-emerald-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              {formatAgo(v.lastActiveAt)}
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Actionable Insights & Improvement Suggestions */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Insights Automáticos &amp; Sugestões de Melhoria ({insights.length})
                </h4>
              </div>
              <span className="text-[10.5px] text-slate-500">
                Gerados em tempo real a partir de GeoIP, rede, funil e conversão
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.map((ins, idx) => (
                <div
                  key={`${ins.title}-${idx}`}
                  className={`p-3 rounded-lg border space-y-1 ${
                    ins.severity === 'high'
                      ? 'bg-rose-50/70 border-rose-200'
                      : ins.severity === 'medium'
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-emerald-50/70 border-emerald-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {ins.severity === 'high' ? (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : ins.severity === 'medium' ? (
                      <TrendingUp className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 block">
                        {ins.category}
                      </span>
                      <p className="text-xs font-bold text-slate-900">{ins.title}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{ins.action}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Blocked Malicious Uploads Log */}
          {blockedUploadsList.length > 0 && (
            <div className="bg-rose-50/60 rounded-xl border border-rose-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <h4 className="text-xs font-black text-rose-900 uppercase tracking-wider">
                    Comprovativos Suspeitos Bloqueados pelo Antivírus
                  </h4>
                </div>
                <span className="text-[10.5px] font-mono font-bold text-rose-700">
                  {blockedUploadsCount} total
                </span>
              </div>
              <div className="overflow-x-auto bg-white rounded-lg border border-rose-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="text-[10px] font-bold uppercase text-rose-700 bg-rose-50/80 border-b border-rose-200">
                    <tr>
                      <th className="py-1.5 px-3">Data/Hora</th>
                      <th className="py-1.5 px-3">IP</th>
                      <th className="py-1.5 px-3">País</th>
                      <th className="py-1.5 px-3">Ficheiro / Tipo</th>
                      <th className="py-1.5 px-3">Motivo do Bloqueio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100">
                    {blockedUploadsList.slice(0, 15).map((b) => (
                      <tr key={b.id}>
                        <td className="py-1.5 px-3 font-mono whitespace-nowrap text-slate-600">
                          {formatDateTimeShort(b.timestamp)}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-rose-800 whitespace-nowrap">{b.ip}</td>
                        <td className="py-1.5 px-3 whitespace-nowrap">
                          {countryCodeToFlag(b.country)} {getCountryName(b.country)}
                        </td>
                        <td className="py-1.5 px-3 text-slate-700 max-w-[180px] truncate">
                          {b.fileName || b.mimeType}
                        </td>
                        <td className="py-1.5 px-3 text-rose-700 font-semibold">{b.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GEO, REGIONS, CITIES, ISPs & TRAFFIC SOURCES */}
      {subTab === 'geo' && (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 flex items-start gap-2.5">
            <Compass className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-800">Sobre GeoIP &amp; Províncias (ex.: Cabinda vs Luanda):</strong>{' '}
              Cada IP público é consultado no servidor via GeoIP para registar país, província/região, cidade, coordenadas, ISP e ASN. Em Angola, operadoras móveis como Unitel e Africell frequentemente concentram gateways CGNAT em Luanda — por isso, conexões feitas noutras províncias só aparecem como Cabinda/Benguela/Huambo quando o bloco de IP da operadora está atribuído regionalmente, caso contrário a operadora/ASN e o IP público exato continuam registados aqui.
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Países que Visitaram o Site
                </h4>
                <p className="text-[11px] text-slate-500">
                  Combina GeoIP do servidor, cabeçalhos de proxy e fuso horário ({filteredSessions.length} sessões analisadas).
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-500">{realCountriesCount} país(es) identificados</span>
            </div>

            {breakdowns.byCountry.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Ainda sem visitas geolocalizadas registadas para os filtros selecionados.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-3">País</th>
                      <th className="py-2 px-3 text-right">Sessões</th>
                      <th className="py-2 px-3 text-right">Guests</th>
                      <th className="py-2 px-3 text-right">Registados</th>
                      <th className="py-2 px-3 text-right">Checkouts</th>
                      <th className="py-2 px-3 text-right">Exports</th>
                      <th className="py-2 px-3 text-right">Rejeição</th>
                      <th className="py-2 px-3">Cidade Exemplo</th>
                      <th className="py-2 pl-3 text-right">Última Visita</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {breakdowns.byCountry.map((c) => {
                      const bounce = c.sessions > 0 ? Math.round((c.bounces / c.sessions) * 100) : 0;
                      return (
                        <tr
                          key={c.key}
                          onClick={() => {
                            if (c.key !== 'ZZ' && c.key !== 'XX') {
                              setCountryFilter(c.key);
                              setSubTab('visitors');
                            }
                          }}
                          className="hover:bg-slate-50/70 cursor-pointer"
                        >
                          <td className="py-2 pr-3 font-semibold text-slate-900 whitespace-nowrap">{c.label}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{c.sessions}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">{c.guests}</td>
                          <td className="py-2 px-3 text-right font-mono text-indigo-700">{c.registered}</td>
                          <td className="py-2 px-3 text-right font-mono text-amber-700">{c.checkouts}</td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-700">{c.exports}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">{bounce}%</td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{c.subLabel || '—'}</td>
                          <td className="py-2 pl-3 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {formatAgo(c.lastSeenAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Provinces / Regions */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Províncias / Regiões ({breakdowns.byRegion.length})</span>
                </h4>
                <span className="text-[10.5px] font-mono text-slate-400">Clique para filtrar</span>
              </div>
              {breakdowns.byRegion.length === 0 ? (
                <p className="text-xs text-slate-400">Sem regiões registadas ainda.</p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {breakdowns.byRegion.slice(0, 20).map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => {
                        if (!r.key.startsWith('__none_')) {
                          setRegionFilter(r.label);
                          setSubTab('visitors');
                        }
                      }}
                      className="w-full flex items-center justify-between text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0 truncate">
                        <span className="text-slate-800 font-semibold">{r.label}</span>
                        {r.subLabel && <span className="block text-[10px] text-slate-400 truncate">{r.subLabel}</span>}
                      </div>
                      <div className="text-right font-mono shrink-0 ml-2">
                        <span className="font-bold text-slate-900">{r.sessions}</span>
                        {r.exports > 0 && (
                          <span className="block text-[10px] text-emerald-700">{r.exports} exp.</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ISPs / Operadoras */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-teal-600" />
                  <span>ISPs / Operadoras &amp; ASN ({breakdowns.byIsp.length})</span>
                </h4>
                <span className="text-[10.5px] font-mono text-slate-400">Clique para filtrar</span>
              </div>
              {breakdowns.byIsp.length === 0 ? (
                <p className="text-xs text-slate-400">Sem dados de ISP registados ainda.</p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {breakdowns.byIsp.slice(0, 20).map((isp) => (
                    <button
                      key={isp.key}
                      type="button"
                      onClick={() => {
                        if (isp.key !== '__noisp') {
                          setIspFilter(isp.key);
                          setSubTab('visitors');
                        }
                      }}
                      className="w-full flex items-center justify-between text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0 truncate">
                        <span className="text-slate-800 font-semibold">{isp.label}</span>
                        {isp.subLabel && <span className="block text-[10px] font-mono text-slate-400 truncate">{isp.subLabel}</span>}
                      </div>
                      <div className="text-right font-mono shrink-0 ml-2">
                        <span className="font-bold text-slate-900">{isp.sessions}</span>
                        {isp.checkouts > 0 && (
                          <span className="block text-[10px] text-amber-700">{isp.checkouts} chk</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">De Onde Vêm (Origens)</h4>
              {breakdowns.bySource.length === 0 ? (
                <p className="text-xs text-slate-400">Sem origens registadas ainda.</p>
              ) : (
                <div className="space-y-2">
                  {breakdowns.bySource.slice(0, 10).map((src) => {
                    const pct = sessionStats.total > 0 ? Math.round((src.sessions / sessionStats.total) * 100) : 0;
                    return (
                      <div key={src.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-800 truncate">
                            {src.label}
                            {src.subLabel ? ` · ${src.subLabel}` : ''}
                          </span>
                          <span className="font-mono text-slate-500 shrink-0 ml-2">
                            {src.sessions} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                <span>Principais Cidades</span>
              </h4>
              {breakdowns.byCity.length === 0 ? (
                <p className="text-xs text-slate-400">Sem cidades detetadas ainda.</p>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {breakdowns.byCity.slice(0, 12).map((city) => (
                    <div
                      key={city.key}
                      className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0 truncate">
                        <span className="text-slate-700 font-medium">{city.label}</span>
                        {city.subLabel && <span className="block text-[10px] text-slate-400">{city.subLabel}</span>}
                      </div>
                      <span className="font-mono font-bold text-slate-900">{city.sessions}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Campanhas UTM</h4>
              {Object.keys(telemetry.utmCampaigns || {}).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Use links com <span className="font-mono">?utm_source=instagram&amp;utm_campaign=cv</span> para medir anúncios.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(telemetry.utmCampaigns || {})
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 10)
                    .map(([camp, count]) => (
                      <div
                        key={camp}
                        className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
                      >
                        <span className="text-slate-700 font-medium truncate">{camp}</span>
                        <span className="font-mono font-bold text-amber-700">{count}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Tráfego nas Últimas 24 Horas (UTC)</span>
              </h4>
              <span className="text-[10.5px] text-slate-500">Barras escuras = visitas</span>
            </div>
            <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-28 pt-2">
              {hourlyBars.map((bar) => {
                const hPct = bar.visits > 0 ? Math.max(12, Math.round((bar.visits / hourlyMax) * 100)) : 4;
                return (
                  <div
                    key={bar.key}
                    className="flex flex-col items-center justify-end h-full gap-1 group"
                    title={`${bar.label}: ${bar.visits} visitas, ${bar.clicks} cliques`}
                  >
                    <div
                      className={`w-full rounded-t transition-all ${
                        bar.visits > 0 ? 'bg-slate-900 group-hover:bg-teal-600' : 'bg-slate-100'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                    <span className="text-[9px] font-mono text-slate-400 leading-none">{bar.label.replace('h', '')}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DESAGREGAÇÃO & ESTATÍSTICAS COMPARATIVAS */}
      {subTab === 'breakdowns' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Desagregação &amp; Conversão por Segmento
                </h4>
                <p className="text-[11px] text-slate-500">
                  Compare sessões, rejeição, início de CV, checkouts e downloads desagregados por qualquer dimensão.
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-500">{filteredSessions.length} sessões na amostra</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'region', label: 'Província / Região' },
                  { id: 'isp', label: 'ISP / Operadora' },
                  { id: 'device', label: 'Dispositivo' },
                  { id: 'os', label: 'Sistema Operativo' },
                  { id: 'browser', label: 'Navegador' },
                  { id: 'connection', label: 'Ligação (4G/WiFi)' },
                  { id: 'source', label: 'Origem / Campanha' },
                  { id: 'userType', label: 'Tipo de Conta' },
                  { id: 'page', label: 'Última Página' }
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setBreakdownDim(d.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    breakdownDim === d.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {activeBreakdownRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Sem sessões suficientes para esta desagregação.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-3">Segmento</th>
                      <th className="py-2 px-2 text-right">Sessões</th>
                      <th className="py-2 px-2 text-right">%</th>
                      <th className="py-2 px-2 text-right">Guests</th>
                      <th className="py-2 px-2 text-right">Regist.</th>
                      <th className="py-2 px-2 text-right">Iniciou CV</th>
                      <th className="py-2 px-2 text-right">Checkout</th>
                      <th className="py-2 px-2 text-right">Exports</th>
                      <th className="py-2 px-2 text-right">Conv. Export</th>
                      <th className="py-2 px-2 text-right">Rejeição</th>
                      <th className="py-2 px-2 text-right">Tempo Méd.</th>
                      <th className="py-2 pl-2 text-right">Cliques/Ses.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeBreakdownRows.map((row) => {
                      const sharePct = sessionStats.total > 0 ? Math.round((row.sessions / sessionStats.total) * 100) : 0;
                      const exportConv = row.sessions > 0 ? Math.round((row.exports / row.sessions) * 100) : 0;
                      const bouncePct = row.sessions > 0 ? Math.round((row.bounces / row.sessions) * 100) : 0;
                      return (
                        <tr key={row.key} className="hover:bg-slate-50/70">
                          <td className="py-2 pr-3 max-w-[240px]">
                            <span className="font-semibold text-slate-900 block truncate">{row.label}</span>
                            {row.subLabel && (
                              <span className="text-[10px] text-slate-400 block truncate">{row.subLabel}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">{row.sessions}</td>
                          <td className="py-2 px-2 text-right font-mono text-slate-500">{sharePct}%</td>
                          <td className="py-2 px-2 text-right font-mono text-slate-600">{row.guests}</td>
                          <td className="py-2 px-2 text-right font-mono text-indigo-700">{row.registered}</td>
                          <td className="py-2 px-2 text-right font-mono text-blue-700">{row.startedCv}</td>
                          <td className="py-2 px-2 text-right font-mono text-amber-700">{row.checkouts}</td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-emerald-700">{row.exports}</td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-emerald-800">{exportConv}%</td>
                          <td className="py-2 px-2 text-right font-mono text-rose-600">{bouncePct}%</td>
                          <td className="py-2 px-2 text-right font-mono text-slate-600 whitespace-nowrap">
                            {formatDurationShort(row.avgDurationSec)}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono text-slate-700">{row.avgClicks}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quick Side-by-Side Hardware & Screen Resolutions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Top Resoluções de Ecrã</h4>
              {breakdowns.byScreen.slice(0, 8).map((sr) => (
                <div key={sr.key} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                  <span className="font-mono text-slate-700">{sr.label}</span>
                  <span className="font-mono font-bold text-slate-900">{sr.sessions}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Tipos de Ligação de Rede</h4>
              {breakdowns.byConnection.slice(0, 8).map((cn) => (
                <div key={cn.key} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                  <span className="font-mono text-slate-700">{cn.label}</span>
                  <span className="font-mono font-bold text-slate-900">{cn.sessions}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Distribuição por Conta</h4>
              {breakdowns.byUserType.map((ut) => (
                <div key={ut.key} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                  <span className="text-slate-700 font-medium">{ut.label}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {ut.sessions} ({ut.exports} exp.)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CLICKS & PAGES */}
      {subTab === 'clicks' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Onde Mais Clicaram</h4>
                <span className="text-[10.5px] font-mono text-slate-500">{totalClicks} cliques</span>
              </div>
              {topClicksList.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-lg">
                  Ainda sem cliques registados. Cliques em botões, links, cartões e abas são guardados automaticamente.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {topClicksList.map((item) => {
                    const pct = Math.round((item.count / totalClicksSum) * 100);
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-slate-800">{item.label}</span>
                            <span className="ml-1.5 text-[9.5px] uppercase font-bold text-slate-400">
                              {CATEGORY_LABELS_PT[item.category] || item.category}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-slate-900 shrink-0">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Páginas &amp; Abas Mais Visitadas
                </h4>
                <span className="text-[10.5px] font-mono text-slate-500">{pageViewsList.length} páginas</span>
              </div>
              {pageViewsList.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-lg">
                  Ainda sem visualizações de página registadas.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {pageViewsList.map(([page, count]) => {
                    const pct = Math.round((count / totalPageViewsSum) * 100);
                    return (
                      <div key={page} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-800 truncate">{PAGE_LABELS_PT[page] || page}</span>
                          <span className="font-mono font-bold text-slate-900 shrink-0 ml-2">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-teal-600 rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Feed ao Vivo de Cliques Recentes
                </h4>
                <p className="text-[11px] text-slate-500">
                  Clique numa linha para ver a página de detalhes desse visitante. Nunca captura texto digitado nem senhas.
                </p>
              </div>
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={clickSearch}
                  onChange={(e) => setClickSearch(e.target.value)}
                  placeholder="Filtrar clique, IP, país..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px]"
                />
              </div>
            </div>

            {recentClicksList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Sem cliques recentes para mostrar.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100 sticky top-0 bg-white">
                    <tr>
                      <th className="py-2 pr-3">Hora</th>
                      <th className="py-2 px-3">Tipo / Utilizador</th>
                      <th className="py-2 px-3">IP</th>
                      <th className="py-2 px-3">País</th>
                      <th className="py-2 px-3">Página</th>
                      <th className="py-2 px-3">Categoria</th>
                      <th className="py-2 pl-3">Botão / Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentClicksList.map((c) => {
                      const badge = getUserTypeBadge(c.userType, c.userType !== 'guest');
                      return (
                        <tr
                          key={c.id}
                          onClick={() => openVisitorDetailByClick(c)}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                        >
                          <td className="py-1.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {new Date(c.timestamp).toLocaleTimeString('pt-PT', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit'
                            })}
                          </td>
                          <td className="py-1.5 px-3 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold mr-1.5 ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <span className="text-[11px] text-slate-700">
                              {c.userEmail || `Guest #${(c.sessionId || c.visitorId || '').slice(-6)}`}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">{c.ip}</td>
                          <td className="py-1.5 px-3 whitespace-nowrap">
                            {countryCodeToFlag(c.country)} {getCountryName(c.country)}
                          </td>
                          <td className="py-1.5 px-3 whitespace-nowrap text-slate-600">
                            {PAGE_LABELS_PT[c.page] || c.page}
                          </td>
                          <td className="py-1.5 px-3 whitespace-nowrap text-[10.5px] text-slate-500">
                            {CATEGORY_LABELS_PT[c.category] || c.category}
                          </td>
                          <td className="py-1.5 pl-3 font-semibold text-slate-900 max-w-[240px] truncate" title={c.label}>
                            {c.label}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: VISITORS, IP LOG & FLEXIBLE GROUPINGS */}
      {subTab === 'visitors' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Registos Completos de Visitantes, IP, ISP &amp; Agrupamentos
              </h4>
              <p className="text-[11px] text-slate-500">
                Alterne o agrupamento por Contas/Guests, Sessões individuais, IP, Operadora (ISP), Província/Região, País ou Origem.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportVisitorsCsv}
              disabled={filteredSessions.length === 0}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV Completo ({filteredSessions.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={visitorSearch}
                onChange={(e) => setVisitorSearch(e.target.value)}
                placeholder="Pesquisar IP, Cabinda, Unitel, email, nome..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
              {(
                [
                  { id: 'accounts', label: `Contas & Guests (${groupedVisitors.length})`, icon: UserCheck },
                  { id: 'sessions', label: `Sessões (${filteredSessions.length})`, icon: Clock },
                  { id: 'ip', label: 'Por IP', icon: ShieldCheck },
                  { id: 'isp', label: 'Por ISP/Operadora', icon: Wifi },
                  { id: 'region', label: 'Por Região', icon: MapPin },
                  { id: 'country', label: 'Por País', icon: Globe },
                  { id: 'source', label: 'Por Origem', icon: TrendingUp }
                ] as Array<{ id: VisitorGroupingMode; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((gm) => {
                const Icon = gm.icon;
                const active = groupingMode === gm.id;
                return (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() => setGroupingMode(gm.id)}
                    className={`px-2 py-1 rounded-md text-[10.5px] font-bold inline-flex items-center gap-1 transition-colors ${
                      active ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{gm.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* VIEW A: Grouped Accounts + Individual Guests */}
          {groupingMode === 'accounts' &&
            (groupedVisitors.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Nenhum visitante corresponde aos filtros selecionados.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-2">Estado</th>
                      <th className="py-2 px-2">Tipo</th>
                      <th className="py-2 px-2">Utilizador / Sessão</th>
                      <th className="py-2 px-2">Entrada</th>
                      <th className="py-2 px-2">GeoIP (País · Região · Cidade)</th>
                      <th className="py-2 px-2">ISP / Operadora &amp; IP</th>
                      <th className="py-2 px-2 text-right">Ses.</th>
                      <th className="py-2 px-2 text-right">Cliques</th>
                      <th className="py-2 px-2">Última Ação</th>
                      <th className="py-2 pl-2">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {groupedVisitors.slice(0, 200).map((g) => {
                      const badge = getUserTypeBadge(g.userType, g.registered);
                      const outcome = getOutcomeBadge(g);
                      const mainCountry = g.countries[0] || 'ZZ';
                      const mainIp = g.ips[0] || '';
                      return (
                        <tr
                          key={g.groupKey}
                          onClick={() => {
                            setSelectedGroupKey(g.groupKey);
                            setEventTypeFilter('all');
                          }}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                        >
                          <td className="py-2 pr-2 whitespace-nowrap">
                            {g.isOnline ? (
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Online
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-slate-400 font-mono">{formatAgo(g.lastActiveAt)}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2 px-2 max-w-[180px] truncate">
                            {g.registered ? (
                              <div className="truncate" title={g.userEmail || g.displayName}>
                                <span className="font-semibold text-slate-900">{g.displayName}</span>
                                {g.userEmail && g.userEmail !== g.displayName && (
                                  <span className="block text-[10px] text-slate-400 truncate">{g.userEmail}</span>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="font-mono text-[11px] font-semibold text-slate-700">
                                  {g.displayName}
                                </span>
                                <span className="block text-[10px] text-slate-400">{g.sources[0] || 'Direto'}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {formatDateTimeShort(g.firstSeenAt)}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <div className="text-[11px] font-medium text-slate-800">
                              {countryCodeToFlag(mainCountry)} {getCountryName(mainCountry)}
                            </div>
                            {(g.regions[0] || g.cities[0]) && (
                              <span className="block text-[10px] text-slate-500">
                                {[g.regions[0], g.cities[0]].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className="block text-[11px] font-medium text-slate-800 max-w-[160px] truncate">
                              {g.isps[0] || '—'}
                            </span>
                            <span className="block font-mono text-[10px] text-slate-500">
                              {mainIp || 'IP —'}
                              {g.ips.length > 1 && ` (+${g.ips.length - 1})`}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono whitespace-nowrap">
                            {g.registered && g.totalSessions > 1 ? (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10.5px] font-bold">
                                {g.totalSessions}x
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px]">{g.totalSessions}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">{g.totalClicks}</td>
                          <td className="py-2 px-2 max-w-[160px] truncate text-slate-700" title={g.lastAction || g.lastPage}>
                            {PAGE_LABELS_PT[g.lastPage] || g.lastPage}
                            {g.lastAction && (
                              <span className="block text-[10px] text-slate-400 truncate">{g.lastAction}</span>
                            )}
                          </td>
                          <td className="py-2 pl-2 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${outcome.cls}`}>
                                {outcome.label}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}

          {/* VIEW B: All Individual Sessions */}
          {groupingMode === 'sessions' &&
            (filteredSessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Nenhuma sessão corresponde ao filtro selecionado.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-2">Estado</th>
                      <th className="py-2 px-2">Tipo</th>
                      <th className="py-2 px-2">Utilizador / Sessão</th>
                      <th className="py-2 px-2">Entrada</th>
                      <th className="py-2 px-2">GeoIP (País · Região · Cidade)</th>
                      <th className="py-2 px-2">ISP / ASN &amp; IP</th>
                      <th className="py-2 px-2">Dispositivo / Rede</th>
                      <th className="py-2 px-2">Página / Ação</th>
                      <th className="py-2 px-2 text-right">Cliques</th>
                      <th className="py-2 px-2 text-right">Tempo</th>
                      <th className="py-2 pl-2">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSessions.slice(0, 200).map((sess) => {
                      const reg = isRegisteredSession(sess);
                      const badge = getUserTypeBadge(reg ? sess.userType : 'guest', reg);
                      const outcome = getOutcomeBadge(sess);
                      return (
                        <tr
                          key={sess.sessionId}
                          onClick={() => openVisitorDetailBySession(sess)}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                        >
                          <td className="py-2 pr-2 whitespace-nowrap">
                            {sess.isOnline ? (
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Online
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-slate-400 font-mono">
                                {formatAgo(sess.lastActiveAt)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2 px-2 max-w-[165px] truncate">
                            {reg && sess.userEmail ? (
                              <div className="truncate" title={sess.userEmail}>
                                <span className="font-semibold text-slate-900">{sess.userName || sess.userEmail}</span>
                                <span className="block text-[10px] text-slate-400 truncate">{sess.userEmail}</span>
                              </div>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-600">
                                Guest #{(sess.sessionId || sess.visitorId || '').slice(-6)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {formatDateTimeShort(sess.startedAt)}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className="font-medium text-slate-800">
                              {countryCodeToFlag(sess.country)} {getCountryName(sess.country)}
                            </span>
                            {(sess.region || sess.city) && (
                              <span className="block text-[10px] text-slate-500">
                                {[sess.region, sess.city].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className="text-[11px] font-medium text-slate-800 block max-w-[160px] truncate">
                              {sess.isp || '—'}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {sess.ip || '—'}
                              {sess.asn ? ` · ${sess.asn}` : ''}
                            </span>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap text-slate-600">
                            <span className="capitalize">{sess.device}</span> · {sess.os} · {sess.browser}
                            {(sess.connectionType || sess.screenResolution) && (
                              <span className="block text-[10px] font-mono text-slate-400">
                                {[sess.connectionType?.toUpperCase(), sess.screenResolution].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 max-w-[155px] truncate text-slate-700" title={sess.lastAction || sess.currentPage}>
                            {PAGE_LABELS_PT[sess.currentPage || sess.lastStage] || sess.currentPage || sess.lastStage}
                            {sess.lastAction && (
                              <span className="block text-[10px] text-slate-400 truncate">{sess.lastAction}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-slate-800">
                            {sess.clicksCount || 0}
                          </td>
                          <td className="py-2 px-2 text-right font-mono text-slate-600 whitespace-nowrap">
                            {formatDurationShort(sess.durationSec || 0)}
                          </td>
                          <td className="py-2 pl-2 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${outcome.cls}`}>
                                {outcome.label}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}

          {/* VIEW C: Flexible Groupings (By IP, ISP, Region, Country, Source) */}
          {groupingMode !== 'accounts' &&
            groupingMode !== 'sessions' &&
            (clusterBuckets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Nenhum grupo corresponde ao filtro selecionado.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-3">Agrupamento</th>
                      <th className="py-2 px-2 text-right">Online</th>
                      <th className="py-2 px-2 text-right">Sessões</th>
                      <th className="py-2 px-2 text-right">Guests</th>
                      <th className="py-2 px-2 text-right">Regist.</th>
                      <th className="py-2 px-2 text-right">Checkouts</th>
                      <th className="py-2 px-2 text-right">Exports</th>
                      <th className="py-2 px-2 text-right">Cliques</th>
                      <th className="py-2 px-2 text-right">Tempo Méd.</th>
                      <th className="py-2 pl-2 text-right">Última Atividade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clusterBuckets.slice(0, 150).map((b) => (
                      <tr
                        key={b.bucketKey}
                        onClick={() => openVisitorDetailBySession(b.sampleSession)}
                        className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-3 max-w-[260px]">
                          <span className="font-semibold text-slate-900 block truncate">{b.title}</span>
                          <span className="text-[10px] text-slate-500 block truncate">{b.subtitle}</span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          {b.onlineCount > 0 ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                              {b.onlineCount}
                            </span>
                          ) : (
                            <span className="text-slate-300">0</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">{b.sessionsCount}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-600">{b.guestsCount}</td>
                        <td className="py-2 px-2 text-right font-mono text-indigo-700">{b.registeredCount}</td>
                        <td className="py-2 px-2 text-right font-mono text-amber-700">{b.checkoutsCount}</td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-emerald-700">{b.exportsCount}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-700">{b.totalClicks}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-600 whitespace-nowrap">
                          {formatDurationShort(b.avgDurationSec)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            {formatAgo(b.lastActiveAt)}
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      )}

      {/* TAB 6: EXISTING FUNNEL, DROP-OFF REASONS, DEVICES & UX FEEDBACK */}
      {subTab === 'funnel' && <div className="space-y-5">{children}</div>}
    </div>
  );
};
