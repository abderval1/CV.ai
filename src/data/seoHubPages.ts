import type { SiteLanguageCode } from '../i18n/siteTranslations';

export type SeoHubCategory = 'compare' | 'guide' | 'role';

export interface SeoHubFeatureRow {
  feature: string;
  resumeSpec: string;
  competitor: string;
  winner?: 'resumespec' | 'tie';
}

export interface SeoHubSection {
  heading: string;
  body: string;
  bullets?: string[];
}

export interface SeoHubFaq {
  q: string;
  a: string;
}

export interface SeoHubLocalizedContent {
  title: string;
  metaDescription: string;
  keywords: string;
  eyebrow: string;
  h1: string;
  lead: string;
  ctaLabel: string;
  secondaryCtaLabel: string;
  tableHeading?: string;
  competitorName?: string;
  featureRows?: SeoHubFeatureRow[];
  sections: SeoHubSection[];
  stepsHeading?: string;
  steps?: Array<{ name: string; text: string }>;
  faqs: SeoHubFaq[];
}

export interface SeoHubPageDef {
  slug: string; // e.g. '/compare/resumespec-vs-resume-io'
  category: SeoHubCategory;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  ctaPath: string;
  secondaryCtaPath: string;
  updatedAt: string;
  localized: Record<SiteLanguageCode, SeoHubLocalizedContent>;
}

const ALL_LANGS: SiteLanguageCode[] = ['en', 'pt', 'es', 'fr', 'de', 'it', 'zh'];

const UI_LABELS: Record<
  SiteLanguageCode,
  {
    home: string;
    hub: string;
    hubTitle: string;
    hubDesc: string;
    compareGroup: string;
    guidesGroup: string;
    rolesGroup: string;
    featureCol: string;
    resumeSpecCol: string;
    faqHeading: string;
    relatedHeading: string;
    openApp: string;
    languagesLabel: string;
    updatedLabel: string;
    copyright: string;
    privacyNote: string;
  }
> = {
  en: {
    home: 'Home',
    hub: 'Guides & Comparisons',
    hubTitle: 'ATS Resume Guides, Role Examples & Comparisons — ResumeSpec',
    hubDesc:
      'Compare ResumeSpec vs Resume.io, Zety, NovoResume, Canva & Enhancv. Read practical ATS, Harvard, Europass, Google XYZ, remote job search, and application tracking guides.',
    compareGroup: 'Compare Resume Builders',
    guidesGroup: 'ATS & Career Guides',
    rolesGroup: 'Resume Guides by Role',
    featureCol: 'Feature',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Frequently Asked Questions',
    relatedHeading: 'Explore More Guides & Tools',
    openApp: 'Open ResumeSpec',
    languagesLabel: 'Languages',
    updatedLabel: 'Updated',
    copyright: 'ResumeSpec — AI Resume Builder, ATS Checker, Live Jobs & Application Tracker',
    privacyNote: '100% ATS-verified Word (.docx) & PDF export in 6 languages.'
  },
  pt: {
    home: 'Início',
    hub: 'Guias e Comparações',
    hubTitle: 'Guias de CV ATS, Exemplos por Cargo e Comparações — ResumeSpec',
    hubDesc:
      'Compare ResumeSpec com Resume.io, Zety, NovoResume, Canva e Enhancv. Guias práticos de ATS, modelo Harvard, Europass, fórmula Google XYZ e acompanhamento de candidaturas.',
    compareGroup: 'Comparar Criadores de CV',
    guidesGroup: 'Guias de Carreira e ATS',
    rolesGroup: 'Guias de CV por Cargo',
    featureCol: 'Recurso',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Perguntas Frequentes',
    relatedHeading: 'Explorar Mais Guias e Ferramentas',
    openApp: 'Abrir ResumeSpec',
    languagesLabel: 'Idiomas',
    updatedLabel: 'Atualizado em',
    copyright: 'ResumeSpec — Criador de CV com IA, Radar ATS, Vagas e Gestão de Candidaturas',
    privacyNote: 'Exportação Word (.docx) e PDF 100% compatível com ATS em 6 idiomas.'
  },
  es: {
    home: 'Inicio',
    hub: 'Guías y Comparativas',
    hubTitle: 'Guías de Currículum ATS, Ejemplos y Comparativas — ResumeSpec',
    hubDesc:
      'Compara ResumeSpec frente a Resume.io, Zety, NovoResume, Canva y Enhancv. Guías prácticas de ATS, Harvard, Europass, fórmula Google XYZ y seguimiento de postulaciones.',
    compareGroup: 'Comparar Creadores de CV',
    guidesGroup: 'Guías ATS y Carrera',
    rolesGroup: 'Guías de CV por Puesto',
    featureCol: 'Función',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Preguntas Frecuentes',
    relatedHeading: 'Explorar Más Guías y Herramientas',
    openApp: 'Abrir ResumeSpec',
    languagesLabel: 'Idiomas',
    updatedLabel: 'Actualizado',
    copyright: 'ResumeSpec — Creador de CV con IA, Radar ATS, Empleos y Seguimiento',
    privacyNote: 'Exportación Word (.docx) y PDF compatible con ATS en 6 idiomas.'
  },
  fr: {
    home: 'Accueil',
    hub: 'Guides et Comparatifs',
    hubTitle: 'Guides CV ATS, Exemples et Comparatifs — ResumeSpec',
    hubDesc:
      'Comparez ResumeSpec à Resume.io, Zety, NovoResume, Canva et Enhancv. Guides ATS, modèle Harvard, Europass, méthode Google XYZ et suivi des candidatures.',
    compareGroup: 'Comparer les Outils CV',
    guidesGroup: 'Guides ATS et Carrière',
    rolesGroup: 'Guides CV par Métier',
    featureCol: 'Fonctionnalité',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Questions Fréquentes',
    relatedHeading: 'Explorer Plus de Guides et Outils',
    openApp: 'Ouvrir ResumeSpec',
    languagesLabel: 'Langues',
    updatedLabel: 'Mis à jour',
    copyright: 'ResumeSpec — Créateur de CV IA, Radar ATS, Emplois et Suivi',
    privacyNote: 'Export Word (.docx) et PDF compatible ATS en 6 langues.'
  },
  de: {
    home: 'Startseite',
    hub: 'Ratgeber & Vergleiche',
    hubTitle: 'ATS-Lebenslauf-Ratgeber & Vergleiche — ResumeSpec',
    hubDesc:
      'Vergleichen Sie ResumeSpec mit Resume.io, Zety, NovoResume, Canva und Enhancv. Praxisratgeber zu ATS, Harvard-CV, Europass, Google-XYZ-Formel und Bewerbungstracking.',
    compareGroup: 'Lebenslauf-Tools vergleichen',
    guidesGroup: 'ATS- & Karriere-Ratgeber',
    rolesGroup: 'Lebenslauf-Guides nach Beruf',
    featureCol: 'Funktion',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Häufige Fragen',
    relatedHeading: 'Weitere Ratgeber & Tools',
    openApp: 'ResumeSpec öffnen',
    languagesLabel: 'Sprachen',
    updatedLabel: 'Aktualisiert',
    copyright: 'ResumeSpec — KI-Lebenslauf-Builder, ATS-Check, Jobs & Bewerbungstracker',
    privacyNote: 'ATS-konformer Word- (.docx) & PDF-Export in 6 Sprachen.'
  },
  it: {
    home: 'Home',
    hub: 'Guide e Confronti',
    hubTitle: 'Guide Curriculum ATS, Esempi e Confronti — ResumeSpec',
    hubDesc:
      'Confronta ResumeSpec con Resume.io, Zety, NovoResume, Canva ed Enhancv. Guide pratiche ATS, Harvard, Europass, formula Google XYZ e monitoraggio candidature.',
    compareGroup: 'Confronta Builder CV',
    guidesGroup: 'Guide ATS e Carriera',
    rolesGroup: 'Guide CV per Ruolo',
    featureCol: 'Funzionalità',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: 'Domande Frequenti',
    relatedHeading: 'Esplora Altre Guide e Strumenti',
    openApp: 'Apri ResumeSpec',
    languagesLabel: 'Lingue',
    updatedLabel: 'Aggiornato',
    copyright: 'ResumeSpec — CV Builder IA, Radar ATS, Lavoro e Tracker Candidature',
    privacyNote: 'Esportazione Word (.docx) e PDF compatibile ATS in 6 lingue.'
  },
  zh: {
    home: '首页',
    hub: '简历指南与工具对比',
    hubTitle: 'ATS 简历指南、各岗位范例与平台对比 — ResumeSpec',
    hubDesc:
      '全方位对比 ResumeSpec 与 Resume.io、Zety、NovoResume、Canva 及 Enhancv。阅读 ATS 筛选、哈佛模板、Europass、Google XYZ 写法及全球远程求职实用指南。',
    compareGroup: '简历工具对比',
    guidesGroup: 'ATS 与求职指南',
    rolesGroup: '按职位查看简历指南',
    featureCol: '核心功能',
    resumeSpecCol: 'ResumeSpec',
    faqHeading: '常见问题',
    relatedHeading: '探索更多指南与工具',
    openApp: '打开 ResumeSpec',
    languagesLabel: '语言版本',
    updatedLabel: '更新于',
    copyright: 'ResumeSpec — AI 简历制作、ATS 检测、全球招聘与求职追踪',
    privacyNote: '支持包含简体中文在内的 7 种语言导出 100% 兼容 ATS 的 Word (.docx) 与 PDF。'
  }
};

function makeComparisonPage(opts: {
  slug: string;
  competitor: string;
  weaknessEn: string;
  weaknessPt: string;
  weaknessEs: string;
  weaknessFr: string;
  weaknessDe: string;
  weaknessIt: string;
  weaknessZh: string;
  rows: Array<{
    feature: Record<SiteLanguageCode, string>;
    resumeSpec: Record<SiteLanguageCode, string>;
    competitor: Record<SiteLanguageCode, string>;
  }>;
}): SeoHubPageDef {
  const c = opts.competitor;
  const makeLoc = (
    lang: SiteLanguageCode,
    copy: {
      title: string;
      desc: string;
      kw: string;
      eyebrow: string;
      h1: string;
      lead: string;
      cta: string;
      cta2: string;
      table: string;
      whyH: string;
      whyB: string;
      bullets: string[];
      switchH: string;
      switchB: string;
      steps: Array<{ name: string; text: string }>;
      faq: SeoHubFaq[];
    }
  ): SeoHubLocalizedContent => ({
    title: copy.title,
    metaDescription: copy.desc,
    keywords: copy.kw,
    eyebrow: copy.eyebrow,
    h1: copy.h1,
    lead: copy.lead,
    ctaLabel: copy.cta,
    secondaryCtaLabel: copy.cta2,
    tableHeading: copy.table,
    competitorName: c,
    featureRows: opts.rows.map((r) => ({
      feature: r.feature[lang],
      resumeSpec: r.resumeSpec[lang],
      competitor: r.competitor[lang],
      winner: 'resumespec'
    })),
    sections: [
      { heading: copy.whyH, body: copy.whyB, bullets: copy.bullets },
      { heading: copy.switchH, body: copy.switchB }
    ],
    stepsHeading:
      lang === 'pt'
        ? `Como migrar do ${c} para o ResumeSpec em 3 minutos`
        : lang === 'es'
          ? `Cómo pasar de ${c} a ResumeSpec en 3 minutos`
          : lang === 'fr'
            ? `Comment passer de ${c} à ResumeSpec en 3 minutes`
            : lang === 'de'
              ? `In 3 Minuten von ${c} zu ResumeSpec wechseln`
              : lang === 'it'
                ? `Come passare da ${c} a ResumeSpec in 3 minuti`
                : lang === 'zh'
                  ? `3 分钟从 ${c} 迁移至 ResumeSpec`
                  : `How to Switch from ${c} to ResumeSpec in 3 Minutes`,
    steps: copy.steps,
    faqs: copy.faq
  });

  return {
    slug: opts.slug,
    category: 'compare',
    priority: '0.9',
    changefreq: 'weekly',
    ctaPath: '/resume-builder',
    secondaryCtaPath: '/ats-checker',
    updatedAt: '2026-12-30',
    localized: {
      en: makeLoc('en', {
        title: `ResumeSpec vs ${c} (2027) — Best ${c} Alternative`,
        desc: `Compare ResumeSpec vs ${c} side by side. Get native Word (.docx), real-time ATS Radar, matched global jobs, job tracker, and 5-language AI in one studio.`,
        kw: `${c.toLowerCase()} alternative, resumespec vs ${c.toLowerCase()}, better than ${c.toLowerCase()}, ats resume builder, editable word docx resume`,
        eyebrow: `Honest 2027 Comparison`,
        h1: `ResumeSpec vs ${c}: Which Resume Builder Actually Gets More Interviews?`,
        lead: `Unlike ${c}, which ${opts.weaknessEn}, ResumeSpec combines ATS-verified A4 templates, editable Word (.docx), live matched remote jobs, a full Job Application Tracker, and 5-language AI translation in one place.`,
        cta: 'Try ResumeSpec Free',
        cta2: 'Run Free ATS Check',
        table: `Feature-by-Feature: ResumeSpec vs ${c}`,
        whyH: `Why Global Professionals Switch from ${c} to ResumeSpec`,
        whyB: `Building a good-looking PDF is no longer enough. Recruiters filter applications through Workday, Greenhouse, Taleo, and Lever before a human ever reads your name.`,
        bullets: [
          'True OpenXML Word (.docx) + print-ready PDF export with clean single-column ATS reading order.',
          'Built-in ATS Radar scores your resume against real job descriptions and surfaces missing keywords.',
          'Live remote & global job matching paired with a Kanban & List Job Application Tracker.',
          'One-click AI translation across English, Portuguese, Spanish, French, German, and Italian.',
          'Google XYZ achievement rewriting, tailored cover letters, LinkedIn optimizer, and STAR interview prep.'
        ],
        switchH: `Keep Your Existing ${c} PDF — Upgrade It Automatically`,
        switchB: `Export your existing resume PDF from ${c}, drop it into ResumeSpec Import, and our parser converts every job, skill, and metric into an editable ATS-safe template without retyping.`,
        steps: [
          { name: `Export your PDF from ${c}`, text: 'Download your current resume file in PDF or DOCX format.' },
          { name: 'Import into ResumeSpec', text: 'Upload it to ResumeSpec so AI extracts your experience, skills, and education cleanly.' },
          { name: 'Run ATS Radar & export', text: 'Match keywords for your target role, track the application, and export Word (.docx) or PDF.' }
        ],
        faq: [
          {
            q: `Is ResumeSpec a better alternative to ${c}?`,
            a: `For ATS compatibility, editable Word (.docx) exports, multilingual AI translation, matched remote jobs, and built-in application tracking, ResumeSpec covers the full job search workflow rather than just resume layout.`
          },
          {
            q: `Can I import a resume I already built on ${c}?`,
            a: `Yes. Upload your ${c} PDF or DOCX directly into ResumeSpec and switch to any Harvard, Europass, or Executive A4 template in seconds.`
          },
          {
            q: 'Does ResumeSpec export clean Word (.docx) files?',
            a: 'Yes. Every template exports to fully editable OpenXML Word (.docx) and high-resolution PDF without broken floating text boxes.'
          }
        ]
      }),
      pt: makeLoc('pt', {
        title: `ResumeSpec vs ${c} (2027) — Melhor Alternativa ao ${c}`,
        desc: `Compare ResumeSpec vs ${c}. Word (.docx) editável, Radar ATS em tempo real, vagas remotas compatíveis, tracker de candidaturas e tradução IA em 6 idiomas.`,
        kw: `alternativa ao ${c.toLowerCase()}, resumespec vs ${c.toLowerCase()}, melhor que ${c.toLowerCase()}, criar curriculo ats, cv word docx`,
        eyebrow: 'Comparação Real 2027',
        h1: `ResumeSpec vs ${c}: Qual Criador de Currículo Gera Mais Entrevistas?`,
        lead: `Ao contrário do ${c}, que ${opts.weaknessPt}, o ResumeSpec reúne modelos A4 compatíveis com ATS, Word (.docx) editável, vagas remotas compatíveis, gestor de candidaturas e IA em 6 idiomas.`,
        cta: 'Experimentar Grátis',
        cta2: 'Testar CV no Radar ATS',
        table: `Comparação Direta: ResumeSpec vs ${c}`,
        whyH: `Por Que Profissionais Trocam o ${c} pelo ResumeSpec`,
        whyB: `Um PDF bonito já não basta: os recrutadores usam Workday, Greenhouse, Taleo e Gupy antes de ler o seu nome.`,
        bullets: [
          'Exportação nativa Word (.docx) editável e PDF de alta resolução compatíveis com leitores ATS.',
          'Radar ATS em tempo real que compara o seu CV com a descrição real da vaga.',
          'Vagas remotas e globais com pontuação de compatibilidade + Tracker de Candidaturas.',
          'Tradução com IA em Português, Inglês, Espanhol, Francês, Alemão e Italiano.',
          'Reescrita Google XYZ, Carta de Apresentação, Otimizador de LinkedIn e Simulador STAR.'
        ],
        switchH: `Importe o Seu PDF do ${c} Sem Redigitar Nada`,
        switchB: `Exporte o seu currículo atual do ${c} e carregue-o no ResumeSpec. Toda a experiência, competências e formação ficam prontas em formato ATS editável.`,
        steps: [
          { name: `Exporte o PDF do ${c}`, text: 'Descarregue o seu currículo atual em PDF ou Word.' },
          { name: 'Importe no ResumeSpec', text: 'A IA extrai automaticamente experiências, competências e métricas.' },
          { name: 'Otimize e candidate-se', text: 'Passe no Radar ATS, acompanhe no Tracker e exporte em Word (.docx) ou PDF.' }
        ],
        faq: [
          {
            q: `O ResumeSpec é melhor alternativa ao ${c}?`,
            a: `Sim para quem procura aprovação em sistemas ATS, Word (.docx) editável, tradução multilingue, vagas globais e acompanhamento completo de candidaturas no mesmo lugar.`
          },
          {
            q: `Posso importar o currículo que fiz no ${c}?`,
            a: `Sim. Basta carregar o PDF ou DOCX exportado do ${c} e aplicar qualquer modelo Harvard, Europass ou Executivo A4.`
          }
        ]
      }),
      es: makeLoc('es', {
        title: `ResumeSpec vs ${c} (2027) — Mejor Alternativa a ${c}`,
        desc: `Compara ResumeSpec vs ${c}. Word (.docx) editable, Radar ATS en tiempo real, empleos remotos compatibles, tracker de postulaciones e IA en 6 idiomas.`,
        kw: `alternativa a ${c.toLowerCase()}, resumespec vs ${c.toLowerCase()}, mejor que ${c.toLowerCase()}, crear curriculum ats`,
        eyebrow: 'Comparativa 2027',
        h1: `ResumeSpec vs ${c}: ¿Cuál Consigue Más Entrevistas?`,
        lead: `A diferencia de ${c}, que ${opts.weaknessEs}, ResumeSpec une plantillas A4 verificadas para ATS, Word (.docx) editable, vacantes remotas, tracker de candidaturas e IA en 6 idiomas.`,
        cta: 'Probar Gratis',
        cta2: 'Analizar CV en Radar ATS',
        table: `Comparativa Directa: ResumeSpec vs ${c}`,
        whyH: `Por Qué los Profesionales Cambian de ${c} a ResumeSpec`,
        whyB: `Las empresas filtran cada candidatura con Workday, Greenhouse, Taleo y Lever antes de revisarla manualmente.`,
        bullets: [
          'Exportación real a Word (.docx) editable y PDF de alta resolución con lectura ATS limpia.',
          'Radar ATS en vivo que detecta palabras clave faltantes frente a cualquier oferta.',
          'Ofertas remotas e internacionales con porcentaje de afinidad y Tracker de Postulaciones.',
          'Traducción completa con IA en 6 idiomas y fórmula Google XYZ.'
        ],
        switchH: `Importa tu PDF de ${c} en Segundos`,
        switchB: `Sube tu currículum actual desde ${c} y conviértelo en una plantilla ATS editable sin volver a escribir tu historial.`,
        steps: [
          { name: `Exporta tu PDF de ${c}`, text: 'Descarga tu currículum actual en PDF o DOCX.' },
          { name: 'Impórtalo en ResumeSpec', text: 'La IA estructura toda tu experiencia y logros.' },
          { name: 'Optimiza y descarga', text: 'Verifica el puntaje ATS y exporta en Word (.docx) o PDF.' }
        ],
        faq: [
          {
            q: `¿ResumeSpec supera a ${c} en compatibilidad ATS?`,
            a: 'Sí. Incluye Radar ATS en tiempo real y exportación Word (.docx) limpia sin cuadros flotantes problemáticos.'
          }
        ]
      }),
      fr: makeLoc('fr', {
        title: `ResumeSpec vs ${c} (2027) — Meilleure Alternative à ${c}`,
        desc: `Comparez ResumeSpec vs ${c}. Word (.docx) modifiable, Radar ATS en direct, offres télétravail compatibles, suivi de candidatures et IA en 6 langues.`,
        kw: `alternative ${c.toLowerCase()}, resumespec vs ${c.toLowerCase()}, creer cv ats word`,
        eyebrow: 'Comparatif 2027',
        h1: `ResumeSpec vs ${c} : Quel Créateur de CV Décroche Plus d’Entretiens ?`,
        lead: `Contrairement à ${c}, qui ${opts.weaknessFr}, ResumeSpec réunit modèles A4 ATS, Word (.docx) modifiable, offres en télétravail, suivi de candidatures et IA multilingue.`,
        cta: 'Essayer Gratuitement',
        cta2: 'Tester mon Score ATS',
        table: `Comparaison : ResumeSpec vs ${c}`,
        whyH: `Pourquoi Passer de ${c} à ResumeSpec`,
        whyB: `Workday, Greenhouse et Taleo filtrent automatiquement les CV avant toute lecture humaine.`,
        bullets: [
          'Export Word (.docx) vraiment modifiable et PDF haute qualité compatible ATS.',
          'Radar ATS en temps réel pour détecter les mots-clés manquants.',
          'Offres mondiales en télétravail et tableau de suivi des candidatures intégré.',
          'Traduction IA en 6 langues et réécriture Google XYZ.'
        ],
        switchH: `Importez Votre CV ${c} Sans Tout Réécrire`,
        switchB: `Téléchargez votre PDF depuis ${c} et importez-le directement dans ResumeSpec pour passer sur un modèle ATS optimisé.`,
        steps: [
          { name: `Exportez depuis ${c}`, text: 'Récupérez votre CV actuel au format PDF ou DOCX.' },
          { name: 'Importez dans ResumeSpec', text: 'Notre IA extrait chaque expérience et compétence.' },
          { name: 'Vérifiez ATS & exportez', text: 'Suivez vos candidatures et téléchargez en Word ou PDF.' }
        ],
        faq: [
          {
            q: `Puis-je importer un CV créé avec ${c} ?`,
            a: 'Oui, l’import PDF/DOCX convertit automatiquement votre CV vers nos modèles ATS.'
          }
        ]
      }),
      de: makeLoc('de', {
        title: `ResumeSpec vs ${c} (2027) — Beste ${c} Alternative`,
        desc: `ResumeSpec vs ${c} im Vergleich: Bearbeitbares Word (.docx), Echtzeit-ATS-Radar, Remote-Jobs, Bewerbungstracker und KI-Übersetzung in 6 Sprachen.`,
        kw: `${c.toLowerCase()} alternative, resumespec vs ${c.toLowerCase()}, ats lebenslauf builder`,
        eyebrow: 'Vergleich 2027',
        h1: `ResumeSpec vs ${c}: Welcher Lebenslauf-Builder Bringt Mehr Interviews?`,
        lead: `Im Gegensatz zu ${c}, das ${opts.weaknessDe}, vereint ResumeSpec ATS-geprüfte A4-Vorlagen, bearbeitbares Word (.docx), passende Remote-Jobs, Bewerbungstracker und KI in 6 Sprachen.`,
        cta: 'Kostenlos Testen',
        cta2: 'ATS-Check Starten',
        table: `Direktvergleich: ResumeSpec vs ${c}`,
        whyH: `Warum Profis von ${c} zu ResumeSpec Wechseln`,
        whyB: `Bewerbungen durchlaufen heute zuerst Workday, Greenhouse und Taleo, bevor Recruiter sie sehen.`,
        bullets: [
          'Echter bearbeitbarer Word-(.docx)- und PDF-Export mit sauberer ATS-Lesereihenfolge.',
          'Echtzeit-ATS-Radar zeigt fehlende Keywords sofort an.',
          'Passende internationale Remote-Jobs und integrierter Bewerbungstracker.',
          'KI-Übersetzung in 6 Sprachen und Google-XYZ-Formulierungen.'
        ],
        switchH: `Vorhandenen ${c}-Lebenslauf Direkt Importieren`,
        switchB: `Laden Sie Ihr ${c}-PDF hoch und übernehmen Sie alle Stationen automatisch in eine ATS-sichere Vorlage.`,
        steps: [
          { name: `PDF aus ${c} exportieren`, text: 'Laden Sie Ihren aktuellen Lebenslauf herunter.' },
          { name: 'In ResumeSpec importieren', text: 'Alle Erfahrungen und Skills werden automatisch strukturiert.' },
          { name: 'ATS prüfen & exportieren', text: 'Optimieren, tracken und als Word (.docx) oder PDF speichern.' }
        ],
        faq: [
          {
            q: `Ist ResumeSpec eine gute Alternative zu ${c}?`,
            a: 'Ja — besonders für ATS-Kompatibilität, bearbeitbares Word (.docx), mehrsprachige KI und integriertes Bewerbungstracking.'
          }
        ]
      }),
      it: makeLoc('it', {
        title: `ResumeSpec vs ${c} (2027) — Migliore Alternativa a ${c}`,
        desc: `Confronta ResumeSpec vs ${c}: Word (.docx) modificabile, Radar ATS in tempo reale, offerte remote, tracker candidature e IA in 6 lingue.`,
        kw: `alternativa a ${c.toLowerCase()}, resumespec vs ${c.toLowerCase()}, curriculum ats word`,
        eyebrow: 'Confronto 2027',
        h1: `ResumeSpec vs ${c}: Quale Builder Genera Più Colloqui?`,
        lead: `A differenza di ${c}, che ${opts.weaknessIt}, ResumeSpec unisce modelli A4 ATS, Word (.docx) modificabile, offerte remote, tracker candidature e IA in 6 lingue.`,
        cta: 'Prova Gratis',
        cta2: 'Verifica Punteggio ATS',
        table: `Confronto Diretto: ResumeSpec vs ${c}`,
        whyH: `Perché Passare da ${c} a ResumeSpec`,
        whyB: `I recruiter filtrano ogni candidatura tramite Workday, Greenhouse e Taleo prima della lettura umana.`,
        bullets: [
          'Esportazione reale in Word (.docx) modificabile e PDF ad alta risoluzione ATS-ready.',
          'Radar ATS in tempo reale per individuare le parole chiave mancanti.',
          'Offerte remote globali e tracker delle candidature integrato.',
          'Traduzione IA in 6 lingue e riscrittura Google XYZ.'
        ],
        switchH: `Importa il Tuo PDF da ${c} in Pochi Secondi`,
        switchB: `Carica il tuo curriculum esportato da ${c} e convertilo automaticamente in un formato ATS modificabile.`,
        steps: [
          { name: `Esporta da ${c}`, text: 'Scarica il tuo curriculum attuale in PDF o DOCX.' },
          { name: 'Importa in ResumeSpec', text: 'L’IA estrae esperienze, competenze e titoli in automatico.' },
          { name: 'Controlla ATS ed esporta', text: 'Monitora la candidatura e scarica in Word (.docx) o PDF.' }
        ],
        faq: [
          {
            q: `Posso importare il CV creato su ${c}?`,
            a: 'Sì, puoi caricare il PDF/DOCX e passarlo subito a un modello ATS ottimizzato.'
          }
        ]
      }),
      zh: makeLoc('zh', {
        title: `ResumeSpec vs ${c} (2027) — 更佳的 ${c} 替代方案`,
        desc: `全面对比 ResumeSpec 与 ${c}：原生可编辑 Word (.docx)、实时 ATS 雷达、全球远程职位匹配、求职投递追踪器与多语言 AI 翻译（支持简体中文）。`,
        kw: `${c.toLowerCase()}替代工具, resumespec对比${c.toLowerCase()}, ats简历生成器, 可编辑word简历`,
        eyebrow: '2027 客观对比',
        h1: `ResumeSpec vs ${c}：哪款简历工具真正能帮您斩获更多面试？`,
        lead: `与 ${c}（${opts.weaknessZh}）不同，ResumeSpec 将通过 ATS 验证的 A4 模板、可编辑 Word (.docx)、实时全球职位匹配、求职投递追踪器与 AI 多语言翻译集于一体。`,
        cta: '免费试用 ResumeSpec',
        cta2: '免费检测 ATS 评分',
        table: `功能逐项对比：ResumeSpec vs ${c}`,
        whyH: `为什么全球求职者从 ${c} 转向 ResumeSpec`,
        whyB: `仅有一份外观精美的 PDF 已远远不够。现代企业在人工浏览前都会先通过 Workday、Greenhouse、Taleo 与 Lever 自动初筛。`,
        bullets: [
          '原生 OpenXML Word (.docx) 与高清晰度矢量 PDF 导出，具备清晰的单栏 ATS 阅读顺序。',
          '内置 ATS 雷达可实时对照真实职位描述打分，并标出缺失核心关键词。',
          '实时全球与远程岗位匹配，搭配看板与列表双视图求职投递追踪器。',
          '一键 AI 翻译涵盖简体中文、英语、葡萄牙语、西班牙语、法语、德语和意大利语。',
          '支持 Google XYZ 成果改写、定制求职信、LinkedIn 优化及 STAR 面试模拟。'
        ],
        switchH: `保留您现有的 ${c} PDF 简历，自动智能升级`,
        switchB: `直接从 ${c} 导出当前 PDF 简历并拖入 ResumeSpec 导入工具，AI 将自动解析工作经历、技能与量化数据，无需重新逐字输入。`,
        steps: [
          { name: `从 ${c} 导出简历 PDF`, text: '下载您现有的 PDF 或 DOCX 格式简历。' },
          { name: '导入 ResumeSpec', text: '上传后由 AI 自动提取结构化的工作经历、教育背景与核心技能。' },
          { name: 'ATS 检测并导出', text: '对照目标岗位补全关键词，追踪投递进度并导出 Word (.docx) 或 PDF。' }
        ],
        faq: [
          {
            q: `ResumeSpec 是比 ${c} 更好的选择吗？`,
            a: '在 ATS 解析兼容度、可编辑 Word (.docx) 导出、包含中文在内的多语言 AI 翻译以及求职投递全流程管理方面，ResumeSpec 提供了更完整的工作流。'
          },
          {
            q: `我可以直接导入在 ${c} 制作的简历吗？`,
            a: `可以。直接上传您的 ${c} PDF 或 DOCX 文件，几秒钟内即可切换为哈佛、Europass 或高管 A4 模板。`
          }
        ]
      })
    }
  };
}

function makeRolePage(opts: {
  slug: string;
  role: Record<SiteLanguageCode, string>;
  skills: Record<SiteLanguageCode, string[]>;
  exampleBullet: Record<SiteLanguageCode, string>;
}): SeoHubPageDef {
  const buildLoc = (lang: SiteLanguageCode): SeoHubLocalizedContent => {
    const role = opts.role[lang];
    const skills = opts.skills[lang];
    const bullet = opts.exampleBullet[lang];
    if (lang === 'pt') {
      return {
        title: `Currículo de ${role}: Modelo ATS & Exemplo 2027 — ResumeSpec`,
        metaDescription: `Crie um currículo de ${role} aprovado em ATS. Competências-chave, exemplo Google XYZ pronto e exportação Word (.docx) e PDF.`,
        keywords: `curriculo ${role.toLowerCase()}, modelo cv ${role.toLowerCase()}, exemplo curriculo ${role.toLowerCase()}, ats`,
        eyebrow: 'Guia de CV por Cargo',
        h1: `Como Fazer um Currículo de ${role} Aprovado em ATS (2027)`,
        lead: `Veja exatamente quais palavras-chave os recrutadores e filtros Workday procuram num CV de ${role}, copie um exemplo no método Google XYZ e gere o seu em minutos.`,
        ctaLabel: `Criar CV de ${role}`,
        secondaryCtaLabel: 'Testar no Radar ATS',
        sections: [
          { heading: `Competências Essenciais para ${role}`, body: `Inclua estes termos naturalmente no resumo executivo e na experiência profissional para subir o seu score ATS:`, bullets: skills },
          { heading: 'Exemplo de Conquista (Fórmula Google XYZ)', body: bullet }
        ],
        faqs: [
          { q: `Qual o melhor formato para currículo de ${role}?`, a: 'Um layout A4 de coluna única (como Harvard ou Executivo ATS) exportado em Word (.docx) ou PDF vetorial garante leitura perfeita pelos recrutadores.' }
        ]
      };
    }
    if (lang === 'es') {
      return {
        title: `Currículum de ${role}: Plantilla ATS y Ejemplo 2027 — ResumeSpec`,
        metaDescription: `Crea un currículum de ${role} optimizado para ATS. Habilidades clave, ejemplo Google XYZ y exportación Word (.docx) y PDF.`,
        keywords: `curriculum ${role.toLowerCase()}, plantilla cv ${role.toLowerCase()}, ejemplo curriculum ${role.toLowerCase()}`,
        eyebrow: 'Guía de CV por Puesto',
        h1: `Cómo Crear un Currículum de ${role} Aprobado por ATS (2027)`,
        lead: `Descubre las palabras clave exactas que buscan los reclutadores para ${role} y transforma tus logros con la fórmula Google XYZ.`,
        ctaLabel: `Crear CV de ${role}`,
        secondaryCtaLabel: 'Probar Radar ATS',
        sections: [
          { heading: `Habilidades Clave para ${role}`, body: `Incluye estas competencias de forma natural en tu perfil y experiencia:`, bullets: skills },
          { heading: 'Ejemplo de Logro (Fórmula Google XYZ)', body: bullet }
        ],
        faqs: [
          { q: `¿Qué plantilla ATS funciona mejor para ${role}?`, a: 'Un formato A4 limpio compatible con Workday y Greenhouse, exportable en Word (.docx) y PDF.' }
        ]
      };
    }
    if (lang === 'fr') {
      return {
        title: `CV ${role} : Modèle ATS et Exemple 2027 — ResumeSpec`,
        metaDescription: `Créez un CV ${role} optimisé ATS. Compétences clés, exemple Google XYZ et export Word (.docx) et PDF.`,
        keywords: `cv ${role.toLowerCase()}, modele cv ${role.toLowerCase()}, exemple cv ${role.toLowerCase()}`,
        eyebrow: 'Guide CV par Métier',
        h1: `Comment Rédiger un CV de ${role} Optimisé ATS (2027)`,
        lead: `Intégrez les mots-clés recherchés pour le poste de ${role} et transformez vos réalisations grâce à la méthode Google XYZ.`,
        ctaLabel: `Créer mon CV ${role}`,
        secondaryCtaLabel: 'Vérifier le Score ATS',
        sections: [
          { heading: `Compétences Clés pour ${role}`, body: `Mettez ces compétences en avant dans votre résumé et vos expériences :`, bullets: skills },
          { heading: 'Exemple de Réalisation (Google XYZ)', body: bullet }
        ],
        faqs: [
          { q: `Quel format choisir pour un CV de ${role} ?`, a: 'Un modèle A4 épuré compatible Workday et Taleo, exportable en Word (.docx) et PDF.' }
        ]
      };
    }
    if (lang === 'de') {
      return {
        title: `Lebenslauf ${role}: ATS-Vorlage & Beispiel 2027 — ResumeSpec`,
        metaDescription: `Erstellen Sie einen ATS-sicheren Lebenslauf als ${role}. Wichtige Skills, Google-XYZ-Beispiel sowie Word- (.docx) und PDF-Export.`,
        keywords: `lebenslauf ${role.toLowerCase()}, vorlage ${role.toLowerCase()}, muster lebenslauf ${role.toLowerCase()}`,
        eyebrow: 'Berufs-Ratgeber',
        h1: `Lebenslauf als ${role}: ATS-optimiertes Muster (2027)`,
        lead: `Diese Keywords und messbaren Erfolge überzeugen Recruiter und ATS-Systeme bei Bewerbungen als ${role}.`,
        ctaLabel: `${role}-CV Erstellen`,
        secondaryCtaLabel: 'ATS-Score Prüfen',
        sections: [
          { heading: `Wichtige Fähigkeiten für ${role}`, body: `Integrieren Sie diese Begriffe gezielt in Profil und Berufserfahrung:`, bullets: skills },
          { heading: 'Beispiel für messbare Erfolge (Google XYZ)', body: bullet }
        ],
        faqs: [
          { q: `Welches Format passt für ${role}?`, a: 'Ein übersichtliches A4-Layout (Harvard oder Executive ATS) mit sauberem Word- (.docx) und PDF-Export.' }
        ]
      };
    }
    if (lang === 'it') {
      return {
        title: `Curriculum ${role}: Modello ATS ed Esempio 2027 — ResumeSpec`,
        metaDescription: `Crea un curriculum da ${role} ottimizzato per ATS. Competenze chiave, esempio Google XYZ ed export Word (.docx) e PDF.`,
        keywords: `curriculum ${role.toLowerCase()}, modello cv ${role.toLowerCase()}, esempio curriculum ${role.toLowerCase()}`,
        eyebrow: 'Guida CV per Ruolo',
        h1: `Come Scrivere un Curriculum da ${role} Approvato da ATS (2027)`,
        lead: `Scopri le competenze chiave cercate dai recruiter per ${role} e quantifica i risultati con la formula Google XYZ.`,
        ctaLabel: `Crea CV ${role}`,
        secondaryCtaLabel: 'Testa Punteggio ATS',
        sections: [
          { heading: `Competenze Essenziali per ${role}`, body: `Inserisci questi termini nel profilo e nelle esperienze rilevanti:`, bullets: skills },
          { heading: 'Esempio di Risultato (Google XYZ)', body: bullet }
        ],
        faqs: [
          { q: `Qual è il formato migliore per ${role}?`, a: 'Un layout A4 ordinato compatibile con Workday e Greenhouse, esportabile in Word (.docx) e PDF.' }
        ]
      };
    }
    if (lang === 'zh') {
      return {
        title: `${role}简历模板、核心关键词与高分范例 (2027) — ResumeSpec`,
        metaDescription: `制作通过 ATS 筛选的${role}专业简历。包含高频技术关键词、Google XYZ 量化成果范例及可编辑 Word (.docx) 与 PDF 一键导出。`,
        keywords: `${role}简历, ${role}简历模板, ${role}英文简历范例, ats${role}关键词`,
        eyebrow: '分岗位简历指南',
        h1: `如何撰写高分通过 ATS 的${role}简历 (2027)`,
        lead: `精准掌握跨国名企与 Workday、Greenhouse 等系统在筛选${role}时重点关注的核心词条，并套用 Google XYZ 公式提升面试转化率。`,
        ctaLabel: `制作${role}简历`,
        secondaryCtaLabel: '用 ATS 雷达检测',
        sections: [
          {
            heading: `${role}简历必备高权重关键词`,
            body: `建议将以下核心能力自然融入个人总结与工作成果要点中，以提升 ATS 匹配分：`,
            bullets: skills
          },
          {
            heading: '高分量化成果示例 (Google XYZ 公式)',
            body: bullet
          }
        ],
        faqs: [
          {
            q: `${role}最适合使用哪种简历版式？`,
            a: '采用清晰单栏、按时间倒序排列的 A4 哈佛或高管专业模板，并导出为可编辑 Word (.docx) 或矢量 PDF，可确保 ATS 与招聘经理零障碍阅读。'
          }
        ]
      };
    }
    return {
      title: `${role} Resume Template, Keywords & Example (2027) — ResumeSpec`,
      metaDescription: `Build an ATS-verified ${role} resume with the right keywords, a quantified Google XYZ bullet example, and instant Word (.docx) & PDF export.`,
      keywords: `${role.toLowerCase()} resume, ${role.toLowerCase()} resume template, ${role.toLowerCase()} cv example, ats ${role.toLowerCase()} keywords`,
      eyebrow: 'Role Resume Guide',
      h1: `How to Write an ATS-Winning ${role} Resume (2027)`,
      lead: `Stand out in Workday, Greenhouse, and Lever screens with the exact keywords, structure, and Google XYZ metric formula recruiters expect for ${role} candidates.`,
      ctaLabel: `Build ${role} Resume`,
      secondaryCtaLabel: 'Scan with ATS Radar',
      sections: [
        {
          heading: `High-Impact Keywords for ${role} Resumes`,
          body: `Place these core skills inside your executive summary and work-experience bullets so ATS parsers rank your profile accurately:`,
          bullets: skills
        },
        {
          heading: 'Proven Achievement Bullet (Google XYZ Formula)',
          body: bullet
        }
      ],
      faqs: [
        {
          q: `What is the best resume format for a ${role}?`,
          a: `A clean, reverse-chronological A4 template (Harvard or Executive ATS) exported as editable Word (.docx) or vector PDF gives both parsers and hiring managers instant clarity.`
        },
        {
          q: `How do I tailor my ${role} resume to each job posting?`,
          a: 'Paste the job description into ResumeSpec ATS Radar to highlight missing keywords, apply AI-rewritten XYZ bullets, and track every application in one board.'
        }
      ]
    };
  };

  return {
    slug: opts.slug,
    category: 'role',
    priority: '0.85',
    changefreq: 'monthly',
    ctaPath: '/resume-templates',
    secondaryCtaPath: '/ats-checker',
    updatedAt: '2026-12-30',
    localized: {
      en: buildLoc('en'),
      pt: buildLoc('pt'),
      es: buildLoc('es'),
      fr: buildLoc('fr'),
      de: buildLoc('de'),
      it: buildLoc('it'),
      zh: buildLoc('zh')
    }
  };
}

const COMMON_ROWS = (compWord: string, compAts: string, compJobs: string, compTracker: string, compLang: string) => [
  {
    feature: {
      en: 'Editable Word (.docx) + PDF Export',
      pt: 'Exportação Word (.docx) Editável + PDF',
      es: 'Exportación Word (.docx) Editable + PDF',
      fr: 'Export Word (.docx) Modifiable + PDF',
      de: 'Bearbeitbarer Word-(.docx)- & PDF-Export',
      it: 'Export Word (.docx) Modificabile + PDF',
      zh: '可编辑 Word (.docx) 与 PDF 导出'
    },
    resumeSpec: {
      en: 'Included (OpenXML clean)',
      pt: 'Incluído (OpenXML limpo)',
      es: 'Incluido (OpenXML limpio)',
      fr: 'Inclus (OpenXML propre)',
      de: 'Enthalten (sauberes OpenXML)',
      it: 'Incluso (OpenXML pulito)',
      zh: '已包含（规范 OpenXML 格式）'
    },
    competitor: { en: compWord, pt: compWord, es: compWord, fr: compWord, de: compWord, it: compWord, zh: compWord }
  },
  {
    feature: {
      en: 'Live ATS Radar vs Job Description',
      pt: 'Radar ATS contra a Descrição da Vaga',
      es: 'Radar ATS frente a la Oferta',
      fr: 'Radar ATS face à l’Offre',
      de: 'Echtzeit-ATS-Radar zur Stellenanzeige',
      it: 'Radar ATS rispetto all’Annuncio',
      zh: '实时对照职位描述的 ATS 雷达'
    },
    resumeSpec: {
      en: 'Real-time score + missing keywords',
      pt: 'Score em tempo real + keywords em falta',
      es: 'Score en vivo + palabras clave faltantes',
      fr: 'Score en direct + mots-clés manquants',
      de: 'Echtzeit-Score + fehlende Keywords',
      it: 'Punteggio live + keyword mancanti',
      zh: '实时评分 + 缺失关键词提示'
    },
    competitor: { en: compAts, pt: compAts, es: compAts, fr: compAts, de: compAts, it: compAts, zh: compAts }
  },
  {
    feature: {
      en: 'Live Matched Global & Remote Jobs',
      pt: 'Vagas Remotas e Globais Compatíveis',
      es: 'Empleos Remotos y Globales Compatibles',
      fr: 'Offres Télétravail & Mondiales Compatibles',
      de: 'Passende Remote- & Globale Jobs',
      it: 'Offerte Remote e Globali Compatibili',
      zh: '全球及远程岗位实时智能匹配'
    },
    resumeSpec: {
      en: 'Built-in with % match score',
      pt: 'Integrado com % de compatibilidade',
      es: 'Integrado con % de afinidad',
      fr: 'Intégré avec % de correspondance',
      de: 'Integriert mit %-Match-Score',
      it: 'Integrato con % di compatibilità',
      zh: '内置岗位匹配度百分比'
    },
    competitor: { en: compJobs, pt: compJobs, es: compJobs, fr: compJobs, de: compJobs, it: compJobs, zh: compJobs }
  },
  {
    feature: {
      en: 'Full Job Application Tracker (Board + CSV)',
      pt: 'Tracker de Candidaturas (Kanban + CSV)',
      es: 'Tracker de Postulaciones (Kanban + CSV)',
      fr: 'Suivi Candidatures (Kanban + CSV)',
      de: 'Bewerbungstracker (Board + CSV)',
      it: 'Tracker Candidature (Kanban + CSV)',
      zh: '全流程求职追踪器（看板 + CSV）'
    },
    resumeSpec: {
      en: 'Included (follow-ups + CV version link)',
      pt: 'Incluído (follow-ups + versão do CV)',
      es: 'Incluido (seguimiento + versión CV)',
      fr: 'Inclus (relances + version du CV)',
      de: 'Enthalten (Follow-ups + CV-Version)',
      it: 'Incluso (follow-up + versione CV)',
      zh: '已包含（跟进提醒 + 关联简历版本）'
    },
    competitor: { en: compTracker, pt: compTracker, es: compTracker, fr: compTracker, de: compTracker, it: compTracker, zh: compTracker }
  },
  {
    feature: {
      en: 'One-Click AI Translation (7 Languages)',
      pt: 'Tradução IA em 1 Clique (7 Idiomas)',
      es: 'Traducción IA en 1 Clic (7 Idiomas)',
      fr: 'Traduction IA en 1 Clic (7 Langues)',
      de: '1-Klick-KI-Übersetzung (7 Sprachen)',
      it: 'Traduzione IA in 1 Clic (7 Lingue)',
      zh: '一键多语言 AI 翻译（含中文）'
    },
    resumeSpec: {
      en: 'EN · PT · ES · FR · DE · IT · ZH',
      pt: 'PT · EN · ES · FR · DE · IT · ZH',
      es: 'ES · EN · PT · FR · DE · IT · ZH',
      fr: 'FR · EN · PT · ES · DE · IT · ZH',
      de: 'DE · EN · PT · ES · FR · IT · ZH',
      it: 'IT · EN · PT · ES · FR · DE · ZH',
      zh: '中文 · EN · PT · ES · FR · DE · IT'
    },
    competitor: { en: compLang, pt: compLang, es: compLang, fr: compLang, de: compLang, it: compLang, zh: compLang }
  }
];

export const SEO_HUB_PAGES: SeoHubPageDef[] = [
  // ---- COMPETITOR COMPARISONS ----
  makeComparisonPage({
    slug: '/compare/resumespec-vs-resume-io',
    competitor: 'Resume.io',
    weaknessEn: 'focuses mostly on templates and restricts DOCX formatting while charging extra or keeping job matching separate',
    weaknessPt: 'foca sobretudo em layouts estáticos e limita o ecossistema integrado de vagas e ATS',
    weaknessEs: 'se centra en plantillas estáticas sin un Radar ATS completo ni traducción integral en 6 idiomas',
    weaknessFr: 'se concentre surtout sur les modèles sans traducteur IA complet ni radar ATS avancé',
    weaknessDe: 'sich auf Vorlagen konzentriert, aber kein integriertes Remote-Job-Matching mit vollem ATS-Radar bietet',
    weaknessIt: 'si concentra soprattutto sui template senza un ecosistema completo di ATS Radar e offerte globali',
    weaknessZh: '主要局限于静态模板，缺少一体化全球岗位匹配与完整中文翻译工作流',
    rows: COMMON_ROWS('Limited', 'Basic tips only', 'Separate tool', 'Basic', 'Manual only')
  }),
  makeComparisonPage({
    slug: '/compare/resumespec-vs-zety',
    competitor: 'Zety',
    weaknessEn: 'relies on legacy multi-column styling and locks core career tools behind aggressive recurring paywalls',
    weaknessPt: 'usa layouts tradicionais com foco apenas no documento, sem vagas remotas nem tradução IA em 6 idiomas',
    weaknessEs: 'carece de búsqueda global de empleo integrada y de traducción automática completa',
    weaknessFr: 'ne propose pas de recherche d’offres mondiales avec score de compatibilité intégré',
    weaknessDe: 'kein Live-Matching mit internationalen Remote-Jobs und keinen integrierten KI-Übersetzer bietet',
    weaknessIt: 'non integra offerte di lavoro globali con punteggio ATS in tempo reale',
    weaknessZh: '依赖传统分栏样式，缺少内置全球职位匹配和一站式多语言翻译能力',
    rows: COMMON_ROWS('TXT / limited', 'Generic score', 'Not built-in', 'Not included', 'Manual only')
  }),
  makeComparisonPage({
    slug: '/compare/resumespec-vs-novoresume',
    competitor: 'NovoResume',
    weaknessEn: 'does not export editable Word (.docx) files and lacks live matched remote jobs and AI translation',
    weaknessPt: 'não exporta Word (.docx) editável e não inclui vagas compatíveis nem tradução com IA',
    weaknessEs: 'no exporta archivos Word (.docx) editables ni incluye ofertas compatibles en directo',
    weaknessFr: 'ne permet pas l’export Word (.docx) modifiable ni la traduction IA instantanée',
    weaknessDe: 'keinen bearbeitbaren Word-(.docx)-Export und keine integrierte KI-Übersetzung unterstützt',
    weaknessIt: 'non esporta file Word (.docx) modificabili né include traduzione IA istantanea',
    weaknessZh: '不支持可编辑 Word (.docx) 导出，也没有内置远程职位匹配与 AI 翻译',
    rows: COMMON_ROWS('PDF only', 'Limited tips', 'Not built-in', 'Not included', 'Manual only')
  }),
  makeComparisonPage({
    slug: '/compare/resumespec-vs-canva',
    competitor: 'Canva',
    weaknessEn: 'uses heavy graphic boxes and multi-layer PDFs that frequently scramble Workday, Taleo, and Greenhouse ATS parsers',
    weaknessPt: 'gera PDFs gráficos pesados que frequentemente falham na leitura automática de filtros ATS',
    weaknessEs: 'crea PDFs gráficos que muchos sistemas ATS (Workday, Taleo) no leen correctamente',
    weaknessFr: 'génère des PDF graphiques souvent illisibles par les logiciels ATS',
    weaknessDe: 'grafiklastige PDFs erzeugt, die ATS-Systeme wie Workday und Taleo häufig falsch auslesen',
    weaknessIt: 'genera PDF grafici complessi che i filtri ATS spesso non riescono a leggere',
    weaknessZh: '生成的多图层图形 PDF 常导致 Workday、Taleo 和 Greenhouse 解析失败',
    rows: COMMON_ROWS('Breaks layout', 'None', 'None', 'None', 'Manual only')
  }),
  makeComparisonPage({
    slug: '/compare/resumespec-vs-enhancv',
    competitor: 'Enhancv',
    weaknessEn: 'leans toward decorative layouts without clean OpenXML Word (.docx) export or integrated global job matching',
    weaknessPt: 'privilegia layouts visuais sem exportação Word (.docx) limpa nem vagas globais integradas',
    weaknessEs: 'prioriza el diseño decorativo sin exportación Word (.docx) limpia ni empleo remoto integrado',
    weaknessFr: 'mise sur le visuel sans export Word (.docx) natif ni offres en télétravail intégrées',
    weaknessDe: 'stark visuell orientiert ist, aber keinen nativen Word-(.docx)-Export bietet',
    weaknessIt: 'punta sull’estetica senza export Word (.docx) nativo né matching lavorativo globale',
    weaknessZh: '偏向装饰性排版，缺少原生 OpenXML Word (.docx) 导出和全球职位匹配',
    rows: COMMON_ROWS('PDF focus', 'Partial', 'Not built-in', 'Basic', 'Manual only')
  }),

  // ---- CORE ATS & CAREER GUIDES ----
  {
    slug: '/guides/ats-resume-guide',
    category: 'guide',
    priority: '0.9',
    changefreq: 'monthly',
    ctaPath: '/ats-checker',
    secondaryCtaPath: '/resume-templates',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Complete ATS Resume Guide (2027) — Beat Workday & Taleo | ResumeSpec',
        metaDescription: 'Learn how Workday, Greenhouse, Lever, and Taleo parse resumes. Follow our ATS checklist, avoid formatting traps, and test your score free.',
        keywords: 'ats resume guide, how to pass ats, workday resume format, greenhouse ats checker, ats friendly resume checklist',
        eyebrow: 'ATS Optimization Guide',
        h1: 'How to Pass Every ATS Filter (Workday, Greenhouse, Lever & Taleo)',
        lead: 'Over 75% of qualified resumes get buried before a recruiter sees them because of unreadable columns, missing keywords, or broken PDF layers. Here is the exact checklist to hit 85%+ match scores.',
        ctaLabel: 'Check Your Resume Free',
        secondaryCtaLabel: 'Browse ATS Templates',
        sections: [
          {
            heading: '1. Use Clean Reading Order & Standard Section Headings',
            body: 'Automated parsers scan top-to-bottom. Stick to clear headings like Summary, Experience, Education, Skills, and Certifications.',
            bullets: [
              'Avoid placing dates, phone numbers, or emails inside graphical headers/footers.',
              'Never use progress bars or star ratings for technical skills.',
              'Export vector PDF or clean OpenXML Word (.docx) rather than flattened image PDFs.'
            ]
          },
          {
            heading: '2. Mirror Exact Job-Description Keywords Naturally',
            body: 'If the posting asks for "SQL", "Stakeholder Management", and "P&L Ownership", include those exact terms in your skills and achievement bullets—never keyword-stuff invisible text.'
          }
        ],
        stepsHeading: '3-Step ATS Approval Checklist',
        steps: [
          { name: 'Pick an ATS-safe A4 template', text: 'Start with a Harvard, Executive, or Europass layout verified for Workday and Taleo.' },
          { name: 'Run ATS Radar against the target role', text: 'Paste the job description to uncover missing hard skills, tools, and seniority cues.' },
          { name: 'Rewrite weak duties with Google XYZ', text: 'Quantify every major accomplishment with measurable %, revenue, time saved, or scale.' }
        ],
        faqs: [
          { q: 'Should I submit PDF or Word (.docx) to ATS?', a: 'Both work cleanly when generated properly. Word (.docx) is safest for legacy Taleo portals, while text-based vector PDF preserves visual polish on Greenhouse and Lever.' },
          { q: 'What ATS score should I aim for?', a: 'Aim for 78–92% keyword and role alignment—high enough to rank in the shortlist while still reading naturally for human recruiters.' }
        ]
      },
      pt: {
        title: 'Guia Completo de CV ATS (2027) — Passar no Workday e Gupy | ResumeSpec',
        metaDescription: 'Aprenda como Workday, Greenhouse, Taleo e Gupy leem currículos. Checklist prática, erros fatais a evitar e teste grátis no Radar ATS.',
        keywords: 'guia curriculo ats, passar no ats, formato cv workday, testar curriculo ats, gupy dicas',
        eyebrow: 'Guia de Aprovação ATS',
        h1: 'Como Passar nos Filtros ATS (Workday, Greenhouse, Taleo e Gupy)',
        lead: 'Mais de 75% dos currículos qualificados são eliminados antes da entrevista por formatação inadequada ou falta de palavras-chave. Siga este guia prático.',
        ctaLabel: 'Testar CV no Radar ATS',
        secondaryCtaLabel: 'Ver Modelos ATS',
        sections: [
          { heading: '1. Estrutura Linear e Títulos Padrão', body: 'Os leitores automáticos preferem secções claras: Resumo, Experiência Profissional, Formação e Competências.', bullets: ['Evite barras de progresso ou estrelas para skills.', 'Exporte em PDF vetorial ou Word (.docx) limpo.', 'Não esconda contactos dentro de caixas gráficas.'] },
          { heading: '2. Palavras-Chave Exatas da Vaga', body: 'Espelhe naturalmente as competências técnicas e termos da descrição da vaga nas suas conquistas mensuráveis.' }
        ],
        faqs: [
          { q: 'É melhor enviar PDF ou Word (.docx)?', a: 'Ambos funcionam se forem bem gerados. Word (.docx) é excelente para portais antigos como Taleo; PDF vetorial preserva o design em Greenhouse e Lever.' }
        ]
      },
      es: {
        title: 'Guía Completa de Currículum ATS (2027) — Supera Workday y Taleo',
        metaDescription: 'Aprende cómo leen los currículums Workday, Greenhouse y Taleo. Checklist práctica y análisis gratuito con Radar ATS.',
        keywords: 'guia curriculum ats, superar filtro ats, formato workday, comprobar curriculum ats',
        eyebrow: 'Guía ATS 2027',
        h1: 'Cómo Superar los Filtros ATS (Workday, Greenhouse y Taleo)',
        lead: 'Evita diseños complejos y usa palabras clave estratégicas para llegar a manos del reclutador en el primer filtro.',
        ctaLabel: 'Probar Radar ATS',
        secondaryCtaLabel: 'Ver Plantillas ATS',
        sections: [
          { heading: 'Estructura Limpia y Legible', body: 'Utiliza encabezados estándar y exporta en Word (.docx) o PDF vectorial sin cajas gráficas flotantes.' }
        ],
        faqs: [{ q: '¿Qué puntaje ATS es recomendable?', a: 'Busca entre 78% y 92% de coincidencia real con la oferta sin forzar palabras clave.' }]
      },
      fr: {
        title: 'Guide Complet CV ATS (2027) — Réussir Workday et Taleo',
        metaDescription: 'Découvrez comment Workday, Greenhouse et Taleo analysent votre CV. Checklist complète et test gratuit avec Radar ATS.',
        keywords: 'guide cv ats, passer filtre ats, modele cv workday, score ats',
        eyebrow: 'Guide ATS 2027',
        h1: 'Comment Passer les Filtres ATS (Workday, Greenhouse et Taleo)',
        lead: 'Évitez les colonnes graphiques illisibles et alignez vos mots-clés sur chaque offre d’emploi.',
        ctaLabel: 'Tester mon Score ATS',
        secondaryCtaLabel: 'Voir les Modèles ATS',
        sections: [
          { heading: 'Structure Claire et Export Propre', body: 'Privilégiez des titres classiques et un export Word (.docx) ou PDF texte propre.' }
        ],
        faqs: [{ q: 'Quel score ATS viser ?', a: 'Un alignement compris entre 78 % et 92 % maximise vos chances sans sur-optimisation.' }]
      },
      de: {
        title: 'ATS-Lebenslauf-Ratgeber (2027) — Workday & Taleo bestehen',
        metaDescription: 'So lesen Workday, Greenhouse und Taleo Ihren Lebenslauf. Checkliste gegen Formatfehler und kostenloser ATS-Check.',
        keywords: 'ats lebenslauf guide, workday format, ats check kostenlos',
        eyebrow: 'ATS-Ratgeber 2027',
        h1: 'Wie Sie ATS-Filter (Workday, Greenhouse & Taleo) bestehen',
        lead: 'Saubere A4-Struktur, exakte Keywords und messbare Ergebnisse bringen Ihre Bewerbung zuverlässig vor Recruiter.',
        ctaLabel: 'ATS-Check starten',
        secondaryCtaLabel: 'ATS-Vorlagen ansehen',
        sections: [
          { heading: 'Klare Struktur statt Grafikballast', body: 'Verzichten Sie auf Skill-Balken und exportieren Sie als sauberes Word (.docx) oder Vektor-PDF.' }
        ],
        faqs: [{ q: 'Welcher ATS-Score ist ideal?', a: 'Zielbereich sind 78–92 % Relevanz mit natürlicher, überzeugender Sprache.' }]
      },
      it: {
        title: 'Guida Completa Curriculum ATS (2027) — Supera Workday e Taleo',
        metaDescription: 'Scopri come Workday, Greenhouse e Taleo leggono i CV. Checklist pratica e test gratuito con Radar ATS.',
        keywords: 'guida curriculum ats, superare filtri ats, modello workday',
        eyebrow: 'Guida ATS 2027',
        h1: 'Come Superare i Filtri ATS (Workday, Greenhouse e Taleo)',
        lead: 'Usa una struttura pulita e parole chiave mirate per posizionarti in cima alle liste dei recruiter.',
        ctaLabel: 'Verifica Punteggio ATS',
        secondaryCtaLabel: 'Scopri i Modelli ATS',
        sections: [
          { heading: 'Formato Ordinato ed Export Pulito', body: 'Preferisci intestazioni standard ed esportazione Word (.docx) o PDF vettoriale.' }
        ],
        faqs: [{ q: 'Quale punteggio ATS puntare?', a: 'Tra il 78% e il 92% di allineamento naturale rispetto all’annuncio.' }]
      },
      zh: {
        title: 'ATS 简历完全指南 (2027) — 轻松通过 Workday 与 Taleo | ResumeSpec',
        metaDescription: '了解 Workday、Greenhouse 和 Taleo 如何解析简历。遵循清单避开排版陷阱，并免费检测您的 ATS 匹配分数。',
        keywords: 'ats简历指南, 如何通过ats筛选, workday简历格式, ats检测工具',
        eyebrow: 'ATS 优化指南 2027',
        h1: '如何顺利通过各大 ATS 简历初筛系统（Workday、Greenhouse 与 Taleo）',
        lead: '采用清晰单栏结构、精准行业关键词与可编辑 Word/矢量 PDF 导出，让您的简历排在招聘方候选列表前列。',
        ctaLabel: '免费检测 ATS 评分',
        secondaryCtaLabel: '浏览 ATS 模板',
        sections: [
          { heading: '清晰阅读顺序与标准版式', body: '避免使用技能进度条或浮层图形框，导出为规范的 Word (.docx) 或矢量 PDF。' }
        ],
        faqs: [{ q: '目标 ATS 分数应达到多少？', a: '建议达到 78% 至 92% 的真实岗位匹配度，既保证系统排名靠前，又保持人工阅读的自然流畅。' }]
      }
    }
  },
  {
    slug: '/guides/harvard-resume-template',
    category: 'guide',
    priority: '0.9',
    changefreq: 'monthly',
    ctaPath: '/resume-templates',
    secondaryCtaPath: '/resume-builder',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Harvard Resume Template (2027) — Free Word (.docx) & PDF | ResumeSpec',
        metaDescription: 'Build the classic Harvard ATS resume template online. Clean single-column typography, quantified bullet prompts, and editable Word (.docx) & PDF export.',
        keywords: 'harvard resume template, harvard cv template word, harvard ats resume format, executive single column resume',
        eyebrow: 'Classic ATS Format',
        h1: 'The Harvard Resume Template — Built for Global Hiring & ATS Clarity',
        lead: 'Favored by MBA programs, consulting firms, Big Tech, and investment banks worldwide, the Harvard format maximizes readability with crisp serif hierarchy and zero decorative clutter.',
        ctaLabel: 'Use Harvard Template',
        secondaryCtaLabel: 'Open Live Editor',
        sections: [
          { heading: 'Why Recruiters Trust the Harvard Format', body: 'Every section scans in under 6 seconds: centered contact header, strong section rules, right-aligned dates, and bold impact-driven bullets.' }
        ],
        faqs: [{ q: 'Is the Harvard template ATS-friendly?', a: 'Yes—it is the single most reliable single-column layout for Workday, Greenhouse, Lever, and Taleo.' }]
      },
      pt: {
        title: 'Modelo Harvard de Currículo (2027) — Word (.docx) e PDF | ResumeSpec',
        metaDescription: 'Crie o clássico modelo Harvard compatível com ATS online. Exporte em Word (.docx) editável e PDF de alta resolução.',
        keywords: 'modelo harvard cv, curriculo harvard word, template harvard ats',
        eyebrow: 'Formato Clássico ATS',
        h1: 'Modelo Harvard de Currículo — Máxima Clareza para Recrutadores e ATS',
        lead: 'Preferido por consultoras, banca, direção e tecnologia em todo o mundo pela leitura rápida e estrutura impecável.',
        ctaLabel: 'Usar Modelo Harvard',
        secondaryCtaLabel: 'Abrir Editor',
        sections: [{ heading: 'Porque o Modelo Harvard Funciona Sempre', body: 'Hierarquia limpa, datas alinhadas à direita e zero elementos gráficos que prejudiquem a leitura.' }],
        faqs: [{ q: 'Funciona em qualquer país?', a: 'Sim, é universalmente aceite na Europa, EUA, Reino Unido, Brasil e Angola.' }]
      },
      es: {
        title: 'Plantilla Harvard de Currículum (2027) — Word y PDF | ResumeSpec',
        metaDescription: 'Usa el clásico formato Harvard ATS en línea y exporta en Word (.docx) editable y PDF.',
        keywords: 'plantilla harvard curriculum, modelo harvard word, cv harvard ats',
        eyebrow: 'Formato Harvard ATS',
        h1: 'Plantilla Harvard de Currículum para Entrevistas Internacionales',
        lead: 'El formato favorito de consultoras, finanzas y tecnología por su legibilidad perfecta en filtros ATS.',
        ctaLabel: 'Usar Plantilla Harvard',
        secondaryCtaLabel: 'Abrir Editor',
        sections: [{ heading: 'Claridad en 6 Segundos', body: 'Una sola columna limpia, fechas alineadas y logros cuantificables.' }],
        faqs: [{ q: '¿Es compatible con Word?', a: 'Sí, exportación nativa OpenXML Word (.docx) y PDF.' }]
      },
      fr: {
        title: 'Modèle de CV Harvard (2027) — Word (.docx) & PDF | ResumeSpec',
        metaDescription: 'Créez un CV au format Harvard compatible ATS avec export Word (.docx) modifiable et PDF.',
        keywords: 'modele cv harvard, cv harvard word, format harvard ats',
        eyebrow: 'Format Harvard ATS',
        h1: 'Le Modèle de CV Harvard — Référence Mondiale pour les Recruteurs',
        lead: 'Plébiscité par le conseil, la finance et la tech grâce à sa lecture immédiate et sa compatibilité ATS totale.',
        ctaLabel: 'Utiliser le Modèle Harvard',
        secondaryCtaLabel: 'Ouvrir l’Éditeur',
        sections: [{ heading: 'Une Structure Sans Défaut', body: 'Colonne unique, hiérarchie typographique nette et résultats chiffrés.' }],
        faqs: [{ q: 'Exportable en Word ?', a: 'Oui, en Word (.docx) modifiable et en PDF.' }]
      },
      de: {
        title: 'Harvard Lebenslauf-Vorlage (2027) — Word & PDF | ResumeSpec',
        metaDescription: 'Klassische Harvard-Vorlage ATS-optimiert online erstellen und als Word (.docx) oder PDF exportieren.',
        keywords: 'harvard lebenslauf vorlage, harvard cv word, ats muster',
        eyebrow: 'Harvard-Klassiker',
        h1: 'Harvard-Lebenslauf-Vorlage für Internationale Bewerbungen',
        lead: 'Bevorzugt von Beratung, Finance und Tech dank glasklarer Struktur und 100 % ATS-Sicherheit.',
        ctaLabel: 'Harvard-Vorlage nutzen',
        secondaryCtaLabel: 'Editor öffnen',
        sections: [{ heading: 'Perfekte Lesbarkeit in 6 Sekunden', body: 'Einspaltiges Layout, klare Datumsausrichtung und messbare Erfolge.' }],
        faqs: [{ q: 'Als Word (.docx) verfügbar?', a: 'Ja, vollständig bearbeitbar in Word und als PDF.' }]
      },
      it: {
        title: 'Modello Curriculum Harvard (2027) — Word e PDF | ResumeSpec',
        metaDescription: 'Crea il classico CV Harvard ottimizzato ATS online con export Word (.docx) e PDF.',
        keywords: 'modello curriculum harvard, cv harvard word, formato ats',
        eyebrow: 'Formato Harvard',
        h1: 'Modello Curriculum Harvard — Standard Globale per Recruiter e ATS',
        lead: 'Scelto in consulenza, finanza e tech per la massima leggibilità e compatibilità con ogni ATS.',
        ctaLabel: 'Usa Modello Harvard',
        secondaryCtaLabel: 'Apri Editor',
        sections: [{ heading: 'Massima Chiarezza Visiva', body: 'Colonna singola, date allineate a destra e risultati quantificati.' }],
        faqs: [{ q: 'Esportabile in Word?', a: 'Sì, Word (.docx) modificabile e PDF ad alta risoluzione.' }]
      },
      zh: {
        title: '哈佛简历模板 (2027) — 免费导出 Word (.docx) 与 PDF | ResumeSpec',
        metaDescription: '在线使用经典的哈佛单栏 ATS 简历模板，极简严谨的排版层级与量化成果写法，支持导出可编辑 Word (.docx) 与 PDF。',
        keywords: '哈佛简历模板, harvard简历word下载, 英文单栏高管简历, ats经典模板',
        eyebrow: '经典 ATS 版式',
        h1: '哈佛简历模板 — 全球顶尖企业与商学院通用高分格式',
        lead: '咨询、投行、跨国科技大厂及全球招聘经理的首选版式，无冗余装饰，6 秒钟直击核心履历。',
        ctaLabel: '使用哈佛模板',
        secondaryCtaLabel: '打开在线编辑器',
        sections: [{ heading: '为什么招聘官偏爱哈佛格式', body: '单栏清晰结构、右对齐起止日期以及成果导向的要点排版。' }],
        faqs: [{ q: '是否支持 Word (.docx) 导出？', a: '支持，所有章节均可导出为原生可编辑 Word 与高清 PDF。' }]
      }
    }
  },
  {
    slug: '/guides/europass-cv-guide',
    category: 'guide',
    priority: '0.85',
    changefreq: 'monthly',
    ctaPath: '/resume-templates',
    secondaryCtaPath: '/resume-builder',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Europass CV Guide & Modern Word (.docx) Template — ResumeSpec',
        metaDescription: 'Create an upgraded European Europass CV with modern typography, 5-language AI translation, ATS safety, and editable Word (.docx) & PDF export.',
        keywords: 'europass cv template word, modern europass cv, european resume builder, europass pdf',
        eyebrow: 'European CV Standard',
        h1: 'Modern Europass CV — Compliant in Europe, Cleaner for Recruiters',
        lead: 'Apply across Portugal, Spain, France, Germany, Italy, and EU institutions with a clean, modernized Europass layout translated instantly across 6 languages.',
        ctaLabel: 'Create Europass CV',
        secondaryCtaLabel: 'Translate Existing CV',
        sections: [{ heading: 'When to Use Europass vs Harvard', body: 'Use Europass for EU public sector, academic, and institutional applications. Use Harvard or Executive ATS for private multinationals and startups.' }],
        faqs: [{ q: 'Can I translate my Europass CV automatically?', a: 'Yes. Translate your full CV into English, Portuguese, Spanish, French, German, or Italian in one click.' }]
      },
      pt: {
        title: 'Modelo Europass Atualizado — Word (.docx) e PDF | ResumeSpec',
        metaDescription: 'Crie um CV Europass moderno e compatível com ATS, traduza em 6 idiomas e exporte em Word (.docx) e PDF.',
        keywords: 'modelo europass word, europass moderno, criar cv europass, curriculo europa',
        eyebrow: 'Padrão Europeu',
        h1: 'Currículo Europass Moderno — Pronto para Europa e Instituições',
        lead: 'Mantenha a estrutura oficial europeia com tipografia executiva mais limpa e tradução instantânea para 6 idiomas.',
        ctaLabel: 'Criar CV Europass',
        secondaryCtaLabel: 'Traduzir CV Atual',
        sections: [{ heading: 'Quando Usar Europass ou Harvard', body: 'Use Europass para setor público, bolsas e instituições europeias; use Harvard/Executivo para empresas privadas e startups.' }],
        faqs: [{ q: 'Exporta em Word editável?', a: 'Sim, Word (.docx) e PDF de alta qualidade.' }]
      },
      es: {
        title: 'Guía Europass Moderna — Word (.docx) y PDF | ResumeSpec',
        metaDescription: 'Crea un currículum Europass moderno compatible con ATS y tradúcelo en 6 idiomas.',
        keywords: 'europass word, plantilla europass moderna, curriculum europa',
        eyebrow: 'Estándar Europeo',
        h1: 'Currículum Europass Moderno para Europa',
        lead: 'Ideal para instituciones europeas, sector público y movilidad internacional.',
        ctaLabel: 'Crear Europass',
        secondaryCtaLabel: 'Traducir CV',
        sections: [{ heading: 'Traducción Instantánea', body: 'Adapta tu CV Europass a inglés, portugués, español, francés, alemán e italiano.' }],
        faqs: [{ q: '¿Exporta a Word?', a: 'Sí, en Word (.docx) y PDF.' }]
      },
      fr: {
        title: 'CV Europass Moderne — Export Word (.docx) & PDF | ResumeSpec',
        metaDescription: 'Créez un CV Europass modernisé compatible ATS et traduit en 6 langues.',
        keywords: 'cv europass word, modele europass moderne, cv europe',
        eyebrow: 'Standard Européen',
        h1: 'CV Europass Moderne pour Candidatures Européennes',
        lead: 'Conservez la structure officielle tout en améliorant la lisibilité et la traduction multilingue.',
        ctaLabel: 'Créer un CV Europass',
        secondaryCtaLabel: 'Traduire mon CV',
        sections: [{ heading: 'Mobilité Européenne Simplifiée', body: 'Traduisez tout votre CV en un clic pour l’Union européenne.' }],
        faqs: [{ q: 'Exportable en Word ?', a: 'Oui, Word (.docx) et PDF.' }]
      },
      de: {
        title: 'Moderner Europass-Lebenslauf — Word & PDF | ResumeSpec',
        metaDescription: 'Erstellen Sie einen modernen Europass-CV ATS-konform in 6 Sprachen mit Word-Export.',
        keywords: 'europass vorlage word, moderner europass lebenslauf',
        eyebrow: 'EU-Standard',
        h1: 'Moderner Europass-Lebenslauf für Europa',
        lead: 'Kombinieren Sie offizielle EU-Struktur mit zeitgemäßer Typografie und KI-Übersetzung.',
        ctaLabel: 'Europass erstellen',
        secondaryCtaLabel: 'CV übersetzen',
        sections: [{ heading: '6 Sprachen auf Klick', body: 'Ideal für internationale und institutionelle Bewerbungen in Europa.' }],
        faqs: [{ q: 'Als Word verfügbar?', a: 'Ja, Word (.docx) und PDF.' }]
      },
      it: {
        title: 'Curriculum Europass Moderno — Word (.docx) e PDF | ResumeSpec',
        metaDescription: 'Crea un CV Europass moderno ottimizzato ATS in 6 lingue con export Word e PDF.',
        keywords: 'europass word, modello europass moderno, curriculum europeo',
        eyebrow: 'Standard Europeo',
        h1: 'Curriculum Europass Moderno per l’Europa',
        lead: 'Unisce la chiarezza ufficiale europea a un design pulito e traduzione istantanea.',
        ctaLabel: 'Crea Europass',
        secondaryCtaLabel: 'Traduci CV',
        sections: [{ heading: 'Pronto per l’Estero', body: 'Esporta in inglese, italiano, francese, tedesco, spagnolo e portoghese.' }],
        faqs: [{ q: 'Esportabile in Word?', a: 'Sì, Word (.docx) e PDF.' }]
      },
      zh: {
        title: '现代 Europass 欧标简历指南 — Word (.docx) 与 PDF | ResumeSpec',
        metaDescription: '在线生成更现代、兼容 ATS 的欧洲标准 Europass 简历，支持包含中文与欧洲各国语言的一键互译及 Word/PDF 导出。',
        keywords: 'europass简历模板, 欧标英文简历word, 欧洲求职简历格式',
        eyebrow: '欧洲标准简历',
        h1: '现代升级版 Europass 简历 — 兼顾欧洲官方规范与极佳可读性',
        lead: '保留欧盟官方结构，升级专业字体层级，一键翻译为英、葡、西、法、德、意、中 7 种语言。',
        ctaLabel: '创建 Europass 简历',
        secondaryCtaLabel: '翻译现有简历',
        sections: [{ heading: '轻松跨国申请欧盟职位', body: '一键导出适配欧洲机构及跨国企业的官方规范文档。' }],
        faqs: [{ q: '可以导出 Word 格式吗？', a: '可以，支持完整可编辑 Word (.docx) 与 PDF。' }]
      }
    }
  },
  {
    slug: '/guides/google-xyz-resume-formula',
    category: 'guide',
    priority: '0.85',
    changefreq: 'monthly',
    ctaPath: '/otimizador-ia',
    secondaryCtaPath: '/resume-builder',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Google XYZ Resume Formula: Examples & AI Rewriter — ResumeSpec',
        metaDescription: 'Turn boring job duties into high-impact achievements using Google’s XYZ formula: Accomplished [X] as measured by [Y], by doing [Z].',
        keywords: 'google xyz formula resume, achievement bullets resume, ai resume bullet generator, quantify resume results',
        eyebrow: 'Writing Formula',
        h1: 'The Google XYZ Resume Formula (With Real Before & After Examples)',
        lead: 'Hiring managers skip passive task lists. Google’s XYZ method turns every line into proof of business impact: "Accomplished [X], as measured by [Y], by doing [Z]."',
        ctaLabel: 'Rewrite Bullets with AI',
        secondaryCtaLabel: 'Open Resume Builder',
        sections: [
          {
            heading: 'Before vs After Transformation',
            body: 'Compare a passive duty with an interview-winning XYZ bullet:',
            bullets: [
              'Weak: "Responsible for improving customer onboarding."',
              'Google XYZ: "Reduced enterprise onboarding time by 38% (Y), onboarding 120+ accounts per quarter (X), by automating CRM checklists and training flows (Z)."'
            ]
          }
        ],
        faqs: [{ q: 'What if I don’t know exact numbers?', a: 'Use honest ranges, team size, frequency, budget scope, or percentage improvements you directly influenced.' }]
      },
      pt: {
        title: 'Fórmula Google XYZ para Currículo: Exemplos e IA | ResumeSpec',
        metaDescription: 'Transforme tarefas vagas em conquistas mensuráveis com a fórmula Google XYZ: Alcançou [X], medido por [Y], fazendo [Z].',
        keywords: 'formula google xyz curriculo, conquistas cv, melhorar experiencia curriculo ia',
        eyebrow: 'Fórmula Executiva',
        h1: 'Fórmula Google XYZ para Currículo (Exemplos Antes e Depois)',
        lead: 'Troque listas genéricas de funções por resultados comprovados que chamam a atenção em segundos.',
        ctaLabel: 'Otimizar com IA',
        secondaryCtaLabel: 'Abrir Editor',
        sections: [{ heading: 'Antes vs Depois', body: 'Fraco: "Responsável por vendas." Forte: "Aumentou a receita regional em 27% (Y), fechando 42 contas B2B (X), via novo funil de prospecção (Z)."' }],
        faqs: [{ q: 'Posso automatizar esta reescrita?', a: 'Sim, o Otimizador IA do ResumeSpec reescreve os seus tópicos automaticamente na fórmula XYZ.' }]
      },
      es: {
        title: 'Fórmula Google XYZ para Currículum: Ejemplos e IA | ResumeSpec',
        metaDescription: 'Convierte tareas en logros medibles usando la fórmula Google XYZ con inteligencia artificial.',
        keywords: 'formula google xyz curriculum, logros medibles cv',
        eyebrow: 'Fórmula Google XYZ',
        h1: 'Fórmula Google XYZ para Logros de Alto Impacto',
        lead: 'Logró [X], medido por [Y], mediante [Z]: la estructura favorita de los reclutadores globales.',
        ctaLabel: 'Reescribir con IA',
        secondaryCtaLabel: 'Abrir Editor',
        sections: [{ heading: 'Ejemplo Práctico', body: 'Redujo el coste operativo un 22% automatizando reportes mensuales y renegociando proveedores clave.' }],
        faqs: [{ q: '¿Funciona en cualquier sector?', a: 'Sí, desde tecnología hasta finanzas, ventas, salud y dirección.' }]
      },
      fr: {
        title: 'Méthode Google XYZ pour CV : Exemples et IA | ResumeSpec',
        metaDescription: 'Transformez vos missions en réalisations chiffrées avec la formule Google XYZ.',
        keywords: 'methode google xyz cv, realisations chiffrees cv',
        eyebrow: 'Méthode Google XYZ',
        h1: 'La Formule Google XYZ pour un CV à Fort Impact',
        lead: 'Réalisé [X], mesuré par [Y], en faisant [Z] : prouvez votre valeur dès la première lecture.',
        ctaLabel: 'Réécrire avec l’IA',
        secondaryCtaLabel: 'Ouvrir l’Éditeur',
        sections: [{ heading: 'Exemple Avant / Après', body: 'Remplacez "Gestion de projet" par un gain mesurable en budget, délai ou revenu.' }],
        faqs: [{ q: 'Compatible avec l’IA ?', a: 'Oui, l’optimiseur ResumeSpec reformule vos points automatiquement.' }]
      },
      de: {
        title: 'Google-XYZ-Formel im Lebenslauf: Beispiele & KI | ResumeSpec',
        metaDescription: 'Verwandeln Sie Aufgaben in messbare Erfolge mit der Google-XYZ-Formel.',
        keywords: 'google xyz formel lebenslauf, erfolge quantifizieren cv',
        eyebrow: 'Schreibmethode',
        h1: 'Die Google-XYZ-Formel für starke Lebenslauf-Erfolge',
        lead: 'Erreicht [X], gemessen an [Y], durch [Z] — so überzeugen Sie Recruiter sofort.',
        ctaLabel: 'Mit KI optimieren',
        secondaryCtaLabel: 'Editor öffnen',
        sections: [{ heading: 'Messbare Wirkung zeigen', body: 'Nutzen Sie Prozentwerte, Umsätze, Zeitersparnis oder Teamgröße für maximale Glaubwürdigkeit.' }],
        faqs: [{ q: 'Funktioniert das für jede Branche?', a: 'Ja, für Tech, Finanzen, Vertrieb, Operations und Management.' }]
      },
      it: {
        title: 'Formula Google XYZ per Curriculum: Esempi e IA | ResumeSpec',
        metaDescription: 'Trasforma le mansioni in risultati misurabili usando la formula Google XYZ.',
        keywords: 'formula google xyz curriculum, risultati misurabili cv',
        eyebrow: 'Formula Efficace',
        h1: 'Formula Google XYZ per un Curriculum ad Alto Impatto',
        lead: 'Raggiunto [X], misurato da [Y], facendo [Z]: la struttura preferita dai recruiter internazionali.',
        ctaLabel: 'Riscrivi con l’IA',
        secondaryCtaLabel: 'Apri Editor',
        sections: [{ heading: 'Esempio Prima / Dopo', body: 'Sostituisci descrizioni generiche con numeri concreti e risultati ottenuti.' }],
        faqs: [{ q: 'Posso usare l’IA?', a: 'Sì, ResumeSpec riscrive i bullet point in automatico.' }]
      },
      zh: {
        title: 'Google XYZ 简历写作公式：范例与 AI 改写工具 | ResumeSpec',
        metaDescription: '利用 Google XYZ 公式“达成 [X] 成果，衡量标准为 [Y]，通过执行 [Z] 实现”，将平庸的岗位职责转化为亮眼业绩。',
        keywords: 'google xyz简历公式, 简历成果量化写法, ai简历要点润色',
        eyebrow: '高分写作法则',
        h1: 'Google XYZ 简历公式（附真实改写前后对比）',
        lead: '通过“取得了 [X] 成果，以 [Y] 衡量，通过实施 [Z] 达成”，让招聘经理一眼看清您的业务价值。',
        ctaLabel: '用 AI 一键改写',
        secondaryCtaLabel: '打开简历编辑器',
        sections: [{ heading: '改写对比示范', body: '将“负责客户上线支持”改写为“通过自动化 CRM 引导流程，将企业客户上线周期缩短 38%，单季度完成 120+ 客户交付”。' }],
        faqs: [{ q: 'AI 可以自动改写吗？', a: '可以，ResumeSpec AI 优化器会自动应用 XYZ 法则重构工作亮点。' }]
      }
    }
  },
  {
    slug: '/guides/job-application-tracker-guide',
    category: 'guide',
    priority: '0.9',
    changefreq: 'weekly',
    ctaPath: '/job-tracker',
    secondaryCtaPath: '/jobs',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Free Job Application Tracker (Kanban, Follow-ups & CSV) — ResumeSpec',
        metaDescription: 'Stop losing track of spreadsheets. Manage every saved role, application stage, linked resume version, interview note, follow-up date, and CSV export in one place.',
        keywords: 'job application tracker, free job tracker, track job applications, kanban job search board, follow up tracker',
        eyebrow: 'Job Search System',
        h1: 'Track Every Job Application From Saved to Offer — Without Spreadsheets',
        lead: 'Save remote and global jobs in one click, link the exact resume version you sent, track response rates, never miss a follow-up, and export your pipeline to CSV anytime.',
        ctaLabel: 'Open Job Tracker',
        secondaryCtaLabel: 'Browse Matched Jobs',
        sections: [
          {
            heading: 'Why Organized Candidates Get More Offers',
            body: 'Candidates who send tailored resumes and follow up 5–7 business days later convert noticeably more interviews than candidates who apply blindly.',
            bullets: [
              'Switch instantly between 5-column Kanban Board and sortable List Table.',
              'Overdue and due-today follow-up badges keep momentum high.',
              'Live KPI strip: Tracked, Applied, Interviews, Offers, and Response Rate %.'
            ]
          }
        ],
        faqs: [{ q: 'Is the Job Application Tracker cloud-synced?', a: 'Yes—signed-in accounts sync automatically in real time, and guest users save safely in the browser.' }]
      },
      pt: {
        title: 'Tracker de Candidaturas Grátis (Kanban, Follow-ups e CSV) — ResumeSpec',
        metaDescription: 'Organize todas as candidaturas num só painel: fases do funil, versão do CV enviada, lembretes de follow-up e exportação CSV.',
        keywords: 'tracker de candidaturas, gerir candidaturas emprego, kanban procura de emprego',
        eyebrow: 'Organização de Carreira',
        h1: 'Acompanhe Todas as Candidaturas Sem Folhas de Excel',
        lead: 'Guarde vagas num clique, associe a versão exata do CV enviada, controle datas de follow-up e exporte para CSV.',
        ctaLabel: 'Abrir Tracker',
        secondaryCtaLabel: 'Ver Vagas Compatíveis',
        sections: [{ heading: 'Funil Completo até à Oferta', body: 'Vista Kanban e Lista, taxa de resposta automática e alertas de acompanhamento.' }],
        faqs: [{ q: 'Sincroniza na nuvem?', a: 'Sim, para utilizadores autenticados sincroniza automaticamente entre dispositivos.' }]
      },
      es: {
        title: 'Tracker de Postulaciones Gratis (Kanban y CSV) — ResumeSpec',
        metaDescription: 'Organiza tus ofertas guardadas, entrevistas, recordatorios de seguimiento y versión de CV en un solo tablero.',
        keywords: 'tracker de postulaciones, seguimiento candidaturas, buscar trabajo organizado',
        eyebrow: 'Sistema de Búsqueda',
        h1: 'Controla Cada Postulación desde Guardada hasta Oferta',
        lead: 'Olvida las hojas de cálculo: usa vista Kanban y Lista con alertas de seguimiento y exportación CSV.',
        ctaLabel: 'Abrir Tracker',
        secondaryCtaLabel: 'Explorar Empleos',
        sections: [{ heading: 'Métricas Clave', body: 'Consulta tu tasa de respuesta, entrevistas activas y ofertas en tiempo real.' }],
        faqs: [{ q: '¿Exporta a CSV?', a: 'Sí, en un clic en cualquier momento.' }]
      },
      fr: {
        title: 'Suivi de Candidatures Gratuit (Kanban & CSV) — ResumeSpec',
        metaDescription: 'Suivez chaque offre, entretien, relance et version de CV envoyée dans un tableau clair.',
        keywords: 'suivi candidatures, tableau recherche emploi, tracker job gratuit',
        eyebrow: 'Organisation Emploi',
        h1: 'Suivez Toutes Vos Candidatures Sans Tableur Excel',
        lead: 'Vue Kanban et Liste, rappels de relance et export CSV intégré.',
        ctaLabel: 'Ouvrir le Suivi',
        secondaryCtaLabel: 'Voir les Offres',
        sections: [{ heading: 'Statistiques en Direct', body: 'Taux de réponse, entretiens et offres suivis automatiquement.' }],
        faqs: [{ q: 'Synchronisé dans le cloud ?', a: 'Oui, dès la connexion à votre compte.' }]
      },
      de: {
        title: 'Kostenloser Bewerbungstracker (Kanban & CSV) — ResumeSpec',
        metaDescription: 'Verwalten Sie jede Bewerbung, CV-Version, Follow-up-Erinnerung und Interview-Notiz an einem Ort.',
        keywords: 'bewerbungstracker kostenlos, bewerbungen verwalten, jobsuche kanban',
        eyebrow: 'Bewerbungs-System',
        h1: 'Alle Bewerbungen im Blick — Ohne Excel-Listen',
        lead: 'Board- & Listenansicht, Follow-up-Signale und CSV-Export direkt bei den passenden Jobs.',
        ctaLabel: 'Tracker öffnen',
        secondaryCtaLabel: 'Passende Jobs ansehen',
        sections: [{ heading: 'Klare Kennzahlen', body: 'Antwortquote, Interviews und Angebote jederzeit sichtbar.' }],
        faqs: [{ q: 'CSV-Export möglich?', a: 'Ja, jederzeit mit einem Klick.' }]
      },
      it: {
        title: 'Tracker Candidature Gratis (Kanban e CSV) — ResumeSpec',
        metaDescription: 'Gestisci offerte salvate, colloqui, promemoria follow-up e versioni CV in un’unica dashboard.',
        keywords: 'tracker candidature, gestire colloqui lavoro, kanban ricerca lavoro',
        eyebrow: 'Gestione Ricerca Lavoro',
        h1: 'Monitora Ogni Candidatura Senza Fogli Excel',
        lead: 'Vista Kanban e Tabella, scadenze di follow-up ed esportazione CSV.',
        ctaLabel: 'Apri Tracker',
        secondaryCtaLabel: 'Scopri le Offerte',
        sections: [{ heading: 'KPI in Tempo Reale', body: 'Tasso di risposta, colloqui attivi e offerte sempre aggiornati.' }],
        faqs: [{ q: 'Sincronizzato in cloud?', a: 'Sì, automaticamente per gli account registrati.' }]
      },
      zh: {
        title: '免费求职投递追踪器（看板、跟进提醒与 CSV 导出）— ResumeSpec',
        metaDescription: '告别杂乱的 Excel 表格。在一个工作台高效管理所有收藏职位、投递阶段、关联简历版本、面试笔记与跟进提醒。',
        keywords: '求职投递追踪器, 面试进度管理看板, 求职记录csv导出',
        eyebrow: '高效求职系统',
        h1: '从收藏到拿到 Offer — 无需 Excel 表格轻松追踪每次投递',
        lead: '支持 5 列看板与列表视图切换，关联每次投出的简历版本，实时统计回复率并支持一键导出 CSV。',
        ctaLabel: '打开求职追踪器',
        secondaryCtaLabel: '浏览匹配职位',
        sections: [{ heading: '实时掌控投递漏斗', body: '自动标记今日待跟进与逾期跟进任务，清晰查看投递、面试及 Offer 转化率。' }],
        faqs: [{ q: '数据会云端同步吗？', a: '登录账户后实时云端同步，跨设备无缝衔接。' }]
      }
    }
  },
  {
    slug: '/guides/remote-jobs-global-search',
    category: 'guide',
    priority: '0.9',
    changefreq: 'daily',
    ctaPath: '/remote-jobs',
    secondaryCtaPath: '/ats-checker',
    updatedAt: '2026-12-30',
    localized: {
      en: {
        title: 'Global Remote Jobs Guide — Get Hired Worldwide | ResumeSpec',
        metaDescription: 'Discover live remote and international jobs matched to your resume. Tailor your CV in one click, pass global ATS screens, and track every application.',
        keywords: 'global remote jobs, work from anywhere jobs, international remote career, remote job search guide',
        eyebrow: 'Global Careers',
        h1: 'How to Land High-Paying Global Remote Jobs From Anywhere',
        lead: 'Competing globally means presenting your skills in clear international English, matching exact ATS keywords, and applying early to verified remote roles.',
        ctaLabel: 'Browse Remote Jobs',
        secondaryCtaLabel: 'Translate CV to English',
        sections: [{ heading: '3 Keys to International Remote Offers', body: 'Use USD/EUR-calibrated impact metrics, clean timezone notes, and an ATS-friendly Harvard or Executive English resume tailored to each opening.' }],
        faqs: [{ q: 'Does ResumeSpec show live remote jobs matched to my CV?', a: 'Yes—ResumeSpec ranks live remote, hybrid, and global roles by compatibility against your active resume.' }]
      },
      pt: {
        title: 'Vagas Remotas Globais — Trabalhar para o Estrangeiro | ResumeSpec',
        metaDescription: 'Encontre vagas remotas internacionais compatíveis com o seu perfil, traduza o CV para inglês e acompanhe candidaturas.',
        keywords: 'vagas remotas internacionais, trabalhar remoto exterior, emprego global remoto',
        eyebrow: 'Carreira Global',
        h1: 'Como Conseguir Vagas Remotas Internacionais de Qualquer País',
        lead: 'Traduza o seu currículo para inglês executivo, ajuste palavras-chave ATS e candidate-se às melhores vagas globais.',
        ctaLabel: 'Ver Vagas Remotas',
        secondaryCtaLabel: 'Traduzir CV para Inglês',
        sections: [{ heading: 'Diferenciais para Vagas Globais', body: 'Experiência quantificada, inglês claro e disponibilidade de fuso horário bem indicada.' }],
        faqs: [{ q: 'Posso traduzir o CV num clique?', a: 'Sim, para inglês, espanhol, francês, alemão e italiano.' }]
      },
      es: {
        title: 'Empleos Remotos Globales — Trabaja para el Exterior | ResumeSpec',
        metaDescription: 'Encuentra vacantes remotas internacionales compatibles con tu CV y adapta tu perfil en un clic.',
        keywords: 'empleos remotos globales, trabajo remoto internacional, vacantes desde casa',
        eyebrow: 'Carrera Global',
        h1: 'Cómo Conseguir Trabajo Remoto Internacional',
        lead: 'Combina un CV en inglés compatible con ATS y seguimiento diario de vacantes globales.',
        ctaLabel: 'Ver Empleos Remotos',
        secondaryCtaLabel: 'Traducir CV',
        sections: [{ heading: 'Ventaja Competitiva', body: 'Postula rápido a vacantes verificadas con un CV adaptado.' }],
        faqs: [{ q: '¿Se actualiza a diario?', a: 'Sí, las ofertas se refrescan continuamente.' }]
      },
      fr: {
        title: 'Emplois en Télétravail International — Guide | ResumeSpec',
        metaDescription: 'Trouvez des postes en télétravail mondial alignés sur votre CV et adaptez votre candidature en un clic.',
        keywords: 'emploi teletravail international, remote jobs monde, carriere globale',
        eyebrow: 'Carrière Mondiale',
        h1: 'Comment Décrocher un Poste en Télétravail International',
        lead: 'Un CV anglais ATS impeccable et un ciblage quotidien font la différence.',
        ctaLabel: 'Voir les Offres Remote',
        secondaryCtaLabel: 'Traduire mon CV',
        sections: [{ heading: 'Cibler les Bonnes Offres', body: 'Adaptez chaque candidature selon les mots-clés de l’annonce.' }],
        faqs: [{ q: 'Compatible avec mon CV français ?', a: 'Oui, traduction IA immédiate.' }]
      },
      de: {
        title: 'Globale Remote-Jobs — Weltweit Arbeiten | ResumeSpec',
        metaDescription: 'Finden Sie internationale Remote-Jobs passend zu Ihrem Lebenslauf und optimieren Sie per Klick.',
        keywords: 'globale remote jobs, homeoffice weltweit, internationale karriere',
        eyebrow: 'Globale Karriere',
        h1: 'So finden Sie internationale Remote-Jobs',
        lead: 'Mit englischem ATS-Lebenslauf und direktem Job-Matching steigen Ihre Chancen drastisch.',
        ctaLabel: 'Remote-Jobs entdecken',
        secondaryCtaLabel: 'CV übersetzen',
        sections: [{ heading: 'Optimal vorbereitet', body: 'Messbare Erfolge und klare Zeitzonen-Angabe überzeugen internationale Teams.' }],
        faqs: [{ q: 'Täglich aktuelle Stellen?', a: 'Ja, laufend aktualisierte Angebote.' }]
      },
      it: {
        title: 'Lavoro da Remoto Globale — Offerte Internazionali | ResumeSpec',
        metaDescription: 'Scopri offerte remote internazionali in linea con il tuo CV e ottimizza la candidatura in un clic.',
        keywords: 'lavoro remoto internazionale, remote jobs estero, carriera globale',
        eyebrow: 'Carriera Globale',
        h1: 'Come Trovare Lavoro da Remoto per Aziende Internazionali',
        lead: 'Prepara un CV ATS in inglese perfetto e monitora ogni candidatura fino all’offerta.',
        ctaLabel: 'Scopri Offerte Remote',
        secondaryCtaLabel: 'Traduci CV',
        sections: [{ heading: 'Candidature Mirate', body: 'Usa metriche concrete e parole chiave esatte.' }],
        faqs: [{ q: 'Aggiornate quotidianamente?', a: 'Sì, offerte sempre aggiornate.' }]
      },
      zh: {
        title: '全球远程工作求职指南 — 面向海外高薪岗位 | ResumeSpec',
        metaDescription: '探索与您简历匹配的实时全球远程和海外全职职位，一键生成英文 ATS 简历并全程追踪投递进度。',
        keywords: '全球远程工作, 海外远程招聘, 英文简历求职指南, 跨国远程办公',
        eyebrow: '全球职业发展',
        h1: '如何在任何国家/地区斩获高薪全球远程工作机会',
        lead: '用符合国际化标准的英文 ATS 简历展示量化业绩，精准匹配招聘关键词并抢先投递验证职位。',
        ctaLabel: '浏览远程职位',
        secondaryCtaLabel: '一键将简历译为英文',
        sections: [{ heading: '拿下海外远程 Offer 的核心要点', body: '明确标注跨时区协作经验、英语工作能力以及可量化的业务增长指标。' }],
        faqs: [{ q: '支持将中文简历直接译成英文投递吗？', a: '支持，一键即可将完整中文简历翻译为地道商务英文并保留排版。' }]
      }
    }
  },

  // ---- ROLE-SPECIFIC HIGH-VOLUME RESUME GUIDES ----
  makeRolePage({
    slug: '/guides/cv-roles/software-engineer',
    role: { en: 'Software Engineer', pt: 'Engenheiro de Software', es: 'Ingeniero de Software', fr: 'Ingénieur Logiciel', de: 'Software Engineer', it: 'Software Engineer', zh: '软件工程师' },
    skills: {
      en: ['TypeScript / Python / Go', 'System Design & Microservices', 'AWS / GCP / Kubernetes', 'CI/CD & Automated Testing', 'SQL & Distributed Databases', 'Latency & Cost Optimization'],
      pt: ['TypeScript / Python / Go', 'Arquitetura de Microsserviços', 'AWS / GCP / Kubernetes', 'CI/CD e Testes Automatizados', 'SQL e Bases Distribuídas', 'Redução de Latência e Custos'],
      es: ['TypeScript / Python / Go', 'Diseño de Sistemas y Microservicios', 'AWS / GCP / Kubernetes', 'CI/CD y Pruebas Automatizadas', 'SQL y Bases Distribuidas', 'Optimización de Rendimiento'],
      fr: ['TypeScript / Python / Go', 'Architecture Microservices', 'AWS / GCP / Kubernetes', 'CI/CD et Tests Automatisés', 'SQL et Bases Distribuées', 'Optimisation Latence et Coûts'],
      de: ['TypeScript / Python / Go', 'Systemdesign & Microservices', 'AWS / GCP / Kubernetes', 'CI/CD & Automatisierte Tests', 'SQL & Verteilte Datenbanken', 'Performance- & Kostenoptimierung'],
      it: ['TypeScript / Python / Go', 'Architettura Microservizi', 'AWS / GCP / Kubernetes', 'CI/CD e Test Automatizzati', 'SQL e Database Distribuiti', 'Ottimizzazione Latenza e Costi'],
      zh: ['TypeScript / Python / Go', '系统架构与微服务设计', 'AWS / GCP / Kubernetes 容器编排', 'CI/CD 与自动化测试', 'SQL 与分布式数据库调优', '高并发降延迟与成本优化']
    },
    exampleBullet: {
      en: 'Cut API p95 latency by 62% (from 480ms to 182ms) serving 14M daily requests by introducing Redis read-through caching and PostgreSQL composite indexing.',
      pt: 'Reduziu a latência p95 da API em 62% (480ms para 182ms) em 14M de pedidos/dia ao implementar cache Redis e índices compostos em PostgreSQL.',
      es: 'Redujo la latencia p95 de la API un 62% en 14M de solicitudes diarias mediante caché Redis e índices compuestos en PostgreSQL.',
      fr: 'Réduit la latence p95 de 62 % sur 14M requêtes/jour grâce au cache Redis et à l’indexation PostgreSQL.',
      de: 'Senkte die API-p95-Latenz bei 14 Mio. Requests/Tag um 62 % durch Redis-Caching und PostgreSQL-Indizes.',
      it: 'Ridotta la latenza p95 API del 62% su 14M richieste/giorno introducendo cache Redis e indici PostgreSQL.',
      zh: '通过引入 Redis 穿透缓存与 PostgreSQL 联合索引，将日均 1,400 万次请求的 API p95 延迟降低 62%（由 480ms 降至 182ms）。'
    }
  }),
  makeRolePage({
    slug: '/guides/cv-roles/project-manager',
    role: { en: 'Project Manager', pt: 'Gestor de Projetos', es: 'Project Manager', fr: 'Chef de Projet', de: 'Projektmanager', it: 'Project Manager', zh: '项目经理' },
    skills: {
      en: ['Agile / Scrum / Kanban', 'Budget & P&L Ownership', 'Risk & Stakeholder Management', 'Jira / Asana / MS Project', 'Cross-Functional Leadership', 'KPI & OKR Delivery'],
      pt: ['Agile / Scrum / Kanban', 'Gestão de Orçamento e P&L', 'Gestão de Riscos e Stakeholders', 'Jira / Asana / MS Project', 'Liderança Multifuncional', 'KPIs e OKRs'],
      es: ['Agile / Scrum / Kanban', 'Gestión de Presupuesto y P&L', 'Gestión de Riesgos y Stakeholders', 'Jira / Asana / MS Project', 'Liderazgo Multifuncional', 'KPIs y OKRs'],
      fr: ['Agile / Scrum / Kanban', 'Gestion de Budget', 'Gestion des Risques', 'Jira / Asana / MS Project', 'Leadership Transverse', 'KPI et OKR'],
      de: ['Agile / Scrum / Kanban', 'Budget- & P&L-Verantwortung', 'Risiko- & Stakeholdermanagement', 'Jira / Asana / MS Project', 'Bereichsübergreifende Führung', 'KPI- & OKR-Steuerung'],
      it: ['Agile / Scrum / Kanban', 'Gestione Budget e P&L', 'Gestione Rischi e Stakeholder', 'Jira / Asana / MS Project', 'Leadership Interfunzionale', 'KPI e OKR'],
      zh: ['Agile / Scrum / Kanban 敏捷交付', '预算与盈亏（P&L）管控', '风险管理与干系人沟通', 'Jira / Asana / MS Project', '跨部门团队协同领导', 'KPI 与 OKR 目标落地']
    },
    exampleBullet: {
      en: 'Delivered a $4.2M ERP migration 3 weeks ahead of schedule and 11% under budget across 6 global offices by instituting bi-weekly risk reviews and executive dashboards.',
      pt: 'Entregou uma migração ERP de 4,2M€ com 3 semanas de antecedência e 11% abaixo do orçamento em 6 escritórios globais através de revisões quinzenais de risco.',
      es: 'Entregó una migración ERP de 4,2M$ tres semanas antes y 11% bajo presupuesto en 6 oficinas globales.',
      fr: 'Livré une migration ERP de 4,2M€ avec 3 semaines d’avance et 11 % sous budget sur 6 sites.',
      de: 'Realisierte eine 4,2-Mio.-€-ERP-Migration 3 Wochen vor Plan und 11 % unter Budget über 6 Standorte.',
      it: 'Completata migrazione ERP da 4,2M€ con 3 settimane di anticipo e 11% sotto budget su 6 sedi.',
      zh: '通过建立双周风险评审与高管数据看板，提前 3 周在预算内节约 11% 成本，成功交付覆盖全球 6 个办公室的 420 万美元 ERP 迁移项目。'
    }
  }),
  makeRolePage({
    slug: '/guides/cv-roles/executive-ceo',
    role: { en: 'Executive & C-Suite', pt: 'Executivo e C-Level', es: 'Ejecutivo y Dirección', fr: 'Dirigeant et C-Level', de: 'Executive & C-Level', it: 'Executive e C-Level', zh: '高管与核心管理层' },
    skills: {
      en: ['Strategic Growth & M&A', 'Board Reporting & Governance', 'P&L Expansion ($10M–$500M+)', 'Global Market Expansion', 'Organizational Transformation', 'Capital Allocation & EBITDA'],
      pt: ['Crescimento Estratégico e M&A', 'Report ao Conselho e Governance', 'Expansão de P&L e EBITDA', 'Expansão Internacional', 'Transformação Organizacional', 'Alocação de Capital'],
      es: ['Crecimiento Estratégico y M&A', 'Consejo y Gobernanza', 'Expansión P&L y EBITDA', 'Expansión Internacional', 'Transformación Organizacional', 'Asignación de Capital'],
      fr: ['Croissance & M&A', 'Gouvernance et Conseil', 'Pilotage P&L et EBITDA', 'Expansion Internationale', 'Transformation', 'Allocation du Capital'],
      de: ['Wachstumsstrategie & M&A', 'Board-Reporting & Governance', 'P&L- & EBITDA-Steuerung', 'Internationale Expansion', 'Transformation', 'Kapitalallokation'],
      it: ['Crescita Strategica e M&A', 'Board Reporting e Governance', 'Gestione P&L ed EBITDA', 'Espansione Internazionale', 'Trasformazione Aziendale', 'Allocazione Capitale'],
      zh: ['战略增长与并购整合 (M&A)', '董事会汇报与公司治理', '大规模 P&L 与 EBITDA 提升', '国际化市场拓展', '组织架构变革管理', '资本配置与商业化变现']
    },
    exampleBullet: {
      en: 'Scaled ARR from $18M to $64M (+255%) over 30 months while expanding EBITDA margin by 14 points through enterprise GTM restructuring and two strategic acquisitions.',
      pt: 'Aumentou a receita recorrente de 18M€ para 64M€ (+255%) em 30 meses, expandindo a margem EBITDA em 14 p.p. através de reestruturação comercial e 2 aquisições.',
      es: 'Multiplicó el ARR de 18M$ a 64M$ (+255%) en 30 meses mejorando el margen EBITDA en 14 puntos.',
      fr: 'Porté l’ARR de 18M€ à 64M€ (+255 %) en 30 mois avec +14 pts de marge EBITDA.',
      de: 'Steigerte den ARR in 30 Monaten von 18 Mio. € auf 64 Mio. € (+255 %) bei +14 Pp. EBITDA-Marge.',
      it: 'Portato l’ARR da 18M€ a 64M€ (+255%) in 30 mesi con +14 punti di margine EBITDA.',
      zh: '在 30 个月内通过企业级市场重构与两项战略并购，将年度经常性收入（ARR）从 1,800 万美元扩大至 6,400 万美元（+255%），并使 EBITDA 利润率提升 14 个百分点。'
    }
  }),
  makeRolePage({
    slug: '/guides/cv-roles/data-analyst',
    role: { en: 'Data Analyst', pt: 'Analista de Dados', es: 'Analista de Datos', fr: 'Data Analyst', de: 'Data Analyst', it: 'Data Analyst', zh: '数据分析师' },
    skills: {
      en: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'A/B Testing & Statistical Modeling', 'ETL & dbt Pipelines', 'Cohort & Retention Analytics', 'Executive Storytelling'],
      pt: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'Testes A/B e Estatística', 'Pipelines ETL e dbt', 'Análise de Retenção e Coortes', 'Data Storytelling Executivo'],
      es: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'Pruebas A/B y Estadística', 'Pipelines ETL y dbt', 'Análisis de Retención', 'Storytelling con Datos'],
      fr: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'Tests A/B & Statistiques', 'Pipelines ETL et dbt', 'Analyse de Rétention', 'Data Storytelling'],
      de: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'A/B-Testing & Statistik', 'ETL- & dbt-Pipelines', 'Kohorten- & Churn-Analyse', 'Executive Reporting'],
      it: ['SQL / Python / R', 'Power BI / Tableau / Looker', 'A/B Test e Statistica', 'Pipeline ETL e dbt', 'Analisi Retention e Coorti', 'Data Storytelling'],
      zh: ['SQL / Python / R', 'Power BI / Tableau / Looker 可视化', 'A/B 测试与统计建模', 'ETL 与 dbt 数据管道', '用户留存与同期群分析', '高管级商业洞察汇报']
    },
    exampleBullet: {
      en: 'Identified $1.8M in annual churn savings by building a SQL + Looker cohort model that flagged at-risk enterprise renewals 60 days earlier.',
      pt: 'Identificou 1,8M€ em poupança anual de churn através de um modelo SQL + Looker que detetou clientes em risco 60 dias antes da renovação.',
      es: 'Identificó 1,8M$ en ahorro anual de churn mediante un modelo de cohortes en SQL y Looker.',
      fr: 'Identifié 1,8M€ d’économies sur le churn grâce à un modèle de cohortes SQL + Looker.',
      de: 'Identifizierte 1,8 Mio. € Einsparpotenzial beim Churn über ein SQL- und Looker-Kohortenmodell.',
      it: 'Individuati 1,8M€ di risparmio sul churn con un modello di coorte SQL + Looker.',
      zh: '搭建基于 SQL 与 Looker 的同期群预警模型，提前 60 天识别高流失风险大客户，为公司每年挽回 180 万美元续费收入。'
    }
  }),
  makeRolePage({
    slug: '/guides/cv-roles/marketing-manager',
    role: { en: 'Marketing Manager', pt: 'Gestor de Marketing', es: 'Marketing Manager', fr: 'Responsable Marketing', de: 'Marketing Manager', it: 'Marketing Manager', zh: '市场营销经理' },
    skills: {
      en: ['Demand Generation & Pipeline', 'SEO / SEM & Paid Acquisition', 'Marketing Attribution & GA4', 'CRM & Lifecycle Automation', 'Content & Brand Strategy', 'CAC / LTV Optimization'],
      pt: ['Geração de Procura e Pipeline', 'SEO / SEM e Tráfego Pago', 'Atribuição e GA4', 'CRM e Automação de Ciclo', 'Estratégia de Marca e Conteúdo', 'Otimização CAC / LTV'],
      es: ['Generación de Demanda', 'SEO / SEM y Paid Media', 'Atribución y GA4', 'CRM y Automatización', 'Estrategia de Marca', 'Optimización CAC / LTV'],
      fr: ['Génération de Leads', 'SEO / SEA & Acquisition', 'Attribution & GA4', 'CRM & Automation', 'Stratégie de Marque', 'Optimisation CAC / LTV'],
      de: ['Demand Generation', 'SEO / SEA & Paid Ads', 'Attribution & GA4', 'CRM & Automation', 'Marken- & Contentstrategie', 'CAC- / LTV-Optimierung'],
      it: ['Demand Generation', 'SEO / SEM e Paid Media', 'Attribution e GA4', 'CRM e Automation', 'Brand & Content Strategy', 'Ottimizzazione CAC / LTV'],
      zh: ['需求增长与销售漏斗搭建', 'SEO / SEM 与付费获客投放', '营销归因模型与 GA4', 'CRM 与全生命周期自动化', '品牌定位与内容策略', 'CAC 获客成本与 LTV 优化']
    },
    exampleBullet: {
      en: 'Grew qualified organic signups by 190% YoY and lowered blended CAC by 31% by launching multilingual SEO hubs and restructuring paid search attribution.',
      pt: 'Aumentou os registos orgânicos qualificados em 190% e reduziu o CAC em 31% ao lançar hubs SEO multilingues e otimizar a atribuição de campanhas.',
      es: 'Incrementó registros orgánicos un 190% interanual reduciendo el CAC un 31% con SEO multilingüe.',
      fr: 'Accru les inscriptions organiques de 190 % et réduit le CAC de 31 % via le SEO multilingue.',
      de: 'Steigerte organische Anmeldungen um 190 % und senkte den CAC um 31 % durch mehrsprachiges SEO.',
      it: 'Aumentate le registrazioni organiche del 190% riducendo il CAC del 31% grazie alla SEO multilingua.',
      zh: '通过上线多语言 SEO 内容矩阵并重构付费搜索归因体系，实现优质自然注册量同比增长 190%，综合获客成本（CAC）降低 31%。'
    }
  }),
  makeRolePage({
    slug: '/guides/cv-roles/finance-manager',
    role: { en: 'Finance Manager', pt: 'Gestor Financeiro', es: 'Finance Manager', fr: 'Responsable Financier', de: 'Finance Manager', it: 'Finance Manager', zh: '财务经理' },
    skills: {
      en: ['FP&A & Forecasting', 'IFRS / GAAP Compliance', 'Cash Flow & Treasury', 'Variance & Margin Analysis', 'ERP (SAP / NetSuite / Oracle)', 'Audit & Internal Controls'],
      pt: ['FP&A e Previsão Financeira', 'Normas IFRS / GAAP', 'Fluxo de Caixa e Tesouraria', 'Análise de Desvios e Margem', 'ERP (SAP / NetSuite / Oracle)', 'Auditoria e Controlo Interno'],
      es: ['FP&A y Previsiones', 'IFRS / GAAP', 'Flujo de Caja y Tesorería', 'Análisis de Variaciones', 'ERP (SAP / NetSuite)', 'Auditoría y Control'],
      fr: ['FP&A et Prévisions', 'Normes IFRS / GAAP', 'Trésorerie et Cash-Flow', 'Analyse de Marges', 'ERP (SAP / NetSuite)', 'Audit et Contrôle'],
      de: ['FP&A & Forecasting', 'IFRS / GAAP / HGB', 'Cashflow & Treasury', 'Abweichungs- & Margenanalyse', 'ERP (SAP / NetSuite)', 'Audit & IKS'],
      it: ['FP&A e Forecasting', 'IFRS / GAAP', 'Cash Flow e Tesoreria', 'Analisi Margini e Scostamenti', 'ERP (SAP / NetSuite)', 'Audit e Controllo Interno'],
      zh: ['FP&A 财务计划与预算预测', 'IFRS / US GAAP 准则合规', '现金流预测与资金司库管理', '差异分析与毛利率优化', 'ERP 系统（SAP / NetSuite / Oracle）', '审计协同与内部控制']
    },
    exampleBullet: {
      en: 'Improved annual operating cash flow by $3.4M and shortened monthly close from 12 days to 4 days by automating NetSuite consolidations and rolling FP&A forecasts.',
      pt: 'Melhorou o fluxo de caixa operacional em 3,4M€ e reduziu o fecho mensal de 12 para 4 dias através da automação em NetSuite e previsões FP&A.',
      es: 'Mejoró el flujo operativo en 3,4M$ reduciendo el cierre mensual de 12 a 4 días con NetSuite.',
      fr: 'Amélioré le cash-flow de 3,4M€ et réduit la clôture mensuelle de 12 à 4 jours.',
      de: 'Steigerte den operativen Cashflow um 3,4 Mio. € und verkürzte den Monatsabschluss von 12 auf 4 Tage.',
      it: 'Migliorato il cash flow operativo di 3,4M€ riducendo la chiusura mensile da 12 a 4 giorni.',
      zh: '通过推进 NetSuite 自动合并报表与滚动 FP&A 预测模型，提升年度经营性现金流 340 万美元，并将月度结账周期从 12 天缩短至 4 天。'
    }
  })
];

export function getSeoHubPageBySlug(pathname: string): SeoHubPageDef | undefined {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  return SEO_HUB_PAGES.find((p) => p.slug === normalized);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function withLangQuery(slug: string, lang: SiteLanguageCode): string {
  return lang === 'en' ? slug : `${slug}?lang=${lang}`;
}

function buildHubPageShell(opts: {
  origin: string;
  canonicalSlug: string;
  lang: SiteLanguageCode;
  title: string;
  description: string;
  keywords: string;
  imagePath?: string;
  imageAlt?: string;
  jsonLd: Record<string, unknown>;
  bodyHtml: string;
}): string {
  const canonicalUrl = `${opts.origin}${withLangQuery(opts.canonicalSlug, opts.lang)}`;
  const ogImg = `${opts.origin}${opts.imagePath || '/og-gold-cv.jpg'}`;
  const ogAlt = opts.imageAlt || opts.title;
  const hreflangs = [
    ...ALL_LANGS.map(
      (code) =>
        `  <link rel="alternate" hreflang="${code}" href="${escapeHtml(`${opts.origin}${withLangQuery(opts.canonicalSlug, code)}`)}" />`
    ),
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(`${opts.origin}${opts.canonicalSlug}`)}" />`
  ].join('\n');

  return `<!doctype html>
<html lang="${opts.lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />
  <meta name="keywords" content="${escapeHtml(opts.keywords)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="author" content="ResumeSpec" />
  <meta name="thumbnail" content="${escapeHtml(ogImg)}" />
  <link rel="shortcut icon" href="/favicon.ico" />
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
  <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
  <link rel="icon" type="image/png" sizes="144x144" href="/favicon-144x144.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
  <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
${hreflangs}
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="ResumeSpec" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta property="og:image:alt" content="${escapeHtml(ogAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
  <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(ogAlt)}" />
  <script type="application/ld+json">${JSON.stringify(opts.jsonLd)}</script>
  <style>
    :root{color-scheme:light;--bg:#f8fafc;--card:#ffffff;--ink:#0f172a;--muted:#475569;--line:#e2e8f0;--accent:#2563eb;--accent-ink:#ffffff;--ok:#059669}
    *{box-sizing:border-box}
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;background:var(--bg);color:var(--ink);line-height:1.6}
    a{color:var(--accent);text-decoration:none}
    a:hover{text-decoration:underline}
    header{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10}
    .wrap{max-width:960px;margin:0 auto;padding:0 20px}
    .nav{display:flex;align-items:center;justify-content:space-between;gap:16px;height:64px}
    .brand{font-weight:800;font-size:18px;color:var(--ink);letter-spacing:-0.02em}
    .nav-links{display:flex;flex-wrap:wrap;gap:16px;font-size:14px;align-items:center}
    .btn{display:inline-flex;align-items:center;justify-content:center;padding:12px 20px;border-radius:10px;font-weight:600;font-size:15px;border:1px solid transparent}
    .btn-primary{background:var(--accent);color:var(--accent-ink)}
    .btn-primary:hover{filter:brightness(0.95);text-decoration:none}
    .btn-ghost{background:#fff;color:var(--ink);border-color:var(--line)}
    .btn-ghost:hover{background:#f1f5f9;text-decoration:none}
    main{padding:40px 0 64px}
    .crumb{font-size:13px;color:var(--muted);margin-bottom:20px}
    .hero{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:36px 32px;margin-bottom:28px}
    .eyebrow{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--accent);margin:0 0 10px}
    h1{font-size:clamp(28px,4vw,42px);line-height:1.15;letter-spacing:-0.03em;margin:0 0 14px}
    .lead{font-size:18px;color:var(--muted);margin:0 0 24px;max-width:760px}
    .cta-row{display:flex;flex-wrap:wrap;gap:12px}
    .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px;margin-bottom:22px}
    h2{font-size:22px;letter-spacing:-0.02em;margin:0 0 12px}
    h3{font-size:17px;margin:0 0 6px}
    table{width:100%;border-collapse:collapse;font-size:15px}
    th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line)}
    th{background:#f8fafc;font-weight:700}
    .win{color:var(--ok);font-weight:600}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}
    .tile{display:block;background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;color:var(--ink)}
    .tile:hover{border-color:var(--accent);text-decoration:none}
    .tile small{display:block;color:var(--muted);margin-top:6px;line-height:1.45}
    details{border-top:1px solid var(--line);padding:14px 0}
    details:first-of-type{border-top:0;padding-top:4px}
    summary{cursor:pointer;font-weight:600}
    footer{border-top:1px solid var(--line);background:#fff;padding:28px 0;font-size:13px;color:var(--muted)}
    .lang-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
    .table-scroll{overflow-x:auto}
    @media(max-width:640px){.hero{padding:24px 20px}.card{padding:20px}}
  </style>
</head>
<body>
${opts.bodyHtml}
</body>
</html>`;
}

export function renderSeoHubArticleHtml(
  page: SeoHubPageDef,
  lang: SiteLanguageCode,
  origin = 'https://www.resumespec.com'
): string {
  const ui = UI_LABELS[lang] || UI_LABELS.en;
  const c = page.localized[lang] || page.localized.en;
  const canonicalUrl = `${origin}${withLangQuery(page.slug, lang)}`;
  const related = SEO_HUB_PAGES.filter((p) => p.slug !== page.slug).slice(0, 6);

  const previewBySlug: Record<string, { file: string; width: number; height: number; alt: string }> = {
    '/guides/harvard-resume-template': {
      file: '/previews/resumespec-executive-resume-studio.jpg',
      width: 1280,
      height: 720,
      alt: 'Harvard Executive Resume Template — ATS Score 100/100 in ResumeSpec'
    },
    '/guides/europass-cv-guide': {
      file: '/previews/resumespec-europass-cv-english.jpg',
      width: 1200,
      height: 1697,
      alt: 'Modern English Europass CV Template Example — ResumeSpec'
    },
    '/guides/ats-resume-guide': {
      file: '/previews/resumespec-ats-resume-checker.jpg',
      width: 1280,
      height: 720,
      alt: 'ResumeSpec ATS Radar Compatibility Check & Missing Keyword Report'
    },
    '/guides/google-xyz-resume-formula': {
      file: '/previews/resumespec-before-after-resume.jpg',
      width: 1280,
      height: 720,
      alt: 'ResumeSpec AI Tailor Before and After Executive Summary Optimization'
    }
  };
  const chosenPreview =
    previewBySlug[page.slug] ||
    (page.category === 'role'
      ? {
          file: '/previews/resumespec-resume-templates.jpg',
          width: 1280,
          height: 720,
          alt: `${c.h1} — ResumeSpec ATS Template Preview`
        }
      : {
          file: '/previews/resumespec-resume-templates.jpg',
          width: 1280,
          height: 720,
          alt: 'ResumeSpec ATS Professional, Modern & Reverse Chronological Resume Templates'
        });

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Article',
      headline: c.h1,
      description: c.metaDescription,
      inLanguage: lang,
      dateModified: page.updatedAt,
      datePublished: page.updatedAt,
      mainEntityOfPage: canonicalUrl,
      image: {
        '@type': 'ImageObject',
        url: `${origin}${chosenPreview.file}`,
        width: chosenPreview.width,
        height: chosenPreview.height,
        caption: chosenPreview.alt
      },
      author: { '@type': 'Organization', name: 'ResumeSpec', url: `${origin}/` },
      publisher: {
        '@type': 'Organization',
        name: 'ResumeSpec',
        url: `${origin}/`,
        logo: { '@type': 'ImageObject', url: `${origin}/icon-512.png`, width: 512, height: 512 }
      }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.home, item: `${origin}${withLangQuery('/', lang)}` },
        { '@type': 'ListItem', position: 2, name: ui.hub, item: `${origin}${withLangQuery('/guides', lang)}` },
        { '@type': 'ListItem', position: 3, name: c.h1, item: canonicalUrl }
      ]
    }
  ];

  if (c.steps && c.steps.length > 0) {
    graph.push({
      '@type': 'HowTo',
      name: c.stepsHeading || c.h1,
      step: c.steps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.name,
        text: s.text
      }))
    });
  }

  if (c.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: c.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    });
  }

  const tableHtml =
    c.featureRows && c.featureRows.length > 0
      ? `<section class="card"><h2>${escapeHtml(c.tableHeading || '')}</h2><div class="table-scroll"><table><thead><tr><th>${escapeHtml(
          ui.featureCol
        )}</th><th>${escapeHtml(ui.resumeSpecCol)}</th><th>${escapeHtml(c.competitorName || '')}</th></tr></thead><tbody>${c.featureRows
          .map(
            (r) =>
              `<tr><td>${escapeHtml(r.feature)}</td><td class="win">✓ ${escapeHtml(
                r.resumeSpec
              )}</td><td>${escapeHtml(r.competitor)}</td></tr>`
          )
          .join('')}</tbody></table></div></section>`
      : '';

  const sectionsHtml = c.sections
    .map(
      (s) =>
        `<section class="card"><h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(s.body)}</p>${
          s.bullets && s.bullets.length
            ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
            : ''
        }</section>`
    )
    .join('');

  const stepsHtml =
    c.steps && c.steps.length
      ? `<section class="card"><h2>${escapeHtml(c.stepsHeading || '')}</h2><ol>${c.steps
          .map((s) => `<li><strong>${escapeHtml(s.name)}</strong> — ${escapeHtml(s.text)}</li>`)
          .join('')}</ol></section>`
      : '';

  const faqsHtml =
    c.faqs.length > 0
      ? `<section class="card"><h2>${escapeHtml(ui.faqHeading)}</h2>${c.faqs
          .map((f) => `<details open><summary>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`)
          .join('')}</section>`
      : '';

  const relatedHtml = `<section class="card"><h2>${escapeHtml(
    ui.relatedHeading
  )}</h2><div class="grid">${related
    .map((r) => {
      const rc = r.localized[lang] || r.localized.en;
      return `<a class="tile" href="${escapeHtml(withLangQuery(r.slug, lang))}"><strong>${escapeHtml(
        rc.h1
      )}</strong><small>${escapeHtml(rc.metaDescription)}</small></a>`;
    })
    .join('')}</div></section>`;

  const bodyHtml = `<header><div class="wrap nav">
    <a class="brand" href="${escapeHtml(withLangQuery('/', lang))}">ResumeSpec</a>
    <nav class="nav-links" aria-label="Main">
      <a href="${escapeHtml(withLangQuery('/guides', lang))}">${escapeHtml(ui.hub)}</a>
      <a class="btn btn-primary" href="${escapeHtml(withLangQuery(page.ctaPath, lang))}">${escapeHtml(ui.openApp)}</a>
    </nav>
  </div></header>
  <main><div class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${escapeHtml(withLangQuery('/', lang))}">${escapeHtml(ui.home)}</a> /
      <a href="${escapeHtml(withLangQuery('/guides', lang))}">${escapeHtml(ui.hub)}</a> /
      <span>${escapeHtml(c.eyebrow)}</span>
    </nav>
    <article class="hero">
      <p class="eyebrow">${escapeHtml(c.eyebrow)}</p>
      <h1>${escapeHtml(c.h1)}</h1>
      <p class="lead">${escapeHtml(c.lead)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${escapeHtml(withLangQuery(page.ctaPath, lang))}">${escapeHtml(c.ctaLabel)}</a>
        <a class="btn btn-ghost" href="${escapeHtml(withLangQuery(page.secondaryCtaPath, lang))}">${escapeHtml(c.secondaryCtaLabel)}</a>
      </div>
      <figure style="margin:24px 0 0">
        <img src="${escapeHtml(`${origin}${chosenPreview.file}`)}" alt="${escapeHtml(chosenPreview.alt)}" width="${chosenPreview.width}" height="${chosenPreview.height}" loading="eager" style="width:100%;max-width:${chosenPreview.height > chosenPreview.width ? '420px' : '100%'};height:auto;border-radius:14px;border:1px solid #e2e8f0;display:block" />
        <figcaption style="font-size:13px;color:#475569;margin-top:8px">${escapeHtml(chosenPreview.alt)}</figcaption>
      </figure>
    </article>
    ${tableHtml}
    ${sectionsHtml}
    ${stepsHtml}
    ${faqsHtml}
    ${relatedHtml}
  </div></main>
  <footer><div class="wrap">
    <div>${escapeHtml(ui.copyright)} · ${escapeHtml(ui.updatedLabel)} ${page.updatedAt}</div>
    <div style="margin-top:4px">${escapeHtml(ui.privacyNote)}</div>
    <div class="lang-row"><span>${escapeHtml(ui.languagesLabel)}:</span>${ALL_LANGS.map(
      (code) =>
        `<a href="${escapeHtml(withLangQuery(page.slug, code))}">${code.toUpperCase()}</a>`
    ).join(' · ')}</div>
  </div></footer>`;

  return buildHubPageShell({
    origin,
    canonicalSlug: page.slug,
    lang,
    title: c.title,
    description: c.metaDescription,
    keywords: c.keywords,
    imagePath: chosenPreview.file,
    imageAlt: chosenPreview.alt,
    jsonLd: { '@context': 'https://schema.org', '@graph': graph },
    bodyHtml
  });
}

export function renderSeoGuidesIndexHtml(
  lang: SiteLanguageCode,
  origin = 'https://www.resumespec.com'
): string {
  const ui = UI_LABELS[lang] || UI_LABELS.en;
  const groups: Array<{ label: string; items: SeoHubPageDef[] }> = [
    { label: ui.compareGroup, items: SEO_HUB_PAGES.filter((p) => p.category === 'compare') },
    { label: ui.guidesGroup, items: SEO_HUB_PAGES.filter((p) => p.category === 'guide') },
    { label: ui.rolesGroup, items: SEO_HUB_PAGES.filter((p) => p.category === 'role') }
  ];

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: ui.hubTitle,
        description: ui.hubDesc,
        url: `${origin}${withLangQuery('/guides', lang)}`,
        inLanguage: lang
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: ui.home, item: `${origin}${withLangQuery('/', lang)}` },
          { '@type': 'ListItem', position: 2, name: ui.hub, item: `${origin}${withLangQuery('/guides', lang)}` }
        ]
      }
    ]
  };

  const sectionsHtml = groups
    .map(
      (g) => `<section class="card"><h2>${escapeHtml(g.label)}</h2><div class="grid">${g.items
        .map((item) => {
          const ic = item.localized[lang] || item.localized.en;
          return `<a class="tile" href="${escapeHtml(withLangQuery(item.slug, lang))}"><strong>${escapeHtml(
            ic.h1
          )}</strong><small>${escapeHtml(ic.metaDescription)}</small></a>`;
        })
        .join('')}</div></section>`
    )
    .join('');

  const bodyHtml = `<header><div class="wrap nav">
    <a class="brand" href="${escapeHtml(withLangQuery('/', lang))}">ResumeSpec</a>
    <nav class="nav-links" aria-label="Main">
      <a class="btn btn-primary" href="${escapeHtml(withLangQuery('/resume-builder', lang))}">${escapeHtml(ui.openApp)}</a>
    </nav>
  </div></header>
  <main><div class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${escapeHtml(withLangQuery('/', lang))}">${escapeHtml(ui.home)}</a> / <span>${escapeHtml(ui.hub)}</span>
    </nav>
    <article class="hero">
      <p class="eyebrow">ResumeSpec</p>
      <h1>${escapeHtml(ui.hub)}</h1>
      <p class="lead">${escapeHtml(ui.hubDesc)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${escapeHtml(withLangQuery('/resume-builder', lang))}">${escapeHtml(ui.openApp)}</a>
        <a class="btn btn-ghost" href="${escapeHtml(withLangQuery('/ats-checker', lang))}">ATS Radar</a>
        <a class="btn btn-ghost" href="${escapeHtml(withLangQuery('/jobs', lang))}">Jobs &amp; Tracker</a>
      </div>
    </article>
    ${sectionsHtml}
  </div></main>
  <footer><div class="wrap">
    <div>${escapeHtml(ui.copyright)}</div>
    <div class="lang-row"><span>${escapeHtml(ui.languagesLabel)}:</span>${ALL_LANGS.map(
      (code) =>
        `<a href="${escapeHtml(withLangQuery('/guides', code))}">${code.toUpperCase()}</a>`
    ).join(' · ')}</div>
  </div></footer>`;

  return buildHubPageShell({
    origin,
    canonicalSlug: '/guides',
    lang,
    title: ui.hubTitle,
    description: ui.hubDesc,
    keywords: 'resume builder comparison, ats resume guide, harvard resume template, europass cv, google xyz formula, job application tracker',
    jsonLd,
    bodyHtml
  });
}
