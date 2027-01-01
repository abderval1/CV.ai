import { SiteLanguageCode } from './siteTranslations';

export interface StudioTabMeta {
  label: string;
  shortLabel: string;
  tooltip: string;
  guideText: string;
}

export interface StudioNavDictionary {
  primaryGroupLabel: string;
  toolsGroupLabel: string;
  tabs: {
    raw: StudioTabMeta;
    editor: StudioTabMeta;
    cover: StudioTabMeta;
    ai: StudioTabMeta;
    ats: StudioTabMeta;
    jobs: StudioTabMeta;
    interview: StudioTabMeta;
  };
  editorGuides: {
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    stepTabsTitle: {
      profile: string;
      career: string;
      credentials: string;
      structure: string;
    };
    readinessTooltip: string;
    checklistTooltip: string;
    photoToggleTooltip: string;
    photoManageTooltip: string;
    examplesTooltip: string;
    aiOptimizeTooltip: string;
    addRoleTooltip: string;
    achievementTemplatesTooltip: string;
    actionVerbsTooltip: string;
    addBulletTooltip: string;
    clustersTooltip: string;
    densityTooltips: {
      compact: string;
      normal: string;
      relaxed: string;
    };
    addOptionalRefBtn: string;
    optionalRefTooltip: string;
    step4Instruction: string;
    sectionOrderInstruction: string;
  };
}

export const STUDIO_NAV_TRANSLATIONS: Record<SiteLanguageCode, StudioNavDictionary> = {
  pt: {
    primaryGroupLabel: 'Principal',
    toolsGroupLabel: 'Mais ferramentas',
    tabs: {
      raw: {
        label: 'Importar CV',
        shortLabel: 'Importar CV',
        tooltip: 'Já tem um currículo? Envie o PDF/Word, ligue o LinkedIn ou cole o texto para preencher tudo automaticamente.',
        guideText: 'Já tem currículo? Envie o ficheiro PDF/Word ou LinkedIn para preencher o editor em segundos.'
      },
      editor: {
        label: 'Criar / Editar CV',
        shortLabel: 'Editar CV',
        tooltip: 'Construa o seu currículo passo a passo (Dados, Experiência, Estudos e Visual) com pré-visualização ao lado.',
        guideText: 'Preencha passo a passo de forma simples e veja o currículo pronto ao lado.'
      },
      cover: {
        label: '3. Carta',
        shortLabel: '3. Carta',
        tooltip: 'Crie uma carta de apresentação personalizada a partir do seu currículo e da vaga.',
        guideText: 'Passo 3: Crie uma carta de apresentação pronta a enviar em PDF ou Word.'
      },
      ai: {
        label: 'Adaptar à Vaga',
        shortLabel: 'Adaptar à Vaga',
        tooltip: 'Melhora o texto do seu currículo automaticamente para combinar com uma vaga específica.',
        guideText: 'Cole a descrição da vaga para ajustar automaticamente o resumo, conquistas e competências.'
      },
      ats: {
        label: 'Verificador CV',
        shortLabel: 'Verificador CV',
        tooltip: 'Verifica se o seu currículo está claro e passa nos filtros automáticos das empresas.',
        guideText: 'Veja se falta alguma palavra importante da vaga e o que melhorar no currículo.'
      },
      jobs: {
        label: 'Vagas',
        shortLabel: 'Vagas',
        tooltip: 'Veja vagas que combinam com o seu currículo e candidate-se diretamente.',
        guideText: 'Explore vagas compatíveis com o seu perfil e adapte o currículo com um toque.'
      },
      interview: {
        label: 'Entrevista',
        shortLabel: 'Entrevista',
        tooltip: 'Treine perguntas de entrevista prováveis para a vaga com sugestões de resposta.',
        guideText: 'Pratique perguntas reais de entrevista baseadas no seu currículo e na vaga.'
      }
    },
    editorGuides: {
      step1: 'Comece pelo nome, contactos e um resumo curto de 3 a 4 linhas.',
      step2: 'Adicione os seus trabalhos mais recentes e destaque o que conseguiu alcançar.',
      step3: 'Inclua estudos, cursos, o que sabe fazer e idiomas.',
      step4: 'Escolha o modelo, cor, tipo de letra e a ordem das secções.',
      stepTabsTitle: {
        profile: 'Passo 1: Dados pessoais, contactos, foto e resumo',
        career: 'Passo 2: Trabalhos anteriores, cargos e resultados',
        credentials: 'Passo 3: Estudos, cursos, competências e idiomas',
        structure: 'Passo 4: Modelo visual, cor, letra, espaço e ordem'
      },
      readinessTooltip: 'Nota estimada do seu currículo (quanto maior, melhor)',
      checklistTooltip: 'Ver o que falta preencher para concluir o currículo',
      photoToggleTooltip: 'Mostrar ou esconder a sua foto (nos EUA/Reino Unido costuma usar-se sem foto)',
      photoManageTooltip: 'Carregar ou alterar a foto do seu currículo',
      examplesTooltip: 'Inserir um exemplo de resumo pronto para a sua área e editar depois',
      aiOptimizeTooltip: 'Melhorar o texto automaticamente para combinar com a vaga',
      addRoleTooltip: 'Adicionar um novo trabalho ou experiência',
      achievementTemplatesTooltip: 'Inserir frases prontas com exemplos da sua área',
      actionVerbsTooltip: 'Escolher uma boa palavra para começar a frase (ex.: Liderou, Reduziu, Criou)',
      addBulletTooltip: 'Adicionar mais uma conquista ou tarefa neste trabalho',
      clustersTooltip: 'Adicionar várias competências prontas da sua área',
      densityTooltips: {
        compact: 'Compacto: menos espaço entre linhas para tentar caber em 1 página',
        normal: 'Normal: espaço equilibrado para leitura fácil',
        relaxed: 'Espaçoso: mais espaço livre entre as secções'
      },
      addOptionalRefBtn: 'Adicionar referência profissional (opcional)',
      optionalRefTooltip: 'Opcional: normalmente só se coloca quando a empresa pede',
      step4Instruction: 'Todas as alterações aparecem logo na folha ao lado.',
      sectionOrderInstruction: 'Use as setas para mudar a ordem ou o olho para esconder uma secção.'
    }
  },
  en: {
    primaryGroupLabel: 'Main flow',
    toolsGroupLabel: 'Enhance & apply',
    tabs: {
      raw: {
        label: 'Import Resume',
        shortLabel: 'Import Resume',
        tooltip: 'Already have a resume? Upload PDF/Word, connect LinkedIn, or paste text to auto-fill the editor.',
        guideText: 'Already have a resume? Upload your PDF/Word file or LinkedIn profile to prefill everything in seconds.'
      },
      editor: {
        label: 'Build Resume',
        shortLabel: 'Edit Resume',
        tooltip: 'Build your resume step by step (Profile, Experience, Education & Design) with live A4 preview.',
        guideText: 'Complete each step linearly and watch your formatted resume update live beside you.'
      },
      cover: {
        label: '3. Letter',
        shortLabel: '3. Letter',
        tooltip: 'Generate and customize a tailored cover letter based on your resume and target role.',
        guideText: 'Step 3: Create a personalized cover letter ready to export as PDF or Word.'
      },
      ai: {
        label: 'AI Tailor',
        shortLabel: 'AI Tailor',
        tooltip: 'Tailor your resume text and keywords to match a specific job posting.',
        guideText: 'Paste the job description to adapt your summary, achievements, and skills with AI.'
      },
      ats: {
        label: 'ATS Radar',
        shortLabel: 'ATS Radar',
        tooltip: 'Check how well your resume passes automated recruiter screening (ATS) filters.',
        guideText: 'Check your resume compatibility with HR screening software and spot missing keywords.'
      },
      jobs: {
        label: 'Jobs',
        shortLabel: 'Jobs',
        tooltip: 'Explore matching roles and align your resume directly with job requirements.',
        guideText: 'Browse matching roles and apply their requirements straight into your resume.'
      },
      interview: {
        label: 'Interview',
        shortLabel: 'Interview',
        tooltip: 'Practice likely interview questions tailored to your resume and target job.',
        guideText: 'Practice personalized interview questions based on your resume and target role.'
      }
    },
    editorGuides: {
      step1: 'Start with your name, contact info, and a crisp 3–4 line summary.',
      step2: 'Add your recent roles and highlight measurable results.',
      step3: 'Include degrees, certifications, core skills, and languages.',
      step4: 'Pick your template, accent color, font, and section order.',
      stepTabsTitle: {
        profile: 'Step 1: Personal details, contacts, photo, and executive summary',
        career: 'Step 2: Work experience, roles, and key achievements',
        credentials: 'Step 3: Education, certifications, skills, and languages',
        structure: 'Step 4: Template design, color, typography, spacing, and section order'
      },
      readinessTooltip: 'Estimated resume readiness score for ATS screening',
      checklistTooltip: 'Open the checklist of remaining items to complete your resume',
      photoToggleTooltip: 'Show or hide your photo on the exported resume (US/ATS formats usually omit photos)',
      photoManageTooltip: 'Upload a photo or manage your profile picture settings',
      examplesTooltip: 'Insert a ready-to-edit summary template for your profession',
      aiOptimizeTooltip: 'Open AI Tailor to adapt your summary to a specific job offer',
      addRoleTooltip: 'Add a new work experience entry',
      achievementTemplatesTooltip: 'Insert ready-made achievement bullets with metrics for your field',
      actionVerbsTooltip: 'Pick a strong action verb (e.g., Led, Reduced, Built) to start your bullet',
      addBulletTooltip: 'Add a new achievement or responsibility line to this role',
      clustersTooltip: 'Quickly add a curated skill group for your industry',
      densityTooltips: {
        compact: 'Compact spacing: tighter margins to help fit on 1 A4 page',
        normal: 'Normal spacing: balanced layout for comfortable reading',
        relaxed: 'Relaxed spacing: extra breathing room between sections'
      },
      addOptionalRefBtn: 'Add professional reference (optional)',
      optionalRefTooltip: 'Optional: modern resumes usually omit references unless explicitly requested',
      step4Instruction: 'All visual changes update live on the A4 preview beside you.',
      sectionOrderInstruction: 'Use arrows to reorder sections or the eye icon to show/hide a section.'
    }
  },
  es: {
    primaryGroupLabel: 'Flujo principal',
    toolsGroupLabel: 'Mejorar y postular',
    tabs: {
      raw: {
        label: 'Importar Currículum',
        shortLabel: 'Importar Currículum',
        tooltip: '¿Ya tienes un currículum? Sube un PDF/Word, conecta LinkedIn o pega el texto para rellenar todo al instante.',
        guideText: '¿Ya tienes currículum? Sube tu archivo PDF/Word o LinkedIn para rellenar el editor en segundos.'
      },
      editor: {
        label: 'Crear / Editar Currículum',
        shortLabel: 'Editar Currículum',
        tooltip: 'Completa paso a paso tus datos, experiencia, formación y diseño con vista previa en vivo.',
        guideText: 'Completa cada paso de forma sencilla y mira tu currículum listo al instante.'
      },
      cover: {
        label: '3. Carta',
        shortLabel: '3. Carta',
        tooltip: 'Genera y edita una carta de presentación adaptada a tu currículum y al puesto.',
        guideText: 'Paso 3: Crea una carta de presentación personalizada lista para descargar en PDF o Word.'
      },
      ai: {
        label: 'Optimizar IA',
        shortLabel: 'IA',
        tooltip: 'Adapta el contenido y las palabras clave del currículum a una oferta de empleo específica.',
        guideText: 'Pega la descripción del puesto para adaptar automáticamente tu resumen y logros con IA.'
      },
      ats: {
        label: 'ATS Radar',
        shortLabel: 'ATS',
        tooltip: 'Analiza si tu currículum supera los filtros automáticos de selección (ATS).',
        guideText: 'Evalúa la compatibilidad de tu currículum con los sistemas ATS y descubre qué palabras clave faltan.'
      },
      jobs: {
        label: 'Empleos',
        shortLabel: 'Empleos',
        tooltip: 'Explora vacantes compatibles y adapta tu currículum a la oferta seleccionada.',
        guideText: 'Encuentra ofertas acordes a tu perfil y aplica sus requisitos directamente en tu currículum.'
      },
      interview: {
        label: 'Entrevista',
        shortLabel: 'Entrevista',
        tooltip: 'Practica preguntas frecuentes de entrevista adaptadas a tu currículum y al puesto.',
        guideText: 'Entrena preguntas reales de entrevista personalizadas para tu currículum y oferta.'
      }
    },
    editorGuides: {
      step1: 'Empieza por tu nombre, contacto y un resumen breve de 3 a 4 líneas.',
      step2: 'Añade tus puestos más recientes destacando resultados medibles.',
      step3: 'Incluye formación académica, certificados, competencias e idiomas.',
      step4: 'Elige plantilla, color, tipografía y orden de las secciones.',
      stepTabsTitle: {
        profile: 'Paso 1: Datos personales, contacto, foto y resumen profesional',
        career: 'Paso 2: Trayectoria profesional, cargos y logros clave',
        credentials: 'Paso 3: Formación, certificaciones, competencias e idiomas',
        structure: 'Paso 4: Diseño visual, color, tipografía, espaciado y orden'
      },
      readinessTooltip: 'Puntuación estimada de preparación del currículum para filtros ATS',
      checklistTooltip: 'Abrir lista de comprobación para completar tu currículum al 100%',
      photoToggleTooltip: 'Mostrar u ocultar la foto en el documento exportado',
      photoManageTooltip: 'Subir o gestionar la fotografía del currículum',
      examplesTooltip: 'Insertar un ejemplo de resumen profesional listo para editar',
      aiOptimizeTooltip: 'Abrir el optimizador de IA para adaptar el texto a una oferta',
      addRoleTooltip: 'Añadir una nueva experiencia profesional',
      achievementTemplatesTooltip: 'Insertar ejemplos de logros con métricas según tu sector',
      actionVerbsTooltip: 'Elegir un verbo de acción de alto impacto para iniciar el punto',
      addBulletTooltip: 'Añadir un nuevo punto de logro o responsabilidad en este cargo',
      clustersTooltip: 'Añadir rápidamente un grupo de competencias de tu área',
      densityTooltips: {
        compact: 'Espaciado compacto: reduce márgenes para ajustar a menos páginas',
        normal: 'Espaciado normal: equilibrio estándar de lectura',
        relaxed: 'Espaciado amplio: mayor aire visual entre secciones'
      },
      addOptionalRefBtn: 'Añadir referencia profesional (opcional)',
      optionalRefTooltip: 'Opcional: normalmente solo se añaden referencias si el reclutador las solicita',
      step4Instruction: 'Todos los cambios visuales se actualizan al instante en la vista previa.',
      sectionOrderInstruction: 'Usa las flechas para reordenar o el icono del ojo para mostrar/ocultar una sección.'
    }
  },
  fr: {
    primaryGroupLabel: 'Parcours principal',
    toolsGroupLabel: 'Optimiser et postuler',
    tabs: {
      raw: {
        label: 'Importer CV',
        shortLabel: 'Importer CV',
        tooltip: 'Vous avez déjà un CV ? Importez un PDF/Word, LinkedIn ou collez votre texte pour préremplir l’éditeur.',
        guideText: 'Vous avez déjà un CV ? Importez votre PDF/Word ou profil LinkedIn pour tout préremplir en quelques secondes.'
      },
      editor: {
        label: 'Créer / Éditer CV',
        shortLabel: 'Éditer CV',
        tooltip: 'Rédigez votre CV étape par étape (Profil, Expériences, Études et Design) avec aperçu en direct.',
        guideText: 'Complétez chaque étape simplement et voyez votre CV prendre forme à côté.'
      },
      cover: {
        label: '3. Lettre',
        shortLabel: '3. Lettre',
        tooltip: 'Générez une lettre de motivation adaptée à votre CV et à l’offre visée.',
        guideText: 'Étape 3 : Créez une lettre de motivation personnalisée prête pour l’export PDF ou Word.'
      },
      ai: {
        label: 'Optimiser IA',
        shortLabel: 'IA',
        tooltip: 'Adapte votre CV et ses mots-clés à une offre d’emploi précise.',
        guideText: 'Collez l’offre d’emploi pour adapter automatiquement votre résumé et vos réalisations.'
      },
      ats: {
        label: 'Radar ATS',
        shortLabel: 'ATS',
        tooltip: 'Vérifie la compatibilité du CV avec les logiciels de tri des candidatures (ATS).',
        guideText: 'Analysez la compatibilité ATS de votre CV et repérez les mots-clés manquants.'
      },
      jobs: {
        label: 'Offres',
        shortLabel: 'Offres',
        tooltip: 'Découvrez des offres adaptées à votre profil et alignez votre CV dessus.',
        guideText: 'Consultez des offres compatibles et intégrez leurs critères dans votre CV.'
      },
      interview: {
        label: 'Entretien',
        shortLabel: 'Entretien',
        tooltip: 'Préparez les questions probables d’entretien selon votre CV et le poste.',
        guideText: 'Entraînez-vous sur des questions d’entretien ciblées d’après votre CV.'
      }
    },
    editorGuides: {
      step1: 'Commencez par votre nom, vos coordonnées et un court résumé de 3 à 4 lignes.',
      step2: 'Ajoutez vos postes récents en mettant en avant des résultats chiffrés.',
      step3: 'Ajoutez diplômes, certifications, compétences et langues.',
      step4: 'Choisissez le modèle, la couleur, la police et l’ordre des sections.',
      stepTabsTitle: {
        profile: 'Étape 1 : Identité, coordonnées, photo et résumé professionnel',
        career: 'Étape 2 : Expériences professionnelles et réalisations clés',
        credentials: 'Étape 3 : Formation, certifications, compétences et langues',
        structure: 'Étape 4 : Style visuel, couleur, typographie, densité et ordre des sections'
      },
      readinessTooltip: 'Score estimé de compatibilité ATS de votre CV',
      checklistTooltip: 'Voir la liste des éléments à compléter pour finaliser votre CV',
      photoToggleTooltip: 'Afficher ou masquer la photo sur le document exporté',
      photoManageTooltip: 'Importer ou gérer votre photo de profil',
      examplesTooltip: 'Insérer un exemple de résumé prêt à adapter',
      aiOptimizeTooltip: 'Ouvrir l’assistant IA pour adapter le texte à une offre',
      addRoleTooltip: 'Ajouter une nouvelle expérience professionnelle',
      achievementTemplatesTooltip: 'Insérer des exemples de réalisations chiffrées par métier',
      actionVerbsTooltip: 'Choisir un verbe d’action percutant pour débuter la ligne',
      addBulletTooltip: 'Ajouter une nouvelle réalisation ou mission pour ce poste',
      clustersTooltip: 'Ajouter rapidement un groupe de compétences du secteur',
      densityTooltips: {
        compact: 'Espacement compact : réduit les marges pour tenir sur moins de pages',
        normal: 'Espacement normal : équilibre standard de lecture',
        relaxed: 'Espacement aéré : plus d’espace entre les rubriques'
      },
      addOptionalRefBtn: 'Ajouter une référence professionnelle (optionnel)',
      optionalRefTooltip: 'Optionnel : les références ne sont généralement incluses que sur demande',
      step4Instruction: 'Chaque modification visuelle s’applique en direct sur l’aperçu A4.',
      sectionOrderInstruction: 'Utilisez les flèches pour réordonner ou l’icône œil pour afficher/masquer.'
    }
  },
  de: {
    primaryGroupLabel: 'Hauptablauf',
    toolsGroupLabel: 'Optimieren & Bewerben',
    tabs: {
      raw: {
        label: 'Importieren',
        shortLabel: 'Importieren',
        tooltip: 'Schon einen Lebenslauf? Laden Sie PDF/Word hoch, verbinden Sie LinkedIn oder fügen Sie Text ein.',
        guideText: 'Lebenslauf vorhanden? Laden Sie PDF/Word oder LinkedIn hoch, um alles automatisch auszufüllen.'
      },
      editor: {
        label: 'Lebenslauf',
        shortLabel: 'Lebenslauf',
        tooltip: 'Erstellen Sie Ihren Lebenslauf Schritt für Schritt mit Live-Vorschau daneben.',
        guideText: 'Füllen Sie jeden Schritt einfach aus und sehen Sie die Live-Vorschau sofort.'
      },
      cover: {
        label: '3. Anschreiben',
        shortLabel: '3. Brief',
        tooltip: 'Passendes Anschreiben auf Basis Ihres Lebenslaufs und der Stelle erstellen.',
        guideText: 'Schritt 3: Individuelles Anschreiben als PDF oder Word exportieren.'
      },
      ai: {
        label: 'KI-Optimierung',
        shortLabel: 'KI',
        tooltip: 'Lebenslauf und Schlüsselwörter gezielt auf eine Stellenanzeige abstimmen.',
        guideText: 'Stellenbeschreibung einfügen, um Profil und Erfolge per KI anzupassen.'
      },
      ats: {
        label: 'ATS-Radar',
        shortLabel: 'ATS',
        tooltip: 'Prüft, wie gut Ihr Lebenslauf automatische Bewerbermanagementsysteme (ATS) besteht.',
        guideText: 'ATS-Kompatibilität prüfen und fehlende Schlüsselwörter erkennen.'
      },
      jobs: {
        label: 'Stellen',
        shortLabel: 'Stellen',
        tooltip: 'Passende Stellen entdecken und den Lebenslauf direkt darauf ausrichten.',
        guideText: 'Passende Stellenangebote durchsuchen und Anforderungen übernehmen.'
      },
      interview: {
        label: 'Interview',
        shortLabel: 'Interview',
        tooltip: 'Typische Interviewfragen passend zu Ihrem Lebenslauf und der Stelle trainieren.',
        guideText: 'Relevante Interviewfragen auf Basis Ihres Lebenslaufs üben.'
      }
    },
    editorGuides: {
      step1: 'Beginnen Sie mit Namen, Kontaktdaten und einer kurzen 3–4-zeiligen Zusammenfassung.',
      step2: 'Fügen Sie aktuelle Positionen mit messbaren Ergebnissen hinzu.',
      step3: 'Ergänzen Sie Studium, Zertifikate, Kompetenzen und Sprachen.',
      step4: 'Wählen Sie Vorlage, Akzentfarbe, Schriftart und Abschnittsreihenfolge.',
      stepTabsTitle: {
        profile: 'Schritt 1: Kontaktdaten, Foto und Kurzprofil',
        career: 'Schritt 2: Berufserfahrung, Positionen und Erfolge',
        credentials: 'Schritt 3: Ausbildung, Zertifikate, Kompetenzen und Sprachen',
        structure: 'Schritt 4: Designvorlage, Farbe, Schrift, Abstände und Reihenfolge'
      },
      readinessTooltip: 'Geschätzte ATS-Bereitschaft Ihres Lebenslaufs',
      checklistTooltip: 'Checkliste öffnen, um fehlende Angaben zu vervollständigen',
      photoToggleTooltip: 'Foto im exportierten Dokument ein- oder ausblenden',
      photoManageTooltip: 'Bewerbungsfoto hochladen oder verwalten',
      examplesTooltip: 'Vorlage für ein Kurzprofil Ihrer Branche einfügen',
      aiOptimizeTooltip: 'KI-Assistent öffnen, um den Text auf eine Stelle abzustimmen',
      addRoleTooltip: 'Neue Berufserfahrung hinzufügen',
      achievementTemplatesTooltip: 'Erfolgsbeispiele mit Kennzahlen nach Berufsfeld einfügen',
      actionVerbsTooltip: 'Starkes Aktionsverb für den Einstieg in den Punkt wählen',
      addBulletTooltip: 'Neuen Erfolgs- oder Aufgabenpunkt zu dieser Stelle hinzufügen',
      clustersTooltip: 'Branchenspezifisches Kompetenzpaket schnell hinzufügen',
      densityTooltips: {
        compact: 'Kompakt: engere Abstände für weniger Seiten (ideal für 1 A4-Seite)',
        normal: 'Normal: ausgewogenes Layout für gute Lesbarkeit',
        relaxed: 'Locker: mehr Weißraum zwischen den Abschnitten'
      },
      addOptionalRefBtn: 'Referenz hinzufügen (optional)',
      optionalRefTooltip: 'Optional: Referenzen werden meist nur auf ausdrückliche Anfrage angegeben',
      step4Instruction: 'Alle Design-Änderungen erscheinen live in der A4-Vorschau.',
      sectionOrderInstruction: 'Pfeile verschieben Abschnitte, das Augensymbol blendet sie ein/aus.'
    }
  },
  it: {
    primaryGroupLabel: 'Flusso principale',
    toolsGroupLabel: 'Ottimizza e candidati',
    tabs: {
      raw: {
        label: 'Importa Curriculum',
        shortLabel: 'Importa Curriculum',
        tooltip: 'Hai già un curriculum? Carica un PDF/Word, collega LinkedIn o incolla il testo per compilare tutto subito.',
        guideText: 'Hai già un curriculum? Carica il tuo PDF/Word o profilo LinkedIn per compilare l’editor in pochi secondi.'
      },
      editor: {
        label: 'Crea / Modifica Curriculum',
        shortLabel: 'Modifica Curriculum',
        tooltip: 'Compila il tuo curriculum passo dopo passo (Dati, Esperienze, Istruzione e Stile) con anteprima dal vivo.',
        guideText: 'Compila ogni passaggio in modo semplice e guarda il curriculum aggiornarsi accanto a te.'
      },
      cover: {
        label: '3. Lettera',
        shortLabel: '3. Lettera',
        tooltip: 'Genera e personalizza una lettera di presentazione adatta al tuo curriculum e all’offerta.',
        guideText: 'Passo 3: Crea una lettera di presentazione pronta da esportare in PDF o Word.'
      },
      ai: {
        label: 'Ottimizza IA',
        shortLabel: 'IA',
        tooltip: 'Adatta il curriculum e le parole chiave a una specifica offerta di lavoro.',
        guideText: 'Incolla la descrizione dell’offerta per adattare automaticamente profilo e risultati con l’IA.'
      },
      ats: {
        label: 'Radar ATS',
        shortLabel: 'ATS',
        tooltip: 'Verifica quanto il curriculum supera i filtri automatici di selezione (ATS).',
        guideText: 'Controlla la compatibilità ATS del curriculum e individua eventuali parole chiave mancanti.'
      },
      jobs: {
        label: 'Offerte',
        shortLabel: 'Offerte',
        tooltip: 'Scopri offerte in linea con il tuo profilo e allinea il curriculum alla posizione.',
        guideText: 'Esplora offerte compatibili e applica i requisiti direttamente nel tuo curriculum.'
      },
      interview: {
        label: 'Colloquio',
        shortLabel: 'Colloquio',
        tooltip: 'Esercitati con domande di colloquio basate sul tuo curriculum e sul ruolo.',
        guideText: 'Prepara risposte mirate alle domande di colloquio per il tuo profilo.'
      }
    },
    editorGuides: {
      step1: 'Inizia da nome, contatti e un breve riepilogo di 3–4 righe.',
      step2: 'Aggiungi i ruoli più recenti evidenziando risultati misurabili.',
      step3: 'Inserisci titoli di studio, certificati, competenze e lingue.',
      step4: 'Scegli modello, colore, carattere e ordine delle sezioni.',
      stepTabsTitle: {
        profile: 'Passo 1: Dati personali, contatti, foto e riepilogo professionale',
        career: 'Passo 2: Esperienza lavorativa, ruoli e risultati chiave',
        credentials: 'Passo 3: Formazione, certificazioni, competenze e lingue',
        structure: 'Passo 4: Modello visivo, colore, carattere, spaziatura e ordine'
      },
      readinessTooltip: 'Punteggio stimato di prontezza del curriculum per i sistemi ATS',
      checklistTooltip: 'Apri la checklist di ciò che manca per completare il curriculum',
      photoToggleTooltip: 'Mostra o nascondi la foto nel documento finale',
      photoManageTooltip: 'Carica una nuova foto o gestisci l’immagine del profilo',
      examplesTooltip: 'Inserisci un esempio di riepilogo pronto da modificare',
      aiOptimizeTooltip: 'Apri l’assistente IA per adattare il testo a un’offerta di lavoro',
      addRoleTooltip: 'Aggiungi una nuova esperienza lavorativa',
      achievementTemplatesTooltip: 'Inserisci esempi di risultati con metriche per il tuo settore',
      actionVerbsTooltip: 'Scegli un verbo d’azione efficace per iniziare il punto',
      addBulletTooltip: 'Aggiungi un nuovo punto di risultato o responsabilità',
      clustersTooltip: 'Aggiungi rapidamente un set di competenze del tuo settore',
      densityTooltips: {
        compact: 'Spaziatura compatta: margini ridotti per stare in meno pagine',
        normal: 'Spaziatura normale: equilibrio standard di lettura',
        relaxed: 'Spaziatura ampia: più respiro visivo tra le sezioni'
      },
      addOptionalRefBtn: 'Aggiungi referenza professionale (opzionale)',
      optionalRefTooltip: 'Opzionale: di solito le referenze si aggiungono solo su richiesta del selezionatore',
      step4Instruction: 'Tutte le modifiche visive si aggiornano in tempo reale nell’anteprima A4.',
      sectionOrderInstruction: 'Usa le frecce per riordinare o l’icona occhio per mostrare/nascondere una sezione.'
    }
  },
  zh: {
    primaryGroupLabel: '主要流程',
    toolsGroupLabel: '进阶工具',
    tabs: {
      raw: {
        label: '导入简历',
        shortLabel: '导入简历',
        tooltip: '已有简历？上传 PDF/Word、关联 LinkedIn 或粘贴文本，几秒钟自动填满编辑器。',
        guideText: '已有现成简历？上传 PDF/Word 文件或粘贴文字即可秒速识别导入。'
      },
      editor: {
        label: '创建 / 编辑简历',
        shortLabel: '编辑简历',
        tooltip: '按资料、工作经历、学历技能与版式 4 步填写，右侧实时生成 A4 预览。',
        guideText: '按步骤简单填写信息，右侧实时查看标准 A4 排版效果。'
      },
      cover: {
        label: '3. 求职信',
        shortLabel: '3. 求职信',
        tooltip: '结合当前简历与目标职位，一键生成定制化求职信。',
        guideText: '第 3 步：生成专属求职信，随时导出 PDF 或 Word。'
      },
      ai: {
        label: 'AI 职位匹配',
        shortLabel: 'AI 适配',
        tooltip: '自动调整简历措辞与关键词，精准契合目标招聘要求。',
        guideText: '粘贴职位描述（JD），AI 将为您智能润色简介、战绩与技能关键词。'
      },
      ats: {
        label: 'ATS 检测',
        shortLabel: 'ATS 检测',
        tooltip: '检测简历在企业自动化筛选系统（ATS）中的可读性与匹配度。',
        guideText: '检查简历与 HR 筛选系统的兼容度，快速发现遗漏的关键要求。'
      },
      jobs: {
        label: '职位推荐',
        shortLabel: '职位',
        tooltip: '浏览与您履历匹配的海内外岗位，并一键按岗位要求优化简历。',
        guideText: '探索高匹配度职位，一键将岗位要求同步至简历优化中。'
      },
      interview: {
        label: '模拟面试',
        shortLabel: '面试',
        tooltip: '基于您的简历与目标职位提前演练高频面试题与参考话术。',
        guideText: '围绕您的简历与目标岗位进行 AI 真实面试问答训练。'
      }
    },
    editorGuides: {
      step1: '先填写姓名、联系方式，以及 3–4 行精炼的个人职业简介。',
      step2: '添加近期工作经历，重点突出量化成果与实际贡献。',
      step3: '补充教育背景、专业证书、核心技能和掌握的语言。',
      step4: '自由挑选模板版式、主题配色、字体及模块排列顺序。',
      stepTabsTitle: {
        profile: '第 1 步：个人资料、联系方式、照片与职业简介',
        career: '第 2 步：工作经历、担任职位与量化业绩',
        credentials: '第 3 步：学历学位、证书、技能与语言能力',
        structure: '第 4 步：视觉模板、配色、字体、间距与板块顺序'
      },
      readinessTooltip: '基于 ATS 筛选标准的简历完整度预估评分',
      checklistTooltip: '查看待完善项清单，确保简历无遗漏',
      photoToggleTooltip: '控制导出简历是否显示个人照片（投递北美或标准 ATS 建议隐藏）',
      photoManageTooltip: '上传或管理简历头像照片',
      examplesTooltip: '插入对应行业的高质量简介范例并按需修改',
      aiOptimizeTooltip: '打开 AI 优化器，按目标岗位重写个人简介',
      addRoleTooltip: '新增一段工作经历',
      achievementTemplatesTooltip: '按行业插入带量化指标的成果句式模板',
      actionVerbsTooltip: '挑选更有冲击力的动词作为条目开头（如：主导、搭建、提升）',
      addBulletTooltip: '为该职位新增一条工作成果或核心职责',
      clustersTooltip: '快速批量添加您所在行业的核心技能组合',
      densityTooltips: {
        compact: '紧凑排版：缩小行距与页边距，便于压缩至 1 页 A4',
        normal: '标准排版：阅读舒适度与信息密度的均衡布局',
        relaxed: '宽松排版：板块间留白更充裕，视觉更舒展'
      },
      addOptionalRefBtn: '添加推荐人信息（可选）',
      optionalRefTooltip: '可选项：通常仅在招聘方明确要求提供推荐人时填写',
      step4Instruction: '所有版式调整均会在右侧 A4 预览中实时生效。',
      sectionOrderInstruction: '使用上下箭头调整模块顺序，或点击眼睛图标显示/隐藏板块。'
    }
  }
};

