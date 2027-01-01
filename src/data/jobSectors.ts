import type { SiteLanguageCode } from '../context/LanguageContext';

export type JobSectorFilterId =
  | 'all'
  | 'finance'
  | 'health'
  | 'sales_marketing'
  | 'admin_hr'
  | 'engineering'
  | 'legal'
  | 'education'
  | 'operations'
  | 'support'
  | 'creative'
  | 'tech';

export const JOB_SECTOR_ORDER: JobSectorFilterId[] = [
  'all',
  'finance',
  'health',
  'sales_marketing',
  'admin_hr',
  'engineering',
  'legal',
  'education',
  'operations',
  'support',
  'creative',
  'tech'
];

export const JOB_SECTOR_LABELS: Record<SiteLanguageCode, Record<JobSectorFilterId, string>> = {
  pt: {
    all: 'Todas as Áreas',
    finance: 'Finanças & Contabilidade',
    health: 'Saúde & Medicina',
    sales_marketing: 'Vendas & Marketing',
    admin_hr: 'Administração & RH',
    engineering: 'Engenharia & Indústria',
    legal: 'Direito & Compliance',
    education: 'Educação & Formação',
    operations: 'Logística & Operações',
    support: 'Atendimento & Turismo',
    creative: 'Design & Comunicação',
    tech: 'Tecnologia & TI'
  },
  en: {
    all: 'All Areas',
    finance: 'Finance & Accounting',
    health: 'Healthcare & Medical',
    sales_marketing: 'Sales & Marketing',
    admin_hr: 'Admin & HR',
    engineering: 'Engineering & Construction',
    legal: 'Legal & Compliance',
    education: 'Education & Training',
    operations: 'Logistics & Operations',
    support: 'Customer Service & Hospitality',
    creative: 'Design & Media',
    tech: 'Technology & IT'
  },
  es: {
    all: 'Todas las Áreas',
    finance: 'Finanzas y Contabilidad',
    health: 'Salud y Medicina',
    sales_marketing: 'Ventas y Marketing',
    admin_hr: 'Administración y RRHH',
    engineering: 'Ingeniería e Industria',
    legal: 'Derecho y Compliance',
    education: 'Educación y Formación',
    operations: 'Logística y Operaciones',
    support: 'Atención y Turismo',
    creative: 'Diseño y Comunicación',
    tech: 'Tecnología y TI'
  },
  fr: {
    all: 'Tous les Domaines',
    finance: 'Finance & Comptabilité',
    health: 'Santé & Médical',
    sales_marketing: 'Ventes & Marketing',
    admin_hr: 'Administration & RH',
    engineering: 'Ingénierie & Industrie',
    legal: 'Droit & Conformité',
    education: 'Éducation & Formation',
    operations: 'Logistique & Opérations',
    support: 'Service Client & Hôtellerie',
    creative: 'Design & Communication',
    tech: 'Technologie & IT'
  },
  de: {
    all: 'Alle Bereiche',
    finance: 'Finanzen & Buchhaltung',
    health: 'Gesundheit & Medizin',
    sales_marketing: 'Vertrieb & Marketing',
    admin_hr: 'Verwaltung & HR',
    engineering: 'Ingenieurwesen & Bau',
    legal: 'Recht & Compliance',
    education: 'Bildung & Lehre',
    operations: 'Logistik & Operations',
    support: 'Kundenservice & Tourismus',
    creative: 'Design & Kommunikation',
    tech: 'Technologie & IT'
  },
  it: {
    all: 'Tutte le Aree',
    finance: 'Finanza e Contabilità',
    health: 'Salute e Medicina',
    sales_marketing: 'Vendite e Marketing',
    admin_hr: 'Amministrazione e HR',
    engineering: 'Ingegneria e Industria',
    legal: 'Legale e Compliance',
    education: 'Istruzione e Formazione',
    operations: 'Logistica e Operazioni',
    support: 'Assistenza e Turismo',
    creative: 'Design e Comunicazione',
    tech: 'Tecnologia e IT'
  },
  zh: {
    all: '全部行业领域',
    finance: '金融与财会',
    health: '医疗与健康',
    sales_marketing: '销售与市场营销',
    admin_hr: '行政与人力资源',
    engineering: '工程与制造业',
    legal: '法律与合规',
    education: '教育与培训',
    operations: '物流与运营管理',
    support: '客户服务与文旅',
    creative: '设计与传播',
    tech: '科技与信息技术'
  }
};

export function getJobSectorLabel(sector: string | null | undefined, lang: SiteLanguageCode): string {
  const dict = JOB_SECTOR_LABELS[lang] || JOB_SECTOR_LABELS.en;
  const key = (sector || '') as JobSectorFilterId;
  return dict[key] || dict.operations;
}
