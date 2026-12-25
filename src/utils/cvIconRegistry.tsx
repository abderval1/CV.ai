import React from 'react';
import {
  ShoppingCart,
  BarChart3,
  Smartphone,
  Megaphone,
  Award,
  Code2,
  Stethoscope,
  HardHat,
  Scale,
  Calculator,
  Truck,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  Globe,
  Rocket,
  Heart,
  Laptop,
  BookOpen,
  Luggage,
  Plane,
  Camera,
  Headphones,
  Palette,
  Coffee,
  Leaf,
  Mic,
  Trophy,
  Target,
  User,
  MessageSquare,
  Settings,
  Compass,
  Activity,
  FileSpreadsheet,
  Database,
  Cloud,
  GitBranch,
  Terminal,
  Wrench,
  Building2,
  Users,
  Cpu,
  Microscope,
  Layers,
  PenTool,
  Calendar
} from 'lucide-react';
import { CVData, InterestItem, ProjectAchievement, ToolItem } from '../types/cv';

export type ProfessionPackId =
  | 'tech'
  | 'marketing'
  | 'finance'
  | 'engineering'
  | 'healthcare'
  | 'law'
  | 'hr'
  | 'logistics'
  | 'education'
  | 'sales';

export interface ProjectIconChoice {
  key: string;
  label: string;
}

export const PROJECT_ICON_CHOICES: ProjectIconChoice[] = [
  { key: 'cart', label: 'E-Commerce / Vendas' },
  { key: 'analytics', label: 'Analytics / Dados' },
  { key: 'mobile', label: 'App / Mobile' },
  { key: 'megaphone', label: 'Campanha / Marketing' },
  { key: 'award', label: 'Prémio / Rebranding' },
  { key: 'code', label: 'Software / Sistema' },
  { key: 'stethoscope', label: 'Saúde / Clínica' },
  { key: 'hardhat', label: 'Engenharia / Obra' },
  { key: 'scale', label: 'Jurídico / Compliance' },
  { key: 'calculator', label: 'Finanças / Auditoria' },
  { key: 'truck', label: 'Logística / Operações' },
  { key: 'graduation', label: 'Educação / Formação' },
  { key: 'briefcase', label: 'Gestão / Negócio' },
  { key: 'shield', label: 'Segurança / Risco' },
  { key: 'globe', label: 'Expansão / Global' },
  { key: 'rocket', label: 'Lançamento / Inovação' },
  { key: 'heart', label: 'Impacto Social' }
];

export const INTEREST_ICON_CHOICES: Array<{ key: string; label: string }> = [
  { key: 'tecnologia', label: 'Tecnologia' },
  { key: 'leitura', label: 'Leitura' },
  { key: 'viagens', label: 'Viagens (Mala)' },
  { key: 'viagens_aviao', label: 'Viagens (Avião)' },
  { key: 'fotografia', label: 'Fotografia' },
  { key: 'desporto', label: 'Desporto' },
  { key: 'musica', label: 'Música' },
  { key: 'arte', label: 'Arte & Design' },
  { key: 'natureza', label: 'Natureza' },
  { key: 'gastronomia', label: 'Gastronomia' },
  { key: 'voluntariado', label: 'Voluntariado' },
  { key: 'podcasts', label: 'Podcasts' }
];

export interface ToolCatalogEntry {
  key: string;
  label: string;
  pack: ProfessionPackId;
  shortTag?: string;
  bg: string;
  fg: string;
}

export const TOOL_ICON_CATALOG: ToolCatalogEntry[] = [
  // Marketing & Creative (Carla Soares style + extras)
  { key: 'photoshop', label: 'Photoshop', pack: 'marketing', shortTag: 'Ps', bg: '#001e36', fg: '#31a8ff' },
  { key: 'illustrator', label: 'Illustrator', pack: 'marketing', shortTag: 'Ai', bg: '#330000', fg: '#ff9a00' },
  { key: 'indesign', label: 'InDesign', pack: 'marketing', shortTag: 'Id', bg: '#49021f', fg: '#ff3366' },
  { key: 'canva', label: 'Canva', pack: 'marketing', shortTag: 'Canva', bg: '#00c4cc', fg: '#ffffff' },
  { key: 'google_ads', label: 'Google Ads', pack: 'marketing', bg: '#ffffff', fg: '#1a73e8' },
  { key: 'meta_ads', label: 'Meta Ads Manager', pack: 'marketing', bg: '#ffffff', fg: '#0668e1' },
  { key: 'analytics', label: 'Google Analytics', pack: 'marketing', bg: '#ffffff', fg: '#e37400' },
  { key: 'mailchimp', label: 'Mailchimp', pack: 'marketing', bg: '#ffe01b', fg: '#241c15' },
  { key: 'semrush', label: 'SEMrush', pack: 'marketing', bg: '#ffffff', fg: '#ff642d' },
  { key: 'hootsuite', label: 'Hootsuite', pack: 'marketing', bg: '#ffffff', fg: '#1e293b' },
  { key: 'notion', label: 'Notion', pack: 'marketing', shortTag: 'N', bg: '#ffffff', fg: '#111827' },
  { key: 'trello', label: 'Trello', pack: 'marketing', bg: '#0079bf', fg: '#ffffff' },
  { key: 'figma', label: 'Figma', pack: 'marketing', shortTag: 'Fg', bg: '#1e1e1e', fg: '#a259ff' },

  // Tech & Software
  { key: 'react', label: 'React / Next.js', pack: 'tech', bg: '#0f172a', fg: '#38bdf8' },
  { key: 'typescript', label: 'TypeScript', pack: 'tech', shortTag: 'TS', bg: '#3178c6', fg: '#ffffff' },
  { key: 'javascript', label: 'JavaScript', pack: 'tech', shortTag: 'JS', bg: '#f7df1e', fg: '#111827' },
  { key: 'nodejs', label: 'Node.js', pack: 'tech', shortTag: 'Node', bg: '#14532d', fg: '#86efac' },
  { key: 'python', label: 'Python', pack: 'tech', shortTag: 'Py', bg: '#1e3a8a', fg: '#fde047' },
  { key: 'postgresql', label: 'SQL / PostgreSQL', pack: 'tech', bg: '#336791', fg: '#ffffff' },
  { key: 'aws', label: 'AWS Cloud', pack: 'tech', shortTag: 'AWS', bg: '#232f3e', fg: '#ff9900' },
  { key: 'docker', label: 'Docker', pack: 'tech', bg: '#0db7ed', fg: '#ffffff' },
  { key: 'git', label: 'Git / GitHub', pack: 'tech', bg: '#111827', fg: '#ffffff' },

  // Finance & Accounting
  { key: 'excel', label: 'Excel Avançado', pack: 'finance', shortTag: 'XLS', bg: '#107c41', fg: '#ffffff' },
  { key: 'powerbi', label: 'Power BI', pack: 'finance', bg: '#f2c811', fg: '#111827' },
  { key: 'sap', label: 'SAP Finance', pack: 'finance', shortTag: 'SAP', bg: '#008fd3', fg: '#ffffff' },
  { key: 'quickbooks', label: 'QuickBooks', pack: 'finance', shortTag: 'QB', bg: '#2ca01c', fg: '#ffffff' },
  { key: 'primavera', label: 'Primavera ERP', pack: 'finance', shortTag: 'PRI', bg: '#1e3a8a', fg: '#ffffff' },
  { key: 'bloomberg', label: 'Bloomberg', pack: 'finance', shortTag: 'BBG', bg: '#111827', fg: '#f59e0b' },
  { key: 'audit', label: 'IFRS / Auditoria', pack: 'finance', bg: '#334155', fg: '#ffffff' },

  // Engineering & Architecture
  { key: 'autocad', label: 'AutoCAD', pack: 'engineering', shortTag: 'CAD', bg: '#b91c1c', fg: '#ffffff' },
  { key: 'revit', label: 'Revit / BIM', pack: 'engineering', shortTag: 'RVT', bg: '#1d4ed8', fg: '#ffffff' },
  { key: 'solidworks', label: 'SolidWorks', pack: 'engineering', shortTag: 'SW', bg: '#dc2626', fg: '#ffffff' },
  { key: 'msproject', label: 'MS Project', pack: 'engineering', shortTag: 'MSP', bg: '#15803d', fg: '#ffffff' },
  { key: 'matlab', label: 'MATLAB', pack: 'engineering', shortTag: 'MAT', bg: '#c2410c', fg: '#ffffff' },
  { key: 'sketchup', label: 'SketchUp', pack: 'engineering', shortTag: 'SKP', bg: '#0284c7', fg: '#ffffff' },

  // Healthcare & Medicine
  { key: 'ehr', label: 'Prontuário EHR', pack: 'healthcare', bg: '#0f766e', fg: '#ffffff' },
  { key: 'telemed', label: 'Telemedicina', pack: 'healthcare', bg: '#0369a1', fg: '#ffffff' },
  { key: 'ecg', label: 'Diagnóstico Clínico', pack: 'healthcare', bg: '#be123c', fg: '#ffffff' },
  { key: 'lab', label: 'Análises & Lab', pack: 'healthcare', bg: '#4338ca', fg: '#ffffff' },
  { key: 'pharmacy', label: 'Farmacovigilância', pack: 'healthcare', bg: '#047857', fg: '#ffffff' },

  // Law & Compliance
  { key: 'lexis', label: 'Pesquisa Jurídica', pack: 'law', bg: '#7f1d1d', fg: '#ffffff' },
  { key: 'contracts', label: 'Contratos & CLM', pack: 'law', bg: '#1e293b', fg: '#f8fafc' },
  { key: 'compliance', label: 'Compliance & RGPD', pack: 'law', bg: '#0f172a', fg: '#eab308' },
  { key: 'litigation', label: 'Contencioso / PJe', pack: 'law', bg: '#374151', fg: '#ffffff' },

  // HR, Sales, Logistics, Education
  { key: 'salesforce', label: 'Salesforce CRM', pack: 'sales', shortTag: 'SF', bg: '#00a1e0', fg: '#ffffff' },
  { key: 'hubspot', label: 'HubSpot CRM', pack: 'sales', shortTag: 'HS', bg: '#ff7a59', fg: '#ffffff' },
  { key: 'workday', label: 'Workday HCM', pack: 'hr', shortTag: 'WD', bg: '#005cb9', fg: '#ffffff' },
  { key: 'linkedin_rec', label: 'LinkedIn Recruiter', pack: 'hr', shortTag: 'in', bg: '#0a66c2', fg: '#ffffff' },
  { key: 'wms', label: 'WMS / Logística', pack: 'logistics', shortTag: 'WMS', bg: '#0f172a', fg: '#f59e0b' },
  { key: 'odoo', label: 'Odoo / ERP', pack: 'logistics', shortTag: 'ERP', bg: '#714b67', fg: '#ffffff' },
  { key: 'moodle', label: 'Moodle / LMS', pack: 'education', shortTag: 'LMS', bg: '#f98012', fg: '#ffffff' }
];

export function renderProjectIcon(iconKey?: string, className = 'w-5 h-5') {
  switch ((iconKey || '').toLowerCase()) {
    case 'cart':
      return <ShoppingCart className={className} />;
    case 'analytics':
      return <BarChart3 className={className} />;
    case 'mobile':
      return <Smartphone className={className} />;
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'stethoscope':
      return <Stethoscope className={className} />;
    case 'hardhat':
      return <HardHat className={className} />;
    case 'scale':
      return <Scale className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'briefcase':
    default:
      return <Briefcase className={className} />;
  }
}

export function renderInterestIcon(iconKey?: string, className = 'w-5 h-5') {
  const k = (iconKey || '').toLowerCase();
  if (k.includes('tec') || k.includes('laptop') || k.includes('code') || k.includes('pc')) {
    return <Laptop className={className} />;
  }
  if (k.includes('leit') || k.includes('book') || k.includes('read') || k.includes('livr')) {
    return <BookOpen className={className} />;
  }
  if (k.includes('aviao') || k.includes('plane') || k.includes('voo')) {
    return <Plane className={className} />;
  }
  if (k.includes('viag') || k.includes('travel') || k.includes('mala') || k.includes('luggage')) {
    return <Luggage className={className} />;
  }
  if (k.includes('foto') || k.includes('photo') || k.includes('cam')) {
    return <Camera className={className} />;
  }
  if (k.includes('desp') || k.includes('sport') || k.includes('fut') || k.includes('run') || k.includes('fit')) {
    // Crisp soccer/sport geometric icon matching the reference
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <circle cx="12" cy="12" r="9.5" />
        <polygon points="12 7.5 15.8 10.3 14.3 14.8 9.7 14.8 8.2 10.3" />
        <line x1="12" y1="2.5" x2="12" y2="7.5" />
        <line x1="21" y1="9" x2="15.8" y2="10.3" />
        <line x1="17.8" y1="19.5" x2="14.3" y2="14.8" />
        <line x1="6.2" y1="19.5" x2="9.7" y2="14.8" />
        <line x1="3" y1="9" x2="8.2" y2="10.3" />
      </svg>
    );
  }
  if (k.includes('mus') || k.includes('head') || k.includes('som')) {
    return <Headphones className={className} />;
  }
  if (k.includes('art') || k.includes('desig') || k.includes('pint')) {
    return <Palette className={className} />;
  }
  if (k.includes('gast') || k.includes('caf') || k.includes('culin') || k.includes('coz')) {
    return <Coffee className={className} />;
  }
  if (k.includes('nat') || k.includes('eco') || k.includes('trilh')) {
    return <Leaf className={className} />;
  }
  if (k.includes('pod') || k.includes('mic')) {
    return <Mic className={className} />;
  }
  if (k.includes('vol') || k.includes('soc') || k.includes('heart')) {
    return <Heart className={className} />;
  }
  return <Compass className={className} />;
}

export function resolveToolCatalogEntry(nameOrKey: string): ToolCatalogEntry | null {
  const norm = nameOrKey.toLowerCase().trim();
  const exact = TOOL_ICON_CATALOG.find(
    (item) => item.key === norm || item.label.toLowerCase() === norm
  );
  if (exact) return exact;

  if (norm.includes('photoshop') || norm === 'ps') return TOOL_ICON_CATALOG[0];
  if (norm.includes('illustrator') || norm === 'ai') return TOOL_ICON_CATALOG[1];
  if (norm.includes('indesign') || norm === 'id') return TOOL_ICON_CATALOG[2];
  if (norm.includes('canva')) return TOOL_ICON_CATALOG[3];
  if (norm.includes('google ads')) return TOOL_ICON_CATALOG[4];
  if (norm.includes('meta')) return TOOL_ICON_CATALOG[5];
  if (norm.includes('analytics')) return TOOL_ICON_CATALOG[6];
  if (norm.includes('mailchimp')) return TOOL_ICON_CATALOG[7];
  if (norm.includes('semrush')) return TOOL_ICON_CATALOG[8];
  if (norm.includes('hootsuite')) return TOOL_ICON_CATALOG[9];
  if (norm.includes('notion')) return TOOL_ICON_CATALOG[10];
  if (norm.includes('trello')) return TOOL_ICON_CATALOG[11];
  if (norm.includes('figma')) return TOOL_ICON_CATALOG[12];
  if (norm.includes('react') || norm.includes('next')) return TOOL_ICON_CATALOG[13];
  if (norm.includes('typescript')) return TOOL_ICON_CATALOG[14];
  if (norm.includes('javascript')) return TOOL_ICON_CATALOG[15];
  if (norm.includes('node')) return TOOL_ICON_CATALOG[16];
  if (norm.includes('python')) return TOOL_ICON_CATALOG[17];
  if (norm.includes('postgres') || norm.includes('sql')) return TOOL_ICON_CATALOG[18];
  if (norm.includes('aws')) return TOOL_ICON_CATALOG[19];
  if (norm.includes('docker')) return TOOL_ICON_CATALOG[20];
  if (norm.includes('git')) return TOOL_ICON_CATALOG[21];
  if (norm.includes('excel')) return TOOL_ICON_CATALOG[22];
  if (norm.includes('power bi') || norm.includes('powerbi')) return TOOL_ICON_CATALOG[23];
  if (norm.includes('sap')) return TOOL_ICON_CATALOG[24];
  if (norm.includes('quickbooks')) return TOOL_ICON_CATALOG[25];
  if (norm.includes('primavera')) return TOOL_ICON_CATALOG[26];
  if (norm.includes('bloomberg')) return TOOL_ICON_CATALOG[27];
  if (norm.includes('ifrs') || norm.includes('audit')) return TOOL_ICON_CATALOG[28];
  if (norm.includes('autocad') || norm === 'cad') return TOOL_ICON_CATALOG[29];
  if (norm.includes('revit') || norm.includes('bim')) return TOOL_ICON_CATALOG[30];
  if (norm.includes('solidworks')) return TOOL_ICON_CATALOG[31];
  if (norm.includes('ms project')) return TOOL_ICON_CATALOG[32];
  if (norm.includes('matlab')) return TOOL_ICON_CATALOG[33];
  if (norm.includes('sketchup')) return TOOL_ICON_CATALOG[34];
  if (norm.includes('ehr') || norm.includes('prontu')) return TOOL_ICON_CATALOG[35];
  if (norm.includes('telemed')) return TOOL_ICON_CATALOG[36];
  if (norm.includes('ecg') || norm.includes('diagn')) return TOOL_ICON_CATALOG[37];
  if (norm.includes('lab')) return TOOL_ICON_CATALOG[38];
  if (norm.includes('farma')) return TOOL_ICON_CATALOG[39];
  if (norm.includes('lexis') || norm.includes('jur')) return TOOL_ICON_CATALOG[40];
  if (norm.includes('contrat') || norm.includes('clm')) return TOOL_ICON_CATALOG[41];
  if (norm.includes('compliance') || norm.includes('rgpd')) return TOOL_ICON_CATALOG[42];
  if (norm.includes('pje') || norm.includes('contenc')) return TOOL_ICON_CATALOG[43];
  if (norm.includes('salesforce')) return TOOL_ICON_CATALOG[44];
  if (norm.includes('hubspot')) return TOOL_ICON_CATALOG[45];
  if (norm.includes('workday')) return TOOL_ICON_CATALOG[46];
  if (norm.includes('recruiter') || norm.includes('linkedin')) return TOOL_ICON_CATALOG[47];
  if (norm.includes('wms') || norm.includes('log')) return TOOL_ICON_CATALOG[48];
  if (norm.includes('odoo') || norm.includes('erp')) return TOOL_ICON_CATALOG[49];
  if (norm.includes('moodle') || norm.includes('lms')) return TOOL_ICON_CATALOG[50];
  return null;
}

export function renderToolBadgeIcon(tool: ToolItem, sizePx = 28) {
  const entry = resolveToolCatalogEntry(tool.iconKey || tool.name);
  const key = entry?.key || (tool.iconKey || tool.name).toLowerCase();

  // Brand-authentic SVG badges for marketing/creative & multi-profession suites
  if (key === 'google_ads') {
    return (
      <svg width={sizePx} height={sizePx} viewBox="0 0 32 32" fill="none">
        <path d="M5.5 23.5L13.5 9.2a3.2 3.2 0 015.5 0l8 14.3a3.2 3.2 0 01-5.5 3.2L16 17l-5 9.7a3.2 3.2 0 01-5.5-3.2z" fill="#FBBC04" />
        <path d="M16 17l5.5 9.7a3.2 3.2 0 005.5-3.2l-8-14.3a3.2 3.2 0 00-5.5 0" fill="#4285F4" />
        <circle cx="8.3" cy="24.2" r="3.2" fill="#34A853" />
      </svg>
    );
  }
  if (key === 'meta_ads') {
    return (
      <svg width={sizePx} height={sizePx} viewBox="0 0 32 32" fill="none">
        <path
          d="M9.2 21.5c-2.8 0-4.7-2.2-4.7-5.3 0-3.3 2.1-6 4.9-6 2.1 0 3.7 1.4 5.9 4.5l.7 1 .7-1c2.2-3.1 3.8-4.5 5.9-4.5 2.8 0 4.9 2.7 4.9 6 0 3.1-1.9 5.3-4.7 5.3-2.1 0-3.7-1.4-5.9-4.4l-.9-1.3-.9 1.3c-2.2 3-3.8 4.4-5.9 4.4z"
          stroke="#0668E1"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (key === 'analytics') {
    return (
      <svg width={sizePx} height={sizePx} viewBox="0 0 32 32" fill="none">
        <rect x="6" y="19" width="4.5" height="7" rx="2.2" fill="#F9AB00" />
        <rect x="13.5" y="13" width="4.5" height="13" rx="2.2" fill="#E37400" />
        <rect x="21" y="6" width="4.5" height="20" rx="2.2" fill="#E37400" />
      </svg>
    );
  }
  if (key === 'semrush') {
    return (
      <svg width={sizePx} height={sizePx} viewBox="0 0 32 32" fill="none">
        <path d="M5 17c4-6 11-9 20-7-3 5-8 8-13 9 5 1 9 0 13-3-3 5-9 8-16 6l-4-5z" fill="#FF642D" />
      </svg>
    );
  }
  if (key === 'trello') {
    return (
      <div
        style={{ width: sizePx, height: sizePx }}
        className="rounded-md bg-[#0079bf] flex items-start justify-center gap-1 p-1.5"
      >
        <div className="w-2 h-3.5 bg-white rounded-[1px]" />
        <div className="w-2 h-2.5 bg-white rounded-[1px]" />
      </div>
    );
  }
  if (key === 'notion') {
    return (
      <div
        style={{ width: sizePx, height: sizePx }}
        className="rounded-md bg-white border-2 border-slate-900 flex items-center justify-center font-serif font-black text-slate-900 text-xs"
      >
        N
      </div>
    );
  }
  if (key === 'canva') {
    return (
      <div
        style={{
          width: sizePx,
          height: sizePx,
          background: 'linear-gradient(135deg, #00c4cc 0%, #7d2ae8 100%)'
        }}
        className="rounded-full flex items-center justify-center text-white font-serif italic font-bold text-[10px]"
      >
        Canva
      </div>
    );
  }
  if (key === 'mailchimp') {
    return (
      <div
        style={{ width: sizePx, height: sizePx }}
        className="rounded-full bg-[#ffe01b] border border-amber-400 flex items-center justify-center text-[#241c15]"
      >
        <MessageSquare className="w-3.5 h-3.5" />
      </div>
    );
  }
  if (key === 'hootsuite') {
    return (
      <div
        style={{ width: sizePx, height: sizePx }}
        className="rounded-md bg-slate-900 flex items-center justify-center text-white"
      >
        <Globe className="w-4 h-4" />
      </div>
    );
  }

  if (entry?.shortTag) {
    return (
      <div
        style={{
          width: sizePx,
          height: sizePx,
          backgroundColor: entry.bg,
          color: entry.fg
        }}
        className="rounded-md flex items-center justify-center font-extrabold text-[11px] tracking-tight shadow-2xs border border-black/10"
      >
        {entry.shortTag}
      </div>
    );
  }

  // Fallback symbolic icon per domain
  const pack = entry?.pack;
  const bg = entry?.bg || '#1e293b';
  const fg = entry?.fg || '#ffffff';
  const iconCls = 'w-4 h-4';

  const pickSymbol = () => {
    if (key.includes('git')) return <GitBranch className={iconCls} />;
    if (key.includes('docker') || key.includes('cloud') || key.includes('aws')) return <Cloud className={iconCls} />;
    if (key.includes('sql') || key.includes('db')) return <Database className={iconCls} />;
    if (key.includes('react') || key.includes('code')) return <Cpu className={iconCls} />;
    if (pack === 'finance' || key.includes('excel') || key.includes('audit')) return <FileSpreadsheet className={iconCls} />;
    if (pack === 'healthcare' || key.includes('ecg') || key.includes('ehr')) return <Activity className={iconCls} />;
    if (key.includes('lab')) return <Microscope className={iconCls} />;
    if (pack === 'law') return <Scale className={iconCls} />;
    if (pack === 'engineering') return <PenTool className={iconCls} />;
    if (pack === 'logistics') return <Truck className={iconCls} />;
    if (pack === 'hr') return <Users className={iconCls} />;
    if (pack === 'education') return <GraduationCap className={iconCls} />;
    if (pack === 'sales') return <Target className={iconCls} />;
    return <Layers className={iconCls} />;
  };

  return (
    <div
      style={{ width: sizePx, height: sizePx, backgroundColor: bg, color: fg }}
      className="rounded-md flex items-center justify-center shadow-2xs border border-black/10"
    >
      {pickSymbol()}
    </div>
  );
}

export const PROFESSION_PACK_PRESETS: Record<
  ProfessionPackId,
  {
    label: string;
    tools: ToolItem[];
    interests: InterestItem[];
    defaultProjectIcons: string[];
    quote: string;
  }
> = {
  tech: {
    label: 'Tecnologia & Software',
    tools: [
      { name: 'React', iconKey: 'react' },
      { name: 'TypeScript', iconKey: 'typescript' },
      { name: 'Node.js', iconKey: 'nodejs' },
      { name: 'Python', iconKey: 'python' },
      { name: 'PostgreSQL', iconKey: 'postgresql' },
      { name: 'AWS', iconKey: 'aws' },
      { name: 'Docker', iconKey: 'docker' },
      { name: 'Git / GitHub', iconKey: 'git' }
    ],
    interests: [
      { label: 'Tecnologia', iconKey: 'tecnologia' },
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Viagens', iconKey: 'viagens' },
      { label: 'Fotografia', iconKey: 'fotografia' },
      { label: 'Desporto', iconKey: 'desporto' },
      { label: 'Música', iconKey: 'musica' }
    ],
    defaultProjectIcons: ['cart', 'analytics', 'mobile'],
    quote: 'A tecnologia move o mundo, mas são as pessoas que transformam ideias em realidade.'
  },
  marketing: {
    label: 'Marketing & Design',
    tools: [
      { name: 'Ps', iconKey: 'photoshop' },
      { name: 'Ai', iconKey: 'illustrator' },
      { name: 'Id', iconKey: 'indesign' },
      { name: 'Canva', iconKey: 'canva' },
      { name: 'Google Ads', iconKey: 'google_ads' },
      { name: 'Meta Ads Manager', iconKey: 'meta_ads' },
      { name: 'Google Analytics', iconKey: 'analytics' },
      { name: 'Mailchimp', iconKey: 'mailchimp' },
      { name: 'SEMrush', iconKey: 'semrush' },
      { name: 'Hootsuite', iconKey: 'hootsuite' },
      { name: 'Notion', iconKey: 'notion' },
      { name: 'Trello', iconKey: 'trello' }
    ],
    interests: [
      { label: 'Fotografia', iconKey: 'fotografia' },
      { label: 'Viagens', iconKey: 'viagens_aviao' },
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Música', iconKey: 'musica' }
    ],
    defaultProjectIcons: ['megaphone', 'analytics', 'award'],
    quote: 'Marcas não são apenas vistas, são sentidas. O meu trabalho é fazer com que sejam inesquecíveis.'
  },
  finance: {
    label: 'Finanças & Contabilidade',
    tools: [
      { name: 'Excel Avançado', iconKey: 'excel' },
      { name: 'Power BI', iconKey: 'powerbi' },
      { name: 'SAP Finance', iconKey: 'sap' },
      { name: 'Primavera ERP', iconKey: 'primavera' },
      { name: 'QuickBooks', iconKey: 'quickbooks' },
      { name: 'Bloomberg', iconKey: 'bloomberg' },
      { name: 'IFRS / Audit', iconKey: 'audit' },
      { name: 'SQL', iconKey: 'postgresql' }
    ],
    interests: [
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Tecnologia', iconKey: 'tecnologia' },
      { label: 'Viagens', iconKey: 'viagens_aviao' },
      { label: 'Desporto', iconKey: 'desporto' }
    ],
    defaultProjectIcons: ['calculator', 'analytics', 'shield'],
    quote: 'Decisões financeiras sólidas transformam números em crescimento sustentável e confiança.'
  },
  engineering: {
    label: 'Engenharia & Arquitetura',
    tools: [
      { name: 'AutoCAD', iconKey: 'autocad' },
      { name: 'Revit / BIM', iconKey: 'revit' },
      { name: 'SolidWorks', iconKey: 'solidworks' },
      { name: 'MS Project', iconKey: 'msproject' },
      { name: 'MATLAB', iconKey: 'matlab' },
      { name: 'SketchUp', iconKey: 'sketchup' },
      { name: 'Excel', iconKey: 'excel' },
      { name: 'Power BI', iconKey: 'powerbi' }
    ],
    interests: [
      { label: 'Tecnologia', iconKey: 'tecnologia' },
      { label: 'Fotografia', iconKey: 'fotografia' },
      { label: 'Viagens', iconKey: 'viagens' },
      { label: 'Desporto', iconKey: 'desporto' }
    ],
    defaultProjectIcons: ['hardhat', 'building', 'shield'].map((k) => (k === 'building' ? 'briefcase' : k)),
    quote: 'Engenharia é dar forma exata e segura às ideias que constroem o futuro.'
  },
  healthcare: {
    label: 'Saúde & Medicina',
    tools: [
      { name: 'Prontuário EHR', iconKey: 'ehr' },
      { name: 'Telemedicina', iconKey: 'telemed' },
      { name: 'Diagnóstico', iconKey: 'ecg' },
      { name: 'Laboratório', iconKey: 'lab' },
      { name: 'Farmacovigilância', iconKey: 'pharmacy' },
      { name: 'Excel / Dados', iconKey: 'excel' }
    ],
    interests: [
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Voluntariado', iconKey: 'voluntariado' },
      { label: 'Natureza', iconKey: 'natureza' },
      { label: 'Música', iconKey: 'musica' }
    ],
    defaultProjectIcons: ['stethoscope', 'heart', 'award'],
    quote: 'Cuidar com rigor científico e humanidade é o centro de cada decisão clínica.'
  },
  law: {
    label: 'Direito & Jurídico',
    tools: [
      { name: 'Pesquisa Jurídica', iconKey: 'lexis' },
      { name: 'Contratos & CLM', iconKey: 'contracts' },
      { name: 'Compliance', iconKey: 'compliance' },
      { name: 'Contencioso', iconKey: 'litigation' },
      { name: 'Notion', iconKey: 'notion' },
      { name: 'Excel', iconKey: 'excel' }
    ],
    interests: [
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Arte', iconKey: 'arte' },
      { label: 'Viagens', iconKey: 'viagens_aviao' },
      { label: 'Podcasts', iconKey: 'podcasts' }
    ],
    defaultProjectIcons: ['scale', 'shield', 'briefcase'],
    quote: 'Segurança jurídica clara viabiliza negócios íntegros e relações duradouras.'
  },
  hr: {
    label: 'Recursos Humanos',
    tools: [
      { name: 'Workday HCM', iconKey: 'workday' },
      { name: 'LinkedIn Recruiter', iconKey: 'linkedin_rec' },
      { name: 'Notion', iconKey: 'notion' },
      { name: 'Trello', iconKey: 'trello' },
      { name: 'Excel', iconKey: 'excel' },
      { name: 'Power BI', iconKey: 'powerbi' }
    ],
    interests: [
      { label: 'Podcasts', iconKey: 'podcasts' },
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Voluntariado', iconKey: 'voluntariado' },
      { label: 'Viagens', iconKey: 'viagens' }
    ],
    defaultProjectIcons: ['briefcase', 'award', 'heart'],
    quote: 'Equipas extraordinárias nascem quando talento, cultura e propósito caminham juntos.'
  },
  logistics: {
    label: 'Logística & Operações',
    tools: [
      { name: 'SAP ERP', iconKey: 'sap' },
      { name: 'WMS / Logística', iconKey: 'wms' },
      { name: 'Odoo / ERP', iconKey: 'odoo' },
      { name: 'Power BI', iconKey: 'powerbi' },
      { name: 'Excel Avançado', iconKey: 'excel' },
      { name: 'MS Project', iconKey: 'msproject' }
    ],
    interests: [
      { label: 'Viagens', iconKey: 'viagens' },
      { label: 'Tecnologia', iconKey: 'tecnologia' },
      { label: 'Desporto', iconKey: 'desporto' },
      { label: 'Música', iconKey: 'musica' }
    ],
    defaultProjectIcons: ['truck', 'analytics', 'globe'],
    quote: 'Eficiência operacional é entregar consistência, prazo e valor em cada elo da cadeia.'
  },
  education: {
    label: 'Educação & Formação',
    tools: [
      { name: 'Moodle LMS', iconKey: 'moodle' },
      { name: 'Canva', iconKey: 'canva' },
      { name: 'Notion', iconKey: 'notion' },
      { name: 'Google Analytics', iconKey: 'analytics' },
      { name: 'Trello', iconKey: 'trello' },
      { name: 'Excel', iconKey: 'excel' }
    ],
    interests: [
      { label: 'Leitura', iconKey: 'leitura' },
      { label: 'Arte', iconKey: 'arte' },
      { label: 'Música', iconKey: 'musica' },
      { label: 'Natureza', iconKey: 'natureza' }
    ],
    defaultProjectIcons: ['graduation', 'award', 'globe'],
    quote: 'Ensinar com clareza desperta autonomia e abre caminhos que duram a vida toda.'
  },
  sales: {
    label: 'Vendas & Comercial',
    tools: [
      { name: 'Salesforce', iconKey: 'salesforce' },
      { name: 'HubSpot', iconKey: 'hubspot' },
      { name: 'LinkedIn', iconKey: 'linkedin_rec' },
      { name: 'Power BI', iconKey: 'powerbi' },
      { name: 'Excel', iconKey: 'excel' },
      { name: 'Notion', iconKey: 'notion' }
    ],
    interests: [
      { label: 'Viagens', iconKey: 'viagens_aviao' },
      { label: 'Desporto', iconKey: 'desporto' },
      { label: 'Gastronomia', iconKey: 'gastronomia' },
      { label: 'Podcasts', iconKey: 'podcasts' }
    ],
    defaultProjectIcons: ['cart', 'analytics', 'rocket'],
    quote: 'Grandes vendas constroem-se com escuta ativa, confiança e valor real para o cliente.'
  }
};

export function inferProfessionPackId(cv: CVData): ProfessionPackId {
  const hay = [
    cv.personalDetails?.title || '',
    cv.summary || '',
    ...(cv.experiences || []).slice(0, 4).map((e) => e.role || ''),
    ...(cv.educations || []).slice(0, 3).map((ed) => ed.degree || ''),
    ...(cv.competencies || []).slice(0, 6).map((c) => `${c.category} ${c.description}`)
  ]
    .join(' ')
    .toLowerCase();

  if (/(medic|enferm|saúde|saude|clinic|farmac|hospital|health|nurse|doctor|psicolog|nutric)/.test(hay)) {
    return 'healthcare';
  }
  if (/(advog|direito|jur[ií]dic|legal|compliance|attorney|lawyer|contratos)/.test(hay)) {
    return 'law';
  }
  if (/(marketing|publicidade|brand|seo|ads|social media|copywrit|design|ui\/ux|criativ)/.test(hay)) {
    return 'marketing';
  }
  if (/(finan|contab|audit|tesour|fp&a|ifrs|controller|econom|bank|invest)/.test(hay)) {
    return 'finance';
  }
  if (/(engenh|arquitet|civil|mec[aâ]nic|el[eé]tric|autocad|revit|obra|constru)/.test(hay)) {
    return 'engineering';
  }
  if (/(recursos humanos|rh|talent|recruit|people|hrm|sele[cç][aã]o)/.test(hay)) {
    return 'hr';
  }
  if (/(log[ií]stica|supply|armaz|transporte|frota|cadeia|opera[cç][oõ]es|procurement)/.test(hay)) {
    return 'logistics';
  }
  if (/(docent|professor|educa[cç]|ensino|pedagog|formador|teacher|universit)/.test(hay)) {
    return 'education';
  }
  if (/(venda|comercial|account|b2b|sales|business development|crm)/.test(hay)) {
    return 'sales';
  }
  return 'tech';
}

export function resolveProjectIconKey(title: string, defaultIcon = 'briefcase'): string {
  const t = title.toLowerCase();
  if (/e-?commerce|loja|shop|checkout|venda|retail/.test(t)) return 'cart';
  if (/analytics|dados|data|bi|dashboard|métrica|kpi|relat/.test(t)) return 'analytics';
  if (/app|móvel|mobile|android|ios|react native/.test(t)) return 'mobile';
  if (/campanha|marketing|lan[çc]amento|social|ads|m[ií]dia|comunica/.test(t)) return 'megaphone';
  if (/rebrand|pr[ée]mio|award|certific|marca|reconhec/.test(t)) return 'award';
  if (/sistema|plataforma|api|software|cloud|arquitet|devops|web/.test(t)) return 'code';
  if (/cl[ií]nic|sa[uú]de|hospital|m[eé]dic|pacient|enferm/.test(t)) return 'stethoscope';
  if (/obra|engenh|infra|constru|f[aá]brica|planta|bim/.test(t)) return 'hardhat';
  if (/jur[ií]dic|compliance|contrato|rgpd|lei|legal/.test(t)) return 'scale';
  if (/finan|auditor|or[çc]amento|tesour|impost|fiscal|m&a/.test(t)) return 'calculator';
  if (/log[ií]stica|supply|frota|armaz|entrega/.test(t)) return 'truck';
  if (/forma[cç][aã]o|curso|ensino|academ|univers/.test(t)) return 'graduation';
  if (/seguran|risco|iso|govern/.test(t)) return 'shield';
  if (/global|internacional|expans/.test(t)) return 'globe';
  return defaultIcon;
}

export function deriveEditorialCVExtras(cv: CVData): {
  packId: ProfessionPackId;
  tools: ToolItem[];
  interests: InterestItem[];
  projects: ProjectAchievement[];
  quote: string;
} {
  const packId = inferProfessionPackId(cv);
  const preset = PROFESSION_PACK_PRESETS[packId];

  // 1. Tools: prefer user-defined cv.tools, else extract recognizable tools from CV text or fallback to pack preset
  let tools: ToolItem[] = Array.isArray(cv.tools) && cv.tools.length > 0 ? cv.tools : [];
  if (tools.length === 0) {
    const cvText = [
      ...(cv.competencies || []).map((c) => `${c.category} ${c.description}`),
      ...(cv.trainings || []),
      ...(cv.experiences || []).flatMap((e) => e.highlights || [])
    ]
      .join(' ')
      .toLowerCase();

    const matchedTools: ToolItem[] = [];
    for (const entry of TOOL_ICON_CATALOG) {
      const tokens = [entry.key.replace(/_/g, ' '), entry.label.toLowerCase()];
      if (tokens.some((tok) => tok.length >= 3 && cvText.includes(tok))) {
        if (!matchedTools.some((t) => t.iconKey === entry.key)) {
          matchedTools.push({ name: entry.label, iconKey: entry.key });
        }
      }
      if (matchedTools.length >= 8) break;
    }
    tools = matchedTools.length >= 3 ? matchedTools : preset.tools;
  }

  // 2. Interests: prefer user-defined cv.interests, else preset
  const interests: InterestItem[] =
    Array.isArray(cv.interests) && cv.interests.length > 0 ? cv.interests : preset.interests;

  // 3. Projects & Achievements: prefer user-defined cv.projects, else derive cleanly from top experience highlights + trainings
  let projects: ProjectAchievement[] =
    Array.isArray(cv.projects) && cv.projects.length > 0 ? cv.projects : [];
  if (projects.length === 0) {
    const derived: ProjectAchievement[] = [];
    (cv.experiences || []).slice(0, 3).forEach((exp, idx) => {
      const firstHl = (exp.highlights || [])[0];
      if (!firstHl) return;
      const metricMatch = firstHl.match(/(\+?\d[\d.,]*\s*%|\$?\€?\s?\d+[\d.,]*\s*[MKmk]\+?)/);
      const yearMatch = (exp.period || '').match(/(20\d{2}|19\d{2})/);
      const defaultIcon = preset.defaultProjectIcons[idx] || 'briefcase';
      derived.push({
        id: `proj-auto-${idx}`,
        title: exp.role || exp.company || `Projeto ${idx + 1}`,
        period: yearMatch ? yearMatch[1] : exp.period || '',
        description: firstHl,
        metric: metricMatch ? metricMatch[1].trim() : undefined,
        metricLabel: metricMatch ? 'Impacto direto' : undefined,
        iconKey: resolveProjectIconKey(`${exp.role} ${firstHl}`, defaultIcon)
      });
    });
    projects = derived;
  }

  const quote = (cv.quote && cv.quote.trim()) || preset.quote;

  return { packId, tools, interests, projects, quote };
}

export const EditorialSectionBadge = {
  User,
  Target,
  Briefcase,
  GraduationCap,
  Trophy,
  Globe,
  Heart,
  MessageSquare,
  Settings,
  BarChart3,
  Calendar,
  ShieldCheck,
  Wrench,
  Building2,
  Terminal
};
