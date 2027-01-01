import { SiteLanguageCode } from '../i18n/siteTranslations';

export interface TailorExampleCard {
  id: string;
  companyType: string;
  jobTitle: string;
  atsMatch: string;
  keywords: string;
  tailoredAngle: string;
}

export interface TailorMarketingCopy {
  heroStrip: Array<{ num: string; title: string; desc: string }>;
  sectionKicker: string;
  sectionTitle: string;
  sectionSubtitle: string;
  oldWayTitle: string;
  oldWayPoints: string[];
  newWayTitle: string;
  newWayPoints: string[];
  visualHeading: string;
  visualBaseLabel: string;
  visualBaseName: string;
  visualBaseRole: string;
  visualBaseMeta: string;
  visualCards: TailorExampleCard[];
  ctaBtn: string;
  ctaNote: string;
  galleryBannerTitle: string;
  galleryBannerDesc: string;
  galleryAllCountLabel: (count: number) => string;
}

export const TAILOR_MARKETING_COPY: Record<SiteLanguageCode, TailorMarketingCopy> = {
  pt: {
    heroStrip: [
      {
        num: '01.',
        title: 'Crie a sua base uma única vez',
        desc: 'Suba o seu CV atual ou cole as suas experiências — em PDF, Word ou foto.'
      },
      {
        num: '02.',
        title: 'Cole cada vaga a que se candidata',
        desc: 'Reescrevemos título, resumo, resultados e palavras-chave exatamente para aquele anúncio.'
      },
      {
        num: '03.',
        title: 'Envie uma versão feita para aquela empresa',
        desc: 'Baixe 1 folha A4 otimizada para ATS + carta de apresentação alinhada à vaga.'
      }
    ],
    sectionKicker: 'Porque 1 CV genérico perde entrevistas',
    sectionTitle: 'Não envie o mesmo currículo para 30 vagas diferentes',
    sectionSubtitle:
      'Cada empresa procura palavras-chave, métricas e prioridades específicas. Aqui usa o mesmo perfil base para gerar uma versão sob medida para cada anúncio — em menos de 1 minuto.',
    oldWayTitle: 'O jeito antigo (CV único)',
    oldWayPoints: [
      'Envia o mesmo ficheiro PDF para empresas com requisitos diferentes.',
      'Os robôs ATS (Workday, Greenhouse, Taleo, Gupy) descartam por falta de palavras-chave exatas.',
      'O recrutador lê em 6 segundos e não vê ligação direta com a vaga.',
      'Dezenas de candidaturas enviadas e quase nenhuma resposta.'
    ],
    newWayTitle: 'Com adaptação por vaga',
    newWayPoints: [
      'Guarda a sua carreira uma vez e adapta em 1 clique para cada nova vaga.',
      'Alinha título profissional, competências e verbos de ação aos requisitos do anúncio.',
      'Reorganiza os resultados mais relevantes para o topo sem inventar experiências falsas.',
      'Gera carta de apresentação dedicada e exporta tudo limpo em Word (.docx) e PDF.'
    ],
    visualHeading: '1 único perfil base → versões diferentes para cada vaga',
    visualBaseLabel: 'O seu CV base',
    visualBaseName: 'Mesmo histórico real',
    visualBaseRole: 'Salvo uma vez na sua conta',
    visualBaseMeta: 'Experiências, formação e resultados verificáveis',
    visualCards: [
      {
        id: 'vaga-1',
        companyType: 'Fintech Europeia',
        jobTitle: 'Product Manager · Pagamentos',
        atsMatch: '96% aderência ATS',
        keywords: 'KPIs · Pix/SEPA · Funnel · SQL',
        tailoredAngle: 'Destaca projetos de checkout, conversão e conformidade financeira logo no topo.'
      },
      {
        id: 'vaga-2',
        companyType: 'SaaS B2B Remoto',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94% aderência ATS',
        keywords: 'PLG · Retenção · A/B Testing · ARR',
        tailoredAngle: 'Prioriza ativação self-serve, redução de churn e métricas de crescimento recorrente.'
      },
      {
        id: 'vaga-3',
        companyType: 'Consultoria Global',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95% aderência ATS',
        keywords: 'P&L · OKRs · Stakeholders · Roadmap',
        tailoredAngle: 'Reformula bullets para foco executivo, eficiência operacional e governança.'
      }
    ],
    ctaBtn: 'Adaptar o meu CV à minha próxima vaga',
    ctaNote: 'Upload e diagnóstico grátis · Adaptação completa para cada vaga em segundos.',
    galleryBannerTitle: 'Cada exemplo abaixo é só o ponto de partida',
    galleryBannerDesc:
      'Escolha qualquer um dos modelos disponíveis — dentro do editor cola o link ou texto de cada vaga e adaptamos automaticamente o CV e a carta de apresentação para passar no ATS daquela empresa.',
    galleryAllCountLabel: (count: number) => `Todos os ${count} exemplos e modelos disponíveis`
  },
  en: {
    heroStrip: [
      {
        num: '01.',
        title: 'Save your base profile once',
        desc: 'Upload your existing resume or paste your experience in PDF, Word, or photo.'
      },
      {
        num: '02.',
        title: 'Paste every job you apply for',
        desc: 'We rewrite your headline, summary, bullets, and keywords to match that exact posting.'
      },
      {
        num: '03.',
        title: 'Apply with a tailored 1-page version',
        desc: 'Export an ATS-ready resume plus a matching cover letter built for that hiring manager.'
      }
    ],
    sectionKicker: 'Why generic resumes get filtered out',
    sectionTitle: 'Stop sending the same resume to 30 different jobs',
    sectionSubtitle:
      'Every job description rewards different keywords, metrics, and priorities. Keep one master profile here and generate a laser-focused version for each vacancy in under a minute.',
    oldWayTitle: 'The old way (one generic CV)',
    oldWayPoints: [
      'Sends the exact same PDF to companies asking for different skills.',
      'Gets filtered out by Workday, Greenhouse, Taleo, and Lever for missing exact terms.',
      'Recruiters skim for 6 seconds and miss why you fit their specific role.',
      'Dozens of applications sent with very few interview invites.'
    ],
    newWayTitle: 'Tailored to every single job',
    newWayPoints: [
      'Keep one real career history and adapt it in seconds for each new opening.',
      'Matches headline, core skills, and action bullets directly to the job description.',
      'Moves your strongest relevant proof to the top without inventing fake experience.',
      'Creates a matching cover letter and exports cleanly to Word (.docx) and PDF.'
    ],
    visualHeading: '1 master profile → dedicated versions for each job',
    visualBaseLabel: 'Your base CV',
    visualBaseName: 'Same real experience',
    visualBaseRole: 'Stored once in your account',
    visualBaseMeta: 'Verified roles, education, and metrics',
    visualCards: [
      {
        id: 'job-1',
        companyType: 'European Fintech',
        jobTitle: 'Product Manager · Payments',
        atsMatch: '96% ATS match',
        keywords: 'KPIs · SEPA · Checkout · SQL',
        tailoredAngle: 'Leads with payment conversion, compliance, and checkout impact.'
      },
      {
        id: 'job-2',
        companyType: 'Remote B2B SaaS',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94% ATS match',
        keywords: 'PLG · Retention · A/B Testing · ARR',
        tailoredAngle: 'Highlights self-serve activation, churn reduction, and recurring revenue.'
      },
      {
        id: 'job-3',
        companyType: 'Global Advisory',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95% ATS match',
        keywords: 'P&L · OKRs · Stakeholders · Roadmap',
        tailoredAngle: 'Reframes bullets around operational leverage, budgets, and execution.'
      }
    ],
    ctaBtn: 'Tailor my resume for my next job',
    ctaNote: 'Free upload & score · Dedicated adaptation for every vacancy in seconds.',
    galleryBannerTitle: 'Every example below is just your starting point',
    galleryBannerDesc:
      'Pick any template in our full library — inside the studio, paste each job posting and we automatically tailor your resume and cover letter to match that employer’s ATS.',
    galleryAllCountLabel: (count: number) => `All ${count} available examples & templates`
  },
  es: {
    heroStrip: [
      {
        num: '01.',
        title: 'Crea tu perfil base una sola vez',
        desc: 'Sube tu CV actual o pega tus datos en PDF, Word o foto.'
      },
      {
        num: '02.',
        title: 'Pega cada vacante a la que postulas',
        desc: 'Reescribimos titular, resumen, logros y palabras clave para ese anuncio exacto.'
      },
      {
        num: '03.',
        title: 'Envía una versión hecha para esa empresa',
        desc: 'Descarga 1 página A4 lista para ATS + carta de presentación a medida.'
      }
    ],
    sectionKicker: 'Por qué un CV genérico pierde entrevistas',
    sectionTitle: 'Deja de enviar el mismo currículum a 30 vacantes distintas',
    sectionSubtitle:
      'Cada empresa busca palabras clave, métricas y prioridades diferentes. Usa un único perfil base para generar una versión adaptada a cada puesto en menos de 1 minuto.',
    oldWayTitle: 'Método antiguo (CV genérico)',
    oldWayPoints: [
      'Envías el mismo PDF a empresas con requisitos distintos.',
      'Los filtros ATS (Workday, Greenhouse, Taleo) te descartan por falta de términos exactos.',
      'El reclutador lee 6 segundos y no ve conexión directa con la vacante.',
      'Decenas de envíos y muy pocas entrevistas.'
    ],
    newWayTitle: 'Adaptado a cada vacante',
    newWayPoints: [
      'Guardas tu experiencia una vez y la adaptas en segundos a cada nuevo puesto.',
      'Alineas titular, competencias y logros a los requisitos exactos de la oferta.',
      'Colocas primero los resultados más relevantes sin inventar experiencia.',
      'Generas una carta alineada y exportas limpio en Word (.docx) y PDF.'
    ],
    visualHeading: '1 solo perfil base → versiones distintas para cada vacante',
    visualBaseLabel: 'Tu CV base',
    visualBaseName: 'Tu misma experiencia real',
    visualBaseRole: 'Guardada una vez en tu cuenta',
    visualBaseMeta: 'Cargos, formación y métricas verificables',
    visualCards: [
      {
        id: 'es-1',
        companyType: 'Fintech Europea',
        jobTitle: 'Product Manager · Pagos',
        atsMatch: '96% ajuste ATS',
        keywords: 'KPIs · SEPA · Checkout · SQL',
        tailoredAngle: 'Destaca conversión de pagos, cumplimiento y resultados de checkout.'
      },
      {
        id: 'es-2',
        companyType: 'SaaS B2B Remoto',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94% ajuste ATS',
        keywords: 'PLG · Retención · A/B Testing · ARR',
        tailoredAngle: 'Prioriza activación, reducción de churn y crecimiento recurrente.'
      },
      {
        id: 'es-3',
        companyType: 'Consultoría Global',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95% ajuste ATS',
        keywords: 'P&L · OKRs · Stakeholders · Roadmap',
        tailoredAngle: 'Enfoca los logros en eficiencia operativa, presupuestos y ejecución.'
      }
    ],
    ctaBtn: 'Adaptar mi CV a mi próxima vacante',
    ctaNote: 'Subida y diagnóstico gratis · Adaptación específica para cada puesto.',
    galleryBannerTitle: 'Cada ejemplo de abajo es solo el punto de partida',
    galleryBannerDesc:
      'Elige cualquier plantilla disponible — en el editor pegas cada oferta de empleo y adaptamos automáticamente el CV y la carta para superar el ATS de esa empresa.',
    galleryAllCountLabel: (count: number) => `Todos los ${count} ejemplos y plantillas disponibles`
  },
  fr: {
    heroStrip: [
      {
        num: '01.',
        title: 'Enregistrez votre base une seule fois',
        desc: 'Importez votre CV existant ou collez votre parcours en PDF, Word ou photo.'
      },
      {
        num: '02.',
        title: 'Collez chaque offre visée',
        desc: 'Nous réécrivons titre, résumé, résultats et mots-clés pour cette annonce précise.'
      },
      {
        num: '03.',
        title: 'Envoyez une version dédiée à l’entreprise',
        desc: 'Téléchargez 1 page A4 prête pour les ATS + lettre de motivation assortie.'
      }
    ],
    sectionKicker: 'Pourquoi un CV générique est écarté',
    sectionTitle: 'N’envoyez plus le même CV à 30 offres différentes',
    sectionSubtitle:
      'Chaque poste attend des mots-clés et priorités distincts. Partez d’un seul profil maître et créez une version ciblée pour chaque offre en moins d’une minute.',
    oldWayTitle: 'Ancienne méthode (CV unique)',
    oldWayPoints: [
      'Envoie le même PDF à des entreprises aux attentes différentes.',
      'Bloqué par Workday, Greenhouse et Taleo faute de mots-clés exacts.',
      'Le recruteur parcourt 6 secondes sans voir le lien avec le poste.',
      'Beaucoup de candidatures pour très peu d’entretiens.'
    ],
    newWayTitle: 'Adapté à chaque offre',
    newWayPoints: [
      'Un seul historique réel, décliné en secondes pour chaque nouvelle annonce.',
      'Titre, compétences et réalisations alignés exactement sur la fiche de poste.',
      'Les preuves les plus pertinentes remontent en tête, sans rien inventer.',
      'Lettre dédiée incluse et export propre en Word (.docx) et PDF.'
    ],
    visualHeading: '1 profil maître → une version dédiée par offre',
    visualBaseLabel: 'Votre CV de base',
    visualBaseName: 'Même parcours réel',
    visualBaseRole: 'Sauvegardé une fois dans votre compte',
    visualBaseMeta: 'Expériences, diplômes et résultats vérifiables',
    visualCards: [
      {
        id: 'fr-1',
        companyType: 'Fintech Européenne',
        jobTitle: 'Product Manager · Paiements',
        atsMatch: '96 % adéquation ATS',
        keywords: 'KPIs · SEPA · Checkout · SQL',
        tailoredAngle: 'Met en avant conversion, conformité et impact paiement.'
      },
      {
        id: 'fr-2',
        companyType: 'SaaS B2B Remote',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94 % adéquation ATS',
        keywords: 'PLG · Rétention · A/B Testing · ARR',
        tailoredAngle: 'Priorise activation, baisse du churn et revenu récurrent.'
      },
      {
        id: 'fr-3',
        companyType: 'Conseil Global',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95 % adéquation ATS',
        keywords: 'P&L · OKRs · Stakeholders · Roadmap',
        tailoredAngle: 'Oriente les points vers efficacité opérationnelle et gouvernance.'
      }
    ],
    ctaBtn: 'Adapter mon CV à ma prochaine offre',
    ctaNote: 'Import et diagnostic gratuits · Adaptation dédiée à chaque poste.',
    galleryBannerTitle: 'Chaque exemple ci-dessous n’est que le point de départ',
    galleryBannerDesc:
      'Choisissez n’importe quel modèle disponible — dans l’éditeur, collez chaque offre d’emploi et nous adaptons automatiquement votre CV et lettre pour passer l’ATS de cette entreprise.',
    galleryAllCountLabel: (count: number) => `Tous les ${count} exemples et modèles disponibles`
  },
  de: {
    heroStrip: [
      {
        num: '01.',
        title: 'Basisprofil einmal speichern',
        desc: 'Laden Sie Ihren bisherigen Lebenslauf als PDF, Word oder Foto hoch.'
      },
      {
        num: '02.',
        title: 'Jede Zielstelle einfügen',
        desc: 'Wir richten Titel, Profil, Erfolge und Keywords exakt auf diese Anzeige aus.'
      },
      {
        num: '03.',
        title: 'Passgenau auf 1 Seite bewerben',
        desc: 'Exportieren Sie Ihren ATS-optimierten Lebenslauf samt passendem Anschreiben.'
      }
    ],
    sectionKicker: 'Warum Standard-Lebensläufe scheitern',
    sectionTitle: 'Senden Sie nicht denselben Lebenslauf an 30 verschiedene Stellen',
    sectionSubtitle:
      'Jede Stellenausschreibung verlangt andere Begriffe und Schwerpunkte. Nutzen Sie ein einziges Master-Profil und erstellen Sie in unter einer Minute für jede Stelle die passende Version.',
    oldWayTitle: 'Bisheriger Weg (ein Standard-CV)',
    oldWayPoints: [
      'Gleiches PDF für völlig unterschiedliche Anforderungen.',
      'Von Workday, Greenhouse und Taleo mangels exakter Keywords aussortiert.',
      'Recruiter erkennen in 6 Sekunden keinen direkten Bezug zur Stelle.',
      'Viele Bewerbungen, kaum Rückmeldungen.'
    ],
    newWayTitle: 'An jede Stelle angepasst',
    newWayPoints: [
      'Ein echter Werdegang, in Sekunden für jede neue Anzeige angepasst.',
      'Überschrift, Skills und Erfolge exakt an den Anforderungen ausgerichtet.',
      'Die stärksten relevanten Belege stehen oben — ohne erfundene Angaben.',
      'Passendes Anschreiben und sauberer Export als Word (.docx) und PDF.'
    ],
    visualHeading: '1 Basisprofil → eigene Version für jede Stelle',
    visualBaseLabel: 'Ihr Basis-CV',
    visualBaseName: 'Dieselbe echte Erfahrung',
    visualBaseRole: 'Einmal sicher gespeichert',
    visualBaseMeta: 'Stationen, Abschlüsse und Kennzahlen',
    visualCards: [
      {
        id: 'de-1',
        companyType: 'Europäisches FinTech',
        jobTitle: 'Product Manager · Payments',
        atsMatch: '96 % ATS-Treffer',
        keywords: 'KPIs · SEPA · Checkout · SQL',
        tailoredAngle: 'Betont Zahlungskonversion, Compliance und Checkout-Erfolge.'
      },
      {
        id: 'de-2',
        companyType: 'Remote B2B SaaS',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94 % ATS-Treffer',
        keywords: 'PLG · Retention · A/B Testing · ARR',
        tailoredAngle: 'Fokussiert auf Aktivierung, Churn-Senkung und Umsatzwachstum.'
      },
      {
        id: 'de-3',
        companyType: 'Globale Beratung',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95 % ATS-Treffer',
        keywords: 'P&L · OKRs · Stakeholders · Roadmap',
        tailoredAngle: 'Hebt Budgetverantwortung, Effizienz und Umsetzung hervor.'
      }
    ],
    ctaBtn: 'Lebenslauf für meine nächste Stelle anpassen',
    ctaNote: 'Upload & Score kostenlos · Maßgeschneiderte Version für jede Bewerbung.',
    galleryBannerTitle: 'Jedes Beispiel unten ist nur der Startpunkt',
    galleryBannerDesc:
      'Wählen Sie eine beliebige Vorlage aus unserer Bibliothek — im Editor fügen Sie jede Stellenanzeige ein und wir passen Lebenslauf und Anschreiben gezielt an das jeweilige ATS an.',
    galleryAllCountLabel: (count: number) => `Alle ${count} verfügbaren Beispiele & Vorlagen`
  },
  it: {
    heroStrip: [
      {
        num: '01.',
        title: 'Salva il tuo profilo base una volta',
        desc: 'Carica il tuo CV attuale o incolla le tue esperienze in PDF, Word o foto.'
      },
      {
        num: '02.',
        title: 'Incolla ogni annuncio di lavoro',
        desc: 'Riscriviamo titolo, sintesi, risultati e parole chiave per quella posizione.'
      },
      {
        num: '03.',
        title: 'Invia una versione su misura',
        desc: 'Esporta 1 pagina A4 pronta per ATS + lettera di presentazione allineata.'
      }
    ],
    sectionKicker: 'Perché un CV generico viene scartato',
    sectionTitle: 'Smetti di inviare lo stesso CV a 30 annunci diversi',
    sectionSubtitle:
      'Ogni azienda cerca parole chiave e priorità specifiche. Partendo da un unico profilo base crei una versione mirata per ogni candidatura in meno di un minuto.',
    oldWayTitle: 'Metodo classico (CV unico)',
    oldWayPoints: [
      'Invia lo stesso PDF ad aziende con richieste molto diverse.',
      'Scartato dai filtri ATS (Workday, Greenhouse, Taleo) per termini mancanti.',
      'Il recruiter legge 6 secondi e non vede il collegamento con il ruolo.',
      'Tante candidature inviate e pochissimi colloqui.'
    ],
    newWayTitle: 'Adattato a ogni annuncio',
    newWayPoints: [
      'Conservi la tua carriera reale e la adatti in secondi a ogni nuova offerta.',
      'Allinea titolo, competenze e risultati ai requisiti esatti dell’annuncio.',
      'Porta in alto le prove più rilevanti senza inventare esperienze.',
      'Genera la lettera dedicata ed esporta in Word (.docx) e PDF puliti.'
    ],
    visualHeading: '1 profilo base → versioni diverse per ogni annuncio',
    visualBaseLabel: 'Il tuo CV base',
    visualBaseName: 'Stessa esperienza reale',
    visualBaseRole: 'Salvato una volta nel tuo account',
    visualBaseMeta: 'Ruoli, formazione e metriche verificabili',
    visualCards: [
      {
        id: 'it-1',
        companyType: 'Fintech Europea',
        jobTitle: 'Product Manager · Pagamenti',
        atsMatch: '96% affinità ATS',
        keywords: 'KPI · SEPA · Checkout · SQL',
        tailoredAngle: 'Evidenzia conversione pagamenti, conformità e checkout.'
      },
      {
        id: 'it-2',
        companyType: 'SaaS B2B Remoto',
        jobTitle: 'Growth Product Lead',
        atsMatch: '94% affinità ATS',
        keywords: 'PLG · Retention · A/B Testing · ARR',
        tailoredAngle: 'Dà priorità ad attivazione, riduzione churn e ricavi ricorrenti.'
      },
      {
        id: 'it-3',
        companyType: 'Consulenza Globale',
        jobTitle: 'Strategy & Operations Lead',
        atsMatch: '95% affinità ATS',
        keywords: 'P&L · OKR · Stakeholder · Roadmap',
        tailoredAngle: 'Riformula i risultati su efficienza operativa e governance.'
      }
    ],
    ctaBtn: 'Adatta il mio CV al prossimo annuncio',
    ctaNote: 'Caricamento e punteggio gratis · Adattamento dedicato per ogni posizione.',
    galleryBannerTitle: 'Ogni esempio qui sotto è solo il punto di partenza',
    galleryBannerDesc:
      'Scegli qualsiasi modello disponibile — nell’editor incolli ogni annuncio di lavoro e adattiamo automaticamente CV e lettera per superare l’ATS di quell’azienda.',
    galleryAllCountLabel: (count: number) => `Tutti i ${count} esempi e modelli disponibili`
  },
  zh: {
    heroStrip: [
      {
        num: '01.',
        title: '保存一次您的基础履历',
        desc: '上传现有 PDF/Word/照片简历，或直接粘贴过往工作经验。'
      },
      {
        num: '02.',
        title: '每次投递前贴入岗位要求',
        desc: '系统自动围绕该公司的职责要求重写头衔、简介、量化成绩与关键词。'
      },
      {
        num: '03.',
        title: '提交专为该公司定制的简历',
        desc: '下载单页 ATS 友好简历与高度匹配的专属求职信。'
      }
    ],
    sectionKicker: '为什么一份通用简历总是石沉大海',
    sectionTitle: '别再用同一份简历海投 30 家不同的公司',
    sectionSubtitle:
      '每家企业关注的技术关键词、业务指标和用人偏好都不同。只需在账户中保留一份真实母版履历，即可在 1 分钟内为每个心仪职位生成高针对性版本。',
    oldWayTitle: '传统海投方式（千篇一律的简历）',
    oldWayPoints: [
      '向要求完全不同的公司投递一模一样的 PDF。',
      '因缺少招聘启事中的精确术语，直接被 Workday、Greenhouse 等 ATS 系统拦截。',
      'HR 平均浏览 6 秒却看不到您与该岗位的直接匹配点。',
      '投出几十份简历却几乎收不到面试邀请。'
    ],
    newWayTitle: '按具体岗位精准定制',
    newWayPoints: [
      '仅录入一次真实经历，后续每个新机会一键秒速适配。',
      '自动将职业头衔、核心技能与业绩句式对齐目标 JD 需求。',
      '把最相关的成果优先置顶展示，绝不虚构任何虚假履历。',
      '同步生成定制求职信，并导出干净无水印的 Word (.docx) 与 PDF。'
    ],
    visualHeading: '1 份真实母版档案 → 按不同目标职位衍生专属版本',
    visualBaseLabel: '您的基础简历',
    visualBaseName: '同一份真实背景',
    visualBaseRole: '安全保存在个人账户中',
    visualBaseMeta: '经核实的工作经历、学历与量化指标',
    visualCards: [
      {
        id: 'zh-1',
        companyType: '跨国金融科技公司',
        jobTitle: '产品经理 · 支付结算',
        atsMatch: '96% ATS 匹配度',
        keywords: 'KPIs · 跨境支付 · 转化漏斗 · SQL',
        tailoredAngle: '优先突出支付收单转化优化、风控合规与结算系统落地业绩。'
      },
      {
        id: 'zh-2',
        companyType: '远程 B2B SaaS 团队',
        jobTitle: '增长产品负责人',
        atsMatch: '94% ATS 匹配度',
        keywords: 'PLG · 用户留存 · A/B 测试 · ARR',
        tailoredAngle: '重点凸显自助激活率提升、降低客户流失及年度经常性收入增长。'
      },
      {
        id: 'zh-3',
        companyType: '全球战略咨询机构',
        jobTitle: '战略与运营总监',
        atsMatch: '95% ATS 匹配度',
        keywords: 'P&L · OKRs · 跨部门协同 · 路线图',
        tailoredAngle: '将经历要点重组为运营人效提升、预算管控与跨区治理成果。'
      }
    ],
    ctaBtn: '立即为我的下一份心仪职位定制简历',
    ctaNote: '上传与诊断评分免费 · 几秒钟完成专属职位定制。',
    galleryBannerTitle: '下方展示的每款模板都只是您的起点',
    galleryBannerDesc:
      '任意挑选喜欢的设计模板 — 进入工作台后贴入目标岗位文字或链接，我们即自动为您定制简历与求职信，确保顺利通过该公司的 ATS 系统。',
    galleryAllCountLabel: (count: number) => `查看全部 ${count} 款精选简历示例与模板`
  }
};
