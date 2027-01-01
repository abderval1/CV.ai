import type { SiteLanguageCode } from '../i18n/siteTranslations';
import type { AppTab } from '../components/Header';
import { SEO_HUB_PAGES } from '../data/seoHubPages';

export interface SeoRouteMeta {
  title: string;
  description: string;
  keywords: string;
  breadcrumb: string;
}

export interface SeoJobPostingItem {
  id: string;
  title: string;
  company?: string | null;
  workplace?: string | null;
  locations?: string[] | null;
  employmentType?: string | null;
  postedAt?: string | null;
  skills?: string[] | null;
  category?: string | null;
  salary?:
    | string
    | number
    | { min?: number | null; max?: number | null; currency?: string | null; period?: string | null }
    | null;
  descriptionSnippet?: string | null;
}

export interface SeoRouteConfig {
  tab: AppTab;
  path: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  indexable: boolean;
}

export const SEO_ROUTE_CONFIGS: SeoRouteConfig[] = [
  { tab: 'home', path: '/', priority: '1.0', changefreq: 'weekly', indexable: true },
  { tab: 'models-cv', path: '/modelos-cv', priority: '0.9', changefreq: 'weekly', indexable: true },
  { tab: 'examples-cv', path: '/exemplos-cv', priority: '0.9', changefreq: 'weekly', indexable: true },
  { tab: 'models-cover', path: '/modelos-carta', priority: '0.85', changefreq: 'weekly', indexable: true },
  { tab: 'examples-cover', path: '/exemplos-carta', priority: '0.85', changefreq: 'weekly', indexable: true },
  { tab: 'editor', path: '/editor', priority: '0.9', changefreq: 'weekly', indexable: true },
  { tab: 'raw', path: '/importar-curriculo', priority: '0.8', changefreq: 'monthly', indexable: true },
  { tab: 'ats', path: '/radar-ats', priority: '0.9', changefreq: 'weekly', indexable: true },
  { tab: 'jobs', path: '/vagas', priority: '0.95', changefreq: 'daily', indexable: true },
  { tab: 'ai', path: '/otimizador-ia', priority: '0.85', changefreq: 'weekly', indexable: true },
  { tab: 'cover', path: '/carta-apresentacao', priority: '0.85', changefreq: 'weekly', indexable: true },
  { tab: 'interview', path: '/simulador-entrevista', priority: '0.8', changefreq: 'weekly', indexable: true },
  { tab: 'linkedin', path: '/otimizador-linkedin', priority: '0.85', changefreq: 'weekly', indexable: true },
  { tab: 'profile', path: '/conta', priority: '0.2', changefreq: 'monthly', indexable: false }
];

export const OG_LOCALE_MAP: Record<SiteLanguageCode, string> = {
  pt: 'pt_PT',
  en: 'en_US',
  es: 'es_ES',
  fr: 'fr_FR',
  de: 'de_DE',
  it: 'it_IT',
  zh: 'zh_CN'
};

export const ALL_SITE_LANGS: SiteLanguageCode[] = ['pt', 'en', 'es', 'fr', 'de', 'it', 'zh'];

export const SEO_LOCALIZED_DATA: Record<
  SiteLanguageCode,
  {
    brand: string;
    appCategory: string;
    featureList: string[];
    routes: Record<AppTab, SeoRouteMeta>;
  }
> = {
  pt: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'Modelos de Currículo A4 Executivos, Harvard e Europass compatíveis com ATS',
      'Radar ATS em tempo real com pontuação contra Workday, Greenhouse, Taleo e Gupy',
      'Vagas remotas e globais com pontuação de compatibilidade + Tracker de Candidaturas',
      'Otimização com IA na fórmula Google XYZ e tradução integral em 6 idiomas',
      'Exportação nativa editável em Word (.docx) e PDF de alta resolução',
      'Gerador de Carta de Apresentação Executiva e Simulador de Entrevista STAR'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — Criar CV Online, Fazer Currículo & Vagas',
        description:
          'Crie o seu CV profissional, encontre vagas de emprego remotas e presenciais compatíveis com o seu perfil e exporte em Word (.docx) e PDF.',
        keywords:
          'criar cv, criar curriculo, fazer curriculo online, vagas de emprego, vagas remotas, ofertas de emprego, curriculo ats, modelo harvard cv, europass word docx, radar ats',
        breadcrumb: 'Início'
      },
      'models-cv': {
        title: 'Modelos de CV & Currículo ATS Harvard A4 — ResumeSpec',
        description:
          'Explore 40+ modelos de CV e currículo A4 aprovados em filtros ATS Workday, Greenhouse e Taleo. Formatos Harvard, Moderno e Europass em Word e PDF.',
        keywords:
          'modelos de cv, modelos de curriculo, modelo harvard cv, modelo europass word, template curriculo ats, curriculo executivo a4',
        breadcrumb: 'Modelos de Currículo'
      },
      'examples-cv': {
        title: 'Exemplos Reais de Currículo Executivo — ResumeSpec',
        description:
          'Veja exemplos reais de currículos aprovados para Direção, Tecnologia, Finanças, Saúde e Academia com métricas quantificáveis e estrutura Google XYZ.',
        keywords:
          'exemplos de curriculo pronto, exemplo curriculo diretor, exemplo curriculo ti, curriculo com metricas xyz',
        breadcrumb: 'Exemplos de Currículo'
      },
      'models-cover': {
        title: 'Modelos de Carta de Apresentação A4 — ResumeSpec',
        description:
          'Modelos de carta de apresentação executiva e corporativa prontos a personalizar, traduzir em 5 idiomas e exportar em Word (.docx) e PDF.',
        keywords:
          'modelo carta de apresentacao, cover letter executiva, carta de motivacao word, carta candidatura profissional',
        breadcrumb: 'Modelos de Carta'
      },
      'examples-cover': {
        title: 'Exemplos de Carta de Apresentação — ResumeSpec',
        description:
          'Inspire-se com exemplos prontos de carta de apresentação para tecnologia, finanças, liderança, mudança de área e primeiro emprego.',
        keywords:
          'exemplos carta de apresentacao, carta motivacao pronta, carta apresentacao emprego',
        breadcrumb: 'Exemplos de Carta'
      },
      editor: {
        title: 'Criar CV & Editor de Currículo A4 Online — ResumeSpec',
        description:
          'Crie e edite o seu CV em folha A4 em tempo real com ajuste de densidade, tradução em 5 idiomas e download direto em Word (.docx) e PDF.',
        keywords:
          'criar cv online, editor de curriculo online, fazer curriculo a4, exportar curriculo word docx, editar cv ats',
        breadcrumb: 'Editor de Currículo'
      },
      raw: {
        title: 'Importar LinkedIn ou Texto para CV — ResumeSpec',
        description:
          'Transforme automaticamente o seu perfil do LinkedIn, PDF antigo ou texto livre num currículo executivo estruturado e compatível com sistemas ATS.',
        keywords:
          'importar linkedin para curriculo, converter pdf em curriculo editavel, gerador cv com ia',
        breadcrumb: 'Importar Dados'
      },
      ats: {
        title: 'Radar ATS & Compatibilidade de Vaga — ResumeSpec',
        description:
          'Analise o seu currículo contra a descrição da vaga, descubra palavras-chave em falta e aumente a taxa de aprovação em filtros ATS como Workday e Taleo.',
        keywords:
          'radar ats, testar curriculo ats, compatibilidade vaga curriculo, analisador ats online',
        breadcrumb: 'Radar ATS'
      },
      jobs: {
        title: 'Vagas de Emprego, Trabalho Remoto & Oportunidades — ResumeSpec',
        description:
          'Pesquise vagas de emprego hoje, trabalho remoto, híbrido e presencial em Portugal, Brasil, Angola, Europa e mundo. Filtre por área e candidate-se com CV ATS.',
        keywords:
          'vagas de emprego, vagas de emprego hoje, ofertas de emprego, trabalho remoto, vagas remotas, oportunidades de emprego, vagas portugal, vagas brasil, vagas angola, emprego online, vagas compativeis curriculo',
        breadcrumb: 'Vagas de Emprego'
      },
      ai: {
        title: 'Otimizador IA Google XYZ para CV — ResumeSpec',
        description:
          'Reescreva responsabilidades em conquistas mensuráveis usando verbos de ação executivos e a fórmula Google XYZ com inteligência artificial.',
        keywords:
          'otimizador curriculo ia, formula google xyz curriculo, melhorar conquistas cv',
        breadcrumb: 'Otimizador IA'
      },
      cover: {
        title: 'Gerador de Carta de Apresentação IA — ResumeSpec',
        description:
          'Gere cartas de apresentação personalizadas para qualquer vaga em segundos, traduza em 5 idiomas e exporte em Word (.docx) e PDF.',
        keywords:
          'gerador carta de apresentacao ia, carta motivacao personalizada, exportar carta word',
        breadcrumb: 'Carta de Apresentação'
      },
      interview: {
        title: 'Simulador de Entrevista STAR com IA — ResumeSpec',
        description:
          'Treine perguntas comportamentais e executivas baseadas no seu currículo e receba feedback estruturado no método STAR.',
        keywords:
          'simulador entrevista ia, metodo star entrevista, preparacao entrevista executiva',
        breadcrumb: 'Simulador de Entrevista'
      },
      linkedin: {
        title: 'Otimizador Completo de LinkedIn — ResumeSpec',
        description:
          'Integre o seu LinkedIn, transforme o seu currículo em todas as secções do perfil e melhore cada secção com IA.',
        keywords:
          'otimizador linkedin ia, melhorar linkedin com curriculo, perfil linkedin executivo',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Agente de Candidaturas Internacionais — ResumeSpec',
        description:
          'Analise vagas internacionais, gere respostas verificadas ancoradas no seu CV e mapeie formulários com aprovação humana obrigatória.',
        keywords:
          'careerpilot ai, agente candidaturas emprego, mapeador formularios ats, candidaturas internacionais',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'Minha Conta & Preferências — ResumeSpec',
        description:
          'Gerencie os seus currículos guardados, assinatura, faturas e preferências de notificação na sua conta ResumeSpec.',
        keywords: 'minha conta curriculo estrategico, gerir assinatura',
        breadcrumb: 'Minha Conta'
      }
    }
  },
  en: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'Executive, Harvard & Europass A4 Resume Templates built for ATS parsers',
      'Real-time ATS Radar scoring against Workday, Greenhouse & Taleo',
      'Job Application Tracker with Board & List views, follow-up reminders & CSV export',
      'AI bullet rewriting with Google XYZ formula and 5-language translation',
      'Native editable Word (.docx) and high-resolution PDF exports',
      'AI Cover Letter Builder and STAR Behavioral Interview Simulator'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — AI Resume Builder, ATS Checker & Job Tracker',
        description:
          'Build an ATS-verified resume in minutes, match live remote and global jobs, track every application in Kanban/List view, and export Word (.docx) & PDF.',
        keywords:
          'ai resume builder, create resume online, ats resume checker, job application tracker, remote jobs, resume.io alternative, harvard resume template, europass docx, editable word resume',
        breadcrumb: 'Home'
      },
      'models-cv': {
        title: 'ATS Resume Templates & Harvard Resume Builder — ResumeSpec',
        description:
          'Browse 40+ ATS-verified executive A4 resume templates built for Workday, Greenhouse, and Taleo. Harvard, Modern, and Europass layouts in Word & PDF.',
        keywords:
          'resume templates, ats resume templates, harvard resume template, europass resume template, executive resume layout, create resume template',
        breadcrumb: 'Resume Templates'
      },
      'examples-cv': {
        title: 'Executive Resume Examples by Sector — ResumeSpec',
        description:
          'Inspect real-world executive resume examples across Tech, C-Suite, Finance, Healthcare, and Academia formatted with quantifiable Google XYZ metrics.',
        keywords:
          'executive resume examples, c-level resume sample, tech director resume example, finance resume sample',
        breadcrumb: 'Resume Examples'
      },
      'models-cover': {
        title: 'Executive Cover Letter Templates — ResumeSpec',
        description:
          'Clean A4 executive and ATS cover letter templates ready to tailor, translate into 5 languages, and export as Word (.docx) or PDF.',
        keywords:
          'executive cover letter template, ats cover letter format, professional cover letter docx',
        breadcrumb: 'Cover Letter Templates'
      },
      'examples-cover': {
        title: 'Professional Cover Letter Examples — ResumeSpec',
        description:
          'Explore proven cover letter samples for technology, finance, executive leadership, career transition, and entry-level roles.',
        keywords:
          'cover letter examples, executive cover letter sample, career change cover letter',
        breadcrumb: 'Cover Letter Examples'
      },
      editor: {
        title: 'Create Resume & Live A4 Resume Builder Online — ResumeSpec',
        description:
          'Create and edit your A4 resume with live page preview, typography spacing controls, 5-language AI translation, and instant Word (.docx) and PDF export.',
        keywords:
          'create resume online, online resume editor, live a4 resume builder, export resume to word docx',
        breadcrumb: 'Resume Editor'
      },
      raw: {
        title: 'Import LinkedIn or PDF to Resume — ResumeSpec',
        description:
          'Convert LinkedIn profiles, legacy PDFs, or raw career notes into a structured, ATS-compliant executive resume in seconds.',
        keywords:
          'linkedin to resume converter, pdf to editable resume, ai resume parser',
        breadcrumb: 'Import Resume'
      },
      ats: {
        title: 'ATS Radar & Job Match Checker — ResumeSpec',
        description:
          'Scan your resume against any job description, uncover missing keywords, and boost your ATS match score for Workday, Greenhouse, and Taleo.',
        keywords:
          'ats resume checker, job match score, ats keyword analyzer, workday ats test',
        breadcrumb: 'ATS Radar'
      },
      jobs: {
        title: 'Remote Jobs, Global Openings & Job Application Tracker — ResumeSpec',
        description:
          'Search live remote, hybrid, and global roles matched to your resume, tailor with AI, and track every stage and follow-up in one job application tracker.',
        keywords:
          'job application tracker, remote jobs, job openings, job search, track job applications, matched jobs for resume, executive jobs, global remote careers',
        breadcrumb: 'Jobs & Tracker'
      },
      ai: {
        title: 'Google XYZ AI Resume Optimizer — ResumeSpec',
        description:
          'Transform passive job duties into high-impact achievements using executive action verbs and the Google XYZ formula.',
        keywords:
          'ai resume optimizer, google xyz formula bullets, executive resume writer',
        breadcrumb: 'AI Optimizer'
      },
      cover: {
        title: 'AI Executive Cover Letter Builder — ResumeSpec',
        description:
          'Generate tailored executive cover letters matched to any job posting, translate across 5 languages, and export in Word (.docx) or PDF.',
        keywords:
          'ai cover letter generator, executive motivation letter, cover letter word export',
        breadcrumb: 'Cover Letter'
      },
      interview: {
        title: 'AI STAR Interview Simulator — ResumeSpec',
        description:
          'Practice behavioral and leadership interview questions tailored to your resume with structured STAR method feedback.',
        keywords:
          'ai interview simulator, star method practice, executive interview prep',
        breadcrumb: 'Interview Simulator'
      },
      linkedin: {
        title: 'Complete LinkedIn Optimizer — ResumeSpec',
        description:
          'Connect LinkedIn, transform your resume into every profile section, and refine each section individually with AI.',
        keywords:
          'ai linkedin optimizer, resume to linkedin, executive linkedin profile',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Job Application Agent — ResumeSpec',
        description:
          'Analyze international roles, draft verified answers anchored to your CV, and map portal forms with mandatory human approval.',
        keywords:
          'careerpilot ai, job application agent, ats form mapper, international job applications',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'My Account & Settings — ResumeSpec',
        description:
          'Manage saved resumes, subscription billing, and notification preferences in your ResumeSpec account.',
        keywords: 'account settings, saved resumes',
        breadcrumb: 'My Account'
      }
    }
  },
  es: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'Plantillas de Currículum A4 Ejecutivas, Harvard y Europass compatibles con ATS',
      'Radar ATS en tiempo real frente a Workday, Greenhouse y Taleo',
      'Empleos remotos globales y Tracker de Postulaciones (Kanban y CSV)',
      'Optimización IA con fórmula Google XYZ y traducción en 6 idiomas',
      'Exportación nativa editable a Word (.docx) y PDF de alta resolución',
      'Generador de Carta de Presentación y Simulador de Entrevista STAR'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — Crear Currículum Online, ATS & Ofertas de Empleo',
        description:
          'Crea tu currículum adaptado en 1 clic, explora vacantes remotas y globales compatibles con tu perfil y descarga en Word (.docx) y PDF.',
        keywords:
          'crear curriculum, hacer curriculum online, ofertas de empleo, vacantes remotas, buscar trabajo, curriculum ats, plantilla harvard curriculum, europass word docx',
        breadcrumb: 'Inicio'
      },
      'models-cv': {
        title: 'Plantillas de Currículum ATS & Harvard — ResumeSpec',
        description:
          'Explora plantillas de currículum A4 aprobadas en filtros ATS Workday y Taleo. Formatos Harvard, Moderno y Europass listos para Word (.docx) y PDF.',
        keywords:
          'plantillas curriculum ats, modelo harvard curriculum, plantilla europass word, curriculum ejecutivo a4',
        breadcrumb: 'Plantillas de Currículum'
      },
      'examples-cv': {
        title: 'Ejemplos de Currículum Ejecutivo — ResumeSpec',
        description:
          'Consulta ejemplos reales de currículums para Tecnología, Dirección, Finanzas y Salud estructurados con métricas cuantificables Google XYZ.',
        keywords:
          'ejemplos curriculum vitae, ejemplo curriculum director, ejemplo curriculum tecnologia, curriculum con metricas',
        breadcrumb: 'Ejemplos de Currículum'
      },
      'models-cover': {
        title: 'Plantillas de Carta de Presentación — ResumeSpec',
        description:
          'Modelos de carta de presentación ejecutiva en formato A4 listos para personalizar, traducir en 5 idiomas y exportar en Word y PDF.',
        keywords:
          'plantilla carta de presentacion, modelo carta motivacion word, cover letter ejecutiva',
        breadcrumb: 'Plantillas de Carta'
      },
      'examples-cover': {
        title: 'Ejemplos de Carta de Presentación — ResumeSpec',
        description:
          'Inspírate con ejemplos reales de carta de presentación para tecnología, finanzas, liderazgo y cambio profesional.',
        keywords:
          'ejemplos carta presentacion, carta motivacion profesional, carta candidatura',
        breadcrumb: 'Ejemplos de Carta'
      },
      editor: {
        title: 'Editor de Currículum A4 en Tiempo Real — ResumeSpec',
        description:
          'Edita tu currículum A4 con vista previa instantánea, control de espaciado, traducción en 5 idiomas y descarga nativa en Word (.docx) y PDF.',
        keywords:
          'editor curriculum online, hacer curriculum a4, exportar curriculum word docx',
        breadcrumb: 'Editor de Currículum'
      },
      raw: {
        title: 'Importar LinkedIn o PDF a Currículum — ResumeSpec',
        description:
          'Convierte tu perfil de LinkedIn, PDF antiguo o texto libre en un currículum ejecutivo estructurado y compatible con ATS.',
        keywords:
          'importar linkedin a curriculum, convertir pdf en curriculum editable, generador curriculum ia',
        breadcrumb: 'Importar Datos'
      },
      ats: {
        title: 'Radar ATS & Compatibilidad de Puesto — ResumeSpec',
        description:
          'Analiza tu currículum frente a cualquier oferta laboral, detecta palabras clave faltantes y supera filtros ATS como Workday y Taleo.',
        keywords:
          'radar ats, comprobar curriculum ats, compatibilidad puesto curriculum',
        breadcrumb: 'Radar ATS'
      },
      jobs: {
        title: 'Ofertas de Empleo, Trabajo Remoto y Vacantes Hoy — ResumeSpec',
        description:
          'Busca ofertas de empleo actuales, trabajo remoto, híbrido y presencial en España, Latinoamérica y todo el mundo. Adapta tu currículum y postula al instante.',
        keywords:
          'ofertas de empleo, vacantes de empleo, trabajo remoto, buscar empleo online, empleo hoy, vacantes compatibles curriculum, trabajo internacional',
        breadcrumb: 'Ofertas de Empleo'
      },
      ai: {
        title: 'Optimizador IA Google XYZ para Currículum — ResumeSpec',
        description:
          'Reescribe responsabilidades en logros medibles usando verbos de acción ejecutivos y la fórmula Google XYZ con inteligencia artificial.',
        keywords:
          'optimizador curriculum ia, formula google xyz curriculum, mejorar logros curriculum',
        breadcrumb: 'Optimizador IA'
      },
      cover: {
        title: 'Generador de Carta de Presentación IA — ResumeSpec',
        description:
          'Crea cartas de presentación personalizadas para cualquier vacante, tradúcelas en 5 idiomas y expórtalas en Word (.docx) y PDF.',
        keywords:
          'generador carta presentacion ia, carta motivacion personalizada, exportar carta word',
        breadcrumb: 'Carta de Presentación'
      },
      interview: {
        title: 'Simulador de Entrevista STAR con IA — ResumeSpec',
        description:
          'Practica preguntas conductuales y ejecutivas basadas en tu currículum con retroalimentación guiada por el método STAR.',
        keywords:
          'simulador entrevista ia, metodo star entrevista, preparacion entrevista ejecutiva',
        breadcrumb: 'Simulador de Entrevista'
      },
      linkedin: {
        title: 'Optimizador Completo de LinkedIn — ResumeSpec',
        description:
          'Integra tu LinkedIn, convierte tu currículum en todas las secciones del perfil y mejora cada bloque con IA.',
        keywords:
          'optimizador linkedin ia, curriculum a linkedin, perfil linkedin ejecutivo',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Agente de Postulaciones — ResumeSpec',
        description:
          'Analiza vacantes internacionales, redacta respuestas verificadas desde tu CV y mapea formularios con aprobación humana obligatoria.',
        keywords:
          'careerpilot ai, agente postulaciones, mapeo formularios ats, empleo internacional',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'Mi Cuenta y Preferencias — ResumeSpec',
        description:
          'Gestiona tus currículums guardados, suscripción y preferencias de notificación en ResumeSpec.',
        keywords: 'mi cuenta curriculum estrategico, gestionar suscripcion',
        breadcrumb: 'Mi Cuenta'
      }
    }
  },
  fr: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'Modèles de CV A4 Exécutifs, Harvard et Europass compatibles ATS',
      'Radar ATS en temps réel face à Workday, Greenhouse et Taleo',
      'Offres en télétravail mondial et tableau de suivi des candidatures (Kanban & CSV)',
      'Optimisation IA Google XYZ et traduction intégrale en 6 langues',
      'Export natif Word (.docx) modifiable et PDF haute résolution',
      'Générateur de Lettre de Motivation et Simulateur d’Entretien STAR'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — Créer un CV en Ligne, ATS & Offres d’Emploi',
        description:
          'Créez un CV adapté en 1 clic, explorez des offres d’emploi en télétravail et à l’international alignées sur votre profil et exportez en Word et PDF.',
        keywords:
          'creer un cv, faire un cv en ligne, offres d emploi, travail a distance, recrutement, generateur cv ats, modele cv harvard, europass word docx',
        breadcrumb: 'Accueil'
      },
      'models-cv': {
        title: 'Modèles de CV ATS & Harvard A4 — ResumeSpec',
        description:
          'Parcourez nos modèles de CV A4 validés pour Workday, Greenhouse et Taleo. Formats Harvard, Moderne et Europass exportables en Word et PDF.',
        keywords:
          'modeles de cv ats, modele cv harvard, modele cv europass word, cv cadre direction',
        breadcrumb: 'Modèles de CV'
      },
      'examples-cv': {
        title: 'Exemples de CV Exécutifs par Secteur — ResumeSpec',
        description:
          'Consultez des exemples réels de CV pour Tech, Direction, Finance et Santé rédigés avec des résultats chiffrés Google XYZ.',
        keywords:
          'exemples de cv, exemple cv directeur, exemple cv informatique, cv chiffre xyz',
        breadcrumb: 'Exemples de CV'
      },
      'models-cover': {
        title: 'Modèles de Lettre de Motivation A4 — ResumeSpec',
        description:
          'Modèles de lettres de motivation exécutives A4 prêts à adapter, traduire en 5 langues et exporter en Word (.docx) et PDF.',
        keywords:
          'modele lettre de motivation, lettre motivation cadre, cover letter word docx',
        breadcrumb: 'Modèles de Lettre'
      },
      'examples-cover': {
        title: 'Exemples de Lettres de Motivation — ResumeSpec',
        description:
          'Découvrez des exemples de lettres de motivation pour la tech, la finance, le leadership et la reconversion professionnelle.',
        keywords:
          'exemples lettre de motivation, lettre candidature cadre, lettre reconversion',
        breadcrumb: 'Exemples de Lettre'
      },
      editor: {
        title: 'Éditeur de CV A4 en Temps Réel — ResumeSpec',
        description:
          'Éditez votre CV A4 avec aperçu en direct, contrôle d’espacement, traduction en 5 langues et export direct Word (.docx) et PDF.',
        keywords:
          'editeur cv en ligne, creer cv a4, exporter cv word docx',
        breadcrumb: 'Éditeur de CV'
      },
      raw: {
        title: 'Importer LinkedIn ou PDF vers CV — ResumeSpec',
        description:
          'Transformez un profil LinkedIn, un ancien PDF ou du texte brut en un CV exécutif structuré et compatible ATS.',
        keywords:
          'importer linkedin en cv, convertir pdf en cv modifiable, generateur cv ia',
        breadcrumb: 'Importer des Données'
      },
      ats: {
        title: 'Radar ATS & Adéquation au Poste — ResumeSpec',
        description:
          'Analysez votre CV face à une offre d’emploi, identifiez les mots-clés manquants et optimisez votre score ATS Workday et Taleo.',
        keywords:
          'radar ats, tester cv ats, score compatibilite emploi, analyseur ats',
        breadcrumb: 'Radar ATS'
      },
      jobs: {
        title: 'Offres d’Emploi, Télétravail & Recrutement en Direct — ResumeSpec',
        description:
          'Recherchez des offres d’emploi en France, Belgique, Suisse, Canada et à l’international en télétravail ou sur site, et adaptez votre CV en un clic.',
        keywords:
          'offres d emploi, recherche emploi, emploi teletravail, recrutement, offres emploi compatibles cv, travail international',
        breadcrumb: 'Offres d’Emploi'
      },
      ai: {
        title: 'Optimiseur IA Google XYZ pour CV — ResumeSpec',
        description:
          'Transformez vos missions en réalisations mesurables grâce aux verbes d’action exécutifs et à la formule Google XYZ.',
        keywords:
          'optimiseur cv ia, methode google xyz cv, rediger realisations cv',
        breadcrumb: 'Optimiseur IA'
      },
      cover: {
        title: 'Générateur de Lettre de Motivation IA — ResumeSpec',
        description:
          'Générez une lettre de motivation personnalisée pour chaque poste, traduisez-la en 5 langues et exportez en Word (.docx) ou PDF.',
        keywords:
          'generateur lettre motivation ia, lettre motivation sur mesure, exporter lettre word',
        breadcrumb: 'Lettre de Motivation'
      },
      interview: {
        title: 'Simulateur d’Entretien STAR avec IA — ResumeSpec',
        description:
          'Entraînez-vous aux questions comportementales et de direction basées sur votre CV avec évaluation selon la méthode STAR.',
        keywords:
          'simulateur entretien ia, methode star entretien, preparation entretien cadre',
        breadcrumb: 'Simulateur d’Entretien'
      },
      linkedin: {
        title: 'Optimiseur Complet LinkedIn — ResumeSpec',
        description:
          'Connectez LinkedIn, générez toutes les sections depuis votre CV et améliorez chaque section avec l’IA.',
        keywords:
          'optimiseur linkedin ia, cv vers linkedin, profil linkedin cadre',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Agent de Candidatures — ResumeSpec',
        description:
          'Analysez des offres internationales, rédigez des réponses vérifiées depuis votre CV et mappez les formulaires avec approbation humaine.',
        keywords:
          'careerpilot ai, agent candidature, mapping formulaires ats, emploi international',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'Mon Compte & Préférences — ResumeSpec',
        description:
          'Gérez vos CV enregistrés, votre abonnement et vos préférences de notification sur ResumeSpec.',
        keywords: 'mon compte, cv enregistres',
        breadcrumb: 'Mon Compte'
      }
    }
  },
  de: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'A4-Lebenslauf-Vorlagen im Executive-, Harvard- und Europass-Stil (ATS-konform)',
      'Echtzeit-ATS-Radar gegen Workday, Greenhouse und Taleo',
      'Passende globale Remote-Jobs & integrierter Bewerbungstracker (Kanban & CSV)',
      'KI-Optimierung nach Google-XYZ-Formel und Übersetzung in 6 Sprachen',
      'Nativer bearbeitbarer Word- (.docx) und hochauflösender PDF-Export',
      'KI-Anschreiben-Generator und STAR-Interview-Simulator'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — Lebenslauf Erstellen, ATS-Check & Stellenangebote',
        description:
          'Erstellen Sie Ihren Lebenslauf passend zu jeder Stelle, entdecken Sie aktuelle Remote- und internationale Stellenangebote und exportieren Sie als Word & PDF.',
        keywords:
          'lebenslauf erstellen, stellenangebote, jobsuche, remote jobs, lebenslauf generator online, ats lebenslauf check, harvard lebenslauf, europass word docx',
        breadcrumb: 'Startseite'
      },
      'models-cv': {
        title: 'ATS & Harvard A4-Lebenslauf-Vorlagen — ResumeSpec',
        description:
          'Entdecken Sie ATS-geprüfte A4-Lebenslauf-Vorlagen für Workday, Greenhouse und Taleo. Harvard-, Modern- und Europass-Designs für Word & PDF.',
        keywords:
          'ats lebenslauf vorlagen, harvard lebenslauf vorlage, europass vorlage word, executive lebenslauf',
        breadcrumb: 'Lebenslauf-Vorlagen'
      },
      'examples-cv': {
        title: 'Executive-Lebenslauf-Beispiele — ResumeSpec',
        description:
          'Sehen Sie praxisnahe Lebenslauf-Beispiele für Tech, Geschäftsführung, Finanzen und Gesundheitswesen mit messbaren Google-XYZ-Erfolgen.',
        keywords:
          'lebenslauf beispiele, executive lebenslauf muster, tech direktor lebenslauf',
        breadcrumb: 'Lebenslauf-Beispiele'
      },
      'models-cover': {
        title: 'Anschreiben-Vorlagen im A4-Format — ResumeSpec',
        description:
          'Professionelle Executive-Anschreiben-Vorlagen im A4-Format zum Anpassen, Übersetzen in 5 Sprachen und Exportieren als Word (.docx) oder PDF.',
        keywords:
          'anschreiben vorlage, motivationsschreiben muster word, executive cover letter',
        breadcrumb: 'Anschreiben-Vorlagen'
      },
      'examples-cover': {
        title: 'Professionelle Anschreiben-Beispiele — ResumeSpec',
        description:
          'Überzeugende Anschreiben-Beispiele für IT, Finanzen, Management, Quereinstieg und Berufseinstieg.',
        keywords:
          'anschreiben beispiele, bewerbungsschreiben muster, quereinstieg anschreiben',
        breadcrumb: 'Anschreiben-Beispiele'
      },
      editor: {
        title: 'Live A4-Lebenslauf-Editor & Word-Export — ResumeSpec',
        description:
          'Bearbeiten Sie Ihren A4-Lebenslauf mit Live-Vorschau, Abstandsregelung, 5-Sprachen-Übersetzung und direktem Word- (.docx) und PDF-Export.',
        keywords:
          'lebenslauf editor online, a4 lebenslauf erstellen, lebenslauf als word docx exportieren',
        breadcrumb: 'Lebenslauf-Editor'
      },
      raw: {
        title: 'LinkedIn oder PDF in Lebenslauf importieren — ResumeSpec',
        description:
          'Verwandeln Sie Ihr LinkedIn-Profil, alte PDFs oder Rohtext in Sekunden in einen strukturierten, ATS-konformen Lebenslauf.',
        keywords:
          'linkedin zu lebenslauf, pdf in bearbeitbaren lebenslauf umwandeln, ki lebenslauf parser',
        breadcrumb: 'Daten importieren'
      },
      ats: {
        title: 'ATS-Radar & Stellenabgleich — ResumeSpec',
        description:
          'Prüfen Sie Ihren Lebenslauf gegen Stellenanzeigen, finden Sie fehlende Keywords und steigern Sie Ihren ATS-Score für Workday und Taleo.',
        keywords:
          'ats lebenslauf check, stellenabgleich lebenslauf, ats keyword analyse',
        breadcrumb: 'ATS-Radar'
      },
      jobs: {
        title: 'Stellenangebote, Remote-Jobs & Karrierechancen — ResumeSpec',
        description:
          'Finden Sie aktuelle Stellenangebote im Homeoffice, hybrid und vor Ort in Deutschland, Österreich, der Schweiz und weltweit — passend zu Ihrem Lebenslauf.',
        keywords:
          'stellenangebote, jobsuche, remote jobs, offene stellen, passende jobs lebenslauf, stellenmarkt international',
        breadcrumb: 'Stellenangebote'
      },
      ai: {
        title: 'Google-XYZ KI-Lebenslauf-Optimierer — ResumeSpec',
        description:
          'Formulieren Sie Aufgaben mit starken Aktionsverben und der Google-XYZ-Formel in messbare Executive-Erfolge um.',
        keywords:
          'ki lebenslauf optimierer, google xyz formel lebenslauf, erfolge formulieren',
        breadcrumb: 'KI-Optimierer'
      },
      cover: {
        title: 'KI-Anschreiben-Generator — ResumeSpec',
        description:
          'Erstellen Sie maßgeschneiderte Anschreiben für jede Stelle, übersetzen Sie in 5 Sprachen und exportieren Sie als Word (.docx) oder PDF.',
        keywords:
          'ki anschreiben generator, bewerbungsschreiben erstellen, anschreiben word export',
        breadcrumb: 'Anschreiben'
      },
      interview: {
        title: 'KI STAR-Interview-Simulator — ResumeSpec',
        description:
          'Trainieren Sie Verhaltens- und Führungsfragen passend zu Ihrem Lebenslauf mit strukturiertem STAR-Feedback.',
        keywords:
          'ki interview simulator, star methode vorstellungsgespraech, executive interview',
        breadcrumb: 'Interview-Simulator'
      },
      linkedin: {
        title: 'Kompletter LinkedIn-Optimierer — ResumeSpec',
        description:
          'LinkedIn verbinden, alle Profilbereiche aus dem Lebenslauf erstellen und jeden Abschnitt einzeln mit KI verbessern.',
        keywords:
          'ki linkedin optimierer, lebenslauf zu linkedin, executive linkedin profil',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Bewerbungs-Agent — ResumeSpec',
        description:
          'Internationale Stellen analysieren, verifizierte Antworten aus dem Lebenslauf erstellen und Formulare mit menschlicher Freigabe mappen.',
        keywords:
          'careerpilot ai, bewerbungsagent, ats formular mapper, internationale bewerbungen',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'Mein Konto & Einstellungen — ResumeSpec',
        description:
          'Verwalten Sie gespeicherte Lebensläufe, Ihr Abonnement und Benachrichtigungen in Ihrem Konto.',
        keywords: 'mein konto, gespeicherte lebenslaeufe',
        breadcrumb: 'Mein Konto'
      }
    }
  },
  it: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      'Modelli di Curriculum A4 Executive, Harvard ed Europass compatibili con ATS',
      'Radar ATS in tempo reale per Workday, Greenhouse e Taleo',
      'Offerte remote globali e Tracker Candidature integrato (Kanban e CSV)',
      'Ottimizzazione IA Google XYZ e traduzione completa in 6 lingue',
      'Esportazione nativa modificabile in Word (.docx) e PDF alta risoluzione',
      'Generatore Lettera di Presentazione e Simulatore Colloquio STAR'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — Crea Curriculum Online, ATS & Offerte di Lavoro',
        description:
          'Crea il tuo curriculum su misura, scopri offerte di lavoro da remoto e internazionali in linea con il tuo profilo ed esporta in Word (.docx) e PDF.',
        keywords:
          'crea curriculum, creare curriculum online, offerte di lavoro, lavoro da remoto, cerca lavoro, generatore curriculum ats, modello curriculum harvard, europass word docx',
        breadcrumb: 'Home'
      },
      'models-cv': {
        title: 'Modelli Curriculum ATS & Harvard A4 — ResumeSpec',
        description:
          'Esplora modelli di curriculum A4 ottimizzati per Workday, Greenhouse e Taleo. Layout Harvard, Moderno ed Europass pronti in Word e PDF.',
        keywords:
          'modelli curriculum ats, modello curriculum harvard, modello europass word, curriculum executive a4',
        breadcrumb: 'Modelli Curriculum'
      },
      'examples-cv': {
        title: 'Esempi di Curriculum Executive per Settore — ResumeSpec',
        description:
          'Scopri esempi reali di curriculum per Tech, Direzione, Finanza e Sanità strutturati con metriche quantificabili Google XYZ.',
        keywords:
          'esempi curriculum vitae, esempio curriculum dirigente, esempio curriculum it, curriculum con metriche',
        breadcrumb: 'Esempi Curriculum'
      },
      'models-cover': {
        title: 'Modelli Lettera di Presentazione A4 — ResumeSpec',
        description:
          'Modelli di lettera di presentazione executive in formato A4 pronti da personalizzare, tradurre in 5 lingue ed esportare in Word e PDF.',
        keywords:
          'modello lettera presentazione, lettera motivazionale word, cover letter executive',
        breadcrumb: 'Modelli Lettera'
      },
      'examples-cover': {
        title: 'Esempi di Lettera di Presentazione — ResumeSpec',
        description:
          'Esempi efficaci di lettera di presentazione per tecnologia, finanza, leadership e cambio di carriera.',
        keywords:
          'esempi lettera presentazione, lettera motivazionale lavoro, candidatura executive',
        breadcrumb: 'Esempi Lettera'
      },
      editor: {
        title: 'Editor Curriculum A4 in Tempo Reale — ResumeSpec',
        description:
          'Modifica il tuo curriculum A4 con anteprima dal vivo, controllo spaziature, traduzione in 5 lingue ed export immediato in Word (.docx) e PDF.',
        keywords:
          'editor curriculum online, creare curriculum a4, esportare curriculum word docx',
        breadcrumb: 'Editor Curriculum'
      },
      raw: {
        title: 'Importa LinkedIn o PDF in Curriculum — ResumeSpec',
        description:
          'Trasforma il profilo LinkedIn, vecchi PDF o testo libero in un curriculum executive strutturato e compatibile con i sistemi ATS.',
        keywords:
          'importare linkedin in curriculum, convertire pdf in curriculum modificabile, generatore curriculum ia',
        breadcrumb: 'Importa Dati'
      },
      ats: {
        title: 'Radar ATS & Compatibilità Offerta — ResumeSpec',
        description:
          'Analizza il tuo curriculum rispetto all’annuncio di lavoro, individua le parole chiave mancanti e migliora il punteggio ATS su Workday e Taleo.',
        keywords:
          'radar ats, verifica curriculum ats, compatibilita lavoro curriculum, analizzatore ats',
        breadcrumb: 'Radar ATS'
      },
      jobs: {
        title: 'Offerte di Lavoro, Lavoro da Remoto & Annunci — ResumeSpec',
        description:
          'Cerca offerte di lavoro aggiornate, posizioni da remoto, ibride e in sede in Italia, Europa e nel mondo. Adatta il CV all’annuncio in un clic.',
        keywords:
          'offerte di lavoro, annunci di lavoro, lavoro da remoto, cerca lavoro online, offerte lavoro compatibili curriculum',
        breadcrumb: 'Offerte di Lavoro'
      },
      ai: {
        title: 'Ottimizzatore IA Google XYZ per Curriculum — ResumeSpec',
        description:
          'Trasforma le mansioni in risultati misurabili usando verbi d’azione executive e la formula Google XYZ con intelligenza artificiale.',
        keywords:
          'ottimizzatore curriculum ia, formula google xyz curriculum, migliorare risultati curriculum',
        breadcrumb: 'Ottimizzatore IA'
      },
      cover: {
        title: 'Generatore Lettera di Presentazione IA — ResumeSpec',
        description:
          'Genera lettere di presentazione su misura per ogni annuncio, traducile in 5 lingue ed esportale in Word (.docx) e PDF.',
        keywords:
          'generatore lettera presentazione ia, lettera motivazionale personalizzata, export word',
        breadcrumb: 'Lettera di Presentazione'
      },
      interview: {
        title: 'Simulatore Colloquio STAR con IA — ResumeSpec',
        description:
          'Esercitati su domande comportamentali ed executive basate sul tuo curriculum con feedback strutturato secondo il metodo STAR.',
        keywords:
          'simulatore colloquio ia, metodo star colloquio, preparazione colloquio executive',
        breadcrumb: 'Simulatore Colloquio'
      },
      linkedin: {
        title: 'Ottimizzatore Completo LinkedIn — ResumeSpec',
        description:
          'Collega LinkedIn, trasforma il curriculum in tutte le sezioni del profilo e migliora ogni blocco con l’IA.',
        keywords:
          'ottimizzatore linkedin ia, curriculum linkedin, profilo linkedin executive',
        breadcrumb: 'LinkedIn VIP'
      },
      careerpilot: {
        title: 'CareerPilot AI — Agente di Candidature — ResumeSpec',
        description:
          'Analizza offerte internazionali, genera risposte verificate dal tuo CV e mappa i moduli con approvazione umana obbligatoria.',
        keywords:
          'careerpilot ai, agente candidature, mappatura moduli ats, lavoro internazionale',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: 'Il Mio Account & Preferenze — ResumeSpec',
        description:
          'Gestisci i tuoi curriculum salvati, l’abbonamento e le preferenze di notifica nel tuo account ResumeSpec.',
        keywords: 'mio account, curriculum salvati',
        breadcrumb: 'Il Mio Account'
      }
    }
  },
  zh: {
    brand: 'ResumeSpec',
    appCategory: 'BusinessApplication',
    featureList: [
      '兼容 Workday、Greenhouse 和 Taleo 的 A4 高管、哈佛与 Europass 简历模板',
      '实时 ATS 雷达匹配评分与缺失关键词精准排查',
      '全球及远程职位匹配与看板/列表求职投递追踪器（支持 CSV 导出）',
      'Google XYZ 成果改写与多语言一键 AI 简历翻译（含简体中文）',
      '原生可编辑 Word (.docx) 与高清晰度矢量 PDF 导出',
      'AI 定制求职信生成器与 STAR 行为面试模拟器'
    ],
    routes: {
      home: {
        title: 'ResumeSpec — 在线制作 AI 简历、ATS 检测与全球职位匹配',
        description:
          '几分钟内打造通过 ATS 筛选的专业 A4 简历，智能匹配全球远程与高薪职位，支持一键翻译成多国语言及原生 Word (.docx) 和 PDF 导出。',
        keywords:
          '在线简历制作, ai简历优化, ats简历检测, 哈佛简历模板, 英文简历翻译, word简历模板, 远程工作机会, 求职投递管理',
        breadcrumb: '首页'
      },
      'models-cv': {
        title: 'ATS 简历模板与哈佛单栏简历库 — ResumeSpec',
        description:
          '精选 40+ 经过 Workday、Greenhouse 和 Taleo 验证的 A4 高管与专业简历模板，支持哈佛经典、现代极简和 Europass，导出可编辑 Word 与 PDF。',
        keywords:
          '简历模板, ats简历模板, 哈佛简历格式, europass英文简历模板, word简历导出',
        breadcrumb: '简历模板'
      },
      'examples-cv': {
        title: '各行业高管与技术岗位简历范例 — ResumeSpec',
        description:
          '浏览科技、管理层、金融、医疗与学术领域的高分简历范例，学习可量化的 Google XYZ 成果写法。',
        keywords:
          '简历范例, 软件工程师英文简历, 高管简历示例, google xyz简历写法',
        breadcrumb: '简历范例'
      },
      'models-cover': {
        title: 'A4 专业英文与中文求职信模板 — ResumeSpec',
        description:
          '简洁高效的 A4 高管与 ATS 求职信模板，一键按目标职位定制、多语言互译，并支持 Word (.docx) 与 PDF 下载。',
        keywords:
          '求职信模板, cover letter模板, 英文求职信word下载',
        breadcrumb: '求职信模板'
      },
      'examples-cover': {
        title: '精选高回复率求职信范例 — ResumeSpec',
        description:
          '查看针对科技、金融、管理岗位、跨行转型及应届毕业生的真实高分求职信范例。',
        keywords:
          '求职信范例, 英文求职信示例, 转行求职信写法',
        breadcrumb: '求职信范例'
      },
      editor: {
        title: '在线 A4 简历实时编辑器 — ResumeSpec',
        description:
          '实时编辑您的 A4 简历，自由调节排版密度与字体，支持多语言 AI 一键翻译及 Word (.docx) / PDF 直接下载。',
        keywords:
          '在线编辑简历, a4简历排版工具, 导出word格式简历',
        breadcrumb: '简历编辑器'
      },
      raw: {
        title: '导入 LinkedIn 或旧版 PDF 生成专业简历 — ResumeSpec',
        description:
          '将 LinkedIn 档案、旧版 PDF 或纯文本经历秒速解析并重构为排版严谨、兼容 ATS 的高管级简历。',
        keywords:
          'pdf转可编辑简历, linkedin导入简历, ai简历解析器',
        breadcrumb: '导入简历数据'
      },
      ats: {
        title: 'ATS 雷达与职位匹配度检测 — ResumeSpec',
        description:
          '将您的简历与目标职位描述实时对比，排查缺失核心关键词并提升通过 Workday 和 Taleo 的初筛概率。',
        keywords:
          'ats简历评分, 简历职位匹配度分析, 简历关键词检查',
        breadcrumb: 'ATS 雷达'
      },
      jobs: {
        title: '全球远程职位、海内外招聘与投递追踪器 — ResumeSpec',
        description:
          '搜索与您简历高度匹配的全球远程、混合办公及全职岗位，一键用 AI 定制简历并通过看板追踪每次投递与跟进提醒。',
        keywords:
          '全球远程工作, 海外求职机会, 职位匹配度推荐, 求职投递进度追踪',
        breadcrumb: '职位与追踪'
      },
      ai: {
        title: 'Google XYZ 准则 AI 简历优化器 — ResumeSpec',
        description:
          '利用高管级动词和 Google XYZ 量化公式，将平淡的职责描述重塑为极具说服力的业务成果。',
        keywords:
          'ai简历改写, google xyz公式优化, 提升简历含金量',
        breadcrumb: 'AI 优化器'
      },
      cover: {
        title: 'AI 定制求职信生成器 — ResumeSpec',
        description:
          '根据任意招聘启事在数秒内生成高度匹配的求职信，支持多语言翻译及 Word (.docx) / PDF 导出。',
        keywords:
          'ai生成求职信, 定制英文cover letter, 求职信导出word',
        breadcrumb: '求职信'
      },
      interview: {
        title: 'AI STAR 法则模拟面试官 — ResumeSpec',
        description:
          '基于您的真实简历进行行为面与高管面试实战演练，获取依据 STAR 结构的深度点评与示范答案。',
        keywords:
          'ai模拟面试, star法则面试准备, 外企英文面试辅导',
        breadcrumb: '面试模拟器'
      },
      linkedin: {
        title: 'LinkedIn 领英全模块 AI 优化器 — ResumeSpec',
        description:
          '连接领英账号，将您的简历自动转化为高质量的个人简介与工作亮点，并逐项进行 AI 精修。',
        keywords:
          'linkedin优化工具, 领英个人资料润色, 英文领英写作',
        breadcrumb: 'LinkedIn 优化'
      },
      careerpilot: {
        title: 'CareerPilot AI — 智能求职填表助手 — ResumeSpec',
        description:
          '深度解析跨国岗位需求，基于您的真实简历生成可信回答并映射网申表单，提交前始终保留人工审核把关。',
        keywords:
          'careerpilot ai, 自动填写网申助手, 跨国求职辅助工具',
        breadcrumb: 'CareerPilot AI'
      },
      profile: {
        title: '我的账户与偏好设置 — ResumeSpec',
        description:
          '管理已保存的简历版本、会员订阅方案、账单记录及通知偏好。',
        keywords: '我的账户, 已保存简历管理',
        breadcrumb: '我的账户'
      }
    }
  }
};

export function getRouteConfigForTab(tab: AppTab): SeoRouteConfig {
  return SEO_ROUTE_CONFIGS.find((r) => r.tab === tab) || SEO_ROUTE_CONFIGS[0];
}

export function getPathnameForTab(tab: AppTab): string {
  return getRouteConfigForTab(tab).path;
}

export function getPreferredPathForTab(tab: AppTab, language: SiteLanguageCode): string {
  const localizedPreferred: Partial<Record<SiteLanguageCode, Partial<Record<AppTab, string>>>> = {
    en: {
      home: '/',
      'models-cv': '/resume-templates',
      'examples-cv': '/exemplos-cv',
      'models-cover': '/modelos-carta',
      'examples-cover': '/exemplos-carta',
      editor: '/resume-builder',
      raw: '/importar-curriculo',
      ats: '/ats-checker',
      jobs: '/jobs',
      ai: '/otimizador-ia',
      cover: '/carta-apresentacao',
      interview: '/simulador-entrevista',
      linkedin: '/otimizador-linkedin',
      careerpilot: '/careerpilot',
      profile: '/conta'
    },
    pt: {
      home: '/',
      'models-cv': '/modelos-cv',
      editor: '/editor',
      ats: '/radar-ats',
      jobs: '/vagas'
    },
    es: {
      editor: '/crear-curriculum',
      jobs: '/ofertas-empleo'
    },
    fr: {
      editor: '/creer-cv',
      jobs: '/offres-emploi'
    },
    de: {
      editor: '/lebenslauf-erstellen',
      jobs: '/stellenangebote'
    },
    it: {
      editor: '/crea-curriculum',
      jobs: '/offerte-lavoro'
    }
  };
  return localizedPreferred[language]?.[tab] || getRouteConfigForTab(tab).path;
}

export const SEO_PATH_ALIASES: Record<string, AppTab> = {
  '/create-resume': 'editor',
  '/resume-builder': 'editor',
  '/create-cv': 'editor',
  '/criar-cv': 'editor',
  '/criar-curriculo': 'editor',
  '/fazer-curriculo': 'editor',
  '/crear-curriculum': 'editor',
  '/creer-cv': 'editor',
  '/lebenslauf-erstellen': 'editor',
  '/crea-curriculum': 'editor',
  '/resume-templates': 'models-cv',
  '/cv-templates': 'models-cv',
  '/resume-examples': 'examples-cv',
  '/cover-letter-templates': 'models-cover',
  '/cover-letter-examples': 'examples-cover',
  '/import-resume': 'raw',
  '/ats-checker': 'ats',
  '/ats-resume-checker': 'ats',
  '/ai-resume-optimizer': 'ai',
  '/cover-letter-builder': 'cover',
  '/interview-simulator': 'interview',
  '/linkedin-optimizer': 'linkedin',
  '/jobs': 'jobs',
  '/job-search': 'jobs',
  '/remote-jobs': 'jobs',
  '/job-tracker': 'jobs',
  '/application-tracker': 'jobs',
  '/vagas-emprego': 'jobs',
  '/emprego': 'jobs',
  '/ofertas-empleo': 'jobs',
  '/offres-emploi': 'jobs',
  '/stellenangebote': 'jobs',
  '/offerte-lavoro': 'jobs'
};

export function getTabFromPathname(pathname: string): AppTab {
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '').toLowerCase();
  if (SEO_PATH_ALIASES[normalized]) {
    return SEO_PATH_ALIASES[normalized];
  }
  const match = SEO_ROUTE_CONFIGS.find((r) => r.path === normalized);
  return match ? match.tab : 'home';
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function mapEmploymentTypeForSchema(raw?: string | null): string {
  const val = String(raw || '').toLowerCase();
  if (val.includes('part')) return 'PART_TIME';
  if (val.includes('contract') || val.includes('freelance')) return 'CONTRACTOR';
  if (val.includes('intern') || val.includes('estag') || val.includes('estág')) return 'INTERN';
  if (val.includes('temp')) return 'TEMPORARY';
  return 'FULL_TIME';
}

function buildJobPostingGraphNodes(
  jobs: SeoJobPostingItem[] | undefined,
  resolvedOrigin: string,
  canonicalUrl: string,
  routeMeta: SeoRouteMeta,
  language: SiteLanguageCode
): Array<Record<string, unknown>> {
  const validJobs = Array.isArray(jobs)
    ? jobs.filter((j) => j && String(j.title || '').trim().length > 1).slice(0, 15)
    : [];

  const nodes: Array<Record<string, unknown>> = [
    {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#jobs-collection`,
      url: canonicalUrl,
      name: routeMeta.title,
      description: routeMeta.description,
      inLanguage: language,
      isPartOf: { '@id': `${resolvedOrigin}/#website` }
    }
  ];

  if (validJobs.length === 0) {
    return nodes;
  }

  const nowMs = Date.now();
  const defaultPosted = new Date(nowMs - 86400_000).toISOString().split('T')[0];
  const defaultValidThrough = new Date(nowMs + 45 * 86400_000).toISOString().split('T')[0];

  const itemListElement = validJobs.map((job, idx) => {
    const cleanTitle = String(job.title || '').trim().slice(0, 160);
    const cleanCompany = String(job.company || 'Confidential Employer').trim().slice(0, 120);
    const locs = Array.isArray(job.locations)
      ? job.locations.map((l) => String(l || '').trim()).filter(Boolean)
      : [];
    const workplace = String(job.workplace || '').toLowerCase();
    const isRemote = workplace === 'remote' || locs.some((l) => /remote|remoto|anywhere|worldwide/i.test(l));
    const parsedPosted = job.postedAt && !Number.isNaN(Date.parse(job.postedAt))
      ? new Date(job.postedAt).toISOString().split('T')[0]
      : defaultPosted;
    const validThroughMs = Date.parse(parsedPosted) + 45 * 86400_000;
    const validThrough = Number.isFinite(validThroughMs)
      ? new Date(Math.max(validThroughMs, nowMs + 14 * 86400_000)).toISOString().split('T')[0]
      : defaultValidThrough;

    const skillsText =
      Array.isArray(job.skills) && job.skills.length > 0
        ? ` Key skills: ${job.skills.slice(0, 8).join(', ')}.`
        : '';
    const snippet = String(job.descriptionSnippet || '').trim();
    const desc =
      snippet.length >= 40
        ? snippet.slice(0, 1200)
        : `${cleanTitle} opportunity at ${cleanCompany}${locs.length ? ` (${locs.slice(0, 2).join(', ')})` : ''}.${skillsText} View details and tailor your ATS resume on ResumeSpec.`;

    const jobsPath = getPreferredPathForTab('jobs', language);
    const postingUrl = `${resolvedOrigin}${jobsPath}?q=${encodeURIComponent(cleanTitle)}`;
    const primaryLocation = locs[0] || (isRemote ? 'Remote / Global' : 'International');

    const jobPosting: Record<string, unknown> = {
      '@type': 'JobPosting',
      title: cleanTitle,
      description: desc,
      datePosted: parsedPosted,
      validThrough,
      employmentType: mapEmploymentTypeForSchema(job.employmentType),
      directApply: true,
      url: postingUrl,
      identifier: {
        '@type': 'PropertyValue',
        name: 'ResumeSpec',
        value: String(job.id || `job_${idx + 1}`).slice(0, 120)
      },
      hiringOrganization: {
        '@type': 'Organization',
        name: cleanCompany
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: primaryLocation
        }
      }
    };

    if (isRemote) {
      jobPosting.jobLocationType = 'TELECOMMUTE';
      jobPosting.applicantLocationRequirements = {
        '@type': 'Country',
        name: locs.find((l) => !/remote|remoto|anywhere/i.test(l)) || 'Worldwide'
      };
    }

    return {
      '@type': 'ListItem',
      position: idx + 1,
      url: postingUrl,
      item: jobPosting
    };
  });

  nodes.push({
    '@type': 'ItemList',
    '@id': `${canonicalUrl}#job-list`,
    name: routeMeta.breadcrumb,
    numberOfItems: itemListElement.length,
    itemListElement
  });

  return nodes;
}

export interface ApplyPageSeoParams {
  tab: AppTab;
  language: SiteLanguageCode;
  faqs?: Array<{ q: string; a: string }>;
  brandName?: string;
  jobs?: SeoJobPostingItem[];
}

export function applyPageSeo({ tab, language, faqs, brandName, jobs }: ApplyPageSeoParams): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const langData = SEO_LOCALIZED_DATA[language] || SEO_LOCALIZED_DATA.en;
  const routeConfig = getRouteConfigForTab(tab);
  const routeMeta = langData.routes[tab] || langData.routes.home;
  const resolvedBrand = brandName || langData.brand;

  const origin = window.location.origin;
  const resolvedOrigin =
    origin && origin.startsWith('http') ? origin : 'https://www.resumespec.com';
  const canonicalPath = routeConfig.path;
  const canonicalUrl =
    language === 'en'
      ? `${resolvedOrigin}${canonicalPath}`
      : `${resolvedOrigin}${canonicalPath}?lang=${language}`;
  const ROUTE_PREVIEW_MAP: Partial<Record<AppTab, { path: string; width: number; height: number; alt: string }>> = {
    home: { path: '/og-gold-cv.jpg', width: 1200, height: 630, alt: 'ResumeSpec Executive Gold A4 Resume Template Preview' },
    'models-cv': { path: '/previews/resumespec-resume-templates.jpg', width: 1280, height: 720, alt: 'ATS Professional, Modern Professional & Reverse Chronological Resume Templates' },
    'examples-cv': { path: '/previews/resumespec-europass-cv-english.jpg', width: 1200, height: 1697, alt: 'ResumeSpec English Europass CV Template Example' },
    'models-cover': { path: '/previews/resumespec-cover-letter-templates.jpg', width: 1280, height: 720, alt: 'Executive, Modern & Harvard Cover Letter Templates' },
    'examples-cover': { path: '/previews/resumespec-cover-letter-templates.jpg', width: 1280, height: 720, alt: 'Executive Cover Letter Examples — ResumeSpec' },
    editor: { path: '/previews/resumespec-executive-resume-studio.jpg', width: 1280, height: 720, alt: 'ResumeSpec Live Harvard Executive Resume Builder with ATS Score 100/100' },
    ats: { path: '/previews/resumespec-ats-resume-checker.jpg', width: 1280, height: 720, alt: 'ResumeSpec ATS Radar Compatibility Checker & Missing Keyword Report' },
    ai: { path: '/previews/resumespec-before-after-resume.jpg', width: 1280, height: 720, alt: 'ResumeSpec AI Resume Optimizer Before and After Summary Upgrade' }
  };
  const routePreview = ROUTE_PREVIEW_MAP[tab] || ROUTE_PREVIEW_MAP.home!;
  const ogImageUrl = `${resolvedOrigin}${routePreview.path}`;
  const squareLogoUrl = `${resolvedOrigin}/icon-512.png`;
  const robotsDirective = routeConfig.indexable
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'noindex, nofollow';

  document.documentElement.lang = language;
  document.title = routeMeta.title;

  upsertMetaTag('name', 'description', routeMeta.description);
  upsertMetaTag('name', 'keywords', routeMeta.keywords);
  upsertMetaTag('name', 'robots', robotsDirective);
  upsertMetaTag('name', 'application-name', resolvedBrand);
  upsertMetaTag('name', 'thumbnail', ogImageUrl);

  // OpenGraph
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:site_name', resolvedBrand);
  upsertMetaTag('property', 'og:title', routeMeta.title);
  upsertMetaTag('property', 'og:description', routeMeta.description);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:locale', OG_LOCALE_MAP[language] || 'en_US');
  // Sync og:locale:alternate dynamically so social crawlers see all supported locales
  document.head.querySelectorAll('meta[property="og:locale:alternate"]').forEach((el) => el.remove());
  for (const altLang of ALL_SITE_LANGS) {
    if (altLang === language) continue;
    const altMeta = document.createElement('meta');
    altMeta.setAttribute('property', 'og:locale:alternate');
    altMeta.setAttribute('content', OG_LOCALE_MAP[altLang]);
    document.head.appendChild(altMeta);
  }
  upsertMetaTag('property', 'og:image', ogImageUrl);
  upsertMetaTag('property', 'og:image:secure_url', ogImageUrl);
  upsertMetaTag('property', 'og:image:type', 'image/jpeg');
  upsertMetaTag('property', 'og:image:width', String(routePreview.width));
  upsertMetaTag('property', 'og:image:height', String(routePreview.height));
  upsertMetaTag('property', 'og:image:alt', routePreview.alt);

  // Twitter / X
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', routeMeta.title);
  upsertMetaTag('name', 'twitter:description', routeMeta.description);
  upsertMetaTag('name', 'twitter:image', ogImageUrl);
  upsertMetaTag('name', 'twitter:image:alt', routePreview.alt);

  // Canonical & multilingual hreflang alternates
  upsertLinkTag('canonical', canonicalUrl);
  for (const langCode of ALL_SITE_LANGS) {
    const langUrl = langCode === 'en' ? `${resolvedOrigin}${canonicalPath}` : `${resolvedOrigin}${canonicalPath}?lang=${langCode}`;
    upsertLinkTag('alternate', langUrl, langCode);
  }
  upsertLinkTag('alternate', `${resolvedOrigin}${canonicalPath}`, 'x-default');

  // Schema.org JSON-LD @graph
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': `${resolvedOrigin}/#organization`,
      name: resolvedBrand,
      url: `${resolvedOrigin}/`,
      email: 'support@resumespec.com',
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'support@resumespec.com',
        availableLanguage: ['Portuguese', 'English', 'Spanish', 'French', 'German', 'Italian', 'Chinese']
      },
      sameAs: ['https://www.trustpilot.com/review/resumespec.com'],
      logo: {
        '@type': 'ImageObject',
        url: squareLogoUrl,
        width: 512,
        height: 512
      }
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: routeMeta.title,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: ogImageUrl,
        width: routePreview.width,
        height: routePreview.height,
        caption: routePreview.alt
      },
      isPartOf: { '@id': `${resolvedOrigin}/#website` }
    },
    {
      '@type': 'WebSite',
      '@id': `${resolvedOrigin}/#website`,
      url: `${resolvedOrigin}/`,
      name: resolvedBrand,
      inLanguage: ALL_SITE_LANGS,
      publisher: { '@id': `${resolvedOrigin}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${resolvedOrigin}${language === 'pt' ? '/vagas' : '/jobs'}?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': 'WebApplication',
      '@id': `${canonicalUrl}#app`,
      name: resolvedBrand,
      url: canonicalUrl,
      description: routeMeta.description,
      applicationCategory: langData.appCategory,
      operatingSystem: 'All',
      browserRequirements: 'Requires JavaScript. Modern desktop or mobile browser.',
      inLanguage: language,
      screenshot: ogImageUrl,
      featureList: langData.featureList,
      publisher: { '@id': `${resolvedOrigin}/#organization` },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'USD',
        lowPrice: '0',
        highPrice: '20',
        offerCount: '3'
      }
    }
  ];

  // BreadcrumbList for current view
  const homeCrumbLabel = langData.routes.home.breadcrumb;
  const breadcrumbItems: Array<Record<string, unknown>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: homeCrumbLabel,
      item: `${resolvedOrigin}/`
    }
  ];
  if (tab !== 'home') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: routeMeta.breadcrumb,
      item: canonicalUrl
    });
  }
  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems
  });

  // Jobs CollectionPage + ItemList of JobPosting structured data on /vagas (and job search results)
  if (tab === 'jobs') {
    graph.push(...buildJobPostingGraphNodes(jobs, resolvedOrigin, canonicalUrl, routeMeta, language));
  }

  // FAQPage structured data when on landing page and FAQs are provided
  if (tab === 'home' && faqs && faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a
        }
      }))
    });
  }

  let scriptEl = document.head.querySelector<HTMLScriptElement>('script#seo-jsonld-graph');
  if (!scriptEl) {
    // Replace any legacy static ld+json scripts so there are no duplicates
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((el) => el.remove());
    scriptEl = document.createElement('script');
    scriptEl.id = 'seo-jsonld-graph';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph
  });
}

function escapeHtmlAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface RenderRouteSeoHtmlOptions {
  rawHtml: string;
  pathname: string;
  language?: string | null;
  origin?: string;
  canonicalPathOverride?: string;
  jobs?: SeoJobPostingItem[];
}

export function renderRouteSeoHtml({
  rawHtml,
  pathname,
  language,
  origin = 'https://www.resumespec.com',
  canonicalPathOverride,
  jobs
}: RenderRouteSeoHtmlOptions): string {
  const rawLang = String(language || '').toLowerCase();
  const lang: SiteLanguageCode = ALL_SITE_LANGS.includes(rawLang as SiteLanguageCode)
    ? (rawLang as SiteLanguageCode)
    : 'en';
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '').toLowerCase();
  const tab = getTabFromPathname(normalizedPath);
  const routeConfig = getRouteConfigForTab(tab);
  const langData = SEO_LOCALIZED_DATA[lang] || SEO_LOCALIZED_DATA.en;
  const routeMeta = langData.routes[tab] || langData.routes.home;

  const resolvedOrigin =
    origin && origin.startsWith('http') ? origin.replace(/\/+$/, '') : 'https://www.resumespec.com';
  const targetPath = canonicalPathOverride || routeConfig.path;
  const canonicalUrl =
    lang === 'en' ? `${resolvedOrigin}${targetPath}` : `${resolvedOrigin}${targetPath}?lang=${lang}`;
  const ogLocale = OG_LOCALE_MAP[lang] || 'en_US';
  const robotsDirective = routeConfig.indexable
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'noindex, nofollow';

  const escapedTitle = escapeHtmlAttrValue(routeMeta.title);
  const escapedDesc = escapeHtmlAttrValue(routeMeta.description);
  const escapedKeywords = escapeHtmlAttrValue(routeMeta.keywords);
  const escapedUrl = escapeHtmlAttrValue(canonicalUrl);
  const escapedRobots = escapeHtmlAttrValue(robotsDirective);

  const hreflangLines = [
    ...ALL_SITE_LANGS.map((code) => {
      const href =
        code === 'en' ? `${resolvedOrigin}${targetPath}` : `${resolvedOrigin}${targetPath}?lang=${code}`;
      return `    <link rel="alternate" hreflang="${code}" href="${escapeHtmlAttrValue(href)}" />`;
    }),
    `    <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttrValue(`${resolvedOrigin}${targetPath}`)}" />`
  ].join('\n');

  let html = rawHtml
    .replace(/<html lang="[^"]*">/i, `<html lang="${lang}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapedDesc}" />`)
    .replace(/<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i, `<meta name="keywords" content="${escapedKeywords}" />`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${escapedRobots}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapedTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapedDesc}" />`)
    .replace(/<meta\s+property="og:locale"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:locale" content="${ogLocale}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapedUrl}" />`)
    .replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:alt" content="${escapedTitle}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapedTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapedDesc}" />`)
    .replace(/<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image:alt" content="${escapedTitle}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapedUrl}" />`);

  html = html.replace(
    /(\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*)+/i,
    `\n${hreflangLines}\n`
  );

  html = html.replace(
    /(<script\s+id="seo-jsonld-graph"\s+type="application\/ld\+json">)([\s\S]*?)(<\/script>)/i,
    (match, openTag: string, jsonText: string, closeTag: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        if (Array.isArray(parsed?.['@graph'])) {
          parsed['@graph'] = parsed['@graph'].filter(
            (n: any) => n && n['@type'] !== 'CollectionPage' && n['@type'] !== 'ItemList'
          );
          for (const node of parsed['@graph']) {
            if (node && node['@type'] === 'WebApplication') {
              node.name = routeMeta.title;
              node.description = routeMeta.description;
              node.url = canonicalUrl;
              node.inLanguage = lang;
            }
          }
          if (tab === 'jobs') {
            parsed['@graph'].push(
              ...buildJobPostingGraphNodes(jobs, resolvedOrigin, canonicalUrl, routeMeta, lang)
            );
          }
        }
        return `${openTag}\n${JSON.stringify(parsed, null, 2)}\n    ${closeTag}`;
      } catch {
        return match;
      }
    }
  );

  // Build unique, route-specific crawler-readable <noscript> HTML so no two routes look duplicate
  const navItemsHtml = SEO_ROUTE_CONFIGS.filter((r) => r.indexable)
    .map((r) => {
      const m = langData.routes[r.tab] || langData.routes.home;
      const href = escapeHtmlAttrValue(
        lang === 'en' ? getPreferredPathForTab(r.tab, 'en') : `${r.path}?lang=${lang}`
      );
      return `<li><a href="${href}">${escapeHtmlAttrValue(m.breadcrumb)} — ${escapeHtmlAttrValue(m.title)}</a></li>`;
    })
    .join('\n          ');

  const guidesLinksHtml = SEO_HUB_PAGES.slice(0, 11)
    .map((p) => {
      const pc = p.localized[lang] || p.localized.en;
      const href = escapeHtmlAttrValue(lang === 'en' ? p.slug : `${p.slug}?lang=${lang}`);
      return `<li><a href="${href}">${escapeHtmlAttrValue(pc.h1)}</a></li>`;
    })
    .join('\n          ');

  let jobsSectionHtml = '';
  if (tab === 'jobs' && Array.isArray(jobs) && jobs.length > 0) {
    const jobsPath = getPreferredPathForTab('jobs', lang);
    const jobListHtml = jobs
      .filter((j) => j && String(j.title || '').trim())
      .slice(0, 15)
      .map((j) => {
        const title = escapeHtmlAttrValue(String(j.title || '').trim());
        const company = escapeHtmlAttrValue(String(j.company || '').trim());
        const locs = Array.isArray(j.locations) ? j.locations.filter(Boolean).slice(0, 2).join(', ') : '';
        const href = escapeHtmlAttrValue(`${jobsPath}?q=${encodeURIComponent(String(j.title || '').trim())}`);
        return `<li><a href="${href}">${title}</a>${company ? ` — ${company}` : ''}${locs ? ` (${escapeHtmlAttrValue(locs)})` : ''}</li>`;
      })
      .join('');
    if (jobListHtml) {
      jobsSectionHtml = `<section aria-label="${escapeHtmlAttrValue(routeMeta.breadcrumb)}"><h2>${escapeHtmlAttrValue(
        routeMeta.breadcrumb
      )}</h2><ul>${jobListHtml}</ul></section>`;
    }
  }

  const featureBulletsHtml = langData.featureList
    .map((f) => `<li>${escapeHtmlAttrValue(f)}</li>`)
    .join('');

  const previewGalleryHtml = `<section aria-label="Resume Template Previews">
          <h2>${lang === 'pt' ? 'Pré-visualizações de Modelos de Currículo' : lang === 'zh' ? '简历模板预览' : 'Resume Template Previews'}</h2>
          <figure style="margin:12px 0"><img src="${escapeHtmlAttrValue(`${resolvedOrigin}/previews/resumespec-resume-templates.jpg`)}" alt="ATS Professional, Modern Professional &amp; Reverse Chronological Resume Templates" width="1280" height="720" style="max-width:100%;height:auto;border-radius:10px" /><figcaption>ATS Professional (100% ATS), Modern Professional &amp; Reverse Chronological Resume Templates</figcaption></figure>
          <figure style="margin:12px 0"><img src="${escapeHtmlAttrValue(`${resolvedOrigin}/previews/resumespec-executive-resume-studio.jpg`)}" alt="Harvard Executive Resume Builder Preview — ATS Score 100/100" width="1280" height="720" style="max-width:100%;height:auto;border-radius:10px" /><figcaption>Harvard Executive A4 Resume Builder — Live ATS Score 100/100</figcaption></figure>
          <figure style="margin:12px 0"><img src="${escapeHtmlAttrValue(`${resolvedOrigin}/previews/resumespec-europass-cv-english.jpg`)}" alt="Modern English Europass CV Template Example" width="1200" height="1697" style="max-width:420px;height:auto;border-radius:10px" /><figcaption>English Europass CV Template Example</figcaption></figure>
          <figure style="margin:12px 0"><img src="${escapeHtmlAttrValue(`${resolvedOrigin}/previews/resumespec-cover-letter-templates.jpg`)}" alt="Executive, Modern &amp; Harvard Cover Letter Templates" width="1280" height="720" style="max-width:100%;height:auto;border-radius:10px" /><figcaption>Executive, Modern &amp; Harvard Cover Letter Templates</figcaption></figure>
          <figure style="margin:12px 0"><img src="${escapeHtmlAttrValue(`${resolvedOrigin}/previews/resumespec-ats-resume-checker.jpg`)}" alt="ATS Radar Resume Compatibility Checker &amp; Missing Keywords" width="1280" height="720" style="max-width:100%;height:auto;border-radius:10px" /><figcaption>ATS Radar Compatibility Check &amp; Missing Keyword Highlights</figcaption></figure>
        </section>`;

  const customNoscript = `<noscript>
      <main style="max-width:800px;margin:40px auto;padding:24px;font-family:system-ui,sans-serif;color:#0f172a;line-height:1.55">
        <h1>${escapedTitle}</h1>
        <p>${escapedDesc}</p>
        ${previewGalleryHtml}
        ${jobsSectionHtml}
        <section><h2>ResumeSpec</h2><ul>${featureBulletsHtml}</ul></section>
        <nav aria-label="Primary sections"><ul>
          ${navItemsHtml}
        </ul></nav>
        <section><h2>Guides &amp; Comparisons</h2><ul>
          <li><a href="${escapeHtmlAttrValue(lang === 'en' ? '/guides' : `/guides?lang=${lang}`)}">All Guides &amp; Comparisons</a></li>
          ${guidesLinksHtml}
        </ul></section>
      </main>
    </noscript>`;

  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, customNoscript);

  // Also sync route-specific og:image / twitter:image / meta thumbnail in prerendered HTML
  const routeStaticPreview: Partial<Record<AppTab, string>> = {
    home: '/og-gold-cv.jpg',
    'models-cv': '/previews/resumespec-resume-templates.jpg',
    'examples-cv': '/previews/resumespec-europass-cv-english.jpg',
    'models-cover': '/previews/resumespec-cover-letter-templates.jpg',
    'examples-cover': '/previews/resumespec-cover-letter-templates.jpg',
    editor: '/previews/resumespec-executive-resume-studio.jpg',
    ats: '/previews/resumespec-ats-resume-checker.jpg',
    ai: '/previews/resumespec-before-after-resume.jpg'
  };
  const chosenPreviewUrl = escapeHtmlAttrValue(`${resolvedOrigin}${routeStaticPreview[tab] || '/og-gold-cv.jpg'}`);
  html = html
    .replace(/<meta\s+name="thumbnail"\s+content="[^"]*"\s*\/?>/i, `<meta name="thumbnail" content="${chosenPreviewUrl}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${chosenPreviewUrl}" />`)
    .replace(/<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:secure_url" content="${chosenPreviewUrl}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${chosenPreviewUrl}" />`);

  return html;
}

export const INDEXNOW_KEY = 'e7a4b9c2f1d84e6a9b3c7d2f5e8a1b4c';

export function buildRobotsTxt(origin = 'https://www.resumespec.com'): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /conta',
    'Disallow: /admin',
    'Disallow: /__seo/',
    '',
    '# Explicitly welcome AI Search & Answer Engines for citations',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    'User-agent: GPTBot',
    'Allow: /',
    'User-agent: ClaudeBot',
    'Allow: /',
    'User-agent: PerplexityBot',
    'Allow: /',
    'User-agent: Google-Extended',
    'Allow: /',
    'User-agent: Bingbot',
    'Allow: /',
    'User-agent: Applebot',
    'Allow: /',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# LLMs discovery: ${cleanOrigin}/llms.txt`,
    ''
  ].join('\n');
}

export function buildSitemapXml(origin = 'https://www.resumespec.com', lastmodDate?: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const lastmod = lastmodDate || new Date().toISOString().split('T')[0];

  const renderAlternates = (pathSlug: string): string => {
    const loc = `${cleanOrigin}${pathSlug}`;
    return [
      ...ALL_SITE_LANGS.map((lng) => {
        const href = lng === 'en' ? loc : `${loc}?lang=${lng}`;
        return `    <xhtml:link rel="alternate" hreflang="${lng}" href="${href}" />`;
      }),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />`
    ].join('\n');
  };

  const renderImageEntries = (routePath: string): string => {
    const map: Record<string, Array<{ file: string; title: string }>> = {
      '/': [
        { file: '/og-gold-cv.jpg', title: 'ResumeSpec Executive Gold A4 Resume Template Preview' },
        { file: '/previews/resumespec-resume-templates.jpg', title: 'ATS Professional, Modern Professional &amp; Reverse Chronological Resume Templates' },
        { file: '/previews/resumespec-europass-cv-english.jpg', title: 'Modern English Europass CV Template Example' },
        { file: '/icon-512.png', title: 'ResumeSpec Official Logo' }
      ],
      '/modelos-cv': [
        { file: '/previews/resumespec-resume-templates.jpg', title: 'ATS-Verified Resume Templates Gallery — ResumeSpec' },
        { file: '/previews/resumespec-executive-resume-studio.jpg', title: 'Harvard Executive A4 Resume Template' },
        { file: '/previews/resumespec-europass-cv-english.jpg', title: 'Europass CV Template in English' }
      ],
      '/resume-templates': [
        { file: '/previews/resumespec-resume-templates.jpg', title: 'ATS Resume Templates Gallery — ResumeSpec' },
        { file: '/previews/resumespec-executive-resume-studio.jpg', title: 'Harvard Executive Resume Template' },
        { file: '/previews/resumespec-europass-cv-english.jpg', title: 'Modern English Europass CV Template' }
      ],
      '/exemplos-cv': [
        { file: '/previews/resumespec-europass-cv-english.jpg', title: 'English Europass CV Example — ResumeSpec' },
        { file: '/og-gold-cv.jpg', title: 'Executive Gold Resume Example — ResumeSpec' }
      ],
      '/modelos-carta': [
        { file: '/previews/resumespec-cover-letter-templates.jpg', title: 'Executive, Modern &amp; Harvard Cover Letter Templates' }
      ],
      '/exemplos-carta': [
        { file: '/previews/resumespec-cover-letter-templates.jpg', title: 'Executive Cover Letter Examples — ResumeSpec' }
      ],
      '/editor': [
        { file: '/previews/resumespec-executive-resume-studio.jpg', title: 'ResumeSpec Live A4 Resume Builder &amp; Editor' }
      ],
      '/resume-builder': [
        { file: '/previews/resumespec-executive-resume-studio.jpg', title: 'ResumeSpec Live Harvard Executive Resume Builder' }
      ],
      '/radar-ats': [
        { file: '/previews/resumespec-ats-resume-checker.jpg', title: 'ATS Radar Compatibility Score &amp; Keyword Check' }
      ],
      '/ats-checker': [
        { file: '/previews/resumespec-ats-resume-checker.jpg', title: 'Free ATS Resume Checker &amp; Missing Keyword Highlights' }
      ],
      '/otimizador-ia': [
        { file: '/previews/resumespec-before-after-resume.jpg', title: 'AI Resume Optimizer Before &amp; After Upgrade' }
      ],
      '/guides/harvard-resume-template': [
        { file: '/previews/resumespec-executive-resume-studio.jpg', title: 'Harvard Resume Template Preview — ResumeSpec' }
      ],
      '/guides/europass-cv-guide': [
        { file: '/previews/resumespec-europass-cv-english.jpg', title: 'Modern English Europass CV Template Preview' }
      ],
      '/guides/ats-resume-guide': [
        { file: '/previews/resumespec-ats-resume-checker.jpg', title: 'ATS Resume Checker &amp; Optimization Preview' }
      ]
    };
    const imgs = map[routePath];
    if (!imgs || imgs.length === 0) return '';
    return imgs
      .map(
        (img) =>
          `    <image:image>\n      <image:loc>${cleanOrigin}${img.file}</image:loc>\n      <image:title>${img.title}</image:title>\n    </image:image>`
      )
      .join('\n');
  };

  const primaryEntries = SEO_ROUTE_CONFIGS.filter((r) => r.indexable).map((route) => {
    const loc = `${cleanOrigin}${route.path}`;
    const imageBlock = renderImageEntries(route.path);
    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      renderAlternates(route.path),
      imageBlock,
      '  </url>'
    ]
      .filter(Boolean)
      .join('\n');
  });

  // High-value English keyword URLs (kept in sync with prerendered dist/ pages)
  const keywordAliasEntries = [
    { path: '/jobs', changefreq: 'daily', priority: '0.95' },
    { path: '/remote-jobs', changefreq: 'daily', priority: '0.9' },
    { path: '/job-tracker', changefreq: 'weekly', priority: '0.9' },
    { path: '/resume-templates', changefreq: 'weekly', priority: '0.9' },
    { path: '/resume-builder', changefreq: 'weekly', priority: '0.9' },
    { path: '/ats-checker', changefreq: 'weekly', priority: '0.9' }
  ].map((alias) =>
    [
      '  <url>',
      `    <loc>${cleanOrigin}${alias.path}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <changefreq>${alias.changefreq}</changefreq>`,
      `    <priority>${alias.priority}</priority>`,
      renderAlternates(alias.path),
      renderImageEntries(alias.path),
      '  </url>'
    ]
      .filter(Boolean)
      .join('\n')
  );

  // Guides index + all competitor comparisons, ATS guides & role guides (6 languages each via hreflang)
  const guidesIndexEntry = [
    '  <url>',
    `    <loc>${cleanOrigin}/guides</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>0.9</priority>',
    renderAlternates('/guides'),
    '  </url>'
  ].join('\n');

  const hubEntries = SEO_HUB_PAGES.map((page) =>
    [
      '  <url>',
      `    <loc>${cleanOrigin}${page.slug}</loc>`,
      `    <lastmod>${page.updatedAt || lastmod}</lastmod>`,
      `    <changefreq>${page.changefreq}</changefreq>`,
      `    <priority>${page.priority}</priority>`,
      renderAlternates(page.slug),
      renderImageEntries(page.slug),
      '  </url>'
    ]
      .filter(Boolean)
      .join('\n')
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml"',
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...primaryEntries,
    ...keywordAliasEntries,
    guidesIndexEntry,
    ...hubEntries,
    '</urlset>',
    ''
  ].join('\n');
}
