import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  ChevronRight,
  Clock,
  Database,
  Download,
  Eye,
  Globe,
  Laptop,
  Lightbulb,
  MapPin,
  MousePointerClick,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users
} from 'lucide-react';
import {
  AnalyticsHistoryEvent,
  FrontendTelemetryData,
  GroupedVisitorSummary,
  TelemetryClickEvent,
  TelemetryCountryStat,
  TrackedSessionSummary
} from '../types/adminModules';
import { SaaSOrder } from '../types/cv';
import { fetchVisitorEventsHistory } from '../services/adminModulesService';

export type AnalyticsSubTab = 'live' | 'geo' | 'clicks' | 'visitors' | 'funnel';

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
  ZZ: 'Desconhecido'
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
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ') return '🌐';
  const offset = 127397;
  return String.fromCodePoint(cc.charCodeAt(0) + offset, cc.charCodeAt(1) + offset);
}

function getCountryName(code?: string): string {
  const cc = (code || 'ZZ').toUpperCase().trim();
  return COUNTRY_NAMES_PT[cc] || (cc === 'ZZ' ? 'Desconhecido' : cc);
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
  return Boolean(
    sess.registered ||
      sess.userEmail ||
      sess.userType === 'free' ||
      sess.userType === 'paid' ||
      sess.userType === 'admin'
  );
}

/**
 * Grouping key rule:
 * - Registered accounts are grouped by email (lowercase) so repeat logins don't duplicate rows.
 * - Guest sessions are NEVER grouped across sessions, because we cannot guarantee whether two
 *   guest sessions belong to the same person or different people sharing a device or network.
 */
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
  if (!clean || clean === '—' || clean === 'desconhecido' || clean === 'unknown') return;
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
    const cities = new Set<string>();
    const ips = new Set<string>();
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
      if (s.country && s.country !== 'ZZ') countries.add(s.country.toUpperCase());
      addUnique(cities, s.city);
      addUnique(ips, s.ip);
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
        bestType = s.userType || bestType;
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
      firstSeenAt: Number.isFinite(firstSeenMs) && firstSeenMs < Number.MAX_SAFE_INTEGER ? new Date(firstSeenMs).toISOString() : newest.startedAt,
      lastActiveAt: lastActiveMs > 0 ? new Date(lastActiveMs).toISOString() : newest.lastActiveAt,
      totalSessions: sorted.length,
      totalDurationSec,
      totalClicks,
      totalPageViews,
      countries: Array.from(countries),
      cities: Array.from(cities),
      ips: Array.from(ips),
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
  const [visitorFilter, setVisitorFilter] = useState<'all' | 'online' | 'guest' | 'registered' | 'exported'>('all');
  const [visitorViewMode, setVisitorViewMode] = useState<'grouped' | 'sessions'>('grouped');
  const [visitorSearch, setVisitorSearch] = useState<string>('');
  const [clickSearch, setClickSearch] = useState<string>('');

  // Selected visitor detail view (can be a registered account group key OR an individual guest session key)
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

  const totalSessions = telemetry.recentSessions || [];

  const groupedVisitors = useMemo(
    () => buildGroupedVisitorSummaries(totalSessions),
    [totalSessions]
  );

  const selectedVisitor = useMemo<GroupedVisitorSummary | null>(() => {
    if (!selectedGroupKey) return null;
    const direct = groupedVisitors.find((g) => g.groupKey === selectedGroupKey);
    if (direct) return direct;
    // Fallback: match by sessionId inside any group or online presence
    const matchInLive = livePresence.activeVisitors.find(
      (v) => getSessionGroupKey(v) === selectedGroupKey || `guest_session:${v.sessionId}` === selectedGroupKey
    );
    if (matchInLive) return buildGroupedVisitorSummaries([matchInLive])[0] || null;
    return null;
  }, [groupedVisitors, livePresence.activeVisitors, selectedGroupKey]);

  const openVisitorDetailBySession = (sess: TrackedSessionSummary) => {
    setSelectedGroupKey(getSessionGroupKey(sess));
    setEventTypeFilter('all');
  };

  const openVisitorDetailByClick = (click: TelemetryClickEvent) => {
    const matchSess = totalSessions.find((s) => s.sessionId === click.sessionId);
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

  // Load full chronological event history from Firestore when opening detail page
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
    // Supplement with live recent clicks stream in case a click happened < 2s ago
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
    if (eventTypeFilter === 'page_view') return sorted.filter((e) => e.type === 'page_view' || e.type === 'visit' || e.type === 'session_end');
    return sorted.filter((e) => e.type === 'checkout' || e.type === 'export' || e.type === 'registered' || e.type === 'stage');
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

  const countriesList = useMemo<TelemetryCountryStat[]>(() => {
    const entries = Object.values(telemetry.countries || {});
    return entries.sort((a, b) => (b.visits || 0) - (a.visits || 0));
  }, [telemetry.countries]);

  const realCountriesCount = useMemo(
    () => countriesList.filter((c) => c.code && c.code !== 'ZZ').length,
    [countriesList]
  );

  const citiesList = useMemo(() => {
    return Object.entries(telemetry.topCities || {})
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);
  }, [telemetry.topCities]);

  const trafficSourcesList = useMemo(() => {
    return Object.entries(telemetry.trafficSources || {})
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);
  }, [telemetry.trafficSources]);

  const utmList = useMemo(() => {
    return Object.entries(telemetry.utmCampaigns || {})
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8);
  }, [telemetry.utmCampaigns]);

  const pageViewsList = useMemo(() => {
    return Object.entries(telemetry.pageViews || {})
      .sort(([, a], [, b]) => b - a)
      .slice(0, 12);
  }, [telemetry.pageViews]);

  const topClicksList = useMemo(() => {
    const entries = Object.entries(telemetry.clickEvents || {}).map(([key, val]) => ({
      key,
      count: Number(val?.count) || 0,
      category: val?.category || 'interacao',
      label: val?.label || key,
      lastClickedAt: val?.lastClickedAt || ''
    }));
    return entries.sort((a, b) => b.count - a.count).slice(0, 20);
  }, [telemetry.clickEvents]);

  const recentClicksList = useMemo<TelemetryClickEvent[]>(() => {
    const list = Array.isArray(telemetry.recentClicks) ? telemetry.recentClicks : [];
    const q = clickSearch.trim().toLowerCase();
    if (!q) return list.slice(0, 80);
    return list
      .filter((c) =>
        `${c.label} ${c.target} ${c.page} ${c.category} ${c.ip} ${c.country} ${c.userEmail || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 80);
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

  const guestSessions = Number(telemetry.guestSessionsCount) || totalSessions.filter((s) => !isRegisteredSession(s)).length;
  const regSessions = Number(telemetry.registeredSessionsCount) || totalSessions.filter((s) => isRegisteredSession(s)).length;
  const totalClicks = Number(telemetry.totalClicksCount) || topClicksList.reduce((acc, c) => acc + c.count, 0);
  const blockedUploadsCount = Number(telemetry.blockedMaliciousUploads) || 0;
  const blockedUploadsList = telemetry.recentBlockedUploads || [];

  const filteredGroupedVisitors = useMemo<GroupedVisitorSummary[]>(() => {
    const q = visitorSearch.trim().toLowerCase();
    return groupedVisitors.filter((g) => {
      if (visitorFilter === 'online' && !g.isOnline) return false;
      if (visitorFilter === 'guest' && g.registered) return false;
      if (visitorFilter === 'registered' && !g.registered) return false;
      if (visitorFilter === 'exported' && !(g.exportedPdf || g.exportedWord)) return false;
      if (!q) return true;
      return `${g.displayName} ${g.userEmail || ''} ${g.ips.join(' ')} ${g.countries.join(' ')} ${g.countries.map(getCountryName).join(' ')} ${g.cities.join(' ')} ${g.sources.join(' ')} ${g.referrers.join(' ')} ${g.devices.join(' ')} ${g.osList.join(' ')} ${g.browsers.join(' ')} ${g.lastPage} ${g.lastAction || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [groupedVisitors, visitorFilter, visitorSearch]);

  const filteredSessions = useMemo<TrackedSessionSummary[]>(() => {
    const q = visitorSearch.trim().toLowerCase();
    return totalSessions.filter((sess) => {
      const reg = isRegisteredSession(sess);
      if (visitorFilter === 'online' && !sess.isOnline) return false;
      if (visitorFilter === 'guest' && reg) return false;
      if (visitorFilter === 'registered' && !reg) return false;
      if (visitorFilter === 'exported' && !(sess.exportedPdf || sess.exportedWord)) return false;
      if (!q) return true;
      return `${sess.ip || ''} ${sess.country || ''} ${getCountryName(sess.country)} ${sess.city || ''} ${sess.userEmail || ''} ${sess.userName || ''} ${sess.source || ''} ${sess.referrer || ''} ${sess.device} ${sess.os} ${sess.browser} ${sess.currentPage || ''} ${sess.lastAction || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [totalSessions, visitorFilter, visitorSearch]);

  const insights = useMemo(() => {
    const list: Array<{ severity: 'high' | 'medium' | 'ok'; title: string; action: string }> = [];

    if (blockedUploadsCount > 0) {
      list.push({
        severity: 'high',
        title: `${blockedUploadsCount} tentativa(s) de comprovativo suspeito bloqueada(s)`,
        action: 'O antivírus interno barrou ficheiros fora do padrão ou com scripts ocultos. Reveja os IPs na lista de segurança abaixo.'
      });
    }

    const totalVisits = telemetry.siteVisitsCount || 0;
    const checkoutCount = telemetry.checkoutOpenedCount || 0;
    const paidOrders = ordersList.filter((o) => o.status === 'paid').length;
    const pendingOrders = ordersList.filter((o) => o.status === 'pending' && o.receiptUrl).length;

    if (pendingOrders > 0) {
      list.push({
        severity: 'high',
        title: `${pendingOrders} pagamento(s) com comprovativo aguardando aprovação`,
        action: 'Abra o módulo Faturas & Pedidos e filtre por "Com comprovativo" para validar e ativar o plano do cliente.'
      });
    }

    if (checkoutCount >= 3 && paidOrders / Math.max(checkoutCount, 1) < 0.25) {
      list.push({
        severity: 'high',
        title: `Taxa de conversão no checkout baixa (${Math.round((paidOrders / Math.max(checkoutCount, 1)) * 100)}%)`,
        action: 'Simplifique instruções de Multicaixa Express / IBAN / Pix, destaque garantia de ativação rápida e teste um cupão de boas-vindas.'
      });
    }

    const mobileCount = telemetry.devices?.mobile || 0;
    const desktopCount = telemetry.devices?.desktop || 0;
    const totalDev = mobileCount + desktopCount + (telemetry.devices?.tablet || 0);
    if (totalDev >= 5 && mobileCount / totalDev >= 0.6) {
      list.push({
        severity: 'medium',
        title: `${Math.round((mobileCount / totalDev) * 100)}% do público acede pelo telemóvel`,
        action: 'Priorize testes rápidos no mobile (botões de download, checkout e menus) e destaque o fluxo guiado em passos curtos.'
      });
    }

    if (totalVisits >= 10 && guestSessions / Math.max(guestSessions + regSessions, 1) >= 0.75) {
      list.push({
        severity: 'medium',
        title: 'Grande parte dos visitantes sai como Guest sem criar conta',
        action: 'Reforce a chamada para guardar o CV grátis no topo da página inicial e mostre prévia do resultado antes de pedir registo.'
      });
    }

    const topDrop = Object.entries(telemetry.dropOffReasons || {}).sort(([, a], [, b]) => b - a)[0];
    if (topDrop && topDrop[1] >= 2) {
      list.push({
        severity: 'medium',
        title: `Principal ponto de abandono: ${topDrop[0]} (${topDrop[1]}x)`,
        action: 'Reveja o detalhe completo na aba Funil & UX para reduzir atrito nessa etapa.'
      });
    }

    const countryWithCheckoutNoPaid = countriesList.find(
      (c) => c.code !== 'ZZ' && c.checkouts >= 2 && c.exports === 0
    );
    if (countryWithCheckoutNoPaid) {
      list.push({
        severity: 'medium',
        title: `${getCountryName(countryWithCheckoutNoPaid.code)} teve ${countryWithCheckoutNoPaid.checkouts} checkouts sem exportação`,
        action: `Verifique se o método de pagamento e moeda local para ${getCountryName(countryWithCheckoutNoPaid.code)} estão claros.`
      });
    }

    const rawUsage = telemetry.featureUsage?.rawImport || 0;
    const aiUsage = telemetry.featureUsage?.aiTailor || 0;
    if (totalVisits >= 15 && rawUsage === 0 && aiUsage === 0) {
      list.push({
        severity: 'medium',
        title: 'Ferramentas de IA e Importação estão pouco descobertas',
        action: 'Adicione destaque visual para "Importar CV / LinkedIn" e "Adaptar à Vaga com IA" logo na entrada do estúdio.'
      });
    }

    if (list.length === 0) {
      list.push({
        severity: 'ok',
        title: 'Telemetria ativa e a guardar históricos na base de dados',
        action: 'Clique em qualquer visitante ou sessão Guest para abrir o relatório detalhado de entrada, origem, IP e cliques.'
      });
    }

    return list;
  }, [blockedUploadsCount, countriesList, guestSessions, ordersList, regSessions, telemetry]);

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
      'FontePais',
      'Cidade',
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
      s.userType || (s.registered ? 'free' : 'guest'),
      s.userEmail || '',
      s.userName || '',
      s.sessionId,
      s.visitorId,
      s.ip || '',
      getCountryName(s.country),
      s.countrySource || 'unknown',
      s.city || '',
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
    a.download = `visitantes-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const totalTrafficVol = Math.max(1, trafficSourcesList.reduce((acc, [, v]) => acc + v, 0));
  const totalClicksSum = Math.max(1, topClicksList.reduce((acc, c) => acc + c.count, 0));
  const totalPageViewsSum = Math.max(1, pageViewsList.reduce((acc, [, v]) => acc + v, 0));
  const dbSync = telemetry.dbSyncStatus;

  // DEDICATED VISITOR / GUEST SESSION DETAIL PAGE
  if (selectedVisitor) {
    const badge = getUserTypeBadge(selectedVisitor.userType, selectedVisitor.registered);
    const outcome = getOutcomeBadge(selectedVisitor);
    const maxClickCount = Math.max(1, ...timelineClickSummary.map((c) => c.count));

    return (
      <div className="space-y-4">
        {/* Back Header */}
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
            <div className="flex items-center gap-2">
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
              <h3 className="text-lg font-black text-slate-900 truncate">
                {selectedVisitor.displayName}
              </h3>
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
                    <span className="font-mono text-slate-700">{selectedVisitor.sessions[0]?.sessionId}</span>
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

        {/* Context Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-indigo-600" />
              <span>Países &amp; Cidades</span>
            </div>
            <div className="text-xs text-slate-800 font-semibold space-y-1">
              {selectedVisitor.countries.map((cc) => (
                <div key={cc}>
                  {countryCodeToFlag(cc)} {getCountryName(cc)}
                </div>
              ))}
              {selectedVisitor.cities.length > 0 && (
                <p className="text-[11px] text-slate-500 font-normal">
                  Cidades: {selectedVisitor.cities.join(', ')}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
              <span>Endereços IP &amp; Identificadores</span>
            </div>
            <div className="text-xs font-mono text-slate-800 space-y-1 break-all">
              {selectedVisitor.ips.length > 0 ? (
                selectedVisitor.ips.map((ip) => <div key={ip}>{ip}</div>)
              ) : (
                <span className="text-slate-400 font-sans">IP ainda não capturado pelo proxy</span>
              )}
              <p className="text-[10px] text-slate-400 font-mono">
                ID: {selectedVisitor.visitorIds.join(', ') || '—'}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              <span>De Onde Entrou (Origem &amp; Referrer)</span>
            </div>
            <div className="text-xs text-slate-800 space-y-1 break-all">
              <div className="font-semibold">{selectedVisitor.sources.join(', ')}</div>
              {selectedVisitor.referrers.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  Referrer: {selectedVisitor.referrers.join(', ')}
                </p>
              )}
              {selectedVisitor.utmCampaigns.length > 0 && (
                <p className="text-[11px] text-amber-700 font-semibold">
                  Campanha UTM: {selectedVisitor.utmCampaigns.join(', ')}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-slate-600" />
              <span>Dispositivos, SO &amp; Navegador</span>
            </div>
            <div className="text-xs text-slate-800 space-y-0.5">
              <div className="capitalize font-semibold">{selectedVisitor.devices.join(', ') || '—'}</div>
              <div className="text-[11px] text-slate-600">SO: {selectedVisitor.osList.join(', ') || '—'}</div>
              <div className="text-[11px] text-slate-600">Browser: {selectedVisitor.browsers.join(', ') || '—'}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-600" />
              <span>Datas Exatas &amp; Idioma</span>
            </div>
            <div className="text-[11px] text-slate-700 space-y-0.5">
              <div>
                Entrada: <span className="font-mono font-semibold text-slate-900">{formatDateTimeFull(selectedVisitor.firstSeenAt)}</span>
              </div>
              <div>
                Última ação: <span className="font-mono font-semibold text-slate-900">{formatDateTimeFull(selectedVisitor.lastActiveAt)}</span>
              </div>
              <div>Idioma: <span className="font-semibold">{selectedVisitor.languages.join(', ') || '—'}</span></div>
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
                  <span key={st} className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-800">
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
                  <th className="py-2 px-3">IP / Local</th>
                  <th className="py-2 px-3">Dispositivo</th>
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
                          {s.city ? ` · ${s.city}` : ''}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                        <span className="capitalize">{s.device}</span> · {s.os} · {s.browser}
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
                              {countryCodeToFlag(ev.country)} {ev.country !== 'ZZ' ? ev.country : ''}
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
    <div className="space-y-5">
      {/* Live Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-3">
          <div className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Analytics em Tempo Real &amp; Histórico Permanente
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
                    ? `Base de dados: ${dbSync.sessionsCount} sessões guardadas`
                    : `Base de dados indisponível (${dbSync.error || 'verifique permissões'})`}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Países Visitantes</span>
            <Globe className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {realCountriesCount}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
            {countriesList.length > 0 && countriesList[0].code !== 'ZZ'
              ? `Top: ${countryCodeToFlag(countriesList[0].code)} ${getCountryName(countriesList[0].code)}`
              : 'Aguardando visitas'}
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total de Cliques</span>
            <MousePointerClick className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {totalClicks.toLocaleString()}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            {topClicksList.length} elementos rastreados
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guests vs Regist.</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
            {guestSessions} <span className="text-xs font-bold text-slate-400">/ {Math.max(regSessions, registeredTotal)}</span>
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
            Sessões guest / contas
          </p>
        </div>

        <div
          className={`p-3.5 rounded-xl border col-span-2 lg:col-span-1 ${
            blockedUploadsCount > 0 ? 'bg-rose-50 border-rose-300' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                blockedUploadsCount > 0 ? 'text-rose-700' : 'text-slate-400'
              }`}
            >
              Escudo Uploads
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
            {blockedUploadsCount}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-0.5">
            {blockedUploadsCount > 0 ? 'Ficheiros suspeitos bloqueados' : 'Nenhuma ameaça detetada'}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-full sm:w-fit">
        {(
          [
            { id: 'live', label: `Online & Insights (${livePresence.onlineNow})`, icon: Activity },
            { id: 'geo', label: `Países & Origem (${realCountriesCount})`, icon: Globe },
            { id: 'clicks', label: `Cliques & Páginas (${totalClicks})`, icon: MousePointerClick },
            { id: 'visitors', label: `Visitantes & IP (${groupedVisitors.length})`, icon: Eye },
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
          {/* Online Now Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Utilizadores Online Neste Momento
                </h4>
                <p className="text-[11px] text-slate-500">
                  Clique numa linha para abrir o histórico completo (entrada, origem, IP e todos os cliques).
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
                      <th className="py-2 px-3">Entrada</th>
                      <th className="py-2 px-3">País</th>
                      <th className="py-2 px-3">IP</th>
                      <th className="py-2 px-3">Página Atual</th>
                      <th className="py-2 px-3">Origem</th>
                      <th className="py-2 px-3 text-right">Cliques</th>
                      <th className="py-2 pl-3 text-right">Atividade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {livePresence.activeVisitors.map((v) => {
                      const badge = getUserTypeBadge(v.userType, v.registered);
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
                          <td className="py-2 px-3 max-w-[190px] truncate">
                            {v.userEmail ? (
                              <span className="font-semibold text-slate-900" title={v.userEmail}>
                                {v.userName || v.userEmail}
                              </span>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-600">
                                Guest #{(v.sessionId || v.visitorId || '').slice(-6)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {formatDateTimeShort(v.startedAt)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-medium text-slate-800">
                              {countryCodeToFlag(v.country)} {getCountryName(v.country)}
                            </span>
                            {v.city && <span className="text-[10px] text-slate-400 ml-1">({v.city})</span>}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {v.ip || '—'}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap font-medium text-slate-800">
                            {PAGE_LABELS_PT[v.currentPage || v.lastStage] || v.currentPage || v.lastStage}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-slate-600">{v.source || 'Direto'}</td>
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

          {/* Actionable Insights ("Onde Melhorar") */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Onde Melhorar (Diagnóstico Automático)
              </h4>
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

      {/* TAB 2: COUNTRIES, CITIES, TRAFFIC SOURCES & 24H CHART */}
      {subTab === 'geo' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Países que Visitaram o Site
                </h4>
                <p className="text-[11px] text-slate-500">
                  Combina histórico permanente da base de dados com cabeçalhos de rede e fuso horário.
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-500">{realCountriesCount} país(es) identificados</span>
            </div>

            {countriesList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Ainda sem visitas geolocalizadas registadas.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-3">País</th>
                      <th className="py-2 px-3 text-right">Visitas</th>
                      <th className="py-2 px-3 text-right">Únicos</th>
                      <th className="py-2 px-3 text-right">Guests</th>
                      <th className="py-2 px-3 text-right">Registados</th>
                      <th className="py-2 px-3 text-right">Checkouts</th>
                      <th className="py-2 px-3 text-right">Exports</th>
                      <th className="py-2 px-3">Cidade Top</th>
                      <th className="py-2 pl-3 text-right">Última Visita</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {countriesList.map((c) => (
                      <tr key={c.code} className="hover:bg-slate-50/70">
                        <td className="py-2 pr-3 font-semibold text-slate-900 whitespace-nowrap">
                          {countryCodeToFlag(c.code)} {getCountryName(c.code)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{c.visits}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">{c.uniqueVisitors}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600">{c.guests}</td>
                        <td className="py-2 px-3 text-right font-mono text-indigo-700">{c.registered}</td>
                        <td className="py-2 px-3 text-right font-mono text-amber-700">{c.checkouts}</td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700">{c.exports}</td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{c.topCity || '—'}</td>
                        <td className="py-2 pl-3 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {formatAgo(c.lastVisitAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                De Onde Vêm (Origens)
              </h4>
              {trafficSourcesList.length === 0 ? (
                <p className="text-xs text-slate-400">Sem origens registadas ainda.</p>
              ) : (
                <div className="space-y-2">
                  {trafficSourcesList.map(([src, count]) => {
                    const pct = Math.round((count / totalTrafficVol) * 100);
                    return (
                      <div key={src} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-800 truncate">{src}</span>
                          <span className="font-mono text-slate-500 shrink-0 ml-2">
                            {count} ({pct}%)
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
              {citiesList.length === 0 ? (
                <p className="text-xs text-slate-400">As cidades aparecem automaticamente quando a rede envia cabeçalho de localização.</p>
              ) : (
                <div className="space-y-1.5">
                  {citiesList.map(([city, count]) => (
                    <div key={city} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                      <span className="text-slate-700 font-medium truncate">{city}</span>
                      <span className="font-mono font-bold text-slate-900">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Campanhas UTM
              </h4>
              {utmList.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Use links com <span className="font-mono">?utm_source=instagram&amp;utm_campaign=cv</span> para medir anúncios.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {utmList.map(([camp, count]) => (
                    <div key={camp} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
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

      {/* TAB 3: CLICKS & PAGES */}
      {subTab === 'clicks' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Onde Mais Clicaram
                </h4>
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
                          <span className="font-semibold text-slate-800 truncate">
                            {PAGE_LABELS_PT[page] || page}
                          </span>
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
                          <td className="py-1.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {c.ip}
                          </td>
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

      {/* TAB 4: VISITORS, GUESTS & IP LOG */}
      {subTab === 'visitors' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Histórico Completo de Visitantes (Contas Agrupadas &amp; Guests Individuais)
              </h4>
              <p className="text-[11px] text-slate-500">
                Contas registadas são agrupadas por e-mail; visitantes Guest mantêm-se sempre separados (sessão individual), pois não há como garantir que seja a mesma pessoa. Clique em qualquer linha para ver todos os detalhes.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportVisitorsCsv}
              disabled={filteredSessions.length === 0}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV ({filteredSessions.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  placeholder="Pesquisar IP, país, email, origem..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'online', label: 'Online' },
                  { id: 'guest', label: 'Guests (Individuais)' },
                  { id: 'registered', label: 'Registados' },
                  { id: 'exported', label: 'Exportaram' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVisitorFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    visitorFilter === f.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => setVisitorViewMode('grouped')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                  visitorViewMode === 'grouped'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                <span>Agrupar Contas</span>
              </button>
              <button
                type="button"
                onClick={() => setVisitorViewMode('sessions')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                  visitorViewMode === 'sessions'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>Por Sessão ({filteredSessions.length})</span>
              </button>
            </div>
          </div>

          {visitorViewMode === 'grouped' ? (
            filteredGroupedVisitors.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
                Nenhum visitante corresponde ao filtro selecionado.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2 pr-2">Estado</th>
                      <th className="py-2 px-2">Tipo</th>
                      <th className="py-2 px-2">Utilizador / Sessão</th>
                      <th className="py-2 px-2">Hora Entrada</th>
                      <th className="py-2 px-2">De Onde Entrou</th>
                      <th className="py-2 px-2 text-right">Sessões</th>
                      <th className="py-2 px-2 text-right">Cliques</th>
                      <th className="py-2 px-2">Última Ação</th>
                      <th className="py-2 pl-2">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredGroupedVisitors.slice(0, 150).map((g) => {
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
                              <span className="text-[10.5px] text-slate-400 font-mono">
                                {formatAgo(g.lastActiveAt)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2 px-2 max-w-[190px] truncate">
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
                                <span className="block text-[10px] text-slate-400">Sessão individual</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {formatDateTimeShort(g.firstSeenAt)}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <div className="text-[11px] font-medium text-slate-800">
                              {g.sources[0] || 'Direto'} · {countryCodeToFlag(mainCountry)} {getCountryName(mainCountry)}
                              {g.cities[0] && <span className="text-[10px] text-slate-400 ml-1">({g.cities[0]})</span>}
                            </div>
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
                          <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">
                            {g.totalClicks}
                          </td>
                          <td className="py-2 px-2 max-w-[170px] truncate text-slate-700" title={g.lastAction || g.lastPage}>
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
            )
          ) : filteredSessions.length === 0 ? (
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
                    <th className="py-2 px-2">Hora Entrada</th>
                    <th className="py-2 px-2">País / Cidade</th>
                    <th className="py-2 px-2">IP</th>
                    <th className="py-2 px-2">Origem</th>
                    <th className="py-2 px-2">Dispositivo</th>
                    <th className="py-2 px-2">Página / Ação</th>
                    <th className="py-2 px-2 text-right">Cliques</th>
                    <th className="py-2 px-2 text-right">Tempo</th>
                    <th className="py-2 pl-2">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.slice(0, 150).map((sess) => {
                    const reg = isRegisteredSession(sess);
                    const badge = getUserTypeBadge(sess.userType, reg);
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
                        <td className="py-2 px-2 max-w-[170px] truncate">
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
                          {sess.city && <span className="text-[10px] text-slate-400 ml-1">{sess.city}</span>}
                          {sess.countrySource === 'timezone' && (
                            <span className="ml-1 text-[9px] text-slate-400" title="Estimado por fuso horário">
                              (TZ)
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                          {sess.ip || '—'}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap text-slate-600">
                          {sess.source || 'Direto'}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap text-slate-600">
                          <span className="capitalize">{sess.device}</span> · {sess.os} · {sess.browser}
                        </td>
                        <td className="py-2 px-2 max-w-[170px] truncate text-slate-700" title={sess.lastAction || sess.currentPage}>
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
          )}
        </div>
      )}

      {/* TAB 5: EXISTING FUNNEL, DROP-OFF REASONS, DEVICES & UX FEEDBACK */}
      {subTab === 'funnel' && <div className="space-y-5">{children}</div>}
    </div>
  );
};
