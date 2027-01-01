import { CVData } from '../types/cv';
import portraitManImg from '../assets/images/portrait_executive_man_1794571428722.jpg';
import portraitWomanImg from '../assets/images/portrait_executive_woman_1794571428995.jpg';

export type CoverLetterLayoutStyle =
  | 'classic_bar'
  | 'modern_header'
  | 'split_accent'
  | 'harvard_formal'
  | 'tech_clean'
  | 'europass_blue';

export interface CoverLetterTemplateInfo {
  id: string;
  layoutStyle: CoverLetterLayoutStyle;
  associatedCvTemplate: CVData['templateStyle'];
  name: string;
  shortName: string;
  category: 'executive' | 'modern' | 'ats' | 'international';
  categoryLabel: string;
  accentColor: string;
  fontStyle: 'serif' | 'sans' | 'mono';
  tagline: string;
  description: string;
  regions: string[];
  bestFor: string[];
  sampleCandidateName: string;
  sampleCandidateTitle: string;
  sampleLocation: string;
  sampleEmail: string;
  samplePhone: string;
  sampleLetterBody: string;
}

export interface CVExampleShowcaseItem {
  id: string;
  roleTitle: string;
  industry: string;
  category: 'tech' | 'executive' | 'finance' | 'creative' | 'health' | 'academic';
  experienceLevel: string;
  regionTag: string;
  tagline: string;
  highlightsSummary: string;
  cvData: CVData;
}

export interface CoverLetterExampleShowcaseItem {
  id: string;
  title: string;
  industry: string;
  category: 'tech' | 'executive' | 'product' | 'finance' | 'entry' | 'transition';
  situationTag: string;
  tagline: string;
  templateLayout: CoverLetterLayoutStyle;
  associatedCvTemplate: CVData['templateStyle'];
  accentColor: string;
  candidateName: string;
  candidateTitle: string;
  location: string;
  email: string;
  phone: string;
  letterBody: string;
}

export const COVER_LETTER_TEMPLATES: CoverLetterTemplateInfo[] = [
  {
    id: 'cl-classic-exec',
    layoutStyle: 'classic_bar',
    associatedCvTemplate: 'executive_harvard',
    name: 'Carta Executiva Clássica (Cabeçalho Sólido)',
    shortName: 'Clássico Executivo',
    category: 'executive',
    categoryLabel: 'Executivo & Bancos',
    accentColor: '#0f172a',
    fontStyle: 'serif',
    tagline: 'Sobriedade editorial com barra dupla de autoridade e tipografia serifada formal.',
    description:
      'Inspirada nas cartas de motivação de conselhos de administração e instituições financeiras, destaca o nome no topo com linhas limpas e hierarquia impecável.',
    regions: ['Global', 'Brasil (Faria Lima)', 'Portugal', 'EUA & Reino Unido'],
    bestFor: ['Diretoria & C-Level', 'Banca & Investimentos', 'Advocacia & Auditoria'],
    sampleCandidateName: 'ALEXANDRE MENDES',
    sampleCandidateTitle: 'Chief Operating Officer (COO) · Estratégia & Operações',
    sampleLocation: 'São Paulo, Brasil',
    sampleEmail: 'alexandre.mendes@executivoglobal.com',
    samplePhone: '+55 11 98765-4321',
    sampleLetterBody: `Data: 15 de Janeiro de 2027
Para: Comité de Seleção Executiva & Conselho de Administração
Assunto: Candidatura — Chief Operating Officer (COO)

Exmos. Senhores Membros do Comité de Seleção,

Apresento a minha candidatura à posição de Chief Operating Officer com mais de 12 anos de liderança na transformação operacional e gestão integral de P&L em grupos multinacionais. Ao longo da carreira, geri orçamentos superiores a US$ 35M e equipas de mais de 140 profissionais na América Latina, Europa e América do Norte.

Destaques verificáveis alinhados com os objetivos da organização:
• Crescimento e Margem: Conduzi 4 centros regionais alcançando 48% de crescimento anual composto de receita e expansão de 6,4 pp na margem EBITDA.
• Eficiência Operacional: Redesenhei a cadeia de valor gerando poupança auditada de US$ 8,4M em OPEX no prazo de 18 meses.
• Integração M&A: Unifiquei ERP e equipas de duas empresas adquiridas com zero downtime para clientes enterprise, elevando o NPS de 54 para 81.

Acredito que a combinação de rigor analítico, governança corporativa e execução ágil permitirá acelerar as metas estratégicas desde os primeiros 90 dias.

Atenciosamente,

Alexandre Mendes
Chief Operating Officer (COO) | linkedin.com/in/alexandre-mendes-coo`
  },
  {
    id: 'cl-modern-header',
    layoutStyle: 'modern_header',
    associatedCvTemplate: 'european_modern',
    name: 'Carta Moderna Destaque (Bloco Superior)',
    shortName: 'Moderno Destaque',
    category: 'modern',
    categoryLabel: 'Corporativo & Produto',
    accentColor: '#1d4ed8',
    fontStyle: 'sans',
    tagline: 'Bloco superior em azul corporativo com contactos estruturados e leitura ágil.',
    description:
      'Um layout contemporâneo altamente legível para empresas de tecnologia, consultorias comerciais e vagas corporativas na Europa e América Latina.',
    regions: ['Portugal', 'Brasil', 'América Latina', 'Europa'],
    bestFor: ['Gestão de Produto', 'Consultoria', 'Vendas B2B & Marketing'],
    sampleCandidateName: 'BEATRIZ FONSECA',
    sampleCandidateTitle: 'Head de Estratégia Corporativa & Expansão',
    sampleLocation: 'Lisboa, Portugal',
    sampleEmail: 'beatriz.fonseca@finance-holding.com',
    samplePhone: '+351 912 345 678',
    sampleLetterBody: `Data: 15 de Janeiro de 2027
Para: Direção de Talento & CFO
Assunto: Candidatura — Head de Estratégia & Expansão Europeia

Exmos. Senhores,

Submeto com entusiasmo a minha candidatura para liderar a frente de Expansão e Estratégia Corporativa. Ao longo de mais de 10 anos, estruturei transações de M&A superiores a €140M e consolidei operações em três mercados europeus.

Resultados financeiros mensuráveis entregues recentemente:
• M&A & Alocação de Capital: Gerenciei um fundo estratégico de €85M atingindo taxa interna de rentabilidade (TIR) de 24,6% ao ano.
• Tesouraria & Liquidez: Reduzi despesas de juros em 22% com hedging ativo e libertei €9,2M em capital de giro em 24 meses.
• Automação FP&A: Encurtei o fecho mensal de 5 subsidiárias (€210M de receita) de 14 para 3 dias úteis com conformidade IFRS/SOX.

Fico inteiramente disponível para uma conversa inicial onde possa detalhar o impacto esperado logo no primeiro semestre.

Com os melhores cumprimentos,

Beatriz Fonseca
VP Corporate Strategy & Finance | linkedin.com/in/beatriz-fonseca-exec`
  },
  {
    id: 'cl-harvard-formal',
    layoutStyle: 'harvard_formal',
    associatedCvTemplate: 'executive_harvard',
    name: 'Carta Harvard Business Formal (ATS 100%)',
    shortName: 'Harvard Formal',
    category: 'ats',
    categoryLabel: 'ATS Estrito & MBB',
    accentColor: '#1e293b',
    fontStyle: 'serif',
    tagline: 'Formato minimalista 100% textual aceite em portais Workday, Greenhouse e Taleo.',
    description:
      'Zero elementos gráficos que distraiam ou travem sistemas de triagem. Segue exatamente a norma de correspondência comercial americana e britânica.',
    regions: ['EUA', 'Reino Unido', 'Canadá', 'Consultorias MBB'],
    bestFor: ['McKinsey / BCG / Bain', 'Multinacionais EUA/UK', 'Candidaturas em Inglês'],
    sampleCandidateName: 'HENRIQUE VASCONCELOS',
    sampleCandidateTitle: 'Senior Management Consultant · Strategy & M&A',
    sampleLocation: 'Londres, Reino Unido',
    sampleEmail: 'h.vasconcelos@globaladvisory.co.uk',
    samplePhone: '+44 7700 900123',
    sampleLetterBody: `Date: January 15, 2027
To: Hiring Committee — European Transformation Practice
Subject: Application — Principal Consultant (Strategy & M&A)

Dear Hiring Committee,

I am writing to express my strong interest in the Principal Consultant role within your European Transformation Practice. Over the past nine years, I have advised Fortune 500 boards on post-merger integration, pricing strategy, and commercial due diligence across $1.4B in enterprise transactions.

Selected client outcomes directly relevant to your practice:
• EBITDA Turnaround: Led a cross-border restructuring across six operating units delivering £19M in recurring EBITDA uplift within 14 months.
• Post-Merger Integration: Orchestrated Day-1 operational readiness and synergy capture ($42M realized) for a pan-European industrial merger.
• Board Governance: Built executive KPI scorecards and zero-based budgeting frameworks adopted across three public-company audit committees.

I welcome the opportunity to discuss how my analytical rigor and stakeholder leadership align with your upcoming client mandates.

Sincerely,

Henrique Vasconcelos
Senior Management Consultant | linkedin.com/in/h-vasconcelos`
  },
  {
    id: 'cl-tech-clean',
    layoutStyle: 'tech_clean',
    associatedCvTemplate: 'tech_modern',
    name: 'Carta Tech & Engenharia Minimalista',
    shortName: 'Tech Minimalista',
    category: 'ats',
    categoryLabel: 'Tech & SaaS Global',
    accentColor: '#0284c7',
    fontStyle: 'sans',
    tagline: 'Cabeçalho técnico limpo com realce ciano e espaço para links GitHub/Portfólio.',
    description:
      'Projetada para programadores, arquitetos de software e engenheiros de dados comunicarem impacto de sistema sem floreados corporativos.',
    regions: ['Trabalho Remoto Global', 'EUA (Silicon Valley)', 'Berlim & Amesterdão'],
    bestFor: ['Software Engineers', 'Tech Leads', 'Cloud & Data Architects'],
    sampleCandidateName: 'RAFAEL OLIVEIRA',
    sampleCandidateTitle: 'Staff Software Engineer · Distributed Systems & AI',
    sampleLocation: 'Porto, Portugal (Remoto Global)',
    sampleEmail: 'rafael.oliveira@cloudstack.dev',
    samplePhone: '+351 934 112 890',
    sampleLetterBody: `Data: 15 de Janeiro de 2027
Para: CTO & Liderança de Engenharia
Assunto: Candidatura — Staff Software Engineer (Plataforma Core)

Caros Líderes de Engenharia,

Acompanho de perto a evolução da vossa arquitetura distribuída e gostaria de contribuir diretamente como Staff Software Engineer. Nos últimos 9 anos projetei plataformas críticas em Go, TypeScript e Kubernetes com foco em fiabilidade, latência e eficiência cloud.

Impacto mensurável entregue recentemente:
• Escala & Latência: Redesenhei o motor de liquidação em Go + Kafka para 45.000 pedidos/segundo, reduzindo p99 de 340ms para 54ms com 99,99% de uptime.
• FinOps AWS: Liderei otimizações em EKS com Karpenter e tuning PostgreSQL, reduzindo a fatura AWS em 38% (€420k/ano).
• Observabilidade & IA: Implementei OpenTelemetry (MTTR 67% menor) e pipelines RAG validados que aceleraram operações em 44%.

Será um prazer conversar sobre os desafios atuais de escala e fiabilidade da vossa plataforma.

Cumprimentos,

Rafael Oliveira
Staff Software Engineer | github.com/rafaeloliveira-dev`
  },
  {
    id: 'cl-split-accent',
    layoutStyle: 'split_accent',
    associatedCvTemplate: 'creative_split',
    name: 'Carta Lateral Criativa (Barra Vertical)',
    shortName: 'Criativo Lateral',
    category: 'modern',
    categoryLabel: 'Design, UX & Startups',
    accentColor: '#7c3aed',
    fontStyle: 'sans',
    tagline: 'Coluna lateral colorida elegante combinando identidade visual e narrativa clara.',
    description:
      'Ideal para profissionais criativos, Product Designers, Brand Managers e candidatos a startups que valorizam estética e clareza.',
    regions: ['Startups Globais', 'Brasil & Portugal', 'Agências Digitais'],
    bestFor: ['Design UI/UX', 'Marketing Digital', 'Product & Brand'],
    sampleCandidateName: 'CAMILA RIBEIRO',
    sampleCandidateTitle: 'Lead Product Designer · Design Systems & SaaS',
    sampleLocation: 'São Paulo / Remoto',
    sampleEmail: 'camila@studioribeiro.design',
    samplePhone: '+55 11 99123-7744',
    sampleLetterBody: `Data: 15 de Janeiro de 2027
Para: Liderança de Produto & Design
Assunto: Candidatura — Lead Product Designer (Design Systems & B2B SaaS)

Olá Equipa,

Escrevo para manifestar o meu interesse na posição de Lead Product Designer. Nos últimos sete anos, desenhei produtos B2B utilizados por mais de 2 milhões de utilizadores ativos e escalei Design Systems adotados por cinco equipas de engenharia.

Principais resultados entregues com foco em negócio:
• Conversão & Onboarding: Redesenhei todo o fluxo de ativação self-serve, elevando a conversão de contas pagas em 34% em dois trimestres.
• Design System em Escala: Unifiquei biblioteca de componentes em Figma + React, reduzindo o tempo de entrega de novas interfaces em 42%.
• Pesquisa & Retenção: Conduzi mais de 120 entrevistas com utilizadores enterprise reduzindo o churn trimestral de 6,8% para 3,9%.

Adoraria partilhar estudos de caso do meu portfólio numa conversa breve sobre os objetivos de produto para este ano.

Um abraço,

Camila Ribeiro
Lead Product Designer | studioribeiro.design`
  },
  {
    id: 'cl-europass-blue',
    layoutStyle: 'europass_blue',
    associatedCvTemplate: 'european_europass',
    name: 'Carta Padrão Europeu Formal',
    shortName: 'Europeu Formal',
    category: 'international',
    categoryLabel: 'União Europeia',
    accentColor: '#1d4ed8',
    fontStyle: 'sans',
    tagline: 'Estrutura formal europeia com bloco de destinatário padronizado e tom institucional.',
    description:
      'Perfeita para candidaturas em Portugal, Alemanha, França, Espanha e instituições europeias onde a etiqueta formal da carta é avaliada em detalhe.',
    regions: ['União Europeia', 'Portugal & Espanha', 'Alemanha & França'],
    bestFor: ['Engenharia & Saúde UE', 'Bolsas & Programas Europeus', 'Administração Pública'],
    sampleCandidateName: 'INÊS CARVALHO',
    sampleCandidateTitle: 'Gestora de Projetos Europeus & Sustentabilidade',
    sampleLocation: 'Coimbra, Portugal',
    sampleEmail: 'ines.carvalho@eu-projects.pt',
    samplePhone: '+351 968 221 094',
    sampleLetterBody: `Data: 15 de Janeiro de 2027
Para: Direção de Recursos Humanos & Consórcio Europeu
Assunto: Candidatura — Gestora de Projetos Europeus & Sustentabilidade

Exmo.(a) Senhor(a) Diretor(a) de Recursos Humanos,

Venho por este meio apresentar a minha candidatura à função de Gestora de Projetos Internacionais na vossa instituição. Possuo mestrado em Gestão Ambiental e seis anos de experiência na coordenação de consórcios financiados pelo programa Horizon Europe.

Principais realizações em gestão de programas internacionais:
• Execução Orçamental: Geri orçamentos superiores a €4,5M envolvendo parceiros institucionais em sete países da União Europeia.
• Auditoria & Compliance: Assegurei 100% de conformidade financeira e documental em quatro auditorias consecutivas da Comissão Europeia.
• Captação de Fundos: Redigi propostas técnicas vencedoras com taxa de aprovação de 62%, captando €2,8M em financiamento europeu não reembolsável.

Agradeço a atenção dispensada e manifesto total disponibilidade para entrevista presencial ou remota.

Com os melhores cumprimentos,

Inês Carvalho
Gestora de Projetos Europeus | linkedin.com/in/ines-carvalho-eu`
  }
];

export const CV_EXAMPLES: CVExampleShowcaseItem[] = [
  {
    id: 'ex-cv-tech',
    roleTitle: 'Staff Software Engineer / Tech Lead',
    industry: 'Tecnologia & Cloud',
    category: 'tech',
    experienceLevel: 'Sénior (9+ anos)',
    regionTag: 'EUA / Remoto Global · Sem Foto',
    tagline: 'Currículo técnico calibrado para Big Techs com foco em escala, latência, FinOps e arquitetura distribuída.',
    highlightsSummary: '100% ATS · 8 Secções Completas · Fórmula XYZ',
    cvData: {
      personalDetails: {
        name: 'RAFAEL OLIVEIRA',
        title: 'Staff Software Engineer | Arquitetura Distribuída, Cloud AWS & IA',
        location: 'Porto, Portugal (Remoto Global)',
        phone: '+351 934 112 890',
        email: 'rafael.oliveira@cloudstack.dev',
        linkedin: 'linkedin.com/in/rafael-oliveira-staff',
        website: 'github.com/rafaeloliveira-dev',
        showPhoto: false
      },
      summary:
        'Staff Software Engineer com 9+ anos a arquitetar sistemas distribuídos de alta disponibilidade, microserviços em Go/TypeScript e pipelines de IA em produção. Escalou plataformas de pagamento para 45.000+ req/seg com 99.99% de uptime, cortou custos AWS em 38% (€420k/ano) e liderou arquitetura técnica para 18 engenheiros em equipas remotas globais.',
      competencies: [
        {
          id: 'tc-1',
          category: 'Linguagens & Backend',
          description: 'Go (Golang), TypeScript, Python, Node.js, gRPC, GraphQL e APIs REST de ultra-baixa latência.'
        },
        {
          id: 'tc-2',
          category: 'Cloud, DevOps & SRE',
          description: 'AWS (EKS, RDS, Lambda, S3), Kubernetes, Docker, Terraform, Prometheus, Grafana e OpenTelemetry.'
        },
        {
          id: 'tc-3',
          category: 'Bases de Dados & Streaming',
          description: 'PostgreSQL, Redis, Apache Kafka, ClickHouse, DynamoDB e arquitetura orientada a eventos.'
        },
        {
          id: 'tc-4',
          category: 'IA Aplicada & Segurança',
          description: 'RAG pipelines, embeddings vetoriais (pgvector), OAuth2/OIDC, Zero-Trust e auditoria SOC2 Type II.'
        },
        {
          id: 'tc-5',
          category: 'Liderança Técnica',
          description: 'RFCs de arquitetura, FinOps cloud, mentoring de engenheiros seniores e resposta a incidentes P0.'
        }
      ],
      experiences: [
        {
          id: 'te-1',
          company: 'NovaScale Cloud Technologies',
          role: 'Staff Software Engineer & Tech Lead (Core Platform)',
          period: '2022 – Presente',
          location: 'Remoto · Europa & EUA',
          highlights: [
            'Arquitetou motor de liquidação em Go + Kafka para 45.000 req/s, reduzindo a latência p99 de 380ms para 54ms.',
            'Liderou migração multi-região em AWS EKS com Karpenter e Spot pools, cortando custos cloud em 38% (€420k/ano).',
            'Implementou observabilidade ponta a ponta com OpenTelemetry, encurtando o MTTR de incidentes críticos em 67%.',
            'Mentoreou 18 engenheiros em 4 países e padronizou testes de carga, RFCs e pipelines CI/CD automatizados.'
          ]
        },
        {
          id: 'te-2',
          company: 'FinPay Global Systems',
          role: 'Senior Backend Engineer',
          period: '2019 – 2022',
          location: 'Lisboa, Portugal',
          highlights: [
            'Desenvolveu gateway de pagamentos em tempo real com 99.995% de SLA processando €18M/mês sem perda de eventos.',
            'Eliminou gargalos em PostgreSQL com particionamento e cache Redis, reduzindo timeouts de API em 94%.',
            'Lançou pipeline RAG interno para deteção de anomalias reduzindo falsos positivos de fraude em 41%.'
          ]
        },
        {
          id: 'te-3',
          company: 'Atlântico Digital Labs',
          role: 'Software Engineer',
          period: '2016 – 2019',
          location: 'Porto, Portugal',
          highlights: [
            'Construiu APIs REST de faturação SaaS para 240+ clientes B2B com zero indisponibilidade em picos fiscais.',
            'Elevou cobertura de testes automatizados de 28% para 86%, cortando regressões em produção em 72%.'
          ]
        }
      ],
      educations: [
        {
          id: 'ted-1',
          degree: 'Mestrado Integrado em Engenharia Informática e Computação',
          institution: 'FEUP — Universidade do Porto',
          period: '2011 – 2016',
          gpaOrHonors: 'Média 17/20 · Sistemas Distribuídos'
        }
      ],
      trainings: [
        'AWS Certified Solutions Architect – Professional',
        'Certified Kubernetes Administrator (CKA) – CNCF',
        'Distributed Systems Engineering – MIT Professional',
        'SOC2 Type II & Cloud Security Architecture'
      ],
      languages: [
        { language: 'Português', level: 'Língua Materna' },
        { language: 'Inglês', level: 'Fluente (C2 · Diário EUA/UK)' },
        { language: 'Espanhol', level: 'Intermédio (B2)' }
      ],
      references: [
        {
          id: 'tref-1',
          name: 'David Morales',
          institutionAndPosition: 'NovaScale Cloud Technologies\nVP of Engineering',
          contact: 'david.morales@novascale.io'
        }
      ],
      templateStyle: 'tech_modern',
      accentColor: '#0284c7'
    }
  },
  {
    id: 'ex-cv-coo',
    roleTitle: 'Diretor de Operações (COO) / Executivo',
    industry: 'Gestão & Operações',
    category: 'executive',
    experienceLevel: 'Executivo / C-Level',
    regionTag: 'Padrão Harvard · Sem Foto',
    tagline: 'Formato Ivy League orientado a EBITDA, P&L, M&A e reestruturação operacional com leitura ATS 100%.',
    highlightsSummary: 'Fórmula Google XYZ · P&L & M&A · Harvard Classic',
    cvData: {
      personalDetails: {
        name: 'ALEXANDRE MENDES',
        title: 'Chief Operating Officer (COO) | Head de Operações & Estratégia Global',
        location: 'São Paulo / Lisboa (Mobilidade Global)',
        phone: '+55 11 98765-4321',
        email: 'alexandre.mendes@executivoglobal.com',
        linkedin: 'linkedin.com/in/alexandre-mendes-coo',
        website: 'alexandermendes.com',
        showPhoto: false
      },
      summary:
        'Executivo sênior de operações com 12+ anos liderando transformações corporativas, escalabilidade internacional e governança integral de P&L acima de US$ 35M. Histórico comprovado em integrações M&A, expansão de margem EBITDA em 6,4 pp e redução auditada de despesas operacionais (OPEX) em 32%.',
      competencies: [
        {
          id: 'ec-1',
          category: 'Gestão Executiva & P&L',
          description: 'Planeamento estratégico, reestruturação de custos fixos, alocação de capital e governança de risco.'
        },
        {
          id: 'ec-2',
          category: 'M&A e Integração Pós-Fusão',
          description: 'Due diligence operacional, unificação de ERPs multi-país e captura de sinergias pós-aquisição.'
        },
        {
          id: 'ec-3',
          category: 'Transformação Digital & IA',
          description: 'Automação de processos, arquitetura de BI executivo, OKRs globais e entrega ágil em escala.'
        },
        {
          id: 'ec-4',
          category: 'Cultura & Liderança Global',
          description: 'Gestão de 140+ profissionais, desenvolvimento de C-levels e programas de retenção de talento.'
        }
      ],
      experiences: [
        {
          id: 'ee-1',
          company: 'OmniVanguard Holdings & Technologies',
          role: 'Chief Operating Officer (COO) & VP de Operações',
          period: '2021 – Presente',
          location: 'São Paulo & Operações Globais',
          highlights: [
            'Liderou 4 centros regionais e 140+ colaboradores, atingindo 48% de crescimento anual composto de receita (CAGR).',
            'Redesenhou cadeia logística e contratos globais gerando poupança auditada de US$ 8.4M em OPEX em 18 meses.',
            'Integrou duas empresas tecnológicas adquiridas unificando ERP com zero downtime e elevando o NPS de 54 para 81.',
            'Encurtou o lançamento de novos serviços enterprise de 9 meses para 11 semanas via governança em BI.'
          ]
        },
        {
          id: 'ee-2',
          company: 'Apex Global Strategic Partners',
          role: 'Diretor de Eficiência Operacional',
          period: '2017 – 2021',
          location: 'São Paulo / Lisboa',
          highlights: [
            'Conduziu 16 programas de transformação digital em bancos, logística e telecom com ROI médio de 320%.',
            'Criou centro de excelência em governança ISO com 100% de aprovação em auditorias externas anuais.',
            'Coordenou 35 consultores de mudança alcançando adoção superior a 95% em novos sistemas em 90 dias.'
          ]
        },
        {
          id: 'ee-3',
          company: 'Continental Business Advisory',
          role: 'Senior Management Consulting Manager',
          period: '2013 – 2017',
          location: 'São Paulo, Brasil',
          highlights: [
            'Entregou diagnósticos operacionais e reengenharia de processos para grupos cotados em bolsa.',
            'Elaborou revisões estratégicas e planos de eficiência apresentados a comités de auditoria.'
          ]
        }
      ],
      educations: [
        {
          id: 'eed-1',
          degree: 'Executive MBA — Liderança Global & Finanças Corporativas',
          institution: 'INSEAD / Fundação Getulio Vargas (FGV)',
          period: '2018 – 2020',
          gpaOrHonors: 'Distinção Académica'
        },
        {
          id: 'eed-2',
          degree: 'Licenciatura em Engenharia Industrial e Operações',
          institution: 'USP / Columbia University Exchange',
          period: '2008 – 2013'
        }
      ],
      trainings: [
        'Executive Certificate in AI Strategy — MIT Sloan',
        'Governança Corporativa & Conselhos — IBGC',
        'Lean Six Sigma Black Belt'
      ],
      languages: [
        { language: 'Português', level: 'Língua Materna' },
        { language: 'Inglês', level: 'Fluente (C2)' },
        { language: 'Espanhol', level: 'Profissional (C1)' }
      ],
      references: [
        {
          id: 'eref-1',
          name: 'Dr. Roberto Silveira',
          institutionAndPosition: 'OmniVanguard Holdings\nPresidente do Conselho',
          contact: 'robert.silveira@omnivanguard.com'
        }
      ],
      templateStyle: 'executive_harvard',
      accentColor: '#0f172a'
    }
  },
  {
    id: 'ex-cv-finance',
    roleTitle: 'VP Finanças Corporativas & M&A',
    industry: 'Finanças & Banca',
    category: 'finance',
    experienceLevel: 'Sénior / Direção',
    regionTag: 'EUA / Europa · ATS 100%',
    tagline: 'Estrutura compacta para Banca de Investimento, Private Equity e Controladoria com rigor IFRS.',
    highlightsSummary: '100% ATS · €140M M&A · Valuation DCF & IFRS',
    cvData: {
      personalDetails: {
        name: 'BEATRIZ FONSECA',
        title: 'VP de Finanças Corporativas & M&A | Estratégia de Capital & IFRS',
        location: 'Lisboa, Portugal · Mobilidade UE/UK',
        phone: '+351 912 345 678',
        email: 'beatriz.fonseca@finance-holding.com',
        linkedin: 'linkedin.com/in/beatriz-fonseca-exec',
        website: 'beatrizfonseca.io',
        showPhoto: false
      },
      summary:
        'Executiva financeira com 10+ anos em estruturação de capital, fusões e aquisições (M&A) e reporte segundo IFRS/US GAAP. Fechou €140M em transações internacionais com TIR de 24.6%, libertou €9.2M em capital de giro e reduziu o fecho mensal de 14 para 3 dias úteis através de automação analítica.',
      competencies: [
        {
          id: 'fc-1',
          category: 'M&A & Valuation',
          description: 'Modelagem DCF, LBO, múltiplos comparáveis, buy-side/sell-side due diligence e análise IRR/NPV.'
        },
        {
          id: 'fc-2',
          category: 'FP&A & Tesouraria',
          description: 'Orçamento multianual, gestão de liquidez, hedging cambial, refinanciamento de dívida e IR.'
        },
        {
          id: 'fc-3',
          category: 'IFRS, US GAAP & SOX',
          description: 'Consolidação multi-país, auditoria externa, controlos internos Sarbanes-Oxley e risco fiscal.'
        },
        {
          id: 'fc-4',
          category: 'BI & ERP Financeiro',
          description: 'Power BI, SQL, Python preditivo e implementação SAP S/4HANA em subsidiárias internacionais.'
        }
      ],
      experiences: [
        {
          id: 'fe-1',
          company: 'Aura Capital Global Partners',
          role: 'VP de Estratégia Financeira & M&A',
          period: '2021 – Presente',
          location: 'Lisboa & Londres',
          highlights: [
            'Geriu fundo estratégico de €85M atingindo taxa interna de rentabilidade (TIR) de 24.6% ao ano.',
            'Liderou o fecho financeiro de 3 aquisições europeias totalizando €140M em valor de empresa.',
            'Reduziu encargos anuais de juros em 22% com renegociação de passivos e hedging cambial ativo.'
          ]
        },
        {
          id: 'fe-2',
          company: 'Meridian Corporation International',
          role: 'Diretora Sénior de FP&A',
          period: '2017 – 2021',
          location: 'Lisboa / Madrid',
          highlights: [
            'Supervisionou orçamento consolidado de 5 subsidiárias (€210M em receitas combinadas).',
            'Automatizou o encerramento mensal com BI, encurtando o ciclo de 14 para 3 dias úteis.',
            'Libertou €9.2M em capital de giro em 24 meses via renegociação de prazos e gestão de caixa.'
          ]
        },
        {
          id: 'fe-3',
          company: 'Deloitte Corporate Finance Advisory',
          role: 'Manager de Auditoria & Transações',
          period: '2014 – 2017',
          location: 'Lisboa, Portugal',
          highlights: [
            'Auditou demonstrações financeiras consolidadas de grupos cotados no PSI-20 e liderou 11 due diligences.',
            'Redesenhou controlos internos SOX reduzindo divergências de reconciliação em 68% entre 6 subsidiárias.'
          ]
        }
      ],
      educations: [
        {
          id: 'fed-1',
          degree: 'Mestrado em Finanças e Mercados de Capitais',
          institution: 'Nova School of Business and Economics (Nova SBE)',
          period: '2012 – 2014',
          gpaOrHonors: 'Média 18/20 · Top 5%'
        },
        {
          id: 'fed-2',
          degree: 'Licenciatura em Economia e Gestão',
          institution: 'Católica Lisbon School of Business',
          period: '2009 – 2012'
        }
      ],
      trainings: [
        'CFA Level III Candidate',
        'Corporate Governance & Audit — INSEAD',
        'Financial Modeling & Valuation Analyst (FMVA)'
      ],
      languages: [
        { language: 'Português', level: 'Língua Materna' },
        { language: 'Inglês', level: 'Fluente (C2)' },
        { language: 'Espanhol', level: 'Profissional (C1)' }
      ],
      references: [
        {
          id: 'fref-1',
          name: 'Carlos Albuquerque',
          institutionAndPosition: 'Aura Capital Global Partners\nManaging Partner',
          contact: 'c.albuquerque@auracapital.eu'
        }
      ],
      templateStyle: 'ats_compact',
      accentColor: '#0f172a'
    }
  },
  {
    id: 'ex-cv-design',
    roleTitle: 'Lead Product Designer (UI/UX)',
    industry: 'Design, Produto & Criativo',
    category: 'creative',
    experienceLevel: 'Sénior (7+ anos)',
    regionTag: 'Criativo Split · Com Foto',
    tagline: 'Layout assimétrico em 2 colunas com fotografia executiva, Design System e métricas de conversão.',
    highlightsSummary: 'Com Foto · Design Systems · +34% Conversão',
    cvData: {
      personalDetails: {
        name: 'CAMILA RIBEIRO',
        title: 'Lead Product Designer | UX Strategy & Design Systems B2B SaaS',
        location: 'São Paulo / Remoto Global',
        phone: '+55 11 99123-7744',
        email: 'camila@studioribeiro.design',
        linkedin: 'linkedin.com/in/camila-ribeiro-ux',
        website: 'studioribeiro.design',
        photoUrl: portraitWomanImg,
        showPhoto: true
      },
      summary:
        'Lead Product Designer com 7+ anos desenhando produtos SaaS B2B utilizados por mais de 2 milhões de utilizadores ativos. Especialista em UX Research, Design Systems escaláveis (Figma + React) e otimização de funis de ativação que elevaram a conversão paga em 34% e reduziram o churn trimestral em 42%.',
      competencies: [
        {
          id: 'cc-1',
          category: 'Design Systems & UI',
          description: 'Figma, Design Tokens, componentes acessíveis WCAG AA, Storybook e handoff React/Tailwind.'
        },
        {
          id: 'cc-2',
          category: 'UX Research & Discovery',
          description: 'Entrevistas qualitativas, testes de usabilidade, arquitetura de informação e mapeamento de jornada.'
        },
        {
          id: 'cc-3',
          category: 'Product Growth & CRO',
          description: 'Onboarding self-serve, testes A/B, métricas de ativação (PLG), retenção e analytics no Amplitude.'
        },
        {
          id: 'cc-4',
          category: 'Liderança de Design',
          description: 'Design critiques, mentoring de designers plenos, priorização com PM/CTO e documentação clara.'
        }
      ],
      experiences: [
        {
          id: 'ce-1',
          company: 'PulseFlow SaaS',
          role: 'Lead Product Designer',
          period: '2021 – Presente',
          location: 'São Paulo (Remoto)',
          highlights: [
            'Redesenhou o fluxo de onboarding e checkout, elevando a conversão de contas pagas em 34% em 2 trimestres.',
            'Criou Design System multi-marca em Figma + React adotado por 5 squads, acelerando entregas em 42%.',
            'Conduziu 120+ entrevistas com clientes enterprise reduzindo o churn trimestral de 6,8% para 3,9%.'
          ]
        },
        {
          id: 'ce-2',
          company: 'VeloBank Fintech',
          role: 'Senior Product Designer',
          period: '2018 – 2021',
          location: 'São Paulo, Brasil',
          highlights: [
            'Liderou o redesign do app de investimentos para 850k clientes ativos, elevando nota na App Store de 3.9 para 4.8.',
            'Simplificou abertura de conta digital de 9 para 4 etapas, subindo a taxa de conclusão em 28%.'
          ]
        },
        {
          id: 'ce-3',
          company: 'Estúdio Nexo Digital',
          role: 'UI/UX Designer',
          period: '2016 – 2018',
          location: 'Curitiba, Brasil',
          highlights: [
            'Desenhou interfaces responsivas e protótipos interativos para 14 clientes de e-commerce e SaaS.',
            'Implementou rotinas de testes de usabilidade reduzindo tickets de suporte de UX em 39%.'
          ]
        }
      ],
      educations: [
        {
          id: 'ced-1',
          degree: 'Bacharelado em Design Digital',
          institution: 'ESPM São Paulo',
          period: '2013 – 2017',
          gpaOrHonors: 'Prémio Melhor Portfólio'
        },
        {
          id: 'ced-2',
          degree: 'Pós-Graduação em Psicologia Cognitiva & HCI',
          institution: 'PUC-SP',
          period: '2019 – 2020'
        }
      ],
      trainings: [
        'NN/g UX Management Certification',
        'Design Leadership & Systems — Memorisely',
        'Web Accessibility Specialist (WCAG 2.2 AA)',
        'Product Analytics & Experimentation — Amplitude'
      ],
      languages: [
        { language: 'Português', level: 'Língua Materna' },
        { language: 'Inglês', level: 'Avançado (C1)' },
        { language: 'Espanhol', level: 'Intermédio (B1)' }
      ],
      references: [
        {
          id: 'cref-1',
          name: 'Sofia Nogueira',
          institutionAndPosition: 'PulseFlow SaaS\nVP of Product',
          contact: 'sofia.nogueira@pulseflow.io'
        }
      ],
      templateStyle: 'creative_split',
      accentColor: '#7c3aed'
    }
  },
  {
    id: 'ex-cv-europass',
    roleTitle: 'Gestora de Projetos Europeus / Saúde & UE',
    industry: 'Europa & Multinacionais',
    category: 'health',
    experienceLevel: 'Pleno / Sénior (6+ anos)',
    regionTag: 'Europass UE · Com Foto',
    tagline: 'Modelo europeu completo com foto formal, bloco de idiomas CEFR e execução Horizon Europe.',
    highlightsSummary: 'Formato Europeu · €4.5M Geridos · Idiomas CEFR',
    cvData: {
      personalDetails: {
        name: 'INÊS CARVALHO',
        title: 'Gestora de Projetos Europeus & Inovação Clínica | Horizon Europe',
        location: 'Coimbra, Portugal (Mobilidade UE)',
        phone: '+351 968 221 094',
        email: 'ines.carvalho@eu-projects.pt',
        linkedin: 'linkedin.com/in/ines-carvalho-eu',
        website: 'inescarvalho.eu',
        photoUrl: portraitWomanImg,
        showPhoto: true
      },
      summary:
        'Gestora de projetos europeus com 6+ anos coordenando consórcios internacionais financiados pelo Horizon Europe e programas de saúde pública. Geriu subvenções superiores a €4.5M em 7 países com 100% de conformidade em quatro auditorias consecutivas da Comissão Europeia.',
      competencies: [
        {
          id: 'euc-1',
          category: 'Financiamento Europeu',
          description: 'Horizon Europe, Erasmus+, EU4Health, redação técnica de propostas e orçamento de subvenções.'
        },
        {
          id: 'euc-2',
          category: 'Coordenação Multipaís',
          description: 'Alinhamento de 12+ parceiros académicos e hospitalares, cronogramas, KPIs e gestão de riscos.'
        },
        {
          id: 'euc-3',
          category: 'Auditoria & Compliance UE',
          description: 'Relatórios técnicos/financeiros, elegibilidade de despesas, RGPD/GDPR e ética clínica.'
        },
        {
          id: 'euc-4',
          category: 'Ferramentas de Gestão',
          description: 'MS Project, Jira, Funding & Tenders Portal, Power BI e comunicação institucional bilingue.'
        }
      ],
      experiences: [
        {
          id: 'eue-1',
          company: 'Centro Europeu de Inovação em Saúde',
          role: 'Coordenadora Sénior de Projetos Europeus',
          period: '2020 – Presente',
          location: 'Coimbra / Bruxelas',
          highlights: [
            'Coordenou consórcio de 12 instituições europeias num programa de €4.5M com 100% de execução aprovada.',
            'Redigiu propostas vencedoras com taxa de aprovação de 62%, captando €2.8M em fundos não reembolsáveis.',
            'Assegurando zero inconformidades em 4 auditorias financeiras consecutivas da Comissão Europeia.'
          ]
        },
        {
          id: 'eue-2',
          company: 'Fundação Ciência & Saúde Ibérica',
          role: 'Gestora de Projetos de I&D',
          period: '2018 – 2020',
          location: 'Porto, Portugal',
          highlights: [
            'Acompanhou portfólio de 9 projetos clínicos e bolsas FCT totalizando €1.9M em financiamento.',
            'Automatizou o reporte trimestral de marcos reduzindo atrasos administrativos em 51%.'
          ]
        },
        {
          id: 'eue-3',
          company: 'Observatório Europeu de Políticas Públicas',
          role: 'Analista Júnior de Programas UE',
          period: '2016 – 2018',
          location: 'Lisboa, Portugal',
          highlights: [
            'Apoiou auditorias documentais e preparação de 14 dossiers Erasmus+ e fundos estruturais.'
          ]
        }
      ],
      educations: [
        {
          id: 'eued-1',
          degree: 'Mestrado em Gestão de Serviços de Saúde',
          institution: 'Universidade de Coimbra',
          period: '2016 – 2018',
          gpaOrHonors: 'Média 17/20'
        },
        {
          id: 'eued-2',
          degree: 'Licenciatura em Administração Pública',
          institution: 'Universidade de Lisboa',
          period: '2013 – 2016'
        }
      ],
      trainings: [
        'PMP — Project Management Professional (PMI)',
        'Horizon Europe Financial & Grant Management',
        'GDPR & Clinical Data Governance',
        'Avaliação de Impacto em Saúde Pública — ENSP'
      ],
      languages: [
        { language: 'Português', level: 'C2 (Nativo)' },
        { language: 'Inglês', level: 'C1 (Proficiente)' },
        { language: 'Francês', level: 'B2 (Independente)' }
      ],
      references: [
        {
          id: 'euref-1',
          name: 'Prof.ª Helena Moura',
          institutionAndPosition: 'Centro Europeu de Inovação em Saúde\nDiretora Científica',
          contact: 'h.moura@ceis-eu.org'
        }
      ],
      templateStyle: 'european_europass',
      accentColor: '#1d4ed8'
    }
  },
  {
    id: 'ex-cv-academic',
    roleTitle: 'Investigador Científico & Docente (PhD)',
    industry: 'Académico & I&D',
    category: 'academic',
    experienceLevel: 'Doutoramento / Pós-Doc',
    regionTag: 'CiênciaVitae / Lattes · Sem Foto',
    tagline: 'Estrutura formal dedicada a docência, publicações indexadas Q1, bolsas e investigação científica.',
    highlightsSummary: '14 Artigos Q1 · €1.2M em Bolsas · Rigor Académico',
    cvData: {
      personalDetails: {
        name: 'DR. TIAGO ALMEIDA',
        title: 'Investigador Principal (PhD) | Ciência de Dados & Energia Sustentável',
        location: 'Aveiro, Portugal',
        phone: '+351 914 556 320',
        email: 'tiago.almeida@research-institute.pt',
        linkedin: 'orcid.org/0000-0002-1825-0097',
        website: 'scholar.google.com/citations?user=tiago',
        showPhoto: false
      },
      summary:
        'Doutor em Sistemas Sustentáveis de Energia e Investigador com 14 publicações em revistas indexadas (Q1 Scopus / Web of Science, h-index 11) e €1.2M captados em bolsas competitivas FCT e Horizon Europe. Experiência em docência universitária e orientação de 9 dissertações de mestrado.',
      competencies: [
        {
          id: 'ac-1',
          category: 'Investigação & Publicação',
          description: 'Modelação numérica, machine learning científico, escrita de propostas FCT/ERC e revisão por pares.'
        },
        {
          id: 'ac-2',
          category: 'Docência & Orientação',
          description: 'Unidades curriculares de Termodinâmica, Energia e Ciência de Dados; orientação de teses.'
        },
        {
          id: 'ac-3',
          category: 'Análise Computacional',
          description: 'Python, MATLAB, Julia, TensorFlow, simulações CFD e pipelines de dados experimentais.'
        },
        {
          id: 'ac-4',
          category: 'Captação de Financiamento',
          description: 'Consórcios europeus, bolsas competitivas nacionais, gestão laboratorial e patentes.'
        }
      ],
      experiences: [
        {
          id: 'ae-1',
          company: 'Instituto de Investigação em Energia (CICECO)',
          role: 'Investigador Auxiliar & Professor Convidado',
          period: '2020 – Presente',
          location: 'Aveiro, Portugal',
          highlights: [
            'Publicou 9 artigos como primeiro autor em periódicos Q1 (Fator de Impacto médio 6.4).',
            'Liderou candidatura vencedora de financiamento competitivo FCT no valor de €480.000.',
            'Orientou 9 dissertações de mestrado e 2 teses de doutoramento com aprovação máxima.'
          ]
        },
        {
          id: 'ae-2',
          company: 'TU Delft — Faculty of Applied Sciences',
          role: 'Visiting Postdoctoral Researcher',
          period: '2018 – 2020',
          location: 'Delft, Países Baixos',
          highlights: [
            'Desenvolveu modelos preditivos para armazenamento energético reduzindo erro de previsão em 29%.',
            'Co-autor de 5 publicações internacionais apresentadas em conferências IEEE e Elsevier.'
          ]
        },
        {
          id: 'ae-3',
          company: 'Laboratório de Energia & Simulação — FEUP',
          role: 'Assistente de Investigação',
          period: '2013 – 2015',
          location: 'Porto, Portugal',
          highlights: [
            'Executou campanhas experimentais e validação CFD de sistemas fotovoltaicos híbridos.'
          ]
        }
      ],
      educations: [
        {
          id: 'aed-1',
          degree: 'Doutoramento (PhD) em Sistemas Sustentáveis de Energia',
          institution: 'Universidade de Aveiro',
          period: '2015 – 2019',
          gpaOrHonors: 'Distinção e Louvor'
        },
        {
          id: 'aed-2',
          degree: 'Mestrado em Engenharia Física',
          institution: 'Universidade do Porto (FCUP)',
          period: '2010 – 2015',
          gpaOrHonors: 'Média 18/20'
        }
      ],
      trainings: [
        'Prémio Jovem Investigador 2023',
        'Revisor Científico IEEE & Elsevier',
        'Certificate in University Teaching & Pedagogy',
        'Open Science & FAIR Data Management — Horizon Europe'
      ],
      languages: [
        { language: 'Português', level: 'Língua Materna' },
        { language: 'Inglês', level: 'C2 (Escrita Científica)' },
        { language: 'Neerlandês', level: 'A2 (Básico)' }
      ],
      references: [
        {
          id: 'aref-1',
          name: 'Prof. Doutor António Neves',
          institutionAndPosition: 'Universidade de Aveiro\nProfessor Catedrático',
          contact: 'a.neves@ua.pt'
        }
      ],
      templateStyle: 'academic_lattes',
      accentColor: '#334155'
    }
  }
];

export const COVER_LETTER_EXAMPLES: CoverLetterExampleShowcaseItem[] = [
  {
    id: 'ex-cl-tech',
    title: 'Engenheiro de Software Sénior / Tech Lead',
    industry: 'Tecnologia & SaaS',
    category: 'tech',
    situationTag: 'Com experiência + Métricas de Sistema',
    tagline: 'Mostra impacto mensurável em latência, SLA e redução de custos cloud logo no 2.º parágrafo.',
    templateLayout: 'tech_clean',
    associatedCvTemplate: 'tech_modern',
    accentColor: '#0284c7',
    candidateName: 'RAFAEL OLIVEIRA',
    candidateTitle: 'Staff Software Engineer · Sistemas Distribuídos',
    location: 'Porto, Portugal',
    email: 'rafael.oliveira@cloudstack.dev',
    phone: '+351 934 112 890',
    letterBody: `Para: Engineering Manager & CTO
Assunto: Candidatura para Staff Software Engineer — Arquitetura Core

Exma. Equipa de Engenharia,

Acompanho o crescimento técnico da vossa plataforma e apresento a minha candidatura para a função de Staff Software Engineer. Com 8 anos de experiência na construção de sistemas distribuídos em Go, TypeScript e Kubernetes, o meu foco consiste em transformar gargalos de escala em infraestruturas previsíveis e de baixo custo.

Na minha posição atual, liderei a reescrita do pipeline principal de eventos, aumentando o débito para 45.000 pedidos/segundo e reduzindo a latência p99 para 54ms. Paralelamente, otimizei clusters em AWS EKS gerando uma poupança recorrente de 38% ao ano com 99.99% de disponibilidade.

Ficaria muito satisfeito em conversar sobre como esta experiência pode apoiar o vosso roadmap de escala para os próximos trimestres.

Com os melhores cumprimentos,

Rafael Oliveira`
  },
  {
    id: 'ex-cl-exec',
    title: 'Diretor de Operações / Liderança Executiva',
    industry: 'Direção & C-Level',
    category: 'executive',
    situationTag: 'Cargo Executivo · P&L & EBITDA',
    tagline: 'Tom institucional de alto nível com foco imediato em margem, governança e escalabilidade.',
    templateLayout: 'classic_bar',
    associatedCvTemplate: 'executive_harvard',
    accentColor: '#0f172a',
    candidateName: 'ALEXANDRE MENDES',
    candidateTitle: 'Chief Operating Officer (COO)',
    location: 'São Paulo, Brasil',
    email: 'alexandre.mendes@executivoglobal.com',
    phone: '+55 11 98765-4321',
    letterBody: `Para: Conselho de Administração & Comité Executivo
Assunto: Candidatura — Direção Geral de Operações (COO)

Exmos. Senhores Conselheiros,

Apresento a minha candidatura à liderança executiva de operações, trazendo mais de doze anos de atuação na condução de reestruturações operacionais, fusões e aquisições e gestão integral de P&L em organizações multinacionais.

Recentemente, estive à frente de quatro unidades regionais com 140 profissionais, período em que redesenhámos a cadeia de valor gerando US$ 8.4M em eficiência auditada e crescimento composto de 48% na receita anual.

Coloco-me à disposição do Comité para detalhar de que forma posso acelerar os indicadores estratégicos de rentabilidade e governança da empresa.

Atenciosamente,

Alexandre Mendes`
  },
  {
    id: 'ex-cl-product',
    title: 'Gestor de Produto (Product Manager)',
    industry: 'Produto Digital & Startups',
    category: 'product',
    situationTag: 'Foco em Conversão & Discovery',
    tagline: 'Conecta pesquisa com clientes, priorização de roadmap e impacto direto em receita (ARR).',
    templateLayout: 'modern_header',
    associatedCvTemplate: 'european_modern',
    accentColor: '#1d4ed8',
    candidateName: 'MARIANA TAVARES',
    candidateTitle: 'Senior Product Manager · B2B SaaS',
    location: 'Lisboa / Remoto',
    email: 'mariana.tavares@productmail.com',
    phone: '+351 918 773 210',
    letterBody: `Para: Head of Product
Assunto: Candidatura para Senior Product Manager (Growth & Ativação)

Olá Equipa de Produto,

Escrevo para me candidatar à posição de Senior Product Manager. Nos últimos seis anos conduzi equipas multifuncionais em produtos SaaS B2B desde a descoberta contínua até ao lançamento de funcionalidades que elevaram o ARR em mais de €3.2M.

No meu ciclo recente, identifiquei o principal ponto de abandono no fluxo de ativação através de 40 entrevistas qualitativas e testes A/B, aumentando a retenção aos 90 dias de 61% para 84%.

Terei todo o gosto em apresentar os estudos de caso de produto numa entrevista inicial.

Cumprimentos,

Mariana Tavares`
  },
  {
    id: 'ex-cl-finance',
    title: 'Analista / Diretor Financeiro (M&A)',
    industry: 'Banca & Finanças',
    category: 'finance',
    situationTag: 'Padrão Harvard · Rigor Analítico',
    tagline: 'Direto ao ponto, formal e sem adjetivos vazios — ideal para bancos e fundos.',
    templateLayout: 'harvard_formal',
    associatedCvTemplate: 'ats_compact',
    accentColor: '#1e293b',
    candidateName: 'BEATRIZ FONSECA',
    candidateTitle: 'VP Finanças Corporativas & M&A',
    location: 'Lisboa, Portugal',
    email: 'beatriz.fonseca@finance-holding.com',
    phone: '+351 912 345 678',
    letterBody: `Exmo. Comité de Recrutamento,

Submeto a minha candidatura à posição de Direção Financeira & Estratégia de Capital. Ao longo de dez anos na estruturação financeira corporativa, conduzi operações de M&A acima de €120M e processos de emissão de dívida institucional em conformidade com as normas IFRS e US GAAP.

No último exercício, liderei a renegociação de passivos no montante de €60M, alcançando uma redução de 140 pontos base no custo financeiro anual e assegurando aprovação unânime em auditoria externa.

Agradeço a atenção e permaneço disponível para entrevista em data conveniente.

Atenciosamente,

Beatriz Fonseca`
  },
  {
    id: 'ex-cl-entry',
    title: 'Primeiro Emprego / Estágio Profissional',
    industry: 'Recém-Licenciados',
    category: 'entry',
    situationTag: 'Sem experiência prévia formal',
    tagline: 'Transforma projetos académicos, mérito e proatividade numa candidatura persuasiva.',
    templateLayout: 'europass_blue',
    associatedCvTemplate: 'european_europass',
    accentColor: '#1d4ed8',
    candidateName: 'DIOGO FERREIRA',
    candidateTitle: 'Recém-Licenciado em Gestão & Análise de Dados',
    location: 'Braga, Portugal',
    email: 'diogo.ferreira@alumni.pt',
    phone: '+351 925 334 118',
    letterBody: `Exmos. Senhores Responsáveis pelo Programa de Talentos,

Com a recente conclusão da licenciatura em Gestão com média final de 17 valores, apresento a minha candidatura para o programa de Estágio Corporativo na área de Análise de Negócio.

Durante o percurso académico, coordenei a associação de estudantes de finanças (120 membros) e desenvolvi um projeto aplicado em Power BI e Python que otimizou o controlo de stock de uma PME local, reduzindo desperdícios em 19% durante seis meses.

Procuro integrar uma equipa exigente onde possa aplicar a minha capacidade analítica e contribuir com dedicação desde o primeiro dia.

Com os melhores cumprimentos,

Diogo Ferreira`
  },
  {
    id: 'ex-cl-transition',
    title: 'Transição de Carreira (Ex: Operações para UX/Produto)',
    industry: 'Mudança de Área',
    category: 'transition',
    situationTag: 'Competências transferíveis',
    tagline: 'Explica claramente o porquê da transição e prova competência prática com entregas reais.',
    templateLayout: 'split_accent',
    associatedCvTemplate: 'creative_split',
    accentColor: '#7c3aed',
    candidateName: 'CAMILA RIBEIRO',
    candidateTitle: 'Product Designer · Ex-Consultora de Processos',
    location: 'São Paulo, Brasil',
    email: 'camila@studioribeiro.design',
    phone: '+55 11 99123-7744',
    letterBody: `Para: Diretoria de Design & Produto
Assunto: Candidatura — Product Designer (Experiência Prévia em Processos & UX)

Olá Equipa,

Após quatro anos a mapear jornadas de clientes e otimizar processos operacionais no setor financeiro, direcionei a minha carreira para Product Design — unindo visão estratégica de negócio à prática em UI/UX no Figma.

Nos últimos 12 meses concluí três projetos reais end-to-end para fintechs, realizando entrevistas com utilizadores, arquitetura de informação e protótipos validados que reduziram o tempo médio de preenchimento de propostas em 42%.

Acredito que a minha base analítica combinada com sensibilidade visual agrega uma perspetiva valiosa para a vossa equipa de produto.

Atenciosamente,

Camila Ribeiro`
  }
];
