import { SiteLanguageCode } from './siteTranslations';

export interface LinkedInSectionLabels {
  headline: string;
  about: string;
  experiences: string;
  education: string;
  skills: string;
  certifications: string;
  languages: string;
  featured: string;
  customUrl: string;
  recommendation: string;
  checklist: string;
}

export interface LinkedInCopyDictionary {
  menuLabel: string;
  menuShortLabel: string;
  menuTooltip: string;
  menuGuideText: string;
  vipBadge: string;
  pageTitle: string;
  pageSubtitle: string;
  importTitle: string;
  importDesc: string;
  urlPlaceholder: string;
  importBtn: string;
  importingBtn: string;
  currentTextLabel: string;
  currentTextPlaceholder: string;
  targetRoleLabel: string;
  targetRolePlaceholder: string;
  outputLangLabel: string;
  generateBtn: string;
  generatingBtn: string;
  copyAllBtn: string;
  copiedLabel: string;
  copyBtn: string;
  improveSectionBtn: string;
  improvingBtn: string;
  improvePlaceholder: string;
  applyBtn: string;
  cancelBtn: string;
  syncUrlBtn: string;
  syncedToast: string;
  emptyStateTitle: string;
  emptyStateDesc: string;
  pinnedSkillsLabel: string;
  extraSkillsLabel: string;
  useOptionLabel: string;
  selectedOptionLabel: string;
  charLimitLabel: string;
  errorGeneric: string;
  importError: string;
  importSuccess: string;
  sectionImprovedMsg: string;
  sourceResumeTag: string;
  sections: LinkedInSectionLabels;
  gateVisitor: {
    title: string;
    subtitle: string;
    benefits: string[];
  };
  gateExec: {
    title: string;
    subtitle: string;
    benefits: string[];
  };
  landing: {
    badge: string;
    title: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    execNote: string;
    bullets: { title: string; desc: string }[];
    sectionsPreviewTitle: string;
    sectionChips: string[];
  };
}

export const LINKEDIN_COPY: Record<SiteLanguageCode, LinkedInCopyDictionary> = {
  pt: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'Integre o seu LinkedIn, gere todas as secções a partir do currículo e melhore cada secção com IA (Exclusivo Executivo VIP).',
    menuGuideText: 'Exclusivo Executivo VIP: transforme o seu currículo num perfil LinkedIn completo e otimize cada secção com IA.',
    vipBadge: 'Executivo VIP',
    pageTitle: 'Otimizador Completo de LinkedIn',
    pageSubtitle: 'Transforme diretamente o currículo já criado no ResumeSpec em todas as secções do LinkedIn e melhore cada secção individualmente com IA para atrair recrutadores.',
    importTitle: 'Gerado diretamente a partir do seu CV no ResumeSpec',
    importDesc: 'Não precisa de colar o link do LinkedIn — usamos todos os dados do currículo ativo no sistema para montar o perfil completo.',
    urlPlaceholder: 'https://linkedin.com/in/seu-perfil',
    importBtn: 'Importar LinkedIn',
    importingBtn: 'A importar...',
    currentTextLabel: 'Texto atual do perfil LinkedIn (opcional)',
    currentTextPlaceholder: 'Cole aqui o seu Sobre, Experiências ou PDF extraído do LinkedIn para comparar e melhorar...',
    targetRoleLabel: 'Cargo / Área alvo',
    targetRolePlaceholder: 'Ex.: Diretor de Produto, Tech Lead, Financial Manager',
    outputLangLabel: 'Idioma do perfil LinkedIn',
    generateBtn: 'Gerar todas as secções do LinkedIn a partir do CV',
    generatingBtn: 'A construir perfil completo...',
    copyAllBtn: 'Copiar tudo',
    copiedLabel: 'Copiado',
    copyBtn: 'Copiar',
    improveSectionBtn: 'Melhorar esta secção',
    improvingBtn: 'A melhorar...',
    improvePlaceholder: 'Ex.: Mais executivo, foco em liderança internacional, incluir métricas...',
    applyBtn: 'Aplicar',
    cancelBtn: 'Cancelar',
    syncUrlBtn: 'Guardar URL no CV',
    syncedToast: 'URL do LinkedIn atualizado no seu currículo.',
    emptyStateTitle: 'Todas as secções do seu LinkedIn, prontas para otimizar',
    emptyStateDesc: 'Clique no botão acima para gerar Título, Sobre, Experiências, Formação, Competências, Certificações, Idiomas, Destaques, URL personalizada e pedido de recomendação a partir do seu currículo.',
    pinnedSkillsLabel: 'Top 5 Competências Fixadas',
    extraSkillsLabel: 'Competências Recomendadas (ATS & Recrutadores)',
    useOptionLabel: 'Usar opção',
    selectedOptionLabel: 'Selecionada',
    charLimitLabel: 'caracteres',
    errorGeneric: 'Não foi possível gerar o perfil LinkedIn. Tente novamente.',
    importError: 'Não foi possível importar este URL do LinkedIn. Pode colar o texto do perfil manualmente.',
    importSuccess: 'Dados do LinkedIn importados! Agora gere e melhore todas as secções.',
    sectionImprovedMsg: 'Secção melhorada com IA.',
    sourceResumeTag: 'Baseado no seu CV atual',
    sections: {
      headline: 'Título (Headline)',
      about: 'Sobre (About / Resumo)',
      experiences: 'Experiência Profissional',
      education: 'Formação Académica',
      skills: 'Competências (Skills)',
      certifications: 'Licenças e Certificações',
      languages: 'Idiomas',
      featured: 'Em Destaque (Featured)',
      customUrl: 'URL Personalizada',
      recommendation: 'Pedido de Recomendação',
      checklist: 'Checklist de Visibilidade'
    },
    gateVisitor: {
      title: 'Otimizador Completo de LinkedIn',
      subtitle: 'Transforme o currículo criado no ResumeSpec em todas as secções do LinkedIn e otimize cada secção com IA para aparecer nas pesquisas de recrutadores.',
      benefits: [
        'Geração direta a partir do seu CV já criado no ResumeSpec (sem precisar de link)',
        'Todas as secções prontas (Título, Sobre, Experiência, Formação, Competências, Certificações, Idiomas, Destaques e URL)',
        'Melhoria individual de cada secção com instruções personalizadas',
        'Templates prontos de pedido de recomendação e checklist de visibilidade'
      ]
    },
    gateExec: {
      title: 'Otimizador Completo de LinkedIn',
      subtitle: 'A criação e otimização completa de todas as secções do LinkedIn a partir do currículo é exclusiva do plano Executivo VIP.',
      benefits: [
        '3 opções estratégicas de Headline e Sobre completo até 2.600 caracteres',
        'Todas as experiências, formação, certificações e idiomas adaptados ao LinkedIn',
        'Botão "Melhorar esta secção" com IA em cada bloco do perfil',
        'Top 5 competências fixadas + palavras-chave para recrutadores'
      ]
    },
    landing: {
      badge: 'Integração LinkedIn · Exclusivo Executivo VIP',
      title: 'Transforme o seu currículo do ResumeSpec num LinkedIn de topo',
      subtitle: 'Sem precisar de colar links: usamos o seu CV já criado no sistema para gerar todas as secções do LinkedIn prontas a copiar — com melhoria individual por IA em cada bloco.',
      ctaPrimary: 'Otimizar o meu LinkedIn',
      ctaSecondary: 'Editar o meu CV',
      execNote: 'Disponível no Plano Executivo VIP · Aceda também em Mais ferramentas → LinkedIn VIP.',
      bullets: [
        {
          title: 'Direto do seu CV no sistema',
          desc: 'Não precisa de ligar contas ou colar URL: gera tudo a partir do currículo que já criou aqui.'
        },
        {
          title: 'Todas as secções geradas automaticamente',
          desc: 'Título, Sobre, Experiência, Formação, Competências, Certificações, Idiomas, Em Destaque e URL personalizada.'
        },
        {
          title: 'Melhore qualquer secção com IA',
          desc: 'Edite o texto livremente e clique em "Melhorar esta secção" para afinar o tom, foco executivo e palavras-chave.'
        }
      ],
      sectionsPreviewTitle: 'Secções incluídas no Otimizador LinkedIn',
      sectionChips: [
        'Título (3 opções)',
        'Sobre (About)',
        'Experiências',
        'Formação Académica',
        'Top 5 Competências',
        'Certificações',
        'Idiomas',
        'Em Destaque',
        'URL Personalizada',
        'Pedido de Recomendação'
      ]
    }
  },
  en: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'Connect LinkedIn, generate every profile section from your resume, and improve each section with AI (Executive VIP).',
    menuGuideText: 'Executive VIP exclusive: turn your resume into a complete LinkedIn profile and refine every section with AI.',
    vipBadge: 'Executive VIP',
    pageTitle: 'Complete LinkedIn Optimizer',
    pageSubtitle: 'Convert the resume already created inside ResumeSpec into every LinkedIn section and refine each block individually with AI to boost recruiter visibility.',
    importTitle: 'Generated directly from your ResumeSpec CV',
    importDesc: 'No LinkedIn link needed — we pull directly from your active resume to build every LinkedIn section.',
    urlPlaceholder: 'https://linkedin.com/in/your-profile',
    importBtn: 'Import LinkedIn',
    importingBtn: 'Importing...',
    currentTextLabel: 'Current LinkedIn profile text (optional)',
    currentTextPlaceholder: 'Paste your current About, Experience, or exported LinkedIn PDF text to compare and improve...',
    targetRoleLabel: 'Target Role / Industry',
    targetRolePlaceholder: 'e.g., Head of Product, Staff Engineer, Finance Director',
    outputLangLabel: 'LinkedIn Profile Language',
    generateBtn: 'Generate All LinkedIn Sections from Resume',
    generatingBtn: 'Building full profile...',
    copyAllBtn: 'Copy All',
    copiedLabel: 'Copied',
    copyBtn: 'Copy',
    improveSectionBtn: 'Improve this section',
    improvingBtn: 'Improving...',
    improvePlaceholder: 'e.g., More executive tone, highlight international scope, add metrics...',
    applyBtn: 'Apply',
    cancelBtn: 'Cancel',
    syncUrlBtn: 'Save URL to Resume',
    syncedToast: 'LinkedIn URL saved to your resume.',
    emptyStateTitle: 'Every LinkedIn section, ready to optimize',
    emptyStateDesc: 'Click the button above to generate Headline, About, Experience, Education, Skills, Certifications, Languages, Featured, Custom URL, and a recommendation request from your resume.',
    pinnedSkillsLabel: 'Top 5 Pinned Skills',
    extraSkillsLabel: 'Recommended Recruiter Keywords & Skills',
    useOptionLabel: 'Use option',
    selectedOptionLabel: 'Selected',
    charLimitLabel: 'characters',
    errorGeneric: 'Could not generate your LinkedIn profile. Please try again.',
    importError: 'Could not import this LinkedIn URL. You can paste your profile text manually.',
    importSuccess: 'LinkedIn details imported! Now generate and refine every section.',
    sectionImprovedMsg: 'Section improved with AI.',
    sourceResumeTag: 'Synced with your active resume',
    sections: {
      headline: 'Headline',
      about: 'About / Summary',
      experiences: 'Work Experience',
      education: 'Education',
      skills: 'Skills',
      certifications: 'Licenses & Certifications',
      languages: 'Languages',
      featured: 'Featured Section',
      customUrl: 'Custom URL',
      recommendation: 'Recommendation Request',
      checklist: 'Visibility Checklist'
    },
    gateVisitor: {
      title: 'Complete LinkedIn Optimizer',
      subtitle: 'Transform the resume you built in ResumeSpec into every LinkedIn section and refine each section with AI to rank higher in recruiter searches.',
      benefits: [
        'Generated directly from your ResumeSpec CV — no LinkedIn link required',
        'Generates every LinkedIn section (Headline, About, Experience, Education, Skills, Certifications, Languages, Featured & URL)',
        'Individual AI improvement button on every section',
        'Ready-to-send recommendation request and visibility checklist'
      ]
    },
    gateExec: {
      title: 'Complete LinkedIn Optimizer',
      subtitle: 'Full section-by-section LinkedIn generation and AI optimization from your resume is exclusive to Executive VIP members.',
      benefits: [
        '3 strategic headline options & full About section (up to 2,600 chars)',
        'Every role, degree, certification, and language tailored for LinkedIn',
        'One-click "Improve this section" AI editing on every card',
        'Top 5 pinned skills plus recruiter-search keywords'
      ]
    },
    landing: {
      badge: 'LinkedIn Optimizer · Executive VIP Exclusive',
      title: 'Turn your ResumeSpec CV into a standout LinkedIn profile',
      subtitle: 'No links required: generate every LinkedIn section directly from your resume in the system, ready to copy and refine individually with AI.',
      ctaPrimary: 'Optimize My LinkedIn',
      ctaSecondary: 'Edit My Resume',
      execNote: 'Included in the Executive VIP Plan · Also available under Enhance & apply → LinkedIn VIP.',
      bullets: [
        {
          title: 'Direct from your resume',
          desc: 'No account login or URL needed — everything pulls cleanly from the resume you built here.'
        },
        {
          title: 'Every LinkedIn section included',
          desc: 'Headline, About, Experience, Education, Skills, Certifications, Languages, Featured, and Custom URL.'
        },
        {
          title: 'Refine any section with AI',
          desc: 'Edit directly and click "Improve this section" to sharpen tone, leadership framing, and keywords.'
        }
      ],
      sectionsPreviewTitle: 'Sections included in the LinkedIn Optimizer',
      sectionChips: [
        'Headline (3 options)',
        'About / Summary',
        'Experience',
        'Education',
        'Top 5 Skills',
        'Certifications',
        'Languages',
        'Featured',
        'Custom URL',
        'Recommendation Request'
      ]
    }
  },
  es: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'Integra tu LinkedIn, genera todas las secciones desde tu CV y mejora cada una con IA (Ejecutivo VIP).',
    menuGuideText: 'Exclusivo Ejecutivo VIP: convierte tu currículum en un perfil completo de LinkedIn y mejora cada sección.',
    vipBadge: 'Ejecutivo VIP',
    pageTitle: 'Optimizador Completo de LinkedIn',
    pageSubtitle: 'Transforma directamente tu currículum creado en ResumeSpec en todas las secciones de LinkedIn y mejora cada bloque individualmente con IA.',
    importTitle: 'Generado directamente desde tu CV en ResumeSpec',
    importDesc: 'Sin necesidad de pegar enlaces: usamos el currículum activo en el sistema para generar tu perfil completo.',
    urlPlaceholder: 'https://linkedin.com/in/tu-perfil',
    importBtn: 'Importar LinkedIn',
    importingBtn: 'Importando...',
    currentTextLabel: 'Texto actual de LinkedIn (opcional)',
    currentTextPlaceholder: 'Pega aquí tu Acerca de, Experiencia o PDF de LinkedIn...',
    targetRoleLabel: 'Puesto / Área objetivo',
    targetRolePlaceholder: 'Ej.: Director de Producto, Tech Lead, CFO',
    outputLangLabel: 'Idioma del perfil',
    generateBtn: 'Generar todas las secciones desde el CV',
    generatingBtn: 'Creando perfil completo...',
    copyAllBtn: 'Copiar todo',
    copiedLabel: 'Copiado',
    copyBtn: 'Copiar',
    improveSectionBtn: 'Mejorar esta sección',
    improvingBtn: 'Mejorando...',
    improvePlaceholder: 'Ej.: Tono más ejecutivo, énfasis en métricas, liderazgo global...',
    applyBtn: 'Aplicar',
    cancelBtn: 'Cancelar',
    syncUrlBtn: 'Guardar URL en el CV',
    syncedToast: 'URL de LinkedIn guardada en tu currículum.',
    emptyStateTitle: 'Todas las secciones de LinkedIn listas para optimizar',
    emptyStateDesc: 'Pulsa el botón superior para generar Titular, Acerca de, Experiencia, Educación, Aptitudes, Certificaciones, Idiomas, Destacados y URL.',
    pinnedSkillsLabel: 'Top 5 Aptitudes Fijadas',
    extraSkillsLabel: 'Palabras clave y aptitudes recomendadas',
    useOptionLabel: 'Usar opción',
    selectedOptionLabel: 'Seleccionada',
    charLimitLabel: 'caracteres',
    errorGeneric: 'No se pudo generar el perfil de LinkedIn. Inténtalo de nuevo.',
    importError: 'No se pudo importar esta URL. Puedes pegar el texto manualmente.',
    importSuccess: 'Perfil importado. Ya puedes generar y mejorar todas las secciones.',
    sectionImprovedMsg: 'Sección mejorada con IA.',
    sourceResumeTag: 'Sincronizado con tu CV actual',
    sections: {
      headline: 'Titular (Headline)',
      about: 'Acerca de (About)',
      experiences: 'Experiencia Profesional',
      education: 'Educación',
      skills: 'Aptitudes (Skills)',
      certifications: 'Licencias y Certificaciones',
      languages: 'Idiomas',
      featured: 'Destacado (Featured)',
      customUrl: 'URL Personalizada',
      recommendation: 'Solicitud de Recomendación',
      checklist: 'Checklist de Visibilidad'
    },
    gateVisitor: {
      title: 'Optimizador Completo de LinkedIn',
      subtitle: 'Integra tu LinkedIn, convierte tu currículum en todas las secciones y optimízalas con IA.',
      benefits: [
        'Integración directa con URL o texto de tu LinkedIn',
        'Todas las secciones generadas automáticamente desde tu CV',
        'Mejora individual con IA en cada sección',
        'Plantilla de recomendación y checklist de visibilidad'
      ]
    },
    gateExec: {
      title: 'Optimizador Completo de LinkedIn',
      subtitle: 'Disponible exclusivamente en el plan Ejecutivo VIP.',
      benefits: [
        '3 titulares estratégicos y Acerca de completo',
        'Experiencia, educación, certificaciones e idiomas listos para copiar',
        'Edición y mejora por IA en cada sección por separado',
        'Top 5 aptitudes fijadas y palabras clave para reclutadores'
      ]
    },
    landing: {
      badge: 'Optimizador LinkedIn · Exclusivo Ejecutivo VIP',
      title: 'Convierte tu CV de ResumeSpec en un perfil de LinkedIn sobresaliente',
      subtitle: 'Sin pegar enlaces: genera todas las secciones de LinkedIn directamente desde tu currículum y mejóralas individualmente con IA.',
      ctaPrimary: 'Optimizar mi LinkedIn',
      ctaSecondary: 'Editar mi CV',
      execNote: 'Exclusivo del Plan Ejecutivo VIP · También en Más herramientas → LinkedIn VIP.',
      bullets: [
        { title: 'Directo desde tu CV', desc: 'Sin necesidad de URL: todo se genera desde tu currículum activo.' },
        { title: 'Todas las secciones incluidas', desc: 'Titular, Acerca de, Experiencia, Educación, Aptitudes, Certificaciones, Idiomas y más.' },
        { title: 'Mejora cada sección con IA', desc: 'Ajusta tono, liderazgo y palabras clave bloque por bloque.' }
      ],
      sectionsPreviewTitle: 'Secciones incluidas',
      sectionChips: ['Titular (3 opciones)', 'Acerca de', 'Experiencia', 'Educación', 'Top 5 Aptitudes', 'Certificaciones', 'Idiomas', 'Destacado', 'URL Personalizada', 'Recomendaciones']
    }
  },
  fr: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'Connectez LinkedIn, générez toutes les sections depuis votre CV et améliorez chaque section avec l’IA (Exécutif VIP).',
    menuGuideText: 'Exclusif Exécutif VIP : transformez votre CV en profil LinkedIn complet.',
    vipBadge: 'Exécutif VIP',
    pageTitle: 'Optimiseur Complet LinkedIn',
    pageSubtitle: 'Transformez directement votre CV créé sur ResumeSpec en toutes les sections LinkedIn et améliorez-les individuellement avec l’IA.',
    importTitle: 'Généré directement depuis votre CV ResumeSpec',
    importDesc: 'Aucun lien LinkedIn requis : nous utilisons votre CV actif dans le système.',
    urlPlaceholder: 'https://linkedin.com/in/votre-profil',
    importBtn: 'Importer LinkedIn',
    importingBtn: 'Importation...',
    currentTextLabel: 'Texte LinkedIn actuel (optionnel)',
    currentTextPlaceholder: 'Collez votre section Infos, Expériences ou PDF LinkedIn...',
    targetRoleLabel: 'Poste / Secteur cible',
    targetRolePlaceholder: 'Ex. : Directeur Produit, Tech Lead, CFO',
    outputLangLabel: 'Langue du profil',
    generateBtn: 'Générer toutes les sections depuis le CV',
    generatingBtn: 'Génération en cours...',
    copyAllBtn: 'Tout copier',
    copiedLabel: 'Copié',
    copyBtn: 'Copier',
    improveSectionBtn: 'Améliorer cette section',
    improvingBtn: 'Amélioration...',
    improvePlaceholder: 'Ex. : Plus exécutif, chiffres clés, leadership international...',
    applyBtn: 'Appliquer',
    cancelBtn: 'Annuler',
    syncUrlBtn: 'Enregistrer l’URL dans le CV',
    syncedToast: 'URL LinkedIn enregistrée dans votre CV.',
    emptyStateTitle: 'Toutes vos sections LinkedIn prêtes à optimiser',
    emptyStateDesc: 'Cliquez ci-dessus pour générer Titre, Infos, Expériences, Formation, Compétences, Certifications, Langues, Sélection et URL.',
    pinnedSkillsLabel: 'Top 5 Compétences Épinglées',
    extraSkillsLabel: 'Mots-clés & compétences recommandés',
    useOptionLabel: 'Choisir',
    selectedOptionLabel: 'Sélectionnée',
    charLimitLabel: 'caractères',
    errorGeneric: 'Impossible de générer le profil LinkedIn.',
    importError: 'Importation impossible. Collez le texte manuellement.',
    importSuccess: 'Profil LinkedIn importé.',
    sectionImprovedMsg: 'Section améliorée avec l’IA.',
    sourceResumeTag: 'Basé sur votre CV actif',
    sections: {
      headline: 'Titre (Headline)',
      about: 'Infos (About)',
      experiences: 'Expérience',
      education: 'Formation',
      skills: 'Compétences',
      certifications: 'Licences et certifications',
      languages: 'Langues',
      featured: 'Sélection (Featured)',
      customUrl: 'URL personnalisée',
      recommendation: 'Demande de recommandation',
      checklist: 'Checklist visibilité'
    },
    gateVisitor: {
      title: 'Optimiseur Complet LinkedIn',
      subtitle: 'Connectez LinkedIn et transformez votre CV en toutes les sections LinkedIn optimisées par IA.',
      benefits: ['Importation URL/texte LinkedIn', 'Toutes les sections générées automatiquement', 'Amélioration IA par section', 'Modèle de recommandation et checklist']
    },
    gateExec: {
      title: 'Optimiseur Complet LinkedIn',
      subtitle: 'Réservé aux membres du plan Exécutif VIP.',
      benefits: ['3 titres stratégiques et section Infos complète', 'Toutes les expériences, diplômes et langues adaptés', 'Bouton « Améliorer cette section » sur chaque bloc', 'Top 5 compétences épinglées et mots-clés recruteurs']
    },
    landing: {
      badge: 'Optimiseur LinkedIn · Exclusif Exécutif VIP',
      title: 'Transformez votre CV ResumeSpec en un profil LinkedIn de premier plan',
      subtitle: 'Sans coller de lien : générez toutes les sections LinkedIn directement depuis votre CV et améliorez-les une par une avec l’IA.',
      ctaPrimary: 'Optimiser mon LinkedIn',
      ctaSecondary: 'Éditer mon CV',
      execNote: 'Inclus dans le plan Exécutif VIP · Aussi dans Plus d’outils → LinkedIn VIP.',
      bullets: [
        { title: 'Directement depuis votre CV', desc: 'Pas besoin d’URL : tout part de votre CV actif.' },
        { title: 'Toutes les sections incluses', desc: 'Titre, Infos, Expériences, Formation, Compétences, Certifications, Langues et URL.' },
        { title: 'Amélioration IA bloc par bloc', desc: 'Affinez le ton exécutif et les mots-clés pour chaque section.' }
      ],
      sectionsPreviewTitle: 'Sections incluses',
      sectionChips: ['Titre (3 options)', 'Infos', 'Expériences', 'Formation', 'Top 5 Compétences', 'Certifications', 'Langues', 'Sélection', 'URL personnalisée', 'Recommandations']
    }
  },
  de: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'LinkedIn verbinden, alle Profilbereiche aus dem Lebenslauf erstellen und einzeln per KI verbessern (Executive VIP).',
    menuGuideText: 'Exklusiv für Executive VIP: Lebenslauf in ein vollständiges LinkedIn-Profil verwandeln.',
    vipBadge: 'Executive VIP',
    pageTitle: 'Kompletter LinkedIn-Optimierer',
    pageSubtitle: 'Verwandeln Sie Ihren in ResumeSpec erstellten Lebenslauf direkt in alle LinkedIn-Bereiche und verbessern Sie jeden Abschnitt einzeln mit KI.',
    importTitle: 'Direkt aus Ihrem ResumeSpec-Lebenslauf',
    importDesc: 'Kein LinkedIn-Link nötig – wir nutzen direkt Ihren aktiven Lebenslauf im System.',
    urlPlaceholder: 'https://linkedin.com/in/ihr-profil',
    importBtn: 'LinkedIn importieren',
    importingBtn: 'Importiere...',
    currentTextLabel: 'Aktueller LinkedIn-Text (optional)',
    currentTextPlaceholder: 'Fügen Sie Info, Berufserfahrung oder exportierten LinkedIn-PDF-Text ein...',
    targetRoleLabel: 'Zielrolle / Branche',
    targetRolePlaceholder: 'z. B. Head of Product, Staff Engineer, CFO',
    outputLangLabel: 'Profilsprache',
    generateBtn: 'Alle LinkedIn-Abschnitte aus Lebenslauf erstellen',
    generatingBtn: 'Erstelle Profil...',
    copyAllBtn: 'Alles kopieren',
    copiedLabel: 'Kopiert',
    copyBtn: 'Kopieren',
    improveSectionBtn: 'Abschnitt verbessern',
    improvingBtn: 'Verbessere...',
    improvePlaceholder: 'z. B. Stärker auf Führung fokussieren, Kennzahlen hervorheben...',
    applyBtn: 'Übernehmen',
    cancelBtn: 'Abbrechen',
    syncUrlBtn: 'URL im Lebenslauf speichern',
    syncedToast: 'LinkedIn-URL im Lebenslauf gespeichert.',
    emptyStateTitle: 'Alle LinkedIn-Abschnitte bereit zur Optimierung',
    emptyStateDesc: 'Klicken Sie oben, um Slogan, Info, Berufserfahrung, Ausbildung, Kenntnisse, Zertifikate, Sprachen, Im Fokus und URL zu generieren.',
    pinnedSkillsLabel: 'Top 5 angeheftete Kenntnisse',
    extraSkillsLabel: 'Empfohlene Recruiter-Keywords',
    useOptionLabel: 'Auswählen',
    selectedOptionLabel: 'Ausgewählt',
    charLimitLabel: 'Zeichen',
    errorGeneric: 'LinkedIn-Profil konnte nicht erstellt werden.',
    importError: 'URL konnte nicht importiert werden. Text manuell einfügen.',
    importSuccess: 'LinkedIn-Daten importiert.',
    sectionImprovedMsg: 'Abschnitt mit KI verbessert.',
    sourceResumeTag: 'Aus Ihrem aktiven Lebenslauf',
    sections: {
      headline: 'Profilslogan (Headline)',
      about: 'Info (About)',
      experiences: 'Berufserfahrung',
      education: 'Ausbildung',
      skills: 'Kenntnisse (Skills)',
      certifications: 'Lizenzen & Zertifikate',
      languages: 'Sprachen',
      featured: 'Im Fokus (Featured)',
      customUrl: 'Eigene URL',
      recommendation: 'Empfehlungsanfrage',
      checklist: 'Sichtbarkeits-Checkliste'
    },
    gateVisitor: {
      title: 'Kompletter LinkedIn-Optimierer',
      subtitle: 'LinkedIn verbinden und alle Profilbereiche direkt aus Ihrem Lebenslauf per KI optimieren.',
      benefits: ['Direkte URL- oder Textintegration', 'Alle LinkedIn-Abschnitte automatisch erstellt', 'Einzelne KI-Verbesserung je Abschnitt', 'Empfehlungsvorlage und Checkliste']
    },
    gateExec: {
      title: 'Kompletter LinkedIn-Optimierer',
      subtitle: 'Exklusiv im Executive VIP-Plan verfügbar.',
      benefits: ['3 Headline-Varianten und vollständige Info-Sektion', 'Alle Positionen, Abschlüsse und Sprachen optimiert', 'KI-Verbesserung für jeden einzelnen Abschnitt', 'Top 5 Kenntnisse und Recruiter-Keywords']
    },
    landing: {
      badge: 'LinkedIn-Optimierer · Exklusiv Executive VIP',
      title: 'Verwandeln Sie Ihren ResumeSpec-Lebenslauf in ein Top-LinkedIn-Profil',
      subtitle: 'Ohne Link: Erstellen Sie alle LinkedIn-Abschnitte direkt aus Ihrem Lebenslauf und verfeinern Sie jeden Block einzeln per KI.',
      ctaPrimary: 'Mein LinkedIn optimieren',
      ctaSecondary: 'Lebenslauf bearbeiten',
      execNote: 'Im Executive VIP-Plan enthalten · Auch unter Werkzeuge → LinkedIn VIP.',
      bullets: [
        { title: 'Direkt aus Ihrem Lebenslauf', desc: 'Keine URL erforderlich – alles basiert auf Ihrem aktiven Lebenslauf.' },
        { title: 'Alle Abschnitte inklusive', desc: 'Headline, Info, Erfahrung, Ausbildung, Kenntnisse, Zertifikate, Sprachen und URL.' },
        { title: 'Jeden Bereich einzeln verbessern', desc: 'Tonfall, Führungsprofil und Keywords per KI anpassen.' }
      ],
      sectionsPreviewTitle: 'Enthaltene Abschnitte',
      sectionChips: ['Headline (3 Optionen)', 'Info', 'Berufserfahrung', 'Ausbildung', 'Top 5 Kenntnisse', 'Zertifikate', 'Sprachen', 'Im Fokus', 'Eigene URL', 'Empfehlungen']
    }
  },
  it: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: 'Collega LinkedIn, genera tutte le sezioni dal curriculum e migliorale con IA (Executive VIP).',
    menuGuideText: 'Esclusiva Executive VIP: trasforma il curriculum in un profilo LinkedIn completo.',
    vipBadge: 'Executive VIP',
    pageTitle: 'Ottimizzatore Completo LinkedIn',
    pageSubtitle: 'Trasforma direttamente il curriculum creato in ResumeSpec in tutte le sezioni LinkedIn e migliora ogni blocco con l’IA.',
    importTitle: 'Generato direttamente dal tuo CV in ResumeSpec',
    importDesc: 'Nessun link LinkedIn richiesto: usiamo il curriculum attivo nel sistema.',
    urlPlaceholder: 'https://linkedin.com/in/tuo-profilo',
    importBtn: 'Importa LinkedIn',
    importingBtn: 'Importazione...',
    currentTextLabel: 'Testo LinkedIn attuale (opzionale)',
    currentTextPlaceholder: 'Incolla Informazioni, Esperienze o testo PDF di LinkedIn...',
    targetRoleLabel: 'Ruolo / Settore target',
    targetRolePlaceholder: 'Es.: Head of Product, Tech Lead, CFO',
    outputLangLabel: 'Lingua del profilo',
    generateBtn: 'Genera tutte le sezioni LinkedIn dal CV',
    generatingBtn: 'Creazione profilo...',
    copyAllBtn: 'Copia tutto',
    copiedLabel: 'Copiato',
    copyBtn: 'Copia',
    improveSectionBtn: 'Migliora questa sezione',
    improvingBtn: 'Miglioramento...',
    improvePlaceholder: 'Es.: Tono più executive, focus su risultati e leadership...',
    applyBtn: 'Applica',
    cancelBtn: 'Annulla',
    syncUrlBtn: 'Salva URL nel CV',
    syncedToast: 'URL LinkedIn salvato nel curriculum.',
    emptyStateTitle: 'Tutte le sezioni LinkedIn pronte da ottimizzare',
    emptyStateDesc: 'Clicca sopra per generare Titolo, Informazioni, Esperienza, Formazione, Competenze, Certificazioni, Lingue, In primo piano e URL.',
    pinnedSkillsLabel: 'Top 5 Competenze in evidenza',
    extraSkillsLabel: 'Parole chiave e competenze consigliate',
    useOptionLabel: 'Usa opzione',
    selectedOptionLabel: 'Selezionata',
    charLimitLabel: 'caratteri',
    errorGeneric: 'Impossibile generare il profilo LinkedIn.',
    importError: 'Impossibile importare URL. Incolla il testo manualmente.',
    importSuccess: 'Profilo LinkedIn importato.',
    sectionImprovedMsg: 'Sezione migliorata con IA.',
    sourceResumeTag: 'Sincronizzato con il tuo CV attivo',
    sections: {
      headline: 'Titolo (Headline)',
      about: 'Informazioni (About)',
      experiences: 'Esperienza',
      education: 'Formazione',
      skills: 'Competenze',
      certifications: 'Licenze e certificazioni',
      languages: 'Lingue',
      featured: 'In primo piano (Featured)',
      customUrl: 'URL personalizzato',
      recommendation: 'Richiesta di referenza',
      checklist: 'Checklist visibilità'
    },
    gateVisitor: {
      title: 'Ottimizzatore Completo LinkedIn',
      subtitle: 'Collega LinkedIn e trasforma il curriculum in tutte le sezioni LinkedIn ottimizzate con IA.',
      benefits: ['Integrazione URL/testo LinkedIn', 'Tutte le sezioni generate automaticamente', 'Miglioramento IA per singola sezione', 'Modello di referenza e checklist']
    },
    gateExec: {
      title: 'Ottimizzatore Completo LinkedIn',
      subtitle: 'Esclusivo per il piano Executive VIP.',
      benefits: ['3 titoli strategici e sezione Informazioni completa', 'Esperienze, formazione e lingue pronte da copiare', 'Pulsante «Migliora questa sezione» su ogni blocco', 'Top 5 competenze e parole chiave recruiter']
    },
    landing: {
      badge: 'Ottimizzatore LinkedIn · Esclusiva Executive VIP',
      title: 'Trasforma il tuo CV ResumeSpec in un profilo LinkedIn eccellente',
      subtitle: 'Senza link: genera tutte le sezioni LinkedIn direttamente dal tuo curriculum e migliorale una per una con l’IA.',
      ctaPrimary: 'Ottimizza il mio LinkedIn',
      ctaSecondary: 'Modifica il mio CV',
      execNote: 'Incluso nel piano Executive VIP · Anche in Altro → LinkedIn VIP.',
      bullets: [
        { title: 'Diretto dal tuo CV', desc: 'Nessun URL richiesto: tutto parte dal curriculum attivo.' },
        { title: 'Tutte le sezioni incluse', desc: 'Titolo, Informazioni, Esperienze, Formazione, Competenze, Certificazioni, Lingue e URL.' },
        { title: 'Migliora ogni sezione con IA', desc: 'Affina tono, risultati e parole chiave sezione per sezione.' }
      ],
      sectionsPreviewTitle: 'Sezioni incluse',
      sectionChips: ['Titolo (3 opzioni)', 'Informazioni', 'Esperienza', 'Formazione', 'Top 5 Competenze', 'Certificazioni', 'Lingue', 'In primo piano', 'URL personalizzato', 'Referenze']
    }
  },
  zh: {
    menuLabel: 'LinkedIn VIP',
    menuShortLabel: 'LinkedIn',
    menuTooltip: '直接基于您的简历生成 LinkedIn 全套英文或中文主页模块，并用 AI 逐块优化（高管 VIP 专享）。',
    menuGuideText: '高管 VIP 专享：将您的简历一键转化为高转化率 LinkedIn 职业档案。',
    vipBadge: '高管 VIP',
    pageTitle: 'LinkedIn 全能主页优化器',
    pageSubtitle: '直接基于您在 ResumeSpec 创建的简历，生成全套 LinkedIn 档案板块，并可用 AI 单独精修每一部分，显著提升猎头搜索曝光度。',
    importTitle: '直接根据您的 ResumeSpec 简历生成',
    importDesc: '无需粘贴 LinkedIn 主页链接 — 系统将自动读取您当前编辑中的完整履历数据。',
    urlPlaceholder: 'https://linkedin.com/in/your-profile',
    importBtn: '导入 LinkedIn',
    importingBtn: '导入中...',
    currentTextLabel: '现有 LinkedIn 档案文本（可选）',
    currentTextPlaceholder: '在此粘贴您现有的个人简介（About）、经历或导出的 LinkedIn PDF 文字以便对照优化...',
    targetRoleLabel: '目标职位 / 行业方向',
    targetRolePlaceholder: '例如：产品总监、资深架构师、财务负责人',
    outputLangLabel: 'LinkedIn 档案语言',
    generateBtn: '一键根据简历生成全部 LinkedIn 板块',
    generatingBtn: '正在生成完整档案...',
    copyAllBtn: '全部复制',
    copiedLabel: '已复制',
    copyBtn: '复制',
    improveSectionBtn: 'AI 精修此板块',
    improvingBtn: '优化中...',
    improvePlaceholder: '例如：语气更偏向高管、突出跨国团队管理与量化营收指标...',
    applyBtn: '应用',
    cancelBtn: '取消',
    syncUrlBtn: '保存链接至简历',
    syncedToast: '已将 LinkedIn 主页链接同步保存至简历。',
    emptyStateTitle: '所有 LinkedIn 核心板块，一键生成与优化',
    emptyStateDesc: '点击上方按钮，即可根据您的简历自动生成职业头衔（Headline）、个人简介（About）、工作经历、教育背景、技能、证书、语言、精选、自定义链接及推荐信邀约话术。',
    pinnedSkillsLabel: '置顶 Top 5 核心技能',
    extraSkillsLabel: '猎头高频检索关键词与技能建议',
    useOptionLabel: '选用此方案',
    selectedOptionLabel: '已选用',
    charLimitLabel: '字符',
    errorGeneric: '生成 LinkedIn 档案失败，请稍后重试。',
    importError: '无法读取该 LinkedIn 链接，请直接粘贴档案文字内容。',
    importSuccess: 'LinkedIn 信息已导入！现在可以生成并逐块优化了。',
    sectionImprovedMsg: '该板块已通过 AI 完成优化。',
    sourceResumeTag: '已同步至您当前的简历',
    sections: {
      headline: '职业头衔 (Headline)',
      about: '个人简介 (About)',
      experiences: '工作经历',
      education: '教育背景',
      skills: '职业技能 (Skills)',
      certifications: '执照与资格认证',
      languages: '语言能力',
      featured: '精选展示 (Featured)',
      customUrl: '自定义主页链接',
      recommendation: '推荐信邀约话术',
      checklist: '主页曝光度自查清单'
    },
    gateVisitor: {
      title: 'LinkedIn 全能主页优化器',
      subtitle: '将您的 ResumeSpec 简历转化为全套高影响力 LinkedIn 档案，在跨国猎头与企业搜索中脱颖而出。',
      benefits: [
        '直接读取 ResumeSpec 当前简历，无需填写外链',
        '一次性生成头衔、简介、经历、学历、技能、证书、语言、精选与自定义 URL',
        '每个板块均支持输入个性化指令进行 AI 精修',
        '附带推荐信邀约模板与档案曝光度清单'
      ]
    },
    gateExec: {
      title: 'LinkedIn 全能主页优化器',
      subtitle: '全板块生成与 AI 逐项精修功能仅向高管 VIP 会员开放。',
      benefits: [
        '3 组战略级 Headline 方案与高达 2,600 字符的完整 About',
        '经历、学历、证书与语言自动适配 LinkedIn 展示风格',
        '每个模块均配有“AI 精修此板块”专属按钮',
        '精选 Top 5 置顶技能与猎头高检索率关键词'
      ]
    },
    landing: {
      badge: 'LinkedIn 优化器 · 高管 VIP 专属',
      title: '将您的 ResumeSpec 简历升级为极具吸引力的 LinkedIn 主页',
      subtitle: '无需绑定账号或粘贴链接：系统直接根据您的简历生成全部 LinkedIn 板块，并支持 AI 逐段润色。',
      ctaPrimary: '优化我的 LinkedIn',
      ctaSecondary: '编辑我的简历',
      execNote: '包含在高管 VIP 套餐中 · 也可从“进阶工具 → LinkedIn VIP”随时进入。',
      bullets: [
        { title: '直接基于简历生成', desc: '无需授权登录或填写 URL，系统直接读取当前简历完整信息。' },
        { title: '覆盖 LinkedIn 全模块', desc: '包含头衔、简介、经历、学历、技能、证书、语言、精选与自定义 URL。' },
        { title: '按需 AI 逐块精修', desc: '随时微调职业语气、管理视野与行业搜索关键词。' }
      ],
      sectionsPreviewTitle: '包含的 LinkedIn 核心板块',
      sectionChips: ['职业头衔（3 选）', '个人简介', '工作经历', '教育背景', 'Top 5 技能', '资格认证', '语言能力', '精选展示', '自定义链接', '推荐信话术']
    }
  }
};
