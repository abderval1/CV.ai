import { CVData, TemplateStyle } from '../types/cv';
import { SiteLanguageCode as SiteLanguage } from '../i18n/siteTranslations';
import { CoverLetterLayoutStyle } from './showcaseCatalog';
import { GENERIC_DEFAULT_CV, GENERIC_DEFAULT_CV_PT } from './initialCV';
import portraitManImg from '../assets/images/portrait_executive_man_1794571428722.jpg';
import portraitWomanImg from '../assets/images/portrait_executive_woman_1794571428995.jpg';

export interface LandingCVShowcaseItem {
  id: string;
  templateStyle: TemplateStyle;
  accentColor: string;
  hasPhoto: boolean;
  metaLine: string;
  title: string;
  caption: string;
  cvData: CVData;
}

export interface LandingCoverShowcaseItem {
  id: string;
  layoutStyle: CoverLetterLayoutStyle;
  associatedCvTemplate: TemplateStyle;
  accentColor: string;
  metaLine: string;
  title: string;
  caption: string;
  candidateName: string;
  candidateTitle: string;
  location: string;
  email: string;
  phone: string;
  letterBody: string;
}

export interface LandingShowcaseUIStrings {
  kicker: string;
  title: string;
  subtitle: string;
  tabResumes: string;
  tabCovers: string;
  hoverHint: string;
  viewAllResumes: string;
  viewAllCovers: string;
  previewBtn: string;
  useBtn: string;
  useCoverBtn: string;
  modalClose: string;
  modalAtsNote: string;
  heroModels: Record<TemplateStyle, string> | {
    editorial_gold: string;
    executive_harvard: string;
    european_europass: string;
  };
  heroPreviewHint: string;
  atsProofLine: string;
}

export const LANDING_SHOWCASE_UI: Record<SiteLanguage, LandingShowcaseUIStrings> = {
  pt: {
    kicker: 'Padrão Executivo · 1 Página · Leitura ATS 100%',
    title: 'Currículos e cartas completos prontos para passar no ATS em 1 página',
    subtitle:
      'Todos os exemplos estão preenchidos com secções organizadas e métricas reais (fórmula XYZ), ajustados para caber numa única folha A4 e prontos para Word (.docx) e PDF.',
    tabResumes: 'Currículos ATS (3)',
    tabCovers: 'Cartas de Apresentação (3)',
    hoverHint: 'Clique em qualquer folha para ler em ecrã inteiro',
    viewAllResumes: 'Ver todos os exemplos de CV',
    viewAllCovers: 'Ver todas as cartas',
    previewBtn: 'Ler página completa',
    useBtn: 'Usar este modelo',
    useCoverBtn: 'Criar minha carta',
    modalClose: 'Fechar pré-visualização',
    modalAtsNote: '1 folha A4 · 100% compatível com Workday, Greenhouse, Taleo e Lever · Word (.docx) e PDF',
    heroModels: {
      editorial_gold: 'Ouro Editorial',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass UE'
    },
    heroPreviewHint: 'Clique para editar este modelo de 1 página',
    atsProofLine: 'Texto 100% selecionável · Formato de 1 página · Workday, Greenhouse, Taleo e Lever'
  },
  en: {
    kicker: 'Executive Standard · 1 Page · 100% ATS Readable',
    title: 'Complete 1-page resumes & cover letters built to pass ATS',
    subtitle:
      'Every sample is fully populated with structured sections and quantified XYZ metrics, carefully tuned to fit cleanly on a single A4 page for Word (.docx) and PDF export.',
    tabResumes: 'ATS Resumes (3)',
    tabCovers: 'Cover Letters (3)',
    hoverHint: 'Click any sheet to read the full page',
    viewAllResumes: 'Explore all resume examples',
    viewAllCovers: 'Explore all cover letters',
    previewBtn: 'Read full page',
    useBtn: 'Use this template',
    useCoverBtn: 'Write my letter',
    modalClose: 'Close preview',
    modalAtsNote: 'Single A4 page · 100% compatible with Workday, Greenhouse, Taleo & Lever · Word (.docx) & PDF',
    heroModels: {
      editorial_gold: 'Editorial Gold',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass EU'
    },
    heroPreviewHint: 'Click to edit this 1-page template',
    atsProofLine: '100% selectable text · Clean 1-page format · Workday, Greenhouse, Taleo & Lever ready'
  },
  es: {
    kicker: 'Estándar Ejecutivo · 1 Página · Lectura ATS 100%',
    title: 'Currículums y cartas completos listos para el ATS en 1 sola página',
    subtitle:
      'Todos los ejemplos incluyen secciones organizadas y métricas reales (fórmula XYZ), ajustados para encajar en una sola hoja A4 y exportar en Word (.docx) y PDF.',
    tabResumes: 'Currículums ATS (3)',
    tabCovers: 'Cartas de Presentación (3)',
    hoverHint: 'Haz clic en cualquier hoja para leerla completa',
    viewAllResumes: 'Ver todos los ejemplos',
    viewAllCovers: 'Ver todas las cartas',
    previewBtn: 'Leer página completa',
    useBtn: 'Usar esta plantilla',
    useCoverBtn: 'Crear mi carta',
    modalClose: 'Cerrar vista previa',
    modalAtsNote: '1 hoja A4 · 100% compatible con Workday, Greenhouse, Taleo y Lever · Word (.docx) y PDF',
    heroModels: {
      editorial_gold: 'Oro Editorial',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass UE'
    },
    heroPreviewHint: 'Haz clic para editar esta plantilla de 1 página',
    atsProofLine: 'Texto 100% seleccionable · Formato de 1 página · Workday, Greenhouse y Taleo'
  },
  fr: {
    kicker: 'Standard Exécutif · 1 Page · Lecture ATS 100%',
    title: 'CV et lettres complets sur 1 page conçus pour passer les ATS',
    subtitle:
      'Chaque exemple comprend des sections structurées et des résultats chiffrés (méthode XYZ), calibrés pour tenir sur une seule feuille A4 exportable en Word (.docx) et PDF.',
    tabResumes: 'CV 100% ATS (3)',
    tabCovers: 'Lettres de Motivation (3)',
    hoverHint: 'Cliquez sur une feuille pour la lire en plein écran',
    viewAllResumes: 'Voir tous les exemples de CV',
    viewAllCovers: 'Voir toutes les lettres',
    previewBtn: 'Lire la page entière',
    useBtn: 'Utiliser ce modèle',
    useCoverBtn: 'Rédiger ma lettre',
    modalClose: 'Fermer l’aperçu',
    modalAtsNote: '1 page A4 · 100% compatible Workday, Greenhouse, Taleo et Lever · Word (.docx) et PDF',
    heroModels: {
      editorial_gold: 'Or Éditorial',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass UE'
    },
    heroPreviewHint: 'Cliquez pour éditer ce modèle 1 page',
    atsProofLine: 'Texte 100% sélectionnable · Format 1 page · Workday, Greenhouse et Taleo'
  },
  de: {
    kicker: 'Executive-Standard · 1 Seite · 100% ATS-Lesbar',
    title: 'Vollständige 1-Seiten-Lebensläufe & Anschreiben für maximale ATS-Quote',
    subtitle:
      'Jedes Beispiel enthält klar gegliederte Bereiche und messbare XYZ-Erfolge, optimiert für genau eine A4-Seite mit editierbarem Word- (.docx) & PDF-Export.',
    tabResumes: 'ATS-Lebensläufe (3)',
    tabCovers: 'Anschreiben (3)',
    hoverHint: 'Klicken Sie auf ein Blatt für die Vollansicht',
    viewAllResumes: 'Alle Lebenslauf-Beispiele',
    viewAllCovers: 'Alle Anschreiben ansehen',
    previewBtn: 'Ganze Seite lesen',
    useBtn: 'Vorlage verwenden',
    useCoverBtn: 'Anschreiben erstellen',
    modalClose: 'Vorschau schließen',
    modalAtsNote: '1 A4-Seite · 100% kompatibel mit Workday, Greenhouse, Taleo & Lever · Word (.docx) & PDF',
    heroModels: {
      editorial_gold: 'Editorial Gold',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass EU'
    },
    heroPreviewHint: 'Klicken zum Bearbeiten dieser 1-Seiten-Vorlage',
    atsProofLine: '100% markierbarer Text · 1-Seiten-Format · Workday, Greenhouse & Taleo'
  },
  it: {
    kicker: 'Standard Executive · 1 Pagina · Lettura ATS 100%',
    title: 'CV e lettere completi su 1 pagina progettati per superare l’ATS',
    subtitle:
      'Ogni esempio include sezioni ordinate e risultati quantificati (formula XYZ), calibrati per stare su una sola pagina A4 esportabile in Word (.docx) e PDF.',
    tabResumes: 'CV 100% ATS (3)',
    tabCovers: 'Lettere di Presentazione (3)',
    hoverHint: 'Clicca su qualsiasi foglio per leggerlo per intero',
    viewAllResumes: 'Esplora tutti gli esempi CV',
    viewAllCovers: 'Vedi tutte le lettere',
    previewBtn: 'Leggi pagina intera',
    useBtn: 'Usa questo modello',
    useCoverBtn: 'Crea la mia lettera',
    modalClose: 'Chiudi anteprima',
    modalAtsNote: '1 pagina A4 · 100% compatibile con Workday, Greenhouse, Taleo e Lever · Word (.docx) e PDF',
    heroModels: {
      editorial_gold: 'Oro Editoriale',
      executive_harvard: 'Harvard ATS',
      european_europass: 'Europass UE'
    },
    heroPreviewHint: 'Clicca per modificare questo modello da 1 pagina',
    atsProofLine: 'Testo 100% selezionabile · Formato 1 pagina · Workday, Greenhouse e Taleo'
  },
  zh: {
    kicker: '高管标准 · 单页精排 · 100% ATS 可解析',
    title: '完整单页简历与求职信，轻松通过 ATS 系统筛选',
    subtitle:
      '每套示例均包含清晰模块与量化 XYZ 业绩数据，精心排版于单页 A4 纸张，支持可编辑 Word (.docx) 与 PDF 导出。',
    tabResumes: 'ATS 简历示例 (3)',
    tabCovers: '求职信示例 (3)',
    hoverHint: '点击任意文档即可全屏预览整页内容',
    viewAllResumes: '查看全部简历模板',
    viewAllCovers: '查看全部求职信示例',
    previewBtn: '阅读完整页面',
    useBtn: '使用此模板',
    useCoverBtn: '撰写我的求职信',
    modalClose: '关闭预览',
    modalAtsNote: '单页 A4 标准 · 100% 兼容 Workday, Greenhouse, Taleo 与 Lever · 支持 Word (.docx) 与 PDF',
    heroModels: {
      editorial_gold: '金色编辑风',
      executive_harvard: '哈佛经典 ATS',
      european_europass: '欧盟标准版'
    },
    heroPreviewHint: '点击即可编辑此单页模板',
    atsProofLine: '100% 可选文本 · 标准单页版式 · 适配 Workday, Greenhouse 与 Taleo'
  }
};

// --- Rich 100% ATS Tech Staff Engineer CV (PT) ---
const TECH_STAFF_CV_PT: CVData = {
  personalDetails: {
    name: 'RAFAEL OLIVEIRA',
    title: 'Staff Software Engineer | Arquitetura Distribuída, Cloud AWS & IA',
    location: 'Porto, Portugal · Remoto Global',
    phone: '+351 934 112 890',
    email: 'rafael.oliveira@cloudstack.dev',
    linkedin: 'linkedin.com/in/rafael-oliveira-staff',
    website: 'github.com/rafaeloliveira-dev',
    photoUrl: portraitManImg,
    showPhoto: false
  },
  summary:
    'Staff Software Engineer com mais de 9 anos a arquitetar sistemas distribuídos de alta disponibilidade, microserviços em Go/TypeScript e pipelines de IA em produção. Escalou plataformas para 45.000+ req/seg com 99.99% de uptime, reduziu faturas AWS em 38% (€420k/ano) e liderou 3 equipas de engenharia (18 engenheiros) em ambientes remotos globais.',
  competencies: [
    {
      id: 'ts-pt-1',
      category: 'Linguagens & Backend',
      description: 'Go (Golang), TypeScript, Python, Node.js, gRPC, GraphQL e APIs REST de ultra-baixa latência.'
    },
    {
      id: 'ts-pt-2',
      category: 'Cloud, DevOps & SRE',
      description: 'AWS (EKS, Lambda, RDS, S3), Kubernetes, Docker, Terraform, GitHub Actions, Prometheus e OpenTelemetry.'
    },
    {
      id: 'ts-pt-3',
      category: 'Dados & Streaming',
      description: 'PostgreSQL, Redis, Apache Kafka, ClickHouse, DynamoDB e arquitetura orientada a eventos.'
    },
    {
      id: 'ts-pt-4',
      category: 'IA Aplicada & Segurança',
      description: 'RAG pipelines, embeddings vetoriais (pgvector), OAuth2/OIDC, Zero-Trust e auditoria SOC2 Type II.'
    },
    {
      id: 'ts-pt-5',
      category: 'Liderança Técnica',
      description: 'RFCs de arquitetura, mentoring de engenheiros seniores, FinOps cloud e resposta a incidentes P0.'
    }
  ],
  experiences: [
    {
      id: 'exp-ts-pt-1',
      company: 'Stratos Cloud Payments',
      role: 'Staff Software Engineer (Plataforma Core & FinOps)',
      period: '2022 – Presente',
      location: 'Remoto · Europa & EUA',
      highlights: [
        'Redesenhou o motor de liquidação em Go + Kafka para 45.000 req/seg, reduzindo a latência p99 de 340ms para 54ms.',
        'Cortou custos mensais de AWS em 38% (€420k/ano) via autoscaling Karpenter, Spot instances e tuning de PostgreSQL.',
        'Implementou observabilidade ponta a ponta com OpenTelemetry, encurtando o MTTR de incidentes críticos em 67%.',
        'Definiu padrões de arquitetura e liderou revisões técnicas para 18 engenheiros em 4 países.'
      ]
    },
    {
      id: 'exp-ts-pt-2',
      company: 'NovaHealth AI Systems',
      role: 'Senior Software Engineer & Tech Lead',
      period: '2019 – 2022',
      location: 'Porto, Portugal',
      highlights: [
        'Arquitetou plataforma SaaS multi-tenant em TypeScript/Node.js e Python servindo 1,4M de pacientes ativos.',
        'Lançou pipeline RAG com validação clínica que acelerou o tempo de triagem médica em 44% com 99.95% de SLA.',
        'Automatizou deploys blue-green em EKS com Terraform, elevando a frequência de releases de quinzenal para diária.'
      ]
    },
    {
      id: 'exp-ts-pt-3',
      company: 'Atlântico Digital Labs',
      role: 'Software Engineer',
      period: '2016 – 2019',
      location: 'Lisboa, Portugal',
      highlights: [
        'Desenvolveu APIs REST de faturação em tempo real processando €18M/mês com zero perdas de transação.',
        'Elevou cobertura de testes automatizados de 28% para 86%, reduzindo regressões em produção em 72%.'
      ]
    }
  ],
  educations: [
    {
      id: 'edu-ts-pt-1',
      degree: 'Mestrado Integrado em Engenharia Informática e Computação',
      institution: 'FEUP — Universidade do Porto',
      period: '2011 – 2016',
      gpaOrHonors: 'Média 17/20 · Sistemas Distribuídos'
    }
  ],
  trainings: [
    'AWS Certified Solutions Architect – Professional',
    'Certified Kubernetes Administrator (CKA) – CNCF',
    'Distributed Systems Engineering – MIT Professional'
  ],
  languages: [
    { language: 'Português', level: 'Língua Materna' },
    { language: 'Inglês', level: 'Fluente (C2)' },
    { language: 'Espanhol', level: 'Intermédio (B2)' }
  ],
  references: [
    {
      id: 'ref-ts-1',
      name: 'David Morales',
      institutionAndPosition: 'Stratos Cloud Payments\nVP of Engineering',
      contact: 'david.morales@stratoscloud.io'
    }
  ],
  templateStyle: 'tech_modern'
};

// --- Rich 100% ATS Tech Staff Engineer CV (EN) ---
const TECH_STAFF_CV_EN: CVData = {
  personalDetails: {
    name: 'RAFAEL OLIVEIRA',
    title: 'Staff Software Engineer | Distributed Systems, AWS Cloud & AI',
    location: 'Porto, Portugal · Global Remote',
    phone: '+351 934 112 890',
    email: 'rafael.oliveira@cloudstack.dev',
    linkedin: 'linkedin.com/in/rafael-oliveira-staff',
    website: 'github.com/rafaeloliveira-dev',
    photoUrl: portraitManImg,
    showPhoto: false
  },
  summary:
    'Staff Software Engineer with 9+ years designing high-availability distributed systems, Go/TypeScript microservices, and production AI pipelines. Scaled payment platforms past 45,000 req/sec at 99.99% uptime, cut AWS spend by 38% ($460k/yr), and led technical architecture across 3 remote engineering squads (18 engineers).',
  competencies: [
    {
      id: 'ts-en-1',
      category: 'Languages & Backend',
      description: 'Go (Golang), TypeScript, Python, Node.js, gRPC, GraphQL, and ultra-low-latency REST APIs.'
    },
    {
      id: 'ts-en-2',
      category: 'Cloud, DevOps & SRE',
      description: 'AWS (EKS, Lambda, RDS, S3), Kubernetes, Docker, Terraform, GitHub Actions, Prometheus, OpenTelemetry.'
    },
    {
      id: 'ts-en-3',
      category: 'Data & Event Streaming',
      description: 'PostgreSQL, Redis, Apache Kafka, ClickHouse, DynamoDB, and event-driven architecture.'
    },
    {
      id: 'ts-en-4',
      category: 'Applied AI & Security',
      description: 'RAG pipelines, vector embeddings (pgvector), OAuth2/OIDC, Zero-Trust, and SOC2 Type II compliance.'
    },
    {
      id: 'ts-en-5',
      category: 'Technical Leadership',
      description: 'Architecture RFCs, senior engineer mentoring, Cloud FinOps, and P0 incident command.'
    }
  ],
  experiences: [
    {
      id: 'exp-ts-en-1',
      company: 'Stratos Cloud Payments',
      role: 'Staff Software Engineer (Core Platform & FinOps)',
      period: '2022 – Present',
      location: 'Remote · Europe & US',
      highlights: [
        'Re-architected the settlement engine in Go + Kafka for 45,000 req/sec, cutting p99 latency from 340ms to 54ms.',
        'Reduced monthly AWS spend by 38% ($460k/yr) using Karpenter autoscaling, Spot pools, and PostgreSQL indexing.',
        'Rolled out end-to-end OpenTelemetry tracing, reducing critical incident MTTR by 67% year-over-year.',
        'Authored platform RFCs and mentored 18 engineers across four countries on reliability and system design.'
      ]
    },
    {
      id: 'exp-ts-en-2',
      company: 'NovaHealth AI Systems',
      role: 'Senior Software Engineer & Tech Lead',
      period: '2019 – 2022',
      location: 'Porto, Portugal',
      highlights: [
        'Built multi-tenant SaaS platform in TypeScript/Node.js and Python serving 1.4M active patient records.',
        'Launched clinically validated RAG pipeline cutting triage turnaround time by 44% at 99.95% SLA.',
        'Automated blue-green EKS deployments with Terraform, moving release cadence from biweekly to daily.'
      ]
    },
    {
      id: 'exp-ts-en-3',
      company: 'Atlantic Digital Labs',
      role: 'Software Engineer',
      period: '2016 – 2019',
      location: 'Lisbon, Portugal',
      highlights: [
        'Shipped real-time billing REST APIs processing $20M/month with zero dropped transactions.',
        'Lifted automated test coverage from 28% to 86%, reducing production regressions by 72%.'
      ]
    }
  ],
  educations: [
    {
      id: 'edu-ts-en-1',
      degree: 'M.Sc. in Informatics & Computing Engineering',
      institution: 'FEUP — University of Porto',
      period: '2011 – 2016',
      gpaOrHonors: 'Honors · Distributed Systems'
    }
  ],
  trainings: [
    'AWS Certified Solutions Architect – Professional',
    'Certified Kubernetes Administrator (CKA) – CNCF',
    'Distributed Systems Engineering – MIT Professional'
  ],
  languages: [
    { language: 'English', level: 'Full Professional (C2)' },
    { language: 'Portuguese', level: 'Native' },
    { language: 'Spanish', level: 'Intermediate (B2)' }
  ],
  references: [
    {
      id: 'ref-ts-en-1',
      name: 'David Morales',
      institutionAndPosition: 'Stratos Cloud Payments\nVP of Engineering',
      contact: 'david.morales@stratoscloud.io'
    }
  ],
  templateStyle: 'tech_modern'
};

// --- Rich 100% ATS Finance & Strategy VP CV (PT) ---
const FINANCE_VP_CV_PT: CVData = {
  personalDetails: {
    name: 'BEATRIZ FONSECA',
    title: 'VP de Estratégia Corporativa & Finanças Globais | M&A & IFRS',
    location: 'Lisboa, Portugal · Mobilidade UE/UK',
    phone: '+351 912 345 678',
    email: 'beatriz.fonseca@finance-holding.com',
    linkedin: 'linkedin.com/in/beatriz-fonseca-exec',
    website: 'beatrizfonseca.io',
    photoUrl: portraitWomanImg,
    showPhoto: false
  },
  summary:
    'Executiva financeira com mais de 10 anos em estruturação de capital, fusões e aquisições (M&A) e governança IFRS/US GAAP. Fechou €140M em transações internacionais com TIR de 24.6%, libertou €9.2M em capital de giro e reduziu o fecho mensal de 14 para 3 dias úteis através de automação analítica.',
  competencies: [
    {
      id: 'fv-pt-1',
      category: 'M&A & Valuation',
      description: 'Modelos DCF, múltiplos comparáveis, due diligence financeira, LBO e integração pós-aquisição.'
    },
    {
      id: 'fv-pt-2',
      category: 'FP&A & Tesouraria',
      description: 'Orçamento multianual, gestão de liquidez, hedging cambial e reporte ao conselho de administração.'
    },
    {
      id: 'fv-pt-3',
      category: 'IFRS, SOX & Compliance',
      description: 'Consolidação multi-país, normas IFRS/US GAAP, controlos Sarbanes-Oxley e relações com investidores.'
    },
    {
      id: 'fv-pt-4',
      category: 'BI & Automação Financeira',
      description: 'Power BI, SQL, Python para forecast preditivo e SAP S/4HANA.'
    },
    {
      id: 'fv-pt-5',
      category: 'Liderança Internacional',
      description: 'Negociação com bancos de investimento, fundos de private equity e equipas em 5 países.'
    }
  ],
  experiences: [
    {
      id: 'exp-fv-pt-1',
      company: 'Aura Capital Global Partners',
      role: 'Vice-Presidente de Finanças Estratégicas & M&A',
      period: '2021 – Presente',
      location: 'Lisboa & Londres',
      highlights: [
        'Geriu alocação de fundo estratégico de €85M atingindo taxa interna de rentabilidade (TIR) de 24.6% ao ano.',
        'Liderou o fecho financeiro de 3 aquisições europeias totalizando €140M em valor de empresa.',
        'Reduziu despesas anuais de juros em 22% com reestruturação de dívida e estratégia ativa de hedging.',
        'Entregou reportes trimestrais de performance e risco para investidores institucionais e agências de rating.'
      ]
    },
    {
      id: 'exp-fv-pt-2',
      company: 'Meridian Corporation International',
      role: 'Diretora Sénior de FP&A',
      period: '2017 – 2021',
      location: 'Lisboa / Madrid',
      highlights: [
        'Supervisionou o orçamento consolidado de 5 subsidiárias com receitas combinadas de €210M.',
        'Automatizou o fecho contabilístico com BI, reduzindo o ciclo mensal de 14 para 3 dias úteis.',
        'Libertou €9.2M em capital de giro em 24 meses através de revisão de contratos e prazos de pagamento.'
      ]
    },
    {
      id: 'exp-fv-pt-3',
      company: 'Deloitte Corporate Finance',
      role: 'Manager de Auditoria & Transações',
      period: '2014 – 2017',
      location: 'Lisboa, Portugal',
      highlights: [
        'Auditou demonstrações financeiras consolidadas de grupos cotados e liderou projetos de due diligence.'
      ]
    }
  ],
  educations: [
    {
      id: 'edu-fv-pt-1',
      degree: 'Mestrado em Finanças e Mercados de Capitais',
      institution: 'Nova School of Business and Economics (Nova SBE)',
      period: '2012 – 2014',
      gpaOrHonors: 'Média 18/20 · Summa Cum Laude'
    }
  ],
  trainings: [
    'CFA Level III Candidate',
    'Corporate Governance & Audit Committees – INSEAD',
    'Financial Modeling & Valuation (FMVA)'
  ],
  languages: [
    { language: 'Português', level: 'Língua Materna' },
    { language: 'Inglês', level: 'Fluente (C2)' },
    { language: 'Espanhol', level: 'Profissional (C1)' }
  ],
  references: [
    {
      id: 'ref-fv-1',
      name: 'Carlos Albuquerque',
      institutionAndPosition: 'Aura Capital Global Partners\nManaging Partner',
      contact: 'c.albuquerque@auracapital.eu'
    }
  ],
  templateStyle: 'european_modern'
};

// --- Rich 100% ATS Finance & Strategy VP CV (EN) ---
const FINANCE_VP_CV_EN: CVData = {
  personalDetails: {
    name: 'BEATRIZ FONSECA',
    title: 'VP of Corporate Strategy & Global Finance | M&A & IFRS',
    location: 'Lisbon, Portugal · EU/UK Mobility',
    phone: '+351 912 345 678',
    email: 'beatriz.fonseca@finance-holding.com',
    linkedin: 'linkedin.com/in/beatriz-fonseca-exec',
    website: 'beatrizfonseca.io',
    photoUrl: portraitWomanImg,
    showPhoto: false
  },
  summary:
    'Finance executive with 10+ years leading capital structure, cross-border M&A, and IFRS/US GAAP governance. Closed €140M in international acquisitions at 24.6% IRR, unlocked €9.2M in working capital, and shortened monthly close cycles from 14 to 3 business days via automated FP&A analytics.',
  competencies: [
    {
      id: 'fv-en-1',
      category: 'M&A & Valuation',
      description: 'DCF and trading-comps valuation, financial due diligence, LBO modeling, and post-merger integration.'
    },
    {
      id: 'fv-en-2',
      category: 'FP&A & Treasury',
      description: 'Multi-year budgeting, liquidity management, FX hedging, and board-level financial reporting.'
    },
    {
      id: 'fv-en-3',
      category: 'IFRS, SOX & Governance',
      description: 'Multi-entity consolidation, IFRS/US GAAP reporting, Sarbanes-Oxley controls, and investor relations.'
    },
    {
      id: 'fv-en-4',
      category: 'BI & Finance Automation',
      description: 'Power BI, SQL, Python predictive forecasting, and SAP S/4HANA ERP transformation.'
    },
    {
      id: 'fv-en-5',
      category: 'Global Negotiation',
      description: 'Tier-1 investment banks, private equity sponsors, and leadership of 18+ analysts across 5 countries.'
    }
  ],
  experiences: [
    {
      id: 'exp-fv-en-1',
      company: 'Aura Capital Global Partners',
      role: 'VP of Strategic Finance & M&A',
      period: '2021 – Present',
      location: 'Lisbon & London',
      highlights: [
        'Managed an €85M strategic investment fund delivering 24.6% annualized internal rate of return (IRR).',
        'Led financial close for 3 cross-border European acquisitions totaling €140M in enterprise value.',
        'Cut annual interest expense by 22% through debt refinancing and proactive FX hedging policies.',
        'Delivered quarterly performance and risk briefings for institutional LPs and rating agencies.'
      ]
    },
    {
      id: 'exp-fv-en-2',
      company: 'Meridian Corporation International',
      role: 'Senior Director of FP&A',
      period: '2017 – 2021',
      location: 'Lisbon / Madrid',
      highlights: [
        'Oversaw consolidated budgeting for 5 operating subsidiaries representing €210M in combined revenue.',
        'Automated monthly close workflows in BI, slashing consolidation time from 14 to 3 business days.',
        'Freed €9.2M in working capital over 24 months via vendor renegotiation and cash conversion discipline.'
      ]
    },
    {
      id: 'exp-fv-en-3',
      company: 'Deloitte Corporate Finance',
      role: 'Audit & Transactions Manager',
      period: '2014 – 2017',
      location: 'Lisbon, Portugal',
      highlights: [
        'Audited consolidated financial statements for listed groups and executed buy-side due diligence.'
      ]
    }
  ],
  educations: [
    {
      id: 'edu-fv-en-1',
      degree: 'M.Sc. in Finance & Capital Markets',
      institution: 'Nova School of Business and Economics (Nova SBE)',
      period: '2012 – 2014',
      gpaOrHonors: '18/20 Average · Summa Cum Laude'
    }
  ],
  trainings: [
    'CFA Level III Candidate',
    'Corporate Governance & Audit Committees – INSEAD',
    'Financial Modeling & Valuation Analyst (FMVA)'
  ],
  languages: [
    { language: 'English', level: 'Full Professional (C2)' },
    { language: 'Portuguese', level: 'Native' },
    { language: 'Spanish', level: 'Professional (C1)' }
  ],
  references: [
    {
      id: 'ref-fv-en-1',
      name: 'Carlos Albuquerque',
      institutionAndPosition: 'Aura Capital Global Partners\nManaging Partner',
      contact: 'c.albuquerque@auracapital.eu'
    }
  ],
  templateStyle: 'european_modern'
};

export function getLandingCVShowcase(lang: SiteLanguage): LandingCVShowcaseItem[] {
  const isPt = lang === 'pt';
  const execCV = isPt ? GENERIC_DEFAULT_CV_PT : GENERIC_DEFAULT_CV;
  const techCV = isPt ? TECH_STAFF_CV_PT : TECH_STAFF_CV_EN;
  const finCV = isPt ? FINANCE_VP_CV_PT : FINANCE_VP_CV_EN;

  const copy = {
    pt: {
      execMeta: 'COO / Diretoria · Harvard ATS 100%',
      execTitle: 'Executivo & Estratégia (P&L)',
      execCaption: 'Layout de coluna única preferido por conselhos, consultorias MBB e bancos. Leitura 100% linear em qualquer ATS.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Engenharia, Cloud & IA',
      techCaption: 'Foco em escala, latência, FinOps AWS e arquitetura distribuída — pronto para Big Techs e startups globais.',
      finMeta: 'VP Finanças · Moderno ATS 100%',
      finTitle: 'Finanças, M&A & Corporativo',
      finCaption: 'Cabeçalho limpo com métricas de TIR, €140M em transações e IFRS — ideal para Europa e multinacionais.'
    },
    en: {
      execMeta: 'COO / C-Level · 100% Harvard ATS',
      execTitle: 'Executive & Strategy (P&L)',
      execCaption: 'Single-column classic layout trusted by boards, MBB consulting, and Fortune 500 hiring teams worldwide.',
      techMeta: 'Staff Engineer · 100% Tech ATS',
      techTitle: 'Engineering, Cloud & AI',
      techCaption: 'Built around throughput, p99 latency, AWS FinOps, and system design — calibrated for global remote tech.',
      finMeta: 'VP Finance · 100% Modern ATS',
      finTitle: 'Finance, M&A & Corporate',
      finCaption: 'Crisp corporate hierarchy showcasing €140M deal volume, 24.6% IRR, and IFRS governance at a glance.'
    },
    es: {
      execMeta: 'COO / Dirección · Harvard ATS 100%',
      execTitle: 'Ejecutivo y Estrategia (P&L)',
      execCaption: 'Estructura de columna única preferida por juntas directivas, consultoras MBB y multinacionales.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Ingeniería, Cloud e IA',
      techCaption: 'Enfoque en escala, latencia, costes AWS y arquitectura distribuida para empresas tecnológicas globales.',
      finMeta: 'VP Finanzas · Moderno ATS 100%',
      finTitle: 'Finanzas, M&A y Corporativo',
      finCaption: 'Jerarquía limpia con resultados de €140M en operaciones, TIR 24.6% y normativa IFRS.'
    },
    fr: {
      execMeta: 'COO / Direction · Harvard ATS 100%',
      execTitle: 'Exécutif & Stratégie (P&L)',
      execCaption: 'Mise en page linéaire privilégiée par les conseils d’administration, cabinets MBB et grands groupes.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Ingénierie, Cloud & IA',
      techCaption: 'Optimisé pour les métriques de latence, FinOps AWS et systèmes distribués dans la tech internationale.',
      finMeta: 'VP Finance · Moderne ATS 100%',
      finTitle: 'Finance, M&A & Corporate',
      finCaption: 'Présentation claire valorisant €140M de transactions, TRI 24.6% et gouvernance IFRS.'
    },
    de: {
      execMeta: 'COO / Vorstand · 100% Harvard ATS',
      execTitle: 'Executive & Strategie (P&L)',
      execCaption: 'Einspaltiges Top-Layout für Führungskräfte, MBB-Beratungen und internationale Konzerne.',
      techMeta: 'Staff Engineer · 100% Tech ATS',
      techTitle: 'Engineering, Cloud & KI',
      techCaption: 'Fokus auf Durchsatz, p99-Latenz, AWS FinOps und verteilte Systeme für Tech-Unternehmen weltweit.',
      finMeta: 'VP Finance · 100% Modern ATS',
      finTitle: 'Finanzen, M&A & Corporate',
      finCaption: 'Präzise Struktur mit €140M Transaktionsvolumen, 24.6% IRR und IFRS-Compliance.'
    },
    it: {
      execMeta: 'COO / Direzione · Harvard ATS 100%',
      execTitle: 'Executive & Strategia (P&L)',
      execCaption: 'Layout a colonna singola scelto da CDA, società MBB e multinazionali in tutto il mondo.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Ingegneria, Cloud & AI',
      techCaption: 'Orientato a scalabilità, latenza, FinOps AWS e sistemi distribuiti per Big Tech e ruoli remoti.',
      finMeta: 'VP Finance · Moderno ATS 100%',
      finTitle: 'Finanza, M&A & Corporate',
      finCaption: 'Gerarchia aziendale pulita con €140M di operazioni, IRR 24.6% e standard IFRS.'
    },
    zh: {
      execMeta: 'COO / 高管 · 哈佛 ATS 100%',
      execTitle: '高管管理与战略 (P&L)',
      execCaption: '董事会、MBB 咨询及世界 500 强青睐的单栏经典版式，任何 ATS 系统均可 100% 线性读取。',
      techMeta: '资深架构师 · 科技 ATS 100%',
      techTitle: '软件工程、云计算与 AI',
      techCaption: '聚焦高并发吞吐、p99 延迟、AWS FinOps 降本与系统架构，专为全球远程科技岗打造。',
      finMeta: '财务副总裁 · 现代 ATS 100%',
      finTitle: '金融、并购 (M&A) 与企业战略',
      finCaption: '利落商务抬头，直观展示 €1.4 亿交易规模、24.6% IRR 与 IFRS 合规成果。'
    }
  }[lang];

  return [
    {
      id: 'showcase-cv-exec',
      templateStyle: 'executive_harvard',
      accentColor: '#0f172a',
      hasPhoto: false,
      metaLine: copy.execMeta,
      title: copy.execTitle,
      caption: copy.execCaption,
      cvData: { ...execCV, templateStyle: 'executive_harvard', accentColor: '#0f172a' }
    },
    {
      id: 'showcase-cv-tech',
      templateStyle: 'tech_modern',
      accentColor: '#0284c7',
      hasPhoto: false,
      metaLine: copy.techMeta,
      title: copy.techTitle,
      caption: copy.techCaption,
      cvData: { ...techCV, templateStyle: 'tech_modern', accentColor: '#0284c7' }
    },
    {
      id: 'showcase-cv-finance',
      templateStyle: 'european_modern',
      accentColor: '#1e3a8a',
      hasPhoto: false,
      metaLine: copy.finMeta,
      title: copy.finTitle,
      caption: copy.finCaption,
      cvData: { ...finCV, templateStyle: 'european_modern', accentColor: '#1e3a8a' }
    }
  ];
}

export function getLandingCoverShowcase(lang: SiteLanguage): LandingCoverShowcaseItem[] {
  if (lang === 'pt') {
    return [
      {
        id: 'showcase-cl-exec',
        layoutStyle: 'harvard_formal',
        associatedCvTemplate: 'executive_harvard',
        accentColor: '#0f172a',
        metaLine: 'Executivo / COO · Harvard Formal ATS 100%',
        title: 'Carta Executiva de Alto Impacto',
        caption: 'Cabeçalho clássico, assunto direto, 3 conquistas auditadas (XYZ) e fecho de autoridade para recrutadores C-Level.',
        candidateName: 'ALEXANDRE MENDES',
        candidateTitle: 'Chief Operating Officer (COO) · Estratégia & P&L Global',
        location: 'São Paulo / Lisboa',
        email: 'alexandre.mendes@executivoglobal.com',
        phone: '+55 11 98765-4321',
        letterBody: `Data: 15 de Janeiro de 2027
Para: Comité de Seleção Executiva & Conselho de Administração
Assunto: Candidatura — Chief Operating Officer (COO)

Exmos. Senhores Membros do Comité de Seleção,

Apresento a minha candidatura à posição de Chief Operating Officer com mais de 12 anos de liderança na transformação operacional, expansão internacional e gestão integral de P&L em grupos multinacionais de tecnologia e serviços. Ao longo do meu percurso, geri orçamentos superiores a US$ 35M e liderei equipas de mais de 140 profissionais na América Latina, Europa e América do Norte.

Destaques diretamente alinhados com os objetivos estratégicos da vossa organização:
• Crescimento e Margem: Conduzi a operação de 4 centros regionais alcançando 48% de crescimento anual composto de receita (CAGR) e expansão de 6,4 pp na margem EBITDA.
• Eficiência Operacional: Redesenhei a cadeia de valor e contratos globais gerando poupança auditada de US$ 8,4M em OPEX no prazo de 18 meses.
• Integração M&A & Escala: Executei a integração pós-fusão de duas empresas tecnológicas unificando ERP e equipas com zero downtime para clientes enterprise e elevando o NPS de 54 para 81.

O meu foco alia rigor financeiro, governança orientada por KPIs e agilidade na execução. Tenho plena convicção de que posso acelerar o vosso plano de expansão logo nos primeiros 90 dias.

Agradeço a atenção dispensada e fico inteiramente disponível para uma reunião confidencial onde possa partilhar indicadores detalhados e visão de curto prazo para a operação.

Atenciosamente,

Alexandre Mendes
Chief Operating Officer (COO) | linkedin.com/in/alexandre-mendes-coo`
      },
      {
        id: 'showcase-cl-tech',
        layoutStyle: 'tech_clean',
        associatedCvTemplate: 'tech_modern',
        accentColor: '#0284c7',
        metaLine: 'Staff Engineer · Tech ATS 100%',
        title: 'Carta Técnica Orientada a Métricas',
        caption: 'Comunica escala, latência p99, FinOps AWS e liderança de RFCs sem clichês corporativos.',
        candidateName: 'RAFAEL OLIVEIRA',
        candidateTitle: 'Staff Software Engineer · Sistemas Distribuídos & IA',
        location: 'Porto, Portugal · Remoto Global',
        email: 'rafael.oliveira@cloudstack.dev',
        phone: '+351 934 112 890',
        letterBody: `Data: 15 de Janeiro de 2027
Para: CTO & Liderança de Engenharia de Plataforma
Assunto: Candidatura — Staff Software Engineer (Core Systems)

Caros Líderes de Engenharia,

Acompanho de perto o crescimento da vossa infraestrutura distribuída e escrevo para contribuir diretamente como Staff Software Engineer. Nos últimos 9 anos desenhei plataformas críticas em Go, TypeScript e Kubernetes com foco obsessivo em fiabilidade, baixa latência e eficiência de custos na nuvem.

Impacto mensurável entregue nos meus papéis mais recentes:
• Escala & Latência: Redesenhei o motor de liquidação assíncrono em Go + Apache Kafka para suportar 45.000 pedidos/segundo, reduzindo a latência p99 de 340ms para 54ms mantendo 99,99% de uptime.
• FinOps Cloud: Liderei a otimização de clusters AWS EKS com Karpenter e tuning de PostgreSQL, cortando os custos mensais de nuvem em 38% (€420.000/ano).
• Cultura SRE & IA: Implementei rastreamento distribuído com OpenTelemetry (MTTR 67% menor) e coloquei em produção pipelines RAG com validação rigorosa que aceleraram operações críticas em 44%.

Acredito em decisões arquiteturais fundamentadas em dados, documentação clara via RFCs e elevação técnica contínua da equipa. Terei todo o gosto em discutir os vossos desafios atuais de escala e fiabilidade numa conversa técnica breve.

Com os melhores cumprimentos,

Rafael Oliveira
Staff Software Engineer | github.com/rafaeloliveira-dev`
      },
      {
        id: 'showcase-cl-finance',
        layoutStyle: 'modern_header',
        associatedCvTemplate: 'european_modern',
        accentColor: '#1e3a8a',
        metaLine: 'VP Finanças · Moderno ATS 100%',
        title: 'Carta de Estratégia & Finanças',
        caption: 'Bloco superior executivo com M&A, €140M fechados, TIR 24.6% e automação IFRS pronta para Europa e EUA.',
        candidateName: 'BEATRIZ FONSECA',
        candidateTitle: 'VP de Estratégia Corporativa & Finanças Globais',
        location: 'Lisboa, Portugal · UE/UK',
        email: 'beatriz.fonseca@finance-holding.com',
        phone: '+351 912 345 678',
        letterBody: `Data: 15 de Janeiro de 2027
Para: Chief Financial Officer (CFO) & Direção de Talento Executivo
Assunto: Candidatura — VP de Estratégia Corporativa & Expansão Europeia

Exmos. Senhores,

Submeto com elevado entusiasmo a minha candidatura à posição de VP de Estratégia Corporativa & Finanças. Com mais de 10 anos de experiência em banca de investimento, private equity e direção financeira de grupos multinacionais, trago um histórico comprovado de criação de valor disciplinada em mercados europeus e internacionais.

Resultados financeiros verificáveis relevantes para a vossa tese de crescimento:
• M&A & Alocação de Capital: Estruturei e fechei 3 aquisições internacionais totalizando €140M e geri um fundo estratégico de €85M com taxa interna de rentabilidade (TIR) de 24,6% ao ano.
• Tesouraria & Liquidez: Redesenhei a política de dívida e hedging cambial reduzindo encargos financeiros em 22% e libertei €9,2M em capital de giro num horizonte de 24 meses.
• Transformação FP&A & IFRS: Automatizei a consolidação financeira de 5 subsidiárias (€210M de receita) com Power BI e SQL, encurtando o encerramento mensal de 14 para 3 dias úteis com 100% de conformidade IFRS/SOX.

Estou motivada pela oportunidade de apoiar a vossa administração na próxima fase de expansão europeia, reforçando previsibilidade de caixa, disciplina de capital e visibilidade junto de investidores.

Agradeço desde já a consideração e encontro-me disponível para entrevista.

Com os melhores cumprimentos,

Beatriz Fonseca
VP Corporate Strategy & Finance | linkedin.com/in/beatriz-fonseca-exec`
      }
    ];
  }

  // English / International default rich 100% ATS Cover Letters (localized headers/captions for ES/FR/DE/IT)
  const metaCopy = {
    en: {
      execMeta: 'COO / Executive · 100% Harvard ATS',
      execTitle: 'Executive Leadership Cover Letter',
      execCaption: 'Classic ATS-strict structure with quantified P&L outcomes, M&A integration proof, and confident C-suite close.',
      techMeta: 'Staff Engineer · 100% Tech ATS',
      techTitle: 'Metrics-First Engineering Letter',
      techCaption: 'Highlights throughput, p99 latency, AWS FinOps savings, and RFC leadership without corporate fluff.',
      finMeta: 'VP Finance · 100% Modern ATS',
      finTitle: 'Corporate Strategy & M&A Letter',
      finCaption: 'Executive blue header showcasing €140M closed deals, 24.6% IRR, and automated IFRS/SOX reporting.'
    },
    es: {
      execMeta: 'COO / Dirección · Harvard ATS 100%',
      execTitle: 'Carta Ejecutiva de Alto Impacto',
      execCaption: 'Estructura clásica estricta ATS con resultados P&L auditados, integración M&A y cierre ejecutivo.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Carta Técnica con Métricas Reales',
      techCaption: 'Destaca escala, latencia p99, ahorro FinOps en AWS y liderazgo de arquitectura sin clichés.',
      finMeta: 'VP Finanzas · Moderno ATS 100%',
      finTitle: 'Carta de Estrategia y M&A',
      finCaption: 'Encabezado corporativo con €140M en cierres, TIR 24.6% y reportes IFRS/SOX automatizados.'
    },
    fr: {
      execMeta: 'COO / Direction · Harvard ATS 100%',
      execTitle: 'Lettre Exécutive à Fort Impact',
      execCaption: 'Format classique 100% ATS mettant en avant P&L, intégration M&A et gouvernance de haut niveau.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Lettre Technique Orientée Chiffres',
      techCaption: 'Met en lumière débit, latence p99, économies AWS FinOps et leadership d’architecture.',
      finMeta: 'VP Finance · Moderne ATS 100%',
      finTitle: 'Lettre Stratégie & M&A',
      finCaption: 'En-tête moderne valorisant €140M d’opérations, TRI 24.6% et clôture IFRS automatisée.'
    },
    de: {
      execMeta: 'COO / Vorstand · 100% Harvard ATS',
      execTitle: 'Executive-Anschreiben mit Kennzahlen',
      execCaption: 'Strenges ATS-Layout mit belastbaren P&L-Erfolgen, M&A-Integration und souveränem Abschluss.',
      techMeta: 'Staff Engineer · 100% Tech ATS',
      techTitle: 'Kennzahlen-Anschreiben für Tech',
      techCaption: 'Zeigt Skalierung, p99-Latenz, AWS FinOps-Einsparungen und RFC-Führung ohne Floskeln.',
      finMeta: 'VP Finance · 100% Modern ATS',
      finTitle: 'Anschreiben Strategie & M&A',
      finCaption: 'Moderner Business-Kopf mit €140M Deal-Volumen, 24.6% IRR und automatisiertem IFRS-Reporting.'
    },
    it: {
      execMeta: 'COO / Direzione · Harvard ATS 100%',
      execTitle: 'Lettera Executive ad Alto Impatto',
      execCaption: 'Struttura classica 100% ATS con risultati P&L verificati, integrazione M&A e chiusura autorevole.',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Lettera Tecnica Basata sui Dati',
      techCaption: 'Evidenzia scala, latenza p99, risparmi AWS FinOps e leadership architetturale senza clichè.',
      finMeta: 'VP Finance · Moderno ATS 100%',
      finTitle: 'Lettera Strategia & M&A',
      finCaption: 'Intestazione moderna con €140M di operazioni, IRR 24.6% e reportistica IFRS automatizzata.'
    },
    pt: {
      execMeta: 'COO / Executivo · Harvard ATS 100%',
      execTitle: 'Carta Executiva',
      execCaption: '',
      techMeta: 'Staff Engineer · Tech ATS 100%',
      techTitle: 'Carta Técnica',
      techCaption: '',
      finMeta: 'VP Finanças · Moderno ATS 100%',
      finTitle: 'Carta Finanças',
      finCaption: ''
    },
    zh: {
      execMeta: 'COO / 高管 · 哈佛 ATS 100%',
      execTitle: '高影响力高管求职信',
      execCaption: '经典严格 ATS 结构，突出可审计 P&L 业绩、并购整合经验与稳健高管落款。',
      techMeta: '资深架构师 · 科技 ATS 100%',
      techTitle: '数据驱动型技术求职信',
      techCaption: '聚焦吞吐量、p99 延迟、AWS FinOps 节省与 RFC 技术领导力，直击要点。',
      finMeta: '财务副总裁 · 现代 ATS 100%',
      finTitle: '企业战略与并购求职信',
      finCaption: '商务蓝抬头展现 €1.4 亿并购成交、24.6% IRR 与自动化 IFRS 财务报告能力。'
    }
  }[lang];

  return [
    {
      id: 'showcase-cl-exec',
      layoutStyle: 'harvard_formal',
      associatedCvTemplate: 'executive_harvard',
      accentColor: '#0f172a',
      metaLine: metaCopy.execMeta,
      title: metaCopy.execTitle,
      caption: metaCopy.execCaption,
      candidateName: 'ALEXANDER MENDES',
      candidateTitle: 'Chief Operating Officer (COO) · Global P&L & Strategy',
      location: 'New York, NY / Lisbon',
      email: 'alexander.mendes@globalexec.com',
      phone: '+1 (212) 555-0194',
      letterBody: `Date: January 15, 2027
To: Executive Search Committee & Board of Directors
Subject: Application — Chief Operating Officer (COO)

Dear Members of the Search Committee,

I am writing to express my strong interest in the Chief Operating Officer position. Over the past 12 years, I have led operational turnarounds, multi-region scaling, and full P&L accountability for multinational technology and services organizations managing $35M+ operating budgets and 140+ employees across North America, Europe, and LATAM.

Key outcomes directly aligned with your strategic priorities:
• Revenue & Margin Expansion: Directed four regional hubs to 48% compound annual revenue growth while expanding operating EBITDA margins by 640 basis points.
• Audited Cost Optimization: Redesigned global supply chain and vendor operations to deliver $8.4M in recurring OPEX savings within 18 months without reducing service quality.
• Post-Merger Integration: Integrated two acquired technology businesses onto one unified ERP platform with zero enterprise client downtime, raising corporate NPS from 54 to 81.

My leadership style combines financial rigor, transparent KPI governance, and rapid cross-functional execution. I am confident I can contribute measurable operational momentum within the first 90 days.

Thank you for your consideration. I welcome the opportunity to discuss your upcoming expansion roadmap in a confidential conversation.

Sincerely,

Alexander Mendes
Chief Operating Officer (COO) | linkedin.com/in/alexander-mendes-coo`
    },
    {
      id: 'showcase-cl-tech',
      layoutStyle: 'tech_clean',
      associatedCvTemplate: 'tech_modern',
      accentColor: '#0284c7',
      metaLine: metaCopy.techMeta,
      title: metaCopy.techTitle,
      caption: metaCopy.techCaption,
      candidateName: 'RAFAEL OLIVEIRA',
      candidateTitle: 'Staff Software Engineer · Distributed Systems & AI',
      location: 'Porto, Portugal · Global Remote',
      email: 'rafael.oliveira@cloudstack.dev',
      phone: '+351 934 112 890',
      letterBody: `Date: January 15, 2027
To: CTO & Platform Engineering Leadership
Subject: Application — Staff Software Engineer (Core Platform)

Hello Engineering Team,

I have closely followed the evolution of your distributed infrastructure and am excited to apply for the Staff Software Engineer role. Over the past nine years, I have architected mission-critical systems in Go, TypeScript, and Kubernetes with relentless focus on throughput, latency, and cloud unit economics.

Measurable engineering impact from my recent roles:
• Scale & Latency: Re-architected an asynchronous settlement engine in Go + Apache Kafka to sustain 45,000 req/sec, cutting p99 latency from 340ms to 54ms at 99.99% uptime.
• Cloud FinOps: Spearheaded AWS EKS optimization with Karpenter autoscaling and PostgreSQL tuning, cutting monthly infrastructure spend by 38% ($460k/yr).
• Reliability & Applied AI: Rolled out OpenTelemetry tracing (67% lower MTTR) and shipped clinically validated RAG pipelines that accelerated core workflow turnaround by 44%.

I thrive on data-backed architecture decisions, clear RFC communication, and mentoring senior engineers to raise the reliability bar across squads. I would welcome a brief technical conversation to explore how I can accelerate your upcoming platform roadmap.

Best regards,

Rafael Oliveira
Staff Software Engineer | github.com/rafaeloliveira-dev`
    },
    {
      id: 'showcase-cl-finance',
      layoutStyle: 'modern_header',
      associatedCvTemplate: 'european_modern',
      accentColor: '#1e3a8a',
      metaLine: metaCopy.finMeta,
      title: metaCopy.finTitle,
      caption: metaCopy.finCaption,
      candidateName: 'BEATRIZ FONSECA',
      candidateTitle: 'VP of Corporate Strategy & Global Finance',
      location: 'Lisbon, Portugal · EU/UK Mobility',
      email: 'beatriz.fonseca@finance-holding.com',
      phone: '+351 912 345 678',
      letterBody: `Date: January 15, 2027
To: Chief Financial Officer (CFO) & Executive Talent Team
Subject: Application — VP of Corporate Strategy & European Expansion

Dear Hiring Committee,

I am pleased to submit my candidacy for VP of Corporate Strategy & Global Finance. With over 10 years spanning corporate finance, private equity, and cross-border M&A, I bring a disciplined track record of unlocking enterprise value across European and international markets.

Selected financial milestones relevant to your growth thesis:
• M&A & Capital Allocation: Led financial close across three international acquisitions totaling €140M in enterprise value and managed an €85M strategic fund delivering 24.6% annualized IRR.
• Treasury & Working Capital: Refinanced core debt and executed proactive FX hedging to reduce interest expense by 22%, while releasing €9.2M in working capital over 24 months.
• FP&A Automation & IFRS: Automated consolidated reporting across five subsidiaries (€210M combined revenue) using Power BI and SQL, cutting monthly close from 14 to 3 business days with full IFRS/SOX compliance.

I am energized by the prospect of partnering with your executive team to sharpen capital allocation, strengthen liquidity visibility, and support your next wave of European expansion.

Thank you for your time and consideration. I look forward to connecting for an introductory discussion.

Kind regards,

Beatriz Fonseca
VP Corporate Strategy & Finance | linkedin.com/in/beatriz-fonseca-exec`
    }
  ];
}
