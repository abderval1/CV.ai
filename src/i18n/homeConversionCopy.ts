import type { SiteLanguageCode } from './siteTranslations';
import type { CvScoreDimension } from '../utils/cvFreeScore';

export interface HomeConversionCopy {
  heroPromisePrefix: string;
  heroPromiseHighlight: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroPrimaryUploading: string;
  heroFreePaidNotice: string;
  heroAcceptedFormats: string;
  heroAltInputLink: string;
  inlineInputTitle: string;
  inlineInputSubtitle: string;
  inlineInputPlaceholder: string;
  inlineJobPlaceholder: string;
  inlineInputSubmit: string;
  inlineInputCancel: string;
  inlineInputTooShort: string;
  uploadErrorInvalid: string;
  uploadErrorEmpty: string;
  uploadErrorGeneric: string;
  // Live processing stages while uploading & analyzing
  processingTitle: string;
  processingSubtitle: string;
  stageUpload: string;
  stageExtract: string;
  stageAnalyze: string;
  // Pending login gate after analysis completes
  gateBadge: string;
  gateTitle: string;
  gateDesc: string;
  gateFileLabel: string;
  gateWordsLabel: string;
  gateCta: string;
  gateChangeFile: string;
  analysisReadyBadge: string;
  analysisCompleteTitle: string;
  analysisCompleteDesc: string;
  analysisSummaryWords: string;
  analysisSummaryMetrics: string;
  analysisSummaryCriteria: string;
  analysisHiddenLabel: string;
  analysisRevealCta: string;
  // Revealed score card (after auth)
  scoreCardKicker: string;
  scoreCardOutOf: string;
  scoreLabelHigh: string;
  scoreLabelMid: string;
  scoreLabelLow: string;
  scorePaidNote: string;
  scoreUpgradeCta: string;
  scoreUploadAnother: string;
  scoreMissingTitle: string;
  scoreDimLabels: Record<CvScoreDimension['id'], string>;
  // Section 2: Before / After
  beforeAfterTitle: string;
  beforeAfterSubtitle: string;
  beforeLabel: string;
  afterLabel: string;
  beforeSampleHeadline: string;
  beforeBullets: string[];
  beforeScoreLabel: string;
  afterSampleHeadline: string;
  afterBullets: string[];
  afterScoreLabel: string;
  beforeAfterNote: string;
  // Section 3: How it works
  howTitle: string;
  howSubtitle: string;
  howSteps: Array<{ num: string; title: string; desc: string }>;
  // Section 4: Pricing real feature lists
  pricingTitle: string;
  pricingSubtitle: string;
  freeFeaturesReal: string[];
  freeCtaReal: string;
  proHighlightNote: string;
  proFeaturesReal: string[];
  execHighlightNote: string;
  execFeaturesReal: string[];
  // Section 5: FAQ
  faqTitle: string;
  faqSubtitle: string;
  faqItems: Array<{ q: string; a: string }>;
  // Section 6: Secondary pages (Jobs & LinkedIn)
  morePagesTitle: string;
  morePagesSubtitle: string;
  jobsCardTitle: string;
  jobsCardDesc: string;
  jobsCardCta: string;
  jobsLockHintShort: string;
  linkedInCardTitle: string;
  linkedInCardTag: string;
  linkedInCardDesc: string;
  linkedInCardCta: string;
}

export const HOME_CONVERSION_COPY: Record<SiteLanguageCode, HomeConversionCopy> = {
  pt: {
    heroPromisePrefix: 'Não envie o mesmo currículo para tudo —',
    heroPromiseHighlight: 'adapte o seu CV para cada vaga em segundos',
    heroSubtitle:
      'Suba o seu CV uma única vez (ou cole os seus dados). Depois, basta colar cada anúncio de emprego: a plataforma reescreve resumo, resultados, palavras-chave e carta para aquela empresa específica e mostra a sua nota grátis.',
    heroPrimaryCta: 'Ver minha nota grátis ao fazer upload do CV existente',
    heroPrimaryUploading: 'A analisar o seu currículo...',
    heroFreePaidNotice:
      'Fazer upload do CV antigo (ou enviar as suas informações) e ver a nota é grátis. Melhorar, adaptar à vaga e baixar em PDF ou Word é pago.',
    heroAcceptedFormats: 'Aceita PDF, Word (.docx / .doc), fotos (JPG, PNG, WEBP, HEIC), RTF ou TXT · até 10 MB',
    heroAltInputLink: 'Sem CV pronto? No editor também pode só passar as suas informações para a IA estruturar e adaptar à vaga.',
    inlineInputTitle: 'Passe as suas informações para a IA',
    inlineInputSubtitle:
      'Escreva ou cole experiências, formação e competências em texto simples (e a vaga desejada, se já tiver). Calculamos a sua nota grátis e a IA estrutura e adapta tudo à vaga.',
    inlineInputPlaceholder:
      'Ex: João Silva, Analista de Vendas em Lisboa (5 anos). Trabalhei na Empresa X com CRM, metas e atendimento B2B. Licenciatura em Gestão. Inglês avançado.',
    inlineJobPlaceholder: 'Opcional: cole aqui a vaga para a qual pretende se candidatar',
    inlineInputSubmit: 'Analisar informações e ver minha nota grátis',
    inlineInputCancel: 'Prefiro enviar um ficheiro (PDF / Word / Foto)',
    inlineInputTooShort: 'Escreva pelo menos algumas frases sobre o seu perfil ou experiência para analisarmos.',
    uploadErrorInvalid: 'Envie um ficheiro válido em PDF, DOCX, DOC, RTF, TXT ou foto (JPG, PNG, WEBP, HEIC) até 10 MB.',
    uploadErrorEmpty:
      'Não foi possível ler texto suficiente neste ficheiro. Se for foto, envie uma imagem mais nítida e bem iluminada ou tente Word (.docx) / PDF.',
    uploadErrorGeneric: 'Não conseguimos ler o seu ficheiro agora. Tente novamente em instantes.',
    processingTitle: 'A processar e analisar o seu currículo...',
    processingSubtitle: 'Não precisa iniciar sessão agora — estamos a ler o documento.',
    stageUpload: 'Ficheiro carregado com segurança',
    stageExtract: 'A extrair texto e secções do CV',
    stageAnalyze: 'A avaliar os 6 critérios principais',
    gateBadge: 'Análise concluída · Falta só revelar a nota',
    gateTitle: 'Analisámos o seu currículo! Entre ou registe-se para ver a sua nota grátis',
    gateDesc:
      'O processamento e a análise terminaram. Crie uma conta grátis (ou inicie sessão) apenas para revelar a sua pontuação de 0 a 100 e os pontos a melhorar.',
    gateFileLabel: 'Ficheiro analisado',
    gateWordsLabel: 'palavras lidas',
    gateCta: 'Ver minha nota grátis (entrar ou registar)',
    gateChangeFile: 'Trocar ficheiro',
    analysisReadyBadge: 'Análise concluída · 6 critérios verificados',
    analysisCompleteTitle: 'Analisámos o seu currículo. A sua nota está pronta!',
    analysisCompleteDesc:
      'Já lemos contactos, resumo, experiência, resultados, competências e formação. Entre ou registe-se grátis para revelar a sua pontuação de 0 a 100.',
    analysisSummaryWords: 'palavras lidas',
    analysisSummaryMetrics: 'números detetados',
    analysisSummaryCriteria: 'critérios avaliados',
    analysisHiddenLabel: 'Nota pronta para revelar',
    analysisRevealCta: 'Ver minha nota grátis (entrar ou registar)',
    scoreCardKicker: 'Diagnóstico gratuito do seu CV',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Boa base — pronto para adaptar a cada vaga',
    scoreLabelMid: 'Potencial médio — faltam ajustes para se destacar',
    scoreLabelLow: 'Risco alto de descarte — precisa de reforço antes de enviar',
    scorePaidNote:
      'Ver a nota é grátis. Para melhorar o texto, adaptar à vaga e baixar em PDF ou Word (.docx) sem marca de água, escolha um plano pago.',
    scoreUpgradeCta: 'Melhorar e baixar em PDF / Word',
    scoreUploadAnother: 'Analisar outro CV',
    scoreMissingTitle: 'Pontos prioritários detetados',
    scoreDimLabels: {
      contact: 'Contactos & LinkedIn',
      summary: 'Resumo profissional',
      experience: 'Experiência & datas',
      metrics: 'Resultados com números',
      skills: 'Competências & palavras-chave',
      education: 'Formação & idiomas'
    },
    beforeAfterTitle: 'Antes e depois de adaptar à vaga',
    beforeAfterSubtitle:
      'Veja como o mesmo profissional deixa de ser descartado pela triagem automática ao alinhar o texto ao anúncio.',
    beforeLabel: 'Antes · CV genérico',
    afterLabel: 'Depois · Adaptado à vaga',
    beforeSampleHeadline: 'Analista Comercial',
    beforeBullets: [
      'Responsável por apoiar a equipa de vendas e atualizar planilhas de clientes.',
      'Participava de reuniões semanais e preparava relatórios quando solicitado.',
      'Resumo vago, sem palavras-chave da vaga e sem resultados numéricos.'
    ],
    beforeScoreLabel: 'Exemplo de nota: 41 / 100',
    afterSampleHeadline: 'Analista Comercial Sénior · Pipeline B2B & CRM',
    afterBullets: [
      'Geriu carteira de 140 contas B2B em CRM, elevando a conversão em 28% em 6 meses.',
      'Estruturou relatórios semanais de funil reduzindo o ciclo de fecho de 45 para 31 dias.',
      'Palavras-chave alinhadas ao anúncio, estrutura ATS limpa e métricas claras.'
    ],
    afterScoreLabel: 'Exemplo de nota: 94 / 100',
    beforeAfterNote:
      'Exemplo ilustrativo de reescrita. Envie o seu CV no topo para calcular a sua própria nota real.',
    howTitle: 'Como funciona',
    howSubtitle: 'Envie o CV antigo ou simplesmente passe os seus dados para a IA estruturar e adaptar à vaga.',
    howSteps: [
      {
        num: '01',
        title: 'Envie o CV antigo ou passe os seus dados (grátis)',
        desc: 'Carregue o PDF/Word que já tem ou simplesmente escreva as suas informações e experiências em texto solto para a IA.'
      },
      {
        num: '02',
        title: 'Entre ou registe-se para ver a nota (grátis)',
        desc: 'Criamos a sua conta gratuita em segundos e mostramos a pontuação de 0 a 100 com os principais pontos a reforçar.'
      },
      {
        num: '03',
        title: 'A IA estrutura, adapta à vaga e baixa (pago)',
        desc: 'Com um plano ativo, a IA organiza tudo num modelo profissional, adapta à vaga desejada, valida o ATS e exporta em PDF e Word (.docx).'
      }
    ],
    pricingTitle: 'Planos transparentes',
    pricingSubtitle:
      'O diagnóstico inicial da nota é grátis. Assine apenas quando quiser estruturar, adaptar à vaga e baixar em PDF ou Word.',
    freeFeaturesReal: [
      'Upload do CV existente ou envio de suas informações em texto',
      'Nota gratuita de 0 a 100 após entrar ou registar-se',
      'Pré-visualização dos modelos de CV e carta',
      'Explorar a lista de vagas disponíveis'
    ],
    freeCtaReal: 'Enviar CV e ver minha nota grátis',
    proHighlightNote: 'Ideal para estruturar informações com IA, adaptar à vaga e baixar limpo.',
    proFeaturesReal: [
      'IA que estrutura dados soltos do zero ou adapta o CV antigo à vaga',
      'Radar ATS com nota de compatibilidade contra a descrição da vaga',
      'Exportação em PDF A4 e Word (.docx) editável sem marca de água',
      'Criação, edição e tradução do CV e carta em 5 idiomas',
      'Gerador de carta de apresentação personalizada com IA',
      'Links oficiais das vagas e salvamento na nuvem'
    ],
    execHighlightNote: 'Inclui tudo do Pro mais LinkedIn completo e preparo para entrevista.',
    execFeaturesReal: [
      'Tudo incluído no Plano Profissional Pro',
      'Otimizador Completo do LinkedIn (gera e melhora todas as seções a partir do CV)',
      'Simulador de Entrevista STAR por texto e voz com avaliação',
      'Modelos Executivos (Harvard, ONU, Wall Street e Conselho)',
      'Suporte prioritário por chat e email'
    ],
    faqTitle: 'Perguntas frequentes',
    faqSubtitle: 'Respostas diretas sobre a nota grátis, os planos pagos e o cancelamento.',
    faqItems: [
      {
        q: 'Ver a nota do meu currículo é realmente grátis?',
        a: 'Sim. Você faz upload do seu CV antigo (ou cola as suas informações), entra ou cria a sua conta gratuita e vê a sua pontuação de 0 a 100. Só paga se decidir estruturar/adaptar com IA e baixar em PDF ou Word.'
      },
      {
        q: 'Por que pede login ou registo depois do upload?',
        a: 'Para guardar o seu diagnóstico com segurança na sua conta e permitir retomar a adaptação do currículo quando quiser, sem perder os dados que acabou de enviar.'
      },
      {
        q: 'Qual é a diferença entre o plano Pro e o Executivo VIP?',
        a: 'O Pro inclui estruturação com IA, adaptação à vaga, nota ATS, carta de apresentação, tradução em 5 idiomas, links das vagas e exportação em PDF e Word (.docx). O Executivo VIP acrescenta o Otimizador Completo do LinkedIn, o Simulador de Entrevista STAR e modelos executivos C-Level.'
      },
      {
        q: 'Não tenho um CV pronto — posso só passar as minhas informações?',
        a: 'Sim! Não precisa ter um currículo formatado nem começar do zero manualmente. Basta enviar o PDF/Word antigo ou simplesmente escrever as suas experiências, cursos e competências para a IA: ela estrutura tudo e adapta à vaga que pretende se candidatar.'
      },
      {
        q: 'Como funciona o pagamento e o cancelamento?',
        a: 'O pagamento é feito por cartão (Stripe) ou Pix com liberação imediata após confirmação. Não há fidelidade: pode cancelar ou mudar de plano quando quiser.'
      }
    ],
    morePagesTitle: 'Ferramentas em páginas dedicadas',
    morePagesSubtitle:
      'Depois de validar o seu currículo, explore as vagas ativas e o otimizador de LinkedIn em páginas próprias.',
    jobsCardTitle: 'Explorar vagas disponíveis',
    jobsCardDesc:
      'Pesquise oportunidades remotas e presenciais compatíveis com o seu perfil e adapte o CV ao anúncio.',
    jobsCardCta: 'Abrir página de vagas',
    jobsLockHintShort: 'Consulta gratuita · Links oficiais de candidatura incluídos nos planos pagos.',
    linkedInCardTitle: 'Otimizador Completo do LinkedIn',
    linkedInCardTag: 'Exclusivo Executivo VIP',
    linkedInCardDesc:
      'Gere e melhore todas as seções do seu perfil LinkedIn diretamente a partir do currículo criado no ResumeSpec.',
    linkedInCardCta: 'Abrir otimizador de LinkedIn'
  },
  en: {
    heroPromisePrefix: 'Stop sending the same resume everywhere —',
    heroPromiseHighlight: 'tailor your CV for every job in seconds',
    heroSubtitle:
      'Upload your base resume once (or paste your background). Then paste any job posting you apply for: we rewrite your summary, metrics, keywords, and cover letter specifically for that employer and show your free score.',
    heroPrimaryCta: 'See my free score by uploading my existing resume',
    heroPrimaryUploading: 'Analyzing your resume...',
    heroFreePaidNotice:
      'Uploading your old resume (or sharing your info) to view your score is free. Improving, tailoring to a job, and downloading PDF or Word is paid.',
    heroAcceptedFormats: 'Accepts PDF, Word (.docx / .doc), photos (JPG, PNG, WEBP, HEIC), RTF or TXT · up to 10 MB',
    heroAltInputLink: 'No CV file ready? Inside the editor you can simply share your details and let AI structure and tailor it to the job.',
    inlineInputTitle: 'Share your details with the AI',
    inlineInputSubtitle:
      'Write or paste your experience, education, and skills in plain text (plus the target job, if you have one). View your score free and let AI structure and tailor your resume.',
    inlineInputPlaceholder:
      'E.g. John Smith, Sales Analyst (5 years). Managed CRM and B2B accounts at Company X. Business degree, fluent English & Spanish.',
    inlineJobPlaceholder: 'Optional: paste the target job posting you want to apply for',
    inlineInputSubmit: 'Analyze details & see my free score',
    inlineInputCancel: 'Switch back to file upload',
    inlineInputTooShort: 'Please write a few lines about your background or skills to analyze.',
    uploadErrorInvalid: 'Please upload a valid PDF, DOCX, DOC, RTF, TXT, or photo (JPG, PNG, WEBP, HEIC) up to 10 MB.',
    uploadErrorEmpty:
      'We could not extract enough text from this file. For photos, try a sharper, well-lit image or upload Word (.docx) / PDF.',
    uploadErrorGeneric: 'Could not read your file right now. Please try again shortly.',
    processingTitle: 'Processing and analyzing your resume...',
    processingSubtitle: 'No sign-in needed yet — we are reading your document.',
    stageUpload: 'File uploaded securely',
    stageExtract: 'Extracting resume text and sections',
    stageAnalyze: 'Scoring all 6 key criteria',
    gateBadge: 'Analysis complete · Ready to reveal',
    gateTitle: 'We analyzed your resume! Sign in or register to see your free score',
    gateDesc:
      'Processing and analysis are complete. Create a free account (or sign in) to reveal your 0–100 score and priority improvement areas.',
    gateFileLabel: 'File analyzed',
    gateWordsLabel: 'words read',
    gateCta: 'See my free score (sign in or register)',
    gateChangeFile: 'Change file',
    analysisReadyBadge: 'Analysis complete · 6 criteria checked',
    analysisCompleteTitle: 'We analyzed your resume. Your score is ready!',
    analysisCompleteDesc:
      'We checked contacts, summary, experience, measurable results, skills, and education. Sign in or register free to reveal your 0–100 score.',
    analysisSummaryWords: 'words read',
    analysisSummaryMetrics: 'metrics found',
    analysisSummaryCriteria: 'criteria scored',
    analysisHiddenLabel: 'Score ready to reveal',
    analysisRevealCta: 'See my free score (sign in or register)',
    scoreCardKicker: 'Your free resume diagnostic',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Strong base — ready to tailor per role',
    scoreLabelMid: 'Average potential — key fixes will raise callbacks',
    scoreLabelLow: 'High rejection risk — reinforce before applying',
    scorePaidNote:
      'Viewing your score is free. To improve content, tailor to a job, and download clean PDF or Word (.docx), pick a paid plan.',
    scoreUpgradeCta: 'Improve & download PDF / Word',
    scoreUploadAnother: 'Analyze another resume',
    scoreMissingTitle: 'Priority areas detected',
    scoreDimLabels: {
      contact: 'Contact & LinkedIn',
      summary: 'Professional summary',
      experience: 'Experience & dates',
      metrics: 'Quantified results',
      skills: 'Skills & keywords',
      education: 'Education & languages'
    },
    beforeAfterTitle: 'Before and after tailoring to a job',
    beforeAfterSubtitle:
      'See how the same candidate stops getting filtered out once the text aligns with the role description.',
    beforeLabel: 'Before · Generic resume',
    afterLabel: 'After · Tailored to role',
    beforeSampleHeadline: 'Sales Analyst',
    beforeBullets: [
      'Responsible for supporting the sales team and updating client spreadsheets.',
      'Attended weekly meetings and prepared reports when requested.',
      'Vague summary, missing role keywords and zero measurable impact.'
    ],
    beforeScoreLabel: 'Sample score: 41 / 100',
    afterSampleHeadline: 'Senior Sales Analyst · B2B Pipeline & CRM',
    afterBullets: [
      'Managed 140 B2B CRM accounts, lifting conversion by 28% in 6 months.',
      'Built weekly funnel reporting that cut closing cycles from 45 to 31 days.',
      'Keywords aligned to the job posting, clean ATS structure and clear metrics.'
    ],
    afterScoreLabel: 'Sample score: 94 / 100',
    beforeAfterNote:
      'Illustrative rewrite example. Upload your resume at the top to calculate your real score.',
    howTitle: 'How it works',
    howSubtitle: 'Upload an old resume or simply share your details — AI structures and adapts everything to the job.',
    howSteps: [
      {
        num: '01',
        title: 'Upload your old resume or share your details (free)',
        desc: 'Use an existing PDF/Word file or simply type or paste your work history and skills in plain notes.'
      },
      {
        num: '02',
        title: 'Sign in or register to see your score (free)',
        desc: 'Create a free account in seconds to unlock your 0–100 score and detected gaps.'
      },
      {
        num: '03',
        title: 'AI structures, tailors & exports PDF/Word (paid)',
        desc: 'With a paid plan, AI organizes your background, tailors it to each target job, checks ATS match, and exports clean PDF and Word (.docx).'
      }
    ],
    pricingTitle: 'Simple, transparent pricing',
    pricingSubtitle:
      'Checking your initial score is free. Subscribe only when you want AI structuring, job tailoring, and PDF or Word downloads.',
    freeFeaturesReal: [
      'Upload your existing resume or paste your background notes',
      'Free 0–100 score after signing in or registering',
      'Preview all resume & cover letter templates',
      'Browse available job listings'
    ],
    freeCtaReal: 'Upload resume & see free score',
    proHighlightNote: 'Best for structuring career info with AI, tailoring per role, and clean exports.',
    proFeaturesReal: [
      'AI that structures plain notes from scratch or tailors your old resume to a job',
      'ATS Radar with job compatibility scoring',
      'Clean PDF A4 & editable Word (.docx) downloads',
      'Unlimited resumes & full translation across 5 languages',
      'AI-generated cover letters tailored per role',
      'Direct official job links & cloud sync'
    ],
    execHighlightNote: 'Includes everything in Pro plus full LinkedIn and interview prep.',
    execFeaturesReal: [
      'Everything included in Professional Pro',
      'Full LinkedIn Optimizer (generates & upgrades all sections from your resume)',
      'STAR Interview Simulator (text & voice scoring)',
      'Executive templates (Harvard, UN, Wall Street & Board)',
      'Priority chat & email support'
    ],
    faqTitle: 'Frequently asked questions',
    faqSubtitle: 'Direct answers about your free score, paid plans, and cancellation.',
    faqItems: [
      {
        q: 'Is seeing my resume score really free?',
        a: 'Yes. Upload your existing resume (or paste your info), sign in or create a free account, and view your 0–100 score. You only pay to structure/tailor with AI and export PDF or Word.'
      },
      {
        q: 'Why do I need to sign in after uploading?',
        a: 'So your diagnostic is safely attached to your account and you can return to structure and tailor your resume without losing your details.'
      },
      {
        q: 'What is the difference between Pro and Executive VIP?',
        a: 'Pro covers AI structuring from raw notes, job tailoring, ATS scoring, cover letters, 5-language translation, official job links, and PDF/Word (.docx) exports. Executive VIP adds the Full LinkedIn Optimizer, STAR Interview Simulator, and C-Level templates.'
      },
      {
        q: 'What if I don’t have a formatted resume yet?',
        a: 'No problem at all. You can upload an old PDF/Word file or simply share your roles, education, and skills in plain text with our AI — it structures everything cleanly and tailors it to the job you want to apply for.'
      },
      {
        q: 'How do payments and cancellations work?',
        a: 'Pay securely by card (Stripe) or Pix with instant activation once confirmed. No lock-in: cancel or switch plans anytime.'
      }
    ],
    morePagesTitle: 'Dedicated tools on their own pages',
    morePagesSubtitle:
      'Once your resume is scored, open live job listings and the LinkedIn optimizer in dedicated workspaces.',
    jobsCardTitle: 'Explore live jobs',
    jobsCardDesc:
      'Search remote and onsite roles matched to your profile and tailor your resume to each listing.',
    jobsCardCta: 'Open jobs page',
    jobsLockHintShort: 'Browse free · Official apply links unlock on paid plans.',
    linkedInCardTitle: 'Full LinkedIn Optimizer',
    linkedInCardTag: 'Executive VIP exclusive',
    linkedInCardDesc:
      'Generate and improve every LinkedIn profile section straight from your ResumeSpec resume.',
    linkedInCardCta: 'Open LinkedIn optimizer'
  },
  es: {
    heroPromisePrefix: 'Deja de enviar el mismo currículum a todo —',
    heroPromiseHighlight: 'adapta tu CV a cada vacante en segundos',
    heroSubtitle:
      'Sube tu CV base una sola vez (o pega tus datos). Luego pega cada anuncio al que postulas: reescribimos resumen, métricas, palabras clave y carta para esa empresa concreta y mostramos tu nota gratis.',
    heroPrimaryCta: 'Ver mi nota gratis al subir mi CV existente',
    heroPrimaryUploading: 'Analizando tu currículum...',
    heroFreePaidNotice:
      'Subir tu CV antiguo (o enviar tus datos) y ver la nota es gratis. Estructurar, adaptar a la vacante y descargar PDF o Word es de pago.',
    heroAcceptedFormats: 'Acepta PDF, Word (.docx / .doc), fotos (JPG, PNG, WEBP, HEIC), RTF o TXT · hasta 10 MB',
    heroAltInputLink: '¿Sin CV listo? En el editor también puedes pasar tus datos a la IA para estructurarlo y adaptarlo a la vacante.',
    inlineInputTitle: 'Pasa tus datos a la IA',
    inlineInputSubtitle:
      'Escribe o pega tu experiencia, estudios y habilidades en texto simple (y la vacante objetivo, si ya la tienes). Calculamos tu nota gratis y la IA lo estructura todo.',
    inlineInputPlaceholder:
      'Ej: María López, Analista Comercial (4 años). Gestión CRM y ventas B2B. Grado en Administración. Inglés C1.',
    inlineJobPlaceholder: 'Opcional: pega aquí la vacante a la que quieres postular',
    inlineInputSubmit: 'Analizar datos y ver mi nota gratis',
    inlineInputCancel: 'Volver a subir archivo',
    inlineInputTooShort: 'Escribe al menos unas frases sobre tu experiencia o perfil para analizar.',
    uploadErrorInvalid: 'Sube un archivo válido en PDF, DOCX, DOC, RTF, TXT o foto (JPG, PNG, WEBP, HEIC) hasta 10 MB.',
    uploadErrorEmpty:
      'No pudimos extraer suficiente texto. Si es una foto, sube una imagen más nítida e iluminada o usa Word (.docx) / PDF.',
    uploadErrorGeneric: 'No pudimos leer tu archivo ahora. Inténtalo en unos momentos.',
    processingTitle: 'Procesando y analizando tu currículum...',
    processingSubtitle: 'Aún no necesitas iniciar sesión — estamos leyendo tu documento.',
    stageUpload: 'Archivo subido de forma segura',
    stageExtract: 'Extrayendo texto y secciones del CV',
    stageAnalyze: 'Evaluando los 6 criterios clave',
    gateBadge: 'Análisis completado · Listo para mostrar',
    gateTitle: '¡Analizamos tu currículum! Inicia sesión o regístrate para ver tu nota gratis',
    gateDesc:
      'El procesamiento y análisis terminaron. Crea una cuenta gratis (o inicia sesión) solo para revelar tu puntuación de 0 a 100 y qué mejorar.',
    gateFileLabel: 'Archivo analizado',
    gateWordsLabel: 'palabras leídas',
    gateCta: 'Ver mi nota gratis (entrar o registrar)',
    gateChangeFile: 'Cambiar archivo',
    analysisReadyBadge: 'Análisis completado · 6 criterios verificados',
    analysisCompleteTitle: 'Analizamos tu currículum. ¡Tu nota está lista!',
    analysisCompleteDesc:
      'Revisamos contacto, resumen, experiencia, resultados, habilidades y formación. Entra o regístrate gratis para revelar tu nota de 0 a 100.',
    analysisSummaryWords: 'palabras leídas',
    analysisSummaryMetrics: 'métricas halladas',
    analysisSummaryCriteria: 'criterios evaluados',
    analysisHiddenLabel: 'Nota lista para revelar',
    analysisRevealCta: 'Ver mi nota gratis (entrar o registrar)',
    scoreCardKicker: 'Diagnóstico gratuito de tu CV',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Buena base — listo para adaptar a cada vacante',
    scoreLabelMid: 'Potencial medio — ajustes clave aumentarán entrevistas',
    scoreLabelLow: 'Alto riesgo de descarte — refuérzalo antes de postular',
    scorePaidNote:
      'Ver la nota es gratis. Para mejorar el texto, adaptar a la vacante y descargar PDF o Word (.docx) limpios, elige un plan de pago.',
    scoreUpgradeCta: 'Mejorar y descargar PDF / Word',
    scoreUploadAnother: 'Analizar otro CV',
    scoreMissingTitle: 'Puntos prioritarios detectados',
    scoreDimLabels: {
      contact: 'Contacto y LinkedIn',
      summary: 'Resumen profesional',
      experience: 'Experiencia y fechas',
      metrics: 'Resultados con números',
      skills: 'Habilidades y palabras clave',
      education: 'Formación e idiomas'
    },
    beforeAfterTitle: 'Antes y después de adaptar a la vacante',
    beforeAfterSubtitle:
      'Mira cómo el mismo perfil deja de quedar fuera en la selección automática al alinearse con la oferta.',
    beforeLabel: 'Antes · CV genérico',
    afterLabel: 'Después · Adaptado a la vacante',
    beforeSampleHeadline: 'Analista Comercial',
    beforeBullets: [
      'Responsable de apoyar al equipo comercial y actualizar hojas de cálculo.',
      'Asistía a reuniones semanales y preparaba informes bajo solicitud.',
      'Resumen vago, sin palabras clave ni resultados cuantificables.'
    ],
    beforeScoreLabel: 'Ejemplo de nota: 41 / 100',
    afterSampleHeadline: 'Analista Comercial Sénior · Pipeline B2B y CRM',
    afterBullets: [
      'Gestionó 140 cuentas B2B en CRM, aumentando la conversión un 28% en 6 meses.',
      'Creó reportes de embudo que redujeron el cierre de 45 a 31 días.',
      'Palabras clave alineadas, formato ATS limpio y métricas concretas.'
    ],
    afterScoreLabel: 'Ejemplo de nota: 94 / 100',
    beforeAfterNote:
      'Ejemplo ilustrativo. Sube tu CV arriba para calcular tu propia nota real.',
    howTitle: 'Cómo funciona',
    howSubtitle: 'Sube tu CV antiguo o simplemente pasa tus datos a la IA para estructurarlo y adaptarlo a la vacante.',
    howSteps: [
      {
        num: '01',
        title: 'Sube tu CV antiguo o pasa tus datos (gratis)',
        desc: 'Carga el PDF/Word que ya tienes o escribe tus experiencias y habilidades en texto libre.'
      },
      {
        num: '02',
        title: 'Entra o regístrate para ver la nota (gratis)',
        desc: 'Crea tu cuenta gratuita en segundos y desbloquea tu puntuación de 0 a 100.'
      },
      {
        num: '03',
        title: 'La IA estructura, adapta y descarga (pago)',
        desc: 'Con un plan activo, la IA organiza tus datos o reescribe tu CV para cada oferta y exporta PDF y Word (.docx).'
      }
    ],
    pricingTitle: 'Planes transparentes',
    pricingSubtitle:
      'Ver tu nota inicial es gratis. Suscríbete solo cuando quieras estructurar, adaptar y descargar en PDF o Word.',
    freeFeaturesReal: [
      'Carga de CV existente o envío de datos en texto libre',
      'Nota gratuita de 0 a 100 tras iniciar sesión o registrarte',
      'Vista previa de plantillas de CV y carta',
      'Explorar vacantes disponibles'
    ],
    freeCtaReal: 'Subir CV y ver mi nota gratis',
    proHighlightNote: 'Ideal para estructurar datos con IA, adaptar a cada oferta y descargar limpio.',
    proFeaturesReal: [
      'IA que estructura datos sueltos o adapta tu CV antiguo a la vacante',
      'Radar ATS con nota de compatibilidad frente a la oferta',
      'Exportación en PDF A4 y Word (.docx) editable sin marca',
      'Creación, edición y traducción en 5 idiomas',
      'Carta de presentación personalizada con IA',
      'Enlaces oficiales de vacantes y nube sincronizada'
    ],
    execHighlightNote: 'Todo lo del Pro más LinkedIn completo y simulador de entrevistas.',
    execFeaturesReal: [
      'Todo lo incluido en Profesional Pro',
      'Optimizador Completo de LinkedIn (todas las secciones desde tu CV)',
      'Simulador de Entrevista STAR por texto y voz',
      'Plantillas Ejecutivas (Harvard, ONU, Wall Street y Consejo)',
      'Soporte prioritario por chat y correo'
    ],
    faqTitle: 'Preguntas frecuentes',
    faqSubtitle: 'Respuestas claras sobre la nota gratis, planes pagos y cancelación.',
    faqItems: [
      {
        q: '¿Es realmente gratis ver la nota de mi CV?',
        a: 'Sí. Subes tu CV actual (o pegas tus datos), entras o creas una cuenta gratis y ves tu nota de 0 a 100. Solo pagas para estructurar/adaptar con IA y descargar PDF o Word.'
      },
      {
        q: '¿Por qué pide inicio de sesión después de subirlo?',
        a: 'Para guardar tu análisis de forma segura y permitirte continuar adaptando tu currículum cuando quieras.'
      },
      {
        q: '¿Qué diferencia hay entre Pro y Ejecutivo VIP?',
        a: 'Pro incluye estructuración con IA, adaptación a la vacante, nota ATS, carta de presentación, 5 idiomas, enlaces de vacantes y exportes PDF/Word. Ejecutivo VIP añade el Optimizador Completo de LinkedIn, Simulador STAR y plantillas C-Level.'
      },
      {
        q: '¿Y si no tengo un currículum listo? ¿Puedo pasar solo mis datos?',
        a: '¡Sí! No hace falta tener un archivo armado. Puedes subir tu PDF/Word antiguo o simplemente pasarle tu experiencia, estudios y habilidades en texto a la IA para que ella lo estructure y adapte a la vacante deseada.'
      },
      {
        q: '¿Cómo funcionan pagos y cancelaciones?',
        a: 'Tarjeta (Stripe) o Pix con activación inmediata. Sin permanencia: cancela cuando quieras.'
      }
    ],
    morePagesTitle: 'Herramientas en páginas propias',
    morePagesSubtitle:
      'Cuando tengas tu nota, accede a las vacantes y al optimizador de LinkedIn en sus secciones dedicadas.',
    jobsCardTitle: 'Explorar vacantes',
    jobsCardDesc: 'Busca ofertas remotas y presenciales y adapta tu CV a cada anuncio.',
    jobsCardCta: 'Abrir vacantes',
    jobsLockHintShort: 'Consulta gratis · Enlaces oficiales incluidos en planes pagos.',
    linkedInCardTitle: 'Optimizador Completo de LinkedIn',
    linkedInCardTag: 'Exclusivo Ejecutivo VIP',
    linkedInCardDesc:
      'Genera y mejora todas las secciones de LinkedIn a partir de tu currículum.',
    linkedInCardCta: 'Abrir optimizador LinkedIn'
  },
  fr: {
    heroPromisePrefix: 'N’envoyez plus le même CV partout —',
    heroPromiseHighlight: 'adaptez votre CV à chaque offre en secondes',
    heroSubtitle:
      'Importez votre CV de base une seule fois (ou collez vos infos). Ensuite, collez chaque offre d’emploi : nous réécrivons résumé, résultats, mots-clés et lettre pour cette entreprise et affichons votre note gratuite.',
    heroPrimaryCta: 'Voir ma note gratuite en important mon CV existant',
    heroPrimaryUploading: 'Analyse de votre CV...',
    heroFreePaidNotice:
      'Importer votre ancien CV (ou saisir vos infos) et voir la note est gratuit. Structurer, adapter à l’offre et télécharger PDF ou Word est payant.',
    heroAcceptedFormats: 'PDF, Word (.docx / .doc), photos (JPG, PNG, WEBP, HEIC), RTF ou TXT · jusqu’à 10 Mo',
    heroAltInputLink: 'Pas de CV prêt ? Dans l’éditeur, donnez simplement vos informations à l’IA pour le structurer et l’adapter au poste.',
    inlineInputTitle: 'Transmettez vos informations à l’IA',
    inlineInputSubtitle:
      'Saisissez ou collez votre parcours, études et compétences en texte libre (et l’annonce visée si disponible). Score gratuit immédiat et structuration IA.',
    inlineInputPlaceholder:
      'Ex : Claire Martin, Responsable Ventes (5 ans). Gestion CRM B2B, Master Commerce, Anglais courant.',
    inlineJobPlaceholder: 'Optionnel : collez ici l’offre d’emploi visée',
    inlineInputSubmit: 'Analyser mes infos et voir ma note gratuite',
    inlineInputCancel: 'Revenir à l’envoi de fichier',
    inlineInputTooShort: 'Veuillez saisir quelques lignes sur votre parcours pour lancer l’analyse.',
    uploadErrorInvalid: 'Veuillez importer un fichier PDF, DOCX, DOC, RTF, TXT ou une photo (JPG, PNG, WEBP, HEIC) valide (10 Mo max).',
    uploadErrorEmpty:
      'Texte insuffisant détecté. Pour une photo, utilisez une image plus nette et bien éclairée ou essayez Word (.docx) / PDF.',
    uploadErrorGeneric: 'Impossible de lire ce fichier pour le moment. Réessayez.',
    processingTitle: 'Traitement et analyse de votre CV...',
    processingSubtitle: 'Aucune connexion requise pour le moment — lecture du fichier en cours.',
    stageUpload: 'Fichier importé en sécurité',
    stageExtract: 'Extraction du texte et des sections',
    stageAnalyze: 'Évaluation des 6 critères clés',
    gateBadge: 'Analyse terminée · Prête à afficher',
    gateTitle: 'CV analysé ! Connectez-vous ou inscrivez-vous pour voir votre note gratuite',
    gateDesc:
      'Le traitement et l’analyse sont terminés. Créez un compte gratuit (ou connectez-vous) uniquement pour révéler votre score sur 100.',
    gateFileLabel: 'Fichier analysé',
    gateWordsLabel: 'mots lus',
    gateCta: 'Voir ma note gratuite (connexion ou inscription)',
    gateChangeFile: 'Changer de fichier',
    analysisReadyBadge: 'Analyse terminée · 6 critères vérifiés',
    analysisCompleteTitle: 'Nous avons analysé votre CV. Votre note est prête !',
    analysisCompleteDesc:
      'Contacts, résumé, expérience, résultats, compétences et formation ont été vérifiés. Connectez-vous gratuitement pour révéler votre note sur 100.',
    analysisSummaryWords: 'mots lus',
    analysisSummaryMetrics: 'chiffres détectés',
    analysisSummaryCriteria: 'critères évalués',
    analysisHiddenLabel: 'Note prête à révéler',
    analysisRevealCta: 'Voir ma note gratuite (connexion ou inscription)',
    scoreCardKicker: 'Diagnostic gratuit de votre CV',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Bonne base — prêt à être adapté à chaque offre',
    scoreLabelMid: 'Potentiel moyen — quelques ajustements feront la différence',
    scoreLabelLow: 'Risque élevé de rejet — à renforcer avant envoi',
    scorePaidNote:
      'Voir la note est gratuit. Pour améliorer, adapter à l’offre et exporter en PDF ou Word (.docx) propres, choisissez un abonnement.',
    scoreUpgradeCta: 'Améliorer et télécharger PDF / Word',
    scoreUploadAnother: 'Analyser un autre CV',
    scoreMissingTitle: 'Points prioritaires détectés',
    scoreDimLabels: {
      contact: 'Contacts & LinkedIn',
      summary: 'Résumé professionnel',
      experience: 'Expérience & dates',
      metrics: 'Résultats chiffrés',
      skills: 'Compétences & mots-clés',
      education: 'Formation & langues'
    },
    beforeAfterTitle: 'Avant et après l’adaptation à l’offre',
    beforeAfterSubtitle:
      'Voyez comment le même parcours passe les filtres automatiques dès que le texte correspond au poste.',
    beforeLabel: 'Avant · CV générique',
    afterLabel: 'Après · Adapté à l’offre',
    beforeSampleHeadline: 'Analyste Commercial',
    beforeBullets: [
      'Appui à l’équipe commerciale et mise à jour des fichiers clients.',
      'Participation aux réunions hebdomadaires et rapports ponctuels.',
      'Résumé vague, sans mots-clés ni résultats chiffrés.'
    ],
    beforeScoreLabel: 'Exemple de note : 41 / 100',
    afterSampleHeadline: 'Analyste Commercial Senior · Pipeline B2B & CRM',
    afterBullets: [
      'Pilotage de 140 comptes B2B sur CRM (+28 % de conversion en 6 mois).',
      'Reporting hebdomadaire réduisant le cycle de vente de 45 à 31 jours.',
      'Mots-clés alignés sur l’annonce, structure ATS claire et métriques.'
    ],
    afterScoreLabel: 'Exemple de note : 94 / 100',
    beforeAfterNote:
      'Exemple illustratif. Importez votre CV en haut pour obtenir votre vraie note.',
    howTitle: 'Comment ça marche',
    howSubtitle: 'Importez votre ancien CV ou transmettez simplement vos informations à l’IA pour l’adapter au poste.',
    howSteps: [
      {
        num: '01',
        title: 'Importez votre CV ou donnez vos infos (gratuit)',
        desc: 'Chargez un PDF/Word existant ou saisissez simplement votre parcours en texte libre.'
      },
      {
        num: '02',
        title: 'Connectez-vous pour voir votre note (gratuit)',
        desc: 'Créez un compte gratuit et découvrez votre score de 0 à 100.'
      },
      {
        num: '03',
        title: 'L’IA structure, adapte et exporte (payant)',
        desc: 'Avec une formule active, l’IA met en forme vos données, les adapte au poste et exporte PDF et Word (.docx).'
      }
    ],
    pricingTitle: 'Tarifs transparents',
    pricingSubtitle:
      'La note initiale est gratuite. Payez uniquement pour structurer, adapter et télécharger en PDF ou Word.',
    freeFeaturesReal: [
      'Import de votre CV existant ou saisie libre de vos infos',
      'Note gratuite sur 100 après connexion ou inscription',
      'Aperçu des modèles CV et lettre',
      'Consultation des offres disponibles'
    ],
    freeCtaReal: 'Importer mon CV et voir ma note',
    proHighlightNote: 'Pour structurer vos infos par IA, adapter à chaque offre et exporter.',
    proFeaturesReal: [
      'IA qui structure vos notes brutes ou adapte votre ancien CV au poste',
      'Radar ATS avec score de compatibilité',
      'Export PDF A4 et Word (.docx) éditable sans filigrane',
      'Création et traduction intégrale en 5 langues',
      'Lettre de motivation personnalisée par IA',
      'Liens officiels des offres et sauvegarde cloud'
    ],
    execHighlightNote: 'Tout le Pro plus LinkedIn complet et préparation d’entretien.',
    execFeaturesReal: [
      'Tout ce qui est inclus dans Professionnel Pro',
      'Optimiseur LinkedIn complet (toutes les sections depuis votre CV)',
      'Simulateur d’entretien STAR (texte et voix)',
      'Modèles exécutifs (Harvard, ONU, Wall Street & Conseil)',
      'Support prioritaire par chat et email'
    ],
    faqTitle: 'Questions fréquentes',
    faqSubtitle: 'Réponses claires sur la note gratuite, les formules et la résiliation.',
    faqItems: [
      {
        q: 'Voir la note de mon CV est-il vraiment gratuit ?',
        a: 'Oui. Importez votre CV (ou vos notes), connectez-vous et consultez votre score gratuitement. Le paiement sert à structurer, adapter et exporter en PDF ou Word.'
      },
      {
        q: 'Pourquoi demander la connexion après l’import ?',
        a: 'Pour sauvegarder votre diagnostic en sécurité et reprendre l’adaptation à tout moment.'
      },
      {
        q: 'Quelle différence entre Pro et Executive VIP ?',
        a: 'Pro inclut la structuration IA, l’adaptation à l’offre, le score ATS, la lettre IA, 5 langues, les liens d’offres et les exports PDF/Word. Executive VIP ajoute l’Optimiseur LinkedIn complet, le Simulateur STAR et les modèles C-Level.'
      },
      {
        q: 'Je n’ai pas de CV prêt — puis-je juste donner mes informations ?',
        a: 'Oui ! Importez un fichier existant ou saisissez simplement votre parcours en texte libre : l’IA structure tout et l’adapte au poste visé.'
      },
      {
        q: 'Paiement et résiliation ?',
        a: 'Carte (Stripe) ou Pix avec activation immédiate. Sans engagement.'
      }
    ],
    morePagesTitle: 'Outils dédiés sur leurs propres pages',
    morePagesSubtitle:
      'Consultez ensuite les offres et l’optimiseur LinkedIn dans leurs espaces dédiés.',
    jobsCardTitle: 'Explorer les offres',
    jobsCardDesc: 'Parcourez les postes en télétravail ou sur site et adaptez votre CV.',
    jobsCardCta: 'Ouvrir les offres',
    jobsLockHintShort: 'Consultation gratuite · Liens officiels débloqués avec une offre payante.',
    linkedInCardTitle: 'Optimiseur LinkedIn complet',
    linkedInCardTag: 'Exclusif Executive VIP',
    linkedInCardDesc: 'Générez et améliorez toutes vos sections LinkedIn à partir de votre CV.',
    linkedInCardCta: 'Ouvrir l’optimiseur LinkedIn'
  },
  de: {
    heroPromisePrefix: 'Senden Sie nicht überall denselben Lebenslauf —',
    heroPromiseHighlight: 'passen Sie ihn für jede Stelle in Sekunden an',
    heroSubtitle:
      'Laden Sie Ihren Basis-Lebenslauf einmal hoch (oder fügen Sie Ihre Daten ein). Für jede neue Anzeige richten wir Profil, Erfolge, Keywords und Anschreiben exakt auf diesen Arbeitgeber aus — samt kostenlosem Score.',
    heroPrimaryCta: 'Kostenlosen Score durch Hochladen meines Lebenslaufs sehen',
    heroPrimaryUploading: 'Lebenslauf wird analysiert...',
    heroFreePaidNotice:
      'Hochladen (oder Daten eingeben) und Score ansehen ist kostenlos. Strukturieren, auf die Stelle anpassen und als PDF oder Word laden ist kostenpflichtig.',
    heroAcceptedFormats: 'PDF, Word (.docx / .doc), Fotos (JPG, PNG, WEBP, HEIC), RTF oder TXT · bis 10 MB',
    heroAltInputLink: 'Noch keinen fertigen Lebenslauf? Im Editor geben Sie der KI einfach Ihre Eckdaten zur passenden Strukturierung.',
    inlineInputTitle: 'Daten direkt an die KI übergeben',
    inlineInputSubtitle:
      'Schreiben oder fügen Sie Stationen, Studium und Skills als Rohtext ein (optional inkl. Stellenanzeige). Kostenloser Score sofort, KI strukturiert alles.',
    inlineInputPlaceholder:
      'Bsp.: Max Weber, Vertrieb (5 Jahre). B2B-CRM und Neukundenakquise. BWL-Studium, Englisch fließend.',
    inlineJobPlaceholder: 'Optional: Stellenanzeige einfügen, auf die Sie sich bewerben möchten',
    inlineInputSubmit: 'Daten prüfen & kostenlosen Score sehen',
    inlineInputCancel: 'Zurück zum Datei-Upload',
    inlineInputTooShort: 'Bitte geben Sie ein paar Zeilen zu Ihrer Erfahrung oder Ihrem Profil ein.',
    uploadErrorInvalid: 'Bitte laden Sie eine gültige PDF-, DOCX-, DOC-, RTF-, TXT-Datei oder ein Foto (JPG, PNG, WEBP, HEIC) hoch (max. 10 MB).',
    uploadErrorEmpty:
      'Zu wenig lesbarer Text gefunden. Bei Fotos bitte ein schärferes, gut beleuchtetes Bild oder Word (.docx) / PDF wählen.',
    uploadErrorGeneric: 'Datei konnte gerade nicht gelesen werden. Bitte erneut versuchen.',
    processingTitle: 'Lebenslauf wird verarbeitet und analysiert...',
    processingSubtitle: 'Noch keine Anmeldung nötig — Ihr Dokument wird gelesen.',
    stageUpload: 'Datei sicher hochgeladen',
    stageExtract: 'Text und Abschnitte werden extrahiert',
    stageAnalyze: '6 Kernkriterien werden bewertet',
    gateBadge: 'Analyse abgeschlossen · Bereit zur Anzeige',
    gateTitle: 'Analyse fertig! Anmelden oder registrieren für Ihren kostenlosen Score',
    gateDesc:
      'Verarbeitung und Analyse sind abgeschlossen. Erstellen Sie ein kostenloses Konto (oder melden Sie sich an), um Ihren 0–100 Score anzuzeigen.',
    gateFileLabel: 'Analysierte Datei',
    gateWordsLabel: 'Wörter gelesen',
    gateCta: 'Kostenlosen Score anzeigen (Anmelden / Registrieren)',
    gateChangeFile: 'Datei ändern',
    analysisReadyBadge: 'Analyse abgeschlossen · 6 Kriterien geprüft',
    analysisCompleteTitle: 'Ihr Lebenslauf wurde analysiert. Ihr Score ist bereit!',
    analysisCompleteDesc:
      'Kontakt, Profil, Erfahrung, Kennzahlen, Skills und Ausbildung wurden geprüft. Melden Sie sich kostenlos an, um Ihren 0–100 Score freizuschalten.',
    analysisSummaryWords: 'Wörter gelesen',
    analysisSummaryMetrics: 'Kennzahlen erkannt',
    analysisSummaryCriteria: 'Kriterien bewertet',
    analysisHiddenLabel: 'Score bereit zur Anzeige',
    analysisRevealCta: 'Kostenlosen Score anzeigen (Anmelden / Registrieren)',
    scoreCardKicker: 'Kostenlose Lebenslauf-Diagnose',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Starke Basis — bereit für die Stellenanpassung',
    scoreLabelMid: 'Mittleres Potenzial — gezielte Änderungen lohnen sich',
    scoreLabelLow: 'Hohes Ablehnungsrisiko — vor Bewerbung stärken',
    scorePaidNote:
      'Die Note ist kostenlos. Zum Verbessern, Anpassen und sauberen Download als PDF oder Word (.docx) wählen Sie einen Tarif.',
    scoreUpgradeCta: 'Verbessern & PDF / Word laden',
    scoreUploadAnother: 'Anderen Lebenslauf prüfen',
    scoreMissingTitle: 'Erkannte Prioritäten',
    scoreDimLabels: {
      contact: 'Kontakt & LinkedIn',
      summary: 'Kurzprofil',
      experience: 'Erfahrung & Daten',
      metrics: 'Messbare Ergebnisse',
      skills: 'Skills & Keywords',
      education: 'Ausbildung & Sprachen'
    },
    beforeAfterTitle: 'Vorher und nachher nach der Stellenanpassung',
    beforeAfterSubtitle:
      'Sehen Sie, wie derselbe Lebenslauf durch klare Ausrichtung die Vorauswahl besteht.',
    beforeLabel: 'Vorher · Standard-CV',
    afterLabel: 'Nachher · Auf Stelle angepasst',
    beforeSampleHeadline: 'Vertriebsanalyst',
    beforeBullets: [
      'Unterstützung des Vertriebsteams und Pflege von Kundenlisten.',
      'Teilnahme an wöchentlichen Meetings und Berichten auf Anfrage.',
      'Unklares Profil ohne Keywords oder Kennzahlen.'
    ],
    beforeScoreLabel: 'Beispiel-Score: 41 / 100',
    afterSampleHeadline: 'Senior Vertriebsanalyst · B2B-Pipeline & CRM',
    afterBullets: [
      'Betreuung von 140 B2B-CRM-Konten (+28 % Conversion in 6 Monaten).',
      'Wöchentliches Funnel-Reporting verkürzte Abschlüsse von 45 auf 31 Tage.',
      'Stellen-Keywords, saubere ATS-Struktur und messbare Erfolge.'
    ],
    afterScoreLabel: 'Beispiel-Score: 94 / 100',
    beforeAfterNote:
      'Beispielhafte Überarbeitung. Laden Sie oben Ihren eigenen Lebenslauf für Ihren echten Score hoch.',
    howTitle: 'So funktioniert es',
    howSubtitle: 'Alten Lebenslauf hochladen oder einfach Daten eingeben — die KI strukturiert und passt sie an die Stelle an.',
    howSteps: [
      {
        num: '01',
        title: 'Lebenslauf hochladen oder Infos eingeben (kostenlos)',
        desc: 'Vorhandenes PDF/Word nutzen oder einfach Ihre beruflichen Eckdaten als freien Text eingeben.'
      },
      {
        num: '02',
        title: 'Anmelden für Ihren Score (kostenlos)',
        desc: 'Kostenloses Konto erstellen und 0–100 Score sofort einsehen.'
      },
      {
        num: '03',
        title: 'KI strukturiert, passt an & exportiert (kostenpflichtig)',
        desc: 'Mit Tarif ordnet die KI Ihre Angaben, stimmt alles auf die Wunschstelle ab und exportiert PDF & Word (.docx).'
      }
    ],
    pricingTitle: 'Klare Preise',
    pricingSubtitle:
      'Die erste Note ist kostenlos. Zahlen Sie erst für KI-Strukturierung, Stellenanpassung und PDF/Word-Download.',
    freeFeaturesReal: [
      'Upload Ihres Lebenslaufs oder direkte Texteingabe Ihrer Daten',
      'Kostenloser 0–100 Score nach Login oder Registrierung',
      'Vorschau aller Lebenslauf- & Anschreibenvorlagen',
      'Verfügbare Stellenangebote durchsuchen'
    ],
    freeCtaReal: 'CV hochladen & Score sehen',
    proHighlightNote: 'Ideal zur KI-Strukturierung von Notizen, Stellenanpassung und sauberen Exporten.',
    proFeaturesReal: [
      'KI strukturiert lose Daten von Grund auf oder passt alten CV an die Stelle an',
      'ATS-Radar mit Kompatibilitäts-Score',
      'Export als PDF A4 und bearbeitbares Word (.docx) ohne Wasserzeichen',
      'Erstellung & Übersetzung in 5 Sprachen',
      'KI-Anschreiben passend zur Stelle',
      'Direkte Stellenlinks & Cloud-Speicherung'
    ],
    execHighlightNote: 'Alles aus Pro plus vollständiges LinkedIn & Interview-Training.',
    execFeaturesReal: [
      'Alles aus dem Tarif Professional Pro',
      'Vollständiger LinkedIn-Optimierer (alle Sektionen aus Ihrem Lebenslauf)',
      'STAR-Interview-Simulator (Text & Sprache)',
      'Executive-Vorlagen (Harvard, UN, Wall Street & Board)',
      'Priorisierter Support per Chat und E-Mail'
    ],
    faqTitle: 'Häufige Fragen',
    faqSubtitle: 'Klare Antworten zu kostenlosem Score, Tarifen und Kündigung.',
    faqItems: [
      {
        q: 'Ist der Lebenslauf-Score wirklich kostenlos?',
        a: 'Ja. Hochladen (oder Daten einfügen), anmelden und 0–100 Score ansehen ist gratis. Bezahlt wird erst für KI-Strukturierung, Anpassung und PDF/Word-Export.'
      },
      {
        q: 'Warum erfolgt der Login nach dem Upload?',
        a: 'Damit Ihre Analyse sicher gespeichert wird und Sie jederzeit weiterarbeiten können.'
      },
      {
        q: 'Unterschied zwischen Pro und Executive VIP?',
        a: 'Pro umfasst KI-Aufbau aus Rohtext, Stellenanpassung, ATS-Score, Anschreiben, 5 Sprachen, Stellenlinks und PDF/Word-Export. Executive VIP ergänzt den vollständigen LinkedIn-Optimierer, STAR-Simulator und C-Level-Vorlagen.'
      },
      {
        q: 'Kann ich auch ohne fertigen Lebenslauf nur meine Daten eingeben?',
        a: 'Ja! Laden Sie Ihr vorhandenes PDF/Word hoch oder geben Sie der KI einfach Ihre Stationen, Abschlüsse und Kenntnisse als Text — sie strukturiert alles und passt es an die Zielstelle an.'
      },
      {
        q: 'Zahlung & Kündigung?',
        a: 'Karte (Stripe) oder Pix mit Sofortfreischaltung. Jederzeit kündbar.'
      }
    ],
    morePagesTitle: 'Weitere Tools auf eigenen Seiten',
    morePagesSubtitle:
      'Öffnen Sie Stellenangebote und den LinkedIn-Optimierer direkt in eigenen Bereichen.',
    jobsCardTitle: 'Stellenangebote ansehen',
    jobsCardDesc: 'Durchsuchen Sie Remote- und Präsenzstellen passend zu Ihrem Profil.',
    jobsCardCta: 'Stellen öffnen',
    jobsLockHintShort: 'Kostenlos stöbern · Offizielle Bewerbungslinks mit Tarif.',
    linkedInCardTitle: 'Vollständiger LinkedIn-Optimierer',
    linkedInCardTag: 'Exklusiv Executive VIP',
    linkedInCardDesc:
      'Erstellen und verbessern Sie alle LinkedIn-Bereiche direkt aus Ihrem Lebenslauf.',
    linkedInCardCta: 'LinkedIn-Optimierer öffnen'
  },
  it: {
    heroPromisePrefix: 'Smetti di inviare lo stesso CV ovunque —',
    heroPromiseHighlight: 'adatta il tuo CV a ogni annuncio in pochi secondi',
    heroSubtitle:
      'Carica il tuo CV base una sola volta (o incolla i tuoi dati). Poi incolla ogni annuncio di lavoro: riscriviamo sintesi, risultati, parole chiave e lettera per quella specifica azienda con punteggio gratis.',
    heroPrimaryCta: 'Vedi il mio punteggio gratis caricando il CV esistente',
    heroPrimaryUploading: 'Analisi del curriculum in corso...',
    heroFreePaidNotice:
      'Caricare il vecchio CV (o inserire i tuoi dati) e vedere il punteggio è gratis. Strutturare, adattare all’annuncio e scaricare PDF o Word è a pagamento.',
    heroAcceptedFormats: 'PDF, Word (.docx / .doc), foto (JPG, PNG, WEBP, HEIC), RTF o TXT · max 10 MB',
    heroAltInputLink: 'Non hai un CV pronto? Nell’editor puoi passare i tuoi dati all’IA per strutturarlo e adattarlo all’offerta.',
    inlineInputTitle: 'Passa i tuoi dati all’IA',
    inlineInputSubtitle:
      'Scrivi o incolla esperienze, studi e competenze in testo semplice (e l’annuncio se già lo hai). Punteggio gratis subito e l’IA struttura tutto.',
    inlineInputPlaceholder:
      'Es: Luca Bianchi, Sales Specialist (5 anni). Gestione CRM e clienti B2B. Laurea in Economia, Inglese C1.',
    inlineJobPlaceholder: 'Opzionale: incolla qui l’offerta di lavoro a cui vuoi candidarti',
    inlineInputSubmit: 'Analizza i dati e vedi la nota gratis',
    inlineInputCancel: 'Torna al caricamento file',
    inlineInputTooShort: 'Scrivi almeno qualche riga sulla tua esperienza o profilo per l’analisi.',
    uploadErrorInvalid: 'Carica un file valido PDF, DOCX, DOC, RTF, TXT o foto (JPG, PNG, WEBP, HEIC) max 10 MB.',
    uploadErrorEmpty:
      'Testo insufficiente nel file. Se è una foto, carica un’immagine più nitida e luminosa oppure usa Word (.docx) / PDF.',
    uploadErrorGeneric: 'Impossibile leggere il file ora. Riprova tra poco.',
    processingTitle: 'Elaborazione e analisi del curriculum...',
    processingSubtitle: 'Nessun accesso richiesto ora — stiamo leggendo il documento.',
    stageUpload: 'File caricato in sicurezza',
    stageExtract: 'Estrazione di testo e sezioni del CV',
    stageAnalyze: 'Valutazione dei 6 criteri principali',
    gateBadge: 'Analisi completata · Pronto da mostrare',
    gateTitle: 'Analisi completata! Accedi o registrati per vedere il punteggio gratis',
    gateDesc:
      'Elaborazione e analisi sono terminate. Crea un account gratuito (o accedi) solo per rivelare il tuo punteggio 0–100.',
    gateFileLabel: 'File analizzato',
    gateWordsLabel: 'parole lette',
    gateCta: 'Vedi la mia nota gratis (accedi o registrati)',
    gateChangeFile: 'Cambia file',
    analysisReadyBadge: 'Analisi completata · 6 criteri verificati',
    analysisCompleteTitle: 'Abbiamo analizzato il tuo CV. Il punteggio è pronto!',
    analysisCompleteDesc:
      'Abbiamo controllato contatti, profilo, esperienza, risultati, competenze e formazione. Accedi o registrati gratis per rivelare il punteggio 0–100.',
    analysisSummaryWords: 'parole lette',
    analysisSummaryMetrics: 'numeri rilevati',
    analysisSummaryCriteria: 'criteri valutati',
    analysisHiddenLabel: 'Punteggio pronto da rivelare',
    analysisRevealCta: 'Vedi la mia nota gratis (accedi o registrati)',
    scoreCardKicker: 'Diagnosi gratuita del tuo CV',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: 'Buona base — pronto da adattare a ogni offerta',
    scoreLabelMid: 'Potenziale medio — pochi interventi migliorano i colloqui',
    scoreLabelLow: 'Alto rischio di scarto — da rafforzare prima dell’invio',
    scorePaidNote:
      'Vedere il punteggio è gratis. Per migliorare, adattare all’annuncio e scaricare PDF o Word (.docx) senza filigrana scegli un piano.',
    scoreUpgradeCta: 'Migliora e scarica PDF / Word',
    scoreUploadAnother: 'Analizza un altro CV',
    scoreMissingTitle: 'Priorità rilevate',
    scoreDimLabels: {
      contact: 'Contatti e LinkedIn',
      summary: 'Profilo professionale',
      experience: 'Esperienza e date',
      metrics: 'Risultati con numeri',
      skills: 'Competenze e parole chiave',
      education: 'Formazione e lingue'
    },
    beforeAfterTitle: 'Prima e dopo l’adattamento all’annuncio',
    beforeAfterSubtitle:
      'Guarda come lo stesso profilo supera la selezione automatica allineando il testo alla posizione.',
    beforeLabel: 'Prima · CV generico',
    afterLabel: 'Dopo · Adattato all’annuncio',
    beforeSampleHeadline: 'Analista Commerciale',
    beforeBullets: [
      'Supporto al team vendite e aggiornamento elenchi clienti.',
      'Partecipazione a riunioni settimanali e report su richiesta.',
      'Profilo vago, senza parole chiave né risultati misurabili.'
    ],
    beforeScoreLabel: 'Esempio punteggio: 41 / 100',
    afterSampleHeadline: 'Analista Commerciale Senior · Pipeline B2B & CRM',
    afterBullets: [
      'Gestiti 140 account B2B su CRM (+28% conversione in 6 mesi).',
      'Report settimanali che hanno ridotto il ciclo di chiusura da 45 a 31 giorni.',
      'Parole chiave allineate, struttura ATS pulita e metriche chiare.'
    ],
    afterScoreLabel: 'Esempio punteggio: 94 / 100',
    beforeAfterNote:
      'Esempio illustrativo. Carica il tuo CV in alto per calcolare il tuo vero punteggio.',
    howTitle: 'Come funziona',
    howSubtitle: 'Carica il vecchio CV o passa i tuoi dati all’IA: li struttura e li adatta alla posizione.',
    howSteps: [
      {
        num: '01',
        title: 'Carica il vecchio CV o invia i tuoi dati (gratis)',
        desc: 'Usa un file PDF/Word già pronto oppure scrivi esperienze e competenze in testo libero.'
      },
      {
        num: '02',
        title: 'Accedi o registrati per vedere la nota (gratis)',
        desc: 'Account gratuito in pochi secondi per sbloccare il punteggio 0–100.'
      },
      {
        num: '03',
        title: 'L’IA struttura, adatta e scarica PDF/Word (a pagamento)',
        desc: 'Con un piano attivo l’IA organizza tutto, adatta all’annuncio ed esporta PDF e Word (.docx) puliti.'
      }
    ],
    pricingTitle: 'Prezzi trasparenti',
    pricingSubtitle:
      'La diagnosi iniziale è gratis. Ti abboni solo per strutturare con l’IA, adattare e scaricare PDF o Word.',
    freeFeaturesReal: [
      'Upload del CV esistente o invio dei tuoi dati in testo libero',
      'Punteggio gratuito 0–100 dopo accesso o registrazione',
      'Anteprima dei modelli CV e lettera',
      'Esplorazione delle offerte di lavoro'
    ],
    freeCtaReal: 'Carica CV e vedi nota gratis',
    proHighlightNote: 'Ideale per strutturare note con l’IA, adattare all’annuncio ed esportare pulito.',
    proFeaturesReal: [
      'IA che struttura appunti da zero o adatta il vecchio CV all’annuncio',
      'Radar ATS con punteggio di compatibilità',
      'Esportazione PDF A4 e Word (.docx) modificabile senza filigrana',
      'Creazione e traduzione in 5 lingue',
      'Lettera di presentazione IA su misura',
      'Link ufficiali degli annunci e salvataggio cloud'
    ],
    execHighlightNote: 'Tutto il Pro più LinkedIn completo e simulatore colloquio.',
    execFeaturesReal: [
      'Tutto ciò che è incluso in Professionale Pro',
      'Ottimizzatore Completo LinkedIn (tutte le sezioni dal tuo CV)',
      'Simulatore Colloquio STAR (testo e voce)',
      'Modelli Executive (Harvard, ONU, Wall Street e Board)',
      'Supporto prioritario via chat ed email'
    ],
    faqTitle: 'Domande frequenti',
    faqSubtitle: 'Risposte dirette su punteggio gratis, piani e disdetta.',
    faqItems: [
      {
        q: 'Vedere il punteggio del mio CV è davvero gratis?',
        a: 'Sì. Carichi il CV (o incolli i tuoi dati), accedi o ti registri gratis e vedi il punteggio 0–100. Paghi solo per strutturare/adattare e scaricare PDF o Word.'
      },
      {
        q: 'Perché chiede il login dopo il caricamento?',
        a: 'Per salvare in sicurezza l’analisi nel tuo account e permetterti di riprendere quando vuoi.'
      },
      {
        q: 'Differenza tra Pro ed Executive VIP?',
        a: 'Pro include strutturazione IA, adattamento all’annuncio, punteggio ATS, lettera IA, 5 lingue, link offerte ed export PDF/Word. Executive VIP aggiunge l’Ottimizzatore Completo LinkedIn, il Simulatore STAR e i modelli C-Level.'
      },
      {
        q: 'Posso passare solo i miei dati senza avere un CV già pronto?',
        a: 'Sì! Carica un vecchio PDF/Word oppure scrivi semplicemente esperienze, studi e competenze per la nostra IA: organizza tutto e lo adatta al lavoro a cui vuoi candidarti.'
      },
      {
        q: 'Pagamento e disdetta?',
        a: 'Carta (Stripe) o Pix con attivazione immediata. Nessun vincolo.'
      }
    ],
    morePagesTitle: 'Strumenti in pagine dedicate',
    morePagesSubtitle:
      'Dopo la diagnosi esplora le offerte attive e l’ottimizzatore LinkedIn nelle loro pagine dedicate.',
    jobsCardTitle: 'Esplora offerte di lavoro',
    jobsCardDesc: 'Cerca posizioni remote e in sede e adatta il CV a ciascun annuncio.',
    jobsCardCta: 'Apri pagina offerte',
    jobsLockHintShort: 'Consultazione gratuita · Link ufficiali sbloccati con piano attivo.',
    linkedInCardTitle: 'Ottimizzatore Completo LinkedIn',
    linkedInCardTag: 'Esclusivo Executive VIP',
    linkedInCardDesc:
      'Genera e migliora tutte le sezioni LinkedIn partendo dal tuo curriculum.',
    linkedInCardCta: 'Apri ottimizzatore LinkedIn'
  },
  zh: {
    heroPromisePrefix: '别再把同一份简历海投所有公司 —',
    heroPromiseHighlight: '几秒钟内按每一份招聘要求精准定制您的简历',
    heroSubtitle:
      '只需上传一次基础简历（或粘贴个人履历资料），随后贴入目标职位描述，即可免费获取 0–100 诊断分，并一键生成贴合该公司的简介、量化战绩、关键词与求职信。',
    heroPrimaryCta: '上传现有简历，免费查看诊断评分',
    heroPrimaryUploading: '正在解析与评估您的简历...',
    heroFreePaidNotice:
      '上传旧简历（或输入履历信息）并查看评分完全免费。AI 排版重构、按岗位定制以及导出无水印 PDF / Word 属于付费套餐权益。',
    heroAcceptedFormats: '支持 PDF、Word (.docx / .doc)、图片 (JPG, PNG, WEBP, HEIC)、RTF 或 TXT · 最大 10 MB',
    heroAltInputLink: '还没有现成简历？直接在下方或编辑器内输入履历要点，AI 将自动结构化并适配岗位。',
    inlineInputTitle: '直接向 AI 发送您的履历信息',
    inlineInputSubtitle:
      '用纯文本写出工作经历、学历与技能（如有目标职位描述也可一并粘贴），立即免费查看评分并由 AI 重构排版。',
    inlineInputPlaceholder:
      '示例：李明，资深市场与销售运营专家（6 年经验）。主导 B2B CRM 增长与大客户转化，本科工商管理，英语 C1。',
    inlineJobPlaceholder: '可选：在此粘贴您准备投递的目标职位描述（JD）',
    inlineInputSubmit: '立即分析并免费查看评分',
    inlineInputCancel: '返回上传文件',
    inlineInputTooShort: '请至少填写几行关于您的经历、学历或技能的文字后再开始分析。',
    uploadErrorInvalid: '请上传有效的 PDF、DOCX、DOC、RTF、TXT 或图片文件（最大 10 MB）。',
    uploadErrorEmpty:
      '未能从文件中提取到足够文字。如上传的是照片，请确保画面清晰明亮，或改用 Word (.docx) / PDF。',
    uploadErrorGeneric: '暂时无法读取该文件，请稍后重试。',
    processingTitle: '正在读取与智能评估您的简历...',
    processingSubtitle: '无需提前注册 — 正在安全提取并分析您的文档结构。',
    stageUpload: '文件已安全上传',
    stageExtract: '正在提取文本与简历模块',
    stageAnalyze: '正在评估 6 项核心招聘指标',
    gateBadge: '评估完成 · 报告已就绪',
    gateTitle: '评估完成！登录或免费注册即可查看您的专属评分',
    gateDesc:
      '文档解析与全面评估已完成。只需注册免费账号（或登录），即可立即揭晓 0–100 专业诊断分数。',
    gateFileLabel: '已分析文件',
    gateWordsLabel: '识别词数',
    gateCta: '免费查看我的评分（登录 / 注册）',
    gateChangeFile: '更换其他文件',
    analysisReadyBadge: '诊断完成 · 已核查 6 大维度',
    analysisCompleteTitle: '您的简历已评估完成，诊断评分已就绪！',
    analysisCompleteDesc:
      '系统已完成联系方式、个人简介、经历、量化指标、技能与学历 6 大维度核查。免费登录或注册即可解锁 0–100 详细评分。',
    analysisSummaryWords: '已读词数',
    analysisSummaryMetrics: '识别指标数',
    analysisSummaryCriteria: '评估维度',
    analysisHiddenLabel: '评分结果待解锁',
    analysisRevealCta: '免费查看我的评分（登录 / 注册）',
    scoreCardKicker: '免费简历诊断报告',
    scoreCardOutOf: '/ 100',
    scoreLabelHigh: '底子扎实 — 按目标岗位微调关键词后即可投递',
    scoreLabelMid: '潜力良好 — 补充几项关键改动可大幅提升面试邀约',
    scoreLabelLow: '初筛淘汰风险较高 — 建议优化结构与量化成果后再投递',
    scorePaidNote:
      '查看诊断分完全免费。若需由 AI 重写优化、按职位定制并导出无水印 PDF 或 Word (.docx)，请选择适合的套餐。',
    scoreUpgradeCta: '立即优化并导出 PDF / Word',
    scoreUploadAnother: '重新检测另一份简历',
    scoreMissingTitle: '优先优化建议',
    scoreDimLabels: {
      contact: '联系方式与 LinkedIn',
      summary: '个人职业简介',
      experience: '工作经历与时间线',
      metrics: '数字量化成果',
      skills: '核心技能与关键词',
      education: '教育背景与语言'
    },
    beforeAfterTitle: '按职位定制前后的显著对比',
    beforeAfterSubtitle:
      '看看同一位求职者如何在精准匹配招聘要求后，顺利通过自动化系统（ATS）初筛。',
    beforeLabel: '优化前 · 通用版简历',
    afterLabel: '优化后 · 已按目标岗位定制',
    beforeSampleHeadline: '销售专员',
    beforeBullets: [
      '负责协助销售团队完成日常工作并整理客户档案。',
      '参与部门例会并按领导要求撰写工作汇报。',
      '缺乏具体行业关键词与可衡量的业绩数字。'
    ],
    beforeScoreLabel: '参考评分：41 / 100',
    afterSampleHeadline: '高级商业分析与大客户运营 · B2B CRM',
    afterBullets: [
      '独立管理 140 个 B2B 核心客户管道，6 个月内线索转化率提升 28%。',
      '搭建周度漏斗复盘体系，将平均成交周期从 45 天缩短至 31 天。',
      '精准嵌入岗位高频关键词，结构清晰并通过主流 ATS 解析。'
    ],
    afterScoreLabel: '参考评分：94 / 100',
    beforeAfterNote:
      '以上为对比示例。请在上方上传您自己的简历，获取真实专属评分。',
    howTitle: '使用流程',
    howSubtitle: '上传旧简历或直接输入个人资料 — AI 将为您整理排版并精准匹配目标职位。',
    howSteps: [
      {
        num: '01',
        title: '上传旧简历或输入个人资料（免费）',
        desc: '可上传现有 PDF / Word 文件，或直接用自由文本输入您的经历与特长。'
      },
      {
        num: '02',
        title: '登录或注册查看诊断分（免费）',
        desc: '几秒钟完成免费账号创建，即可立刻查看 0–100 简历评估详情。'
      },
      {
        num: '03',
        title: 'AI 重构排版、适配岗位并导出（付费）',
        desc: '开通套餐后，AI 自动整理内容、紧扣职位重写，并可无限导出无水印 PDF 与 Word (.docx)。'
      }
    ],
    pricingTitle: '透明清晰的方案价格',
    pricingSubtitle:
      '简历初诊完全免费；仅在需要 AI 深度重写、职位定制及导出无水印 PDF / Word 时按需订阅。',
    freeFeaturesReal: [
      '上传现有简历或直接输入个人履历文本',
      '登录或注册后免费获取 0–100 简历诊断分',
      '在线预览全部专业简历与求职信模板',
      '浏览海内外精选高匹配职位'
    ],
    freeCtaReal: '免费上传简历测评分',
    proHighlightNote: '适合需要 AI 整理排版、按岗位精准定制及下载专业文件导出。',
    proFeaturesReal: [
      'AI 从零整理零散经历，或按招聘 JD 精准改写旧简历',
      '内置 ATS 雷达评估与岗位匹配度打分',
      '无水印导出标准 A4 PDF 与可编辑 Word (.docx)',
      '支持 6 国语言一键专业互译（含简体中文与英文）',
      'AI 结合岗位要求定制高转化求职信',
      '解锁官方直投链接与云端多版本存储'
    ],
    execHighlightNote: '包含 Pro 全部权益，另享完整 LinkedIn 主页优化与模拟面试室。',
    execFeaturesReal: [
      '包含专业版 Pro 全部功能与无限下载',
      'LinkedIn 全板块一键生成与 AI 精修优化',
      'STAR 模拟面试训练室（支持文字与语音）',
      '解锁哈佛、联合国、华尔街与高管董事会模板',
      '站内实时聊天与邮件优先专属服务'
    ],
    faqTitle: '常见问题',
    faqSubtitle: '关于免费测评、会员权益与随时退订的清晰解答。',
    faqItems: [
      {
        q: '查看简历评分真的完全免费吗？',
        a: '是的。上传简历（或输入文字信息）后登录即可免费查看 0–100 诊断分与薄弱项提示；只有使用 AI 一键改写、岗位定制和导出无水印 PDF / Word 时才需订阅套餐。'
      },
      {
        q: '为什么上传后需要登录才能看分数？',
        a: '登录用于将您的评分结果安全保存至个人空间，方便您下次直接继续编辑而无需重复上传。'
      },
      {
        q: '专业版 Pro 和高管 VIP 版有什么区别？',
        a: 'Pro 包含 AI 简历重构、职位匹配改写、ATS 雷达、定制求职信、多语言翻译、官方职位直投及 PDF / Word 导出。高管 VIP 在此基础上额外提供 LinkedIn 全套优化器、STAR 语音面试室和顶级高管模板。'
      },
      {
        q: '我还没有做好的简历，只有文字资料可以用吗？',
        a: '完全可以！您可以直接把学历、工作经历和技能写成一段话交给 AI，系统会自动将其排版成规范简历并贴合目标岗位。'
      },
      {
        q: '支持哪些付款方式？能否随时取消？',
        a: '支持全球 Visa / Mastercard（Stripe 加密支付）及巴西 Pix，付款后立即生效，且可随时在账户中心一键取消。'
      }
    ],
    morePagesTitle: '更多专属求职页面',
    morePagesSubtitle:
      '完成简历评估后，可直接前往职位专区或 LinkedIn 优化工作室继续提升求职效率。',
    jobsCardTitle: '探索精选招聘职位',
    jobsCardDesc: '筛选适合您背景的海内外远程或本地全职岗位，一键适配简历。',
    jobsCardCta: '打开职位专区',
    jobsLockHintShort: '职位浏览免费开放 · 订阅套餐后解锁官方申请链接。',
    linkedInCardTitle: 'LinkedIn 全能主页优化器',
    linkedInCardTag: '高管 VIP 专属',
    linkedInCardDesc:
      '直接基于您的简历一键生成头衔、简介与全套 LinkedIn 专业板块。',
    linkedInCardCta: '打开 LinkedIn 优化器'
  }
};
