import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Download,
  Eye,
  Globe,
  Lightbulb,
  MapPin,
  MousePointerClick,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  FrontendTelemetryData,
  TrackedSessionSummary,
  TelemetryClickEvent,
  TelemetryCountryStat
} from '../types/adminModules';
import { SaaSOrder } from '../types/cv';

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
  pricing: 'Planos / Checkout'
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
  interacao: 'Interação'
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
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'agora';
  if (diffSec < 60) return `há ${diffSec}s`;
  if (diffSec < 3600) return `há ${Math.floor(diffSec / 60)}min`;
  if (diffSec < 86400) return `há ${Math.floor(diffSec / 3600)}h`;
  return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

function getUserTypeBadge(type?: string, registered?: boolean): { label: string; cls: string } {
  if (type === 'admin') return { label: 'Admin', cls: 'bg-purple-100 text-purple-900 border-purple-200' };
  if (type === 'paid') return { label: 'Pago', cls: 'bg-amber-100 text-amber-900 border-amber-200' };
  if (type === 'free' || registered) return { label: 'Free', cls: 'bg-blue-100 text-blue-900 border-blue-200' };
  return { label: 'Guest', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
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
  const [visitorSearch, setVisitorSearch] = useState<string>('');
  const [clickSearch, setClickSearch] = useState<string>('');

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
    if (!q) return list.slice(0, 60);
    return list
      .filter((c) =>
        `${c.label} ${c.target} ${c.page} ${c.category} ${c.ip} ${c.country} ${c.userEmail || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 60);
  }, [telemetry.recentClicks, clickSearch]);

  const hourlyBars = useMemo(() => {
    const map = telemetry.hourlyTraffic || {};
    const now = new Date();
    const out: Array<{ label: string; visits: number; clicks: number; key: string }> = [];
    for (let i = 23; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 3600 * 1000);
      const ymdHour = d.toISOString().slice(0, 13); // YYYY-MM-DDTHH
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

  const totalSessions = telemetry.recentSessions || [];
  const guestSessions = Number(telemetry.guestSessionsCount) || totalSessions.filter((s) => !s.registered && s.userType !== 'admin').length;
  const regSessions = Number(telemetry.registeredSessionsCount) || totalSessions.filter((s) => s.registered).length;
  const totalClicks = Number(telemetry.totalClicksCount) || topClicksList.reduce((acc, c) => acc + c.count, 0);
  const blockedUploadsCount = Number(telemetry.blockedMaliciousUploads) || 0;
  const blockedUploadsList = telemetry.recentBlockedUploads || [];

  const filteredVisitors = useMemo<TrackedSessionSummary[]>(() => {
    const q = visitorSearch.trim().toLowerCase();
    return totalSessions.filter((sess) => {
      if (visitorFilter === 'online' && !sess.isOnline) return false;
      if (visitorFilter === 'guest' && (sess.registered || sess.userType === 'free' || sess.userType === 'paid' || sess.userType === 'admin')) return false;
      if (visitorFilter === 'registered' && !(sess.registered || sess.userType === 'free' || sess.userType === 'paid' || sess.userType === 'admin')) return false;
      if (visitorFilter === 'exported' && !(sess.exportedPdf || sess.exportedWord)) return false;
      if (!q) return true;
      return `${sess.ip || ''} ${sess.country || ''} ${getCountryName(sess.country)} ${sess.city || ''} ${sess.userEmail || ''} ${sess.userName || ''} ${sess.source || ''} ${sess.device} ${sess.os} ${sess.browser} ${sess.currentPage || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [totalSessions, visitorFilter, visitorSearch]);

  // Dynamic Actionable Insights ("Onde Melhorar") strictly from real telemetry + orders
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
        title: 'Telemetria ativa e a recolher dados em tempo real',
        action: 'Continue a acompanhar cliques, países e origens de tráfego para identificar novas oportunidades de melhoria.'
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
      'VisitorID',
      'IP',
      'Pais',
      'FontePais',
      'Cidade',
      'Origem',
      'UTM',
      'Dispositivo',
      'SO',
      'Browser',
      'PaginaAtual',
      'UltimaAcao',
      'Cliques',
      'DuracaoSeg',
      'ExportouPDF',
      'ExportouWord',
      'AbriuCheckout',
      'UltimaAtividade'
    ];
    const rows = filteredVisitors.map((s) => [
      s.isOnline ? 'Sim' : 'Não',
      s.userType || (s.registered ? 'free' : 'guest'),
      s.userEmail || '',
      s.userName || '',
      s.visitorId,
      s.ip || '',
      getCountryName(s.country),
      s.countrySource || 'unknown',
      s.city || '',
      s.source || 'Direto',
      s.utmCampaign || '',
      s.device,
      s.os,
      s.browser,
      s.currentPage || s.lastStage,
      s.lastAction || '',
      s.clicksCount || 0,
      s.durationSec || 0,
      s.exportedPdf ? 'Sim' : 'Não',
      s.exportedWord ? 'Sim' : 'Não',
      s.openedCheckout ? 'Sim' : 'Não',
      s.lastActiveAt || s.startedAt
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
              Analytics em Tempo Real · Audiência, Países, IPs &amp; Cliques
            </h3>
            <p className="text-[11px] text-slate-500">
              Atualizado às{' '}
              <span className="font-mono font-semibold text-slate-700">
                {new Date(livePresence.updatedAt || telemetry.lastUpdated || Date.now()).toLocaleTimeString('pt-PT')}
              </span>{' '}
              · Janela online: últimos 3 min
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
            Visitantes guest / contas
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
            { id: 'visitors', label: `Visitantes & IP (${totalSessions.length})`, icon: Eye },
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
                  Mostra quem está ativo agora (Guests, Free, Pagos ou Admin), país, endereço IP, página atual e cliques.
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
                      <th className="py-2 px-3">Utilizador / ID</th>
                      <th className="py-2 px-3">País</th>
                      <th className="py-2 px-3">IP</th>
                      <th className="py-2 px-3">Dispositivo</th>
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
                        <tr key={v.sessionId} className="hover:bg-slate-50/70">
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
                                Guest #{(v.visitorId || '').slice(-6)}
                              </span>
                            )}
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
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            <span className="capitalize font-medium">{v.device}</span> · {v.os} · {v.browser}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap font-medium text-slate-800">
                            {PAGE_LABELS_PT[v.currentPage || v.lastStage] || v.currentPage || v.lastStage}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-slate-600">{v.source || 'Direto'}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                            {v.clicksCount || 0}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono text-[11px] text-emerald-700 whitespace-nowrap">
                            {formatAgo(v.lastActiveAt)}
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
                          {new Date(b.timestamp).toLocaleString('pt-PT', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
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
          {/* Countries Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Países que Visitaram o Site
                </h4>
                <p className="text-[11px] text-slate-500">
                  Detetado via cabeçalhos de rede/CDN e fuso horário (fallback automático quando o cabeçalho não está presente).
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

          {/* Sources, UTMs, Cities */}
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
                <p className="text-xs text-slate-400">As cidades aparecem automaticamente quando o proxy/CDN envia cabeçalho geo.</p>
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

          {/* 24h Traffic Chart */}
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
            {/* Top Clicked Elements */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Onde Mais Clicaram
                </h4>
                <span className="text-[10.5px] font-mono text-slate-500">{totalClicks} cliques</span>
              </div>
              {topClicksList.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-lg">
                  Ainda sem cliques registados. Os cliques em botões, links e abas são enviados automaticamente em lotes.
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

            {/* Most Visited Pages */}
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

          {/* Live Clicks Stream */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Feed ao Vivo de Cliques Recentes
                </h4>
                <p className="text-[11px] text-slate-500">
                  Nunca captura texto digitado em formulários ou senhas — apenas ações em botões, links e abas.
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
                        <tr key={c.id} className="hover:bg-slate-50/70">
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
                              {c.userEmail || `#${(c.visitorId || '').slice(-5)}`}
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
                Registo Completo de Visitantes (Guests, Registados &amp; IP)
              </h4>
              <p className="text-[11px] text-slate-500">
                Pesquise por IP, país, cidade, email, origem ou dispositivo. Exporte para CSV se precisar analisar fora.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportVisitorsCsv}
              disabled={filteredVisitors.length === 0}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV ({filteredVisitors.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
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
                { id: 'guest', label: 'Guests' },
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

          {filteredVisitors.length === 0 ? (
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
                    <th className="py-2 px-2">Utilizador / ID</th>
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
                  {filteredVisitors.slice(0, 100).map((sess) => {
                    const badge = getUserTypeBadge(sess.userType, sess.registered);
                    const outcome = sess.exportedWord && sess.exportedPdf
                      ? 'Word & PDF'
                      : sess.exportedPdf
                      ? 'PDF'
                      : sess.exportedWord
                      ? 'Word'
                      : sess.openedCheckout
                      ? 'Checkout'
                      : sess.completedCv
                      ? 'CV Concluído'
                      : sess.startedCv
                      ? 'A editar CV'
                      : 'Explorou';
                    const outcomeCls =
                      sess.exportedPdf || sess.exportedWord
                        ? 'bg-emerald-100 text-emerald-900'
                        : sess.openedCheckout
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-slate-100 text-slate-700';

                    return (
                      <tr key={sess.sessionId} className="hover:bg-slate-50/70">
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
                          {sess.userEmail ? (
                            <div className="truncate" title={sess.userEmail}>
                              <span className="font-semibold text-slate-900">{sess.userName || sess.userEmail}</span>
                              <span className="block text-[10px] text-slate-400 truncate">{sess.userEmail}</span>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-slate-600">
                              Guest #{(sess.visitorId || '').slice(-6)}
                            </span>
                          )}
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
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${outcomeCls}`}>
                            {outcome}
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
