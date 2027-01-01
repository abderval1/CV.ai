import React, { useState, useRef, useEffect } from 'react';
import { CVData, TemplateStyle } from '../types/cv';
import { SAMPLE_JOB_OFFERS, AGOSTINHO_CV, TECH_LEAD_CV, GENERIC_DEFAULT_CV } from '../data/initialCV';
import { useLanguage, SiteLanguageCode } from '../context/LanguageContext';
import { TOOLS_UI_TRANSLATIONS } from '../i18n/toolsUiTranslations';
import { authorizedFetch } from '../utils/authHeaders';
import {
  getStoredPromptSync,
  getStoredPlatformSettingsSync,
  trackFrontendTelemetry,
  logGenerationError
} from '../services/adminModulesService';
import {
  Wand2,
  Upload,
  FileText,
  Target,
  Loader2,
  Check,
  AlertCircle,
  Linkedin,
  HelpCircle,
  Trash2,
  Sparkles,
  Palette,
  Eye,
  ExternalLink,
  Camera,
  ChevronDown,
  Sliders,
  ArrowRight
} from 'lucide-react';
import { StudioCreationMode } from './StudioGuideSystem';

interface LinkedInExtractionReport {
  directFetchStatus: string;
  groundingUsed: boolean;
  rawTextUsed: boolean;
  profilePhotoFound: boolean;
  groundingSources?: Array<{ title: string; uri: string }>;
  completenessScore: number;
  needsSupplementalPdfOrPaste?: boolean;
  extractionNotes?: string;
  counts: {
    experiences: number;
    competencies: number;
    educations: number;
    trainings: number;
    languages: number;
    highlightsTotal: number;
  };
}

const LINKEDIN_DEEP_COPY: Record<
  SiteLanguageCode,
  {
    subtitle: string;
    extractAllBtn: string;
    uploadPdfBtn: string;
    uploadPdfTitle: string;
    privateTipTitle: string;
    privateTipBody: string;
    privateTipCta: string;
    completenessLabel: string;
    photoFoundBadge: string;
    highlightsLabel: string;
    certsLabel: string;
    langsLabel: string;
    chooseStyleLabel: string;
    accentColorLabel: string;
    showPhotoLabel: string;
    applyAndViewBtn: string;
    sourcesLabel: string;
    helperPdfTip: string;
    styleOptions: Array<{ id: TemplateStyle; label: string }>;
  }
> = {
  pt: {
    subtitle:
      'Cole o URL do seu perfil (ou anexe o PDF do LinkedIn) para importar 100% dos cargos, conquistas, competências, formações, certificações, projetos e idiomas num CV bonito.',
    extractAllBtn: 'Importar Perfil',
    uploadPdfBtn: 'PDF do LinkedIn',
    uploadPdfTitle: 'No LinkedIn, clique em "Mais → Guardar como PDF" e anexe aqui para importar tudo mesmo se o perfil for privado',
    privateTipTitle: 'Algumas partes do LinkedIn estão ocultas no link público',
    privateTipBody:
      'Importámos os dados públicos, mas para trazer todos os seus cargos, competências e certificados, abra o seu LinkedIn → "Mais" → "Guardar como PDF" e anexe o ficheiro aqui.',
    privateTipCta: 'Enviar PDF do LinkedIn',
    completenessLabel: 'Dados Encontrados',
    photoFoundBadge: 'Foto importada',
    highlightsLabel: 'Conquistas',
    certsLabel: 'Certificados & Projetos',
    langsLabel: 'Idiomas',
    chooseStyleLabel: 'Escolha o estilo do seu currículo:',
    accentColorLabel: 'Cor principal:',
    showPhotoLabel: 'Incluir foto no currículo',
    applyAndViewBtn: 'Aplicar Tudo e Ver Currículo',
    sourcesLabel: 'Fontes públicas verificadas:',
    helperPdfTip: 'Dica: Se o seu LinkedIn for privado, abra o perfil → "Mais" → "Guardar como PDF" e clique em "PDF do LinkedIn" acima para importar tudo.',
    styleOptions: [
      { id: 'executive_harvard', label: 'Clássico Executivo' },
      { id: 'editorial_monochrome', label: 'Editorial Monocromático (Ícones)' },
      { id: 'editorial_gold', label: 'Ouro Editorial (Ícones + KPIs)' },
      { id: 'tech_modern', label: 'Moderno Tecnologia' },
      { id: 'creative_split', label: 'Moderno 2 Colunas' },
      { id: 'un_classic', label: 'Corporativo' },
      { id: 'european_europass', label: 'Europeu (Com Foto)' },
      { id: 'ats_compact', label: 'Simples (Sem Foto)' }
    ]
  },
  en: {
    subtitle:
      'Paste your profile URL (or attach your LinkedIn PDF) to pull 100% of your roles, achievements, skills, education, certifications, projects, and languages into a polished resume.',
    extractAllBtn: 'Pull Full LinkedIn Profile',
    uploadPdfBtn: 'LinkedIn PDF',
    uploadPdfTitle: 'On LinkedIn click "More → Save to PDF" and upload it here to extract 100% of private sections',
    privateTipTitle: 'LinkedIn hid private sections from public URL',
    privateTipBody:
      'We extracted all publicly indexed info, but to pull 100% of every job bullet, skill, and certificate, go to your LinkedIn → "More" → "Save to PDF" and upload it here.',
    privateTipCta: 'Upload LinkedIn PDF Now',
    completenessLabel: 'Profile Coverage',
    photoFoundBadge: 'Photo imported',
    highlightsLabel: 'Bullet Points',
    certsLabel: 'Certs & Projects',
    langsLabel: 'Languages',
    chooseStyleLabel: 'Choose your polished resume design:',
    accentColorLabel: 'Accent color:',
    showPhotoLabel: 'Include photo',
    applyAndViewBtn: 'Apply Full Profile & Open Beautiful Resume',
    sourcesLabel: 'Verified public sources:',
    helperPdfTip: 'Pro Tip: If your profile has private sections, open LinkedIn → "More" → "Save to PDF" and click "LinkedIn PDF" above to pull literally everything.',
    styleOptions: [
      { id: 'executive_harvard', label: 'Harvard Executive' },
      { id: 'editorial_monochrome', label: 'Editorial Monochrome (Icons)' },
      { id: 'editorial_gold', label: 'Editorial Gold (Icons + KPIs)' },
      { id: 'tech_modern', label: 'Tech Modern' },
      { id: 'creative_split', label: 'Creative Split' },
      { id: 'un_classic', label: 'Corporate Classic' },
      { id: 'european_europass', label: 'Europass' },
      { id: 'ats_compact', label: 'ATS Pure' }
    ]
  },
  es: {
    subtitle:
      'Pega la URL de tu perfil (o adjunta el PDF de LinkedIn) para importar el 100% de cargos, logros, competencias, formación, certificaciones, proyectos e idiomas en un currículum profesional.',
    extractAllBtn: 'Extraer Todo de LinkedIn',
    uploadPdfBtn: 'PDF de LinkedIn',
    uploadPdfTitle: 'En LinkedIn haz clic en "Más → Guardar en PDF" y súbelo aquí para importar el 100%',
    privateTipTitle: 'LinkedIn ocultó secciones privadas en la URL pública',
    privateTipBody:
      'Extrajimos los datos públicos indexados. Para importar el 100% de tus puestos, habilidades y certificados, abre tu LinkedIn → "Más" → "Guardar en PDF" y adjúntalo aquí.',
    privateTipCta: 'Adjuntar PDF de LinkedIn Ahora',
    completenessLabel: 'Cobertura del Perfil',
    photoFoundBadge: 'Foto importada',
    highlightsLabel: 'Logros',
    certsLabel: 'Certificados y Proyectos',
    langsLabel: 'Idiomas',
    chooseStyleLabel: 'Elige el diseño elegante de tu currículum:',
    accentColorLabel: 'Color de acento:',
    showPhotoLabel: 'Incluir foto',
    applyAndViewBtn: 'Aplicar Todo y Ver Currículum Elegante',
    sourcesLabel: 'Fuentes públicas verificadas:',
    helperPdfTip: 'Consejo Pro: Si tu perfil es privado, abre LinkedIn → "Más" → "Guardar en PDF" y súbelo con el botón "PDF de LinkedIn".',
    styleOptions: [
      { id: 'executive_harvard', label: 'Harvard Ejecutivo' },
      { id: 'editorial_monochrome', label: 'Editorial Monocromático (Iconos)' },
      { id: 'editorial_gold', label: 'Oro Editorial (Iconos + KPIs)' },
      { id: 'tech_modern', label: 'Tech Moderno' },
      { id: 'creative_split', label: 'Creativo Split' },
      { id: 'un_classic', label: 'Corporativo' },
      { id: 'european_europass', label: 'Europass' },
      { id: 'ats_compact', label: 'ATS Puro' }
    ]
  },
  fr: {
    subtitle:
      'Collez l’URL de votre profil (ou importez votre PDF LinkedIn) pour récupérer 100 % de vos postes, réalisations, compétences, formations, certifications, projets et langues.',
    extractAllBtn: 'Tout Importer de LinkedIn',
    uploadPdfBtn: 'PDF LinkedIn',
    uploadPdfTitle: 'Sur LinkedIn, cliquez sur « Plus → Enregistrer au format PDF » et importez-le ici',
    privateTipTitle: 'LinkedIn a masqué des sections privées sur l’URL publique',
    privateTipBody:
      'Nous avons récupéré les données publiques indexées. Pour importer 100 % de vos expériences et certificats, ouvrez LinkedIn → « Plus » → « Enregistrer au format PDF » et importez-le ici.',
    privateTipCta: 'Importer le PDF LinkedIn',
    completenessLabel: 'Couverture du Profil',
    photoFoundBadge: 'Photo importée',
    highlightsLabel: 'Réalisations',
    certsLabel: 'Certificats & Projets',
    langsLabel: 'Langues',
    chooseStyleLabel: 'Choisissez le design de votre CV :',
    accentColorLabel: 'Couleur d’accent :',
    showPhotoLabel: 'Inclure la photo',
    applyAndViewBtn: 'Appliquer Tout et Ouvrir le Beau CV',
    sourcesLabel: 'Sources publiques vérifiées :',
    helperPdfTip: 'Astuce Pro : Si votre profil est privé, ouvrez LinkedIn → « Plus » → « Enregistrer au format PDF » puis cliquez sur « PDF LinkedIn ».',
    styleOptions: [
      { id: 'executive_harvard', label: 'Harvard Exécutif' },
      { id: 'editorial_monochrome', label: 'Éditorial Monochrome (Icônes)' },
      { id: 'editorial_gold', label: 'Or Éditorial (Icônes + KPIs)' },
      { id: 'tech_modern', label: 'Tech Moderne' },
      { id: 'creative_split', label: 'Créatif Split' },
      { id: 'un_classic', label: 'Corporate' },
      { id: 'european_europass', label: 'Europass' },
      { id: 'ats_compact', label: 'ATS Pur' }
    ]
  },
  de: {
    subtitle:
      'Fügen Sie Ihre Profil-URL ein (oder laden Sie Ihr LinkedIn-PDF hoch), um 100 % Ihrer Positionen, Erfolge, Skills, Abschlüsse, Zertifikate, Projekte und Sprachen in einen starken Lebenslauf zu übernehmen.',
    extractAllBtn: 'Alles von LinkedIn Laden',
    uploadPdfBtn: 'LinkedIn-PDF',
    uploadPdfTitle: 'Auf LinkedIn „Mehr → Als PDF speichern“ wählen und hier hochladen für 100 % Import',
    privateTipTitle: 'LinkedIn hat private Bereiche über die öffentliche URL verborgen',
    privateTipBody:
      'Öffentlich indexierte Daten wurden extrahiert. Für 100 % aller Positionen und Zertifikate öffnen Sie LinkedIn → „Mehr“ → „Als PDF speichern“ und laden es hier hoch.',
    privateTipCta: 'LinkedIn-PDF jetzt hochladen',
    completenessLabel: 'Profilabdeckung',
    photoFoundBadge: 'Foto importiert',
    highlightsLabel: 'Erfolge',
    certsLabel: 'Zertifikate & Projekte',
    langsLabel: 'Sprachen',
    chooseStyleLabel: 'Wählen Sie Ihr Lebenslauf-Design:',
    accentColorLabel: 'Akzentfarbe:',
    showPhotoLabel: 'Foto einfügen',
    applyAndViewBtn: 'Alles Übernehmen & Schönes Lebenslauf Öffnen',
    sourcesLabel: 'Verifizierte öffentliche Quellen:',
    helperPdfTip: 'Pro-Tipp: Bei privaten Profilen auf LinkedIn „Mehr → Als PDF speichern“ klicken und oben als „LinkedIn-PDF“ hochladen.',
    styleOptions: [
      { id: 'executive_harvard', label: 'Harvard Executive' },
      { id: 'editorial_monochrome', label: 'Editorial Monochrom (Icons)' },
      { id: 'editorial_gold', label: 'Editorial Gold (Icons + KPIs)' },
      { id: 'tech_modern', label: 'Tech Modern' },
      { id: 'creative_split', label: 'Kreativ Split' },
      { id: 'un_classic', label: 'Corporate' },
      { id: 'european_europass', label: 'Europass' },
      { id: 'ats_compact', label: 'ATS Pur' }
    ]
  },
  it: {
    subtitle:
      'Incolla l’URL del tuo profilo (o allega il PDF di LinkedIn) per importare il 100% di ruoli, risultati, competenze, formazione, certificazioni, progetti e lingue in un curriculum curato.',
    extractAllBtn: 'Importa Tutto da LinkedIn',
    uploadPdfBtn: 'PDF LinkedIn',
    uploadPdfTitle: 'Su LinkedIn clicca "Altro → Salva come PDF" e caricalo qui per importare tutto al 100%',
    privateTipTitle: 'LinkedIn ha nascosto alcune sezioni private dall’URL pubblico',
    privateTipBody:
      'Abbiamo estratto i dati pubblici indicizzati. Per importare il 100% di ruoli e certificazioni, apri LinkedIn → "Altro" → "Salva come PDF" e caricalo qui.',
    privateTipCta: 'Carica PDF LinkedIn Ora',
    completenessLabel: 'Copertura Profilo',
    photoFoundBadge: 'Foto importata',
    highlightsLabel: 'Risultati',
    certsLabel: 'Certificati & Progetti',
    langsLabel: 'Lingue',
    chooseStyleLabel: 'Scegli il layout elegante del tuo curriculum:',
    accentColorLabel: 'Colore accento:',
    showPhotoLabel: 'Includi foto',
    applyAndViewBtn: 'Applica Tutto e Apri Curriculum Curato',
    sourcesLabel: 'Fonti pubbliche verificate:',
    helperPdfTip: 'Consiglio Pro: Se il profilo è privato, apri LinkedIn → "Altro" → "Salva come PDF" e usa il pulsante "PDF LinkedIn" qui sopra.',
    styleOptions: [
      { id: 'executive_harvard', label: 'Harvard Esecutivo' },
      { id: 'editorial_monochrome', label: 'Editoriale Monocromatico (Icone)' },
      { id: 'editorial_gold', label: 'Oro Editoriale (Icone + KPI)' },
      { id: 'tech_modern', label: 'Tech Moderno' },
      { id: 'creative_split', label: 'Creativo Split' },
      { id: 'un_classic', label: 'Corporate' },
      { id: 'european_europass', label: 'Europass' },
      { id: 'ats_compact', label: 'ATS Puro' }
    ]
  },
  zh: {
    subtitle:
      '粘贴您的领英主页链接（或上传领英 PDF 文件），一键将 100% 职位经历、量化成就、技能、学历、证书、项目与语言能力导入精致简历。',
    extractAllBtn: '导入领英完整档案',
    uploadPdfBtn: '上传领英 PDF',
    uploadPdfTitle: '在领英主页点击“更多 → 存为 PDF”并上传此处，即使私密区块也能完整提取',
    privateTipTitle: '公开链接隐藏了部分私密资料区块',
    privateTipBody:
      '我们已提取所有公开索引内容。如需获取 100% 的过往岗位要点、技能和证书，请在领英点击“更多 → 存为 PDF”并在此上传。',
    privateTipCta: '立即上传领英 PDF',
    completenessLabel: '资料提取完整度',
    photoFoundBadge: '已提取头像',
    highlightsLabel: '量化成就',
    certsLabel: '证书与项目',
    langsLabel: '语言能力',
    chooseStyleLabel: '选择您的简历排版风格：',
    accentColorLabel: '主色调：',
    showPhotoLabel: '在简历中显示照片',
    applyAndViewBtn: '一键应用全部资料并查看简历',
    sourcesLabel: '已核验公开来源：',
    helperPdfTip: '提示：如果您的领英部分内容仅自己可见，请打开主页 →“更多”→“存为 PDF”后点击上方“上传领英 PDF”。',
    styleOptions: [
      { id: 'executive_harvard', label: '哈佛高管经典' },
      { id: 'editorial_monochrome', label: '现代单色（图标版）' },
      { id: 'editorial_gold', label: '黑金旗舰（图标 + KPI）' },
      { id: 'tech_modern', label: '科技研发风' },
      { id: 'creative_split', label: '双栏高效风' },
      { id: 'un_classic', label: '联合国/国际组织风' },
      { id: 'european_europass', label: '欧洲标准（含照片）' },
      { id: 'ats_compact', label: '极简 ATS（无照片）' }
    ]
  }
};

const LINKEDIN_ACCENT_PALETTE = [
  { hex: '#0f172a', label: 'Obsidian' },
  { hex: '#1e3a8a', label: 'Navy' },
  { hex: '#0f766e', label: 'Emerald' },
  { hex: '#4338ca', label: 'Indigo' },
  { hex: '#7c2d12', label: 'Burgundy' }
];

const IMPORT_INTRO_COPY: Record<
  SiteLanguageCode,
  {
    headerTitle: string;
    headerSubtitle: string;
    preferManualLabel: string;
    openEditorLink: string;
    optionsBtn: string;
    step1Badge: string;
    dropzoneTitle: string;
    dropzoneHint: string;
    dropzoneFormats: string;
    step2Badge: string;
    step3Badge: string;
  }
> = {
  pt: {
    headerTitle: 'Envie o CV antigo ou passe as suas informações para a IA',
    headerSubtitle: 'Carregue o seu PDF/Word antigo ou uma foto do CV, importe do LinkedIn ou simplesmente escreva/cole os seus dados soltos — a IA estrutura tudo e adapta à vaga pretendida.',
    preferManualLabel: 'Prefere preencher manualmente?',
    openEditorLink: 'Abrir editor manual',
    optionsBtn: 'Opções',
    step1Badge: '1. Enviar ficheiro ou foto do CV',
    dropzoneTitle: 'Carregar currículo existente ou foto',
    dropzoneHint: 'Toque aqui para escolher PDF, Word (.docx), TXT ou fotos do CV (JPG, PNG, WEBP, HEIC — pode selecionar várias páginas).',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. Ou importar do LinkedIn',
    step3Badge: '3. Ou passar informações soltas para a IA'
  },
  en: {
    headerTitle: 'Upload an old resume or share your info with AI',
    headerSubtitle: 'Upload an existing PDF/Word resume or photo, pull your LinkedIn profile, or simply type/paste plain notes — AI structures everything and tailors it to your target job.',
    preferManualLabel: 'Prefer manual entry?',
    openEditorLink: 'Open blank editor',
    optionsBtn: 'Options',
    step1Badge: '1. Upload file or resume photo',
    dropzoneTitle: 'Upload existing resume or photo',
    dropzoneHint: 'Tap here to select PDF, Word (.docx), TXT, or CV photos (JPG, PNG, WEBP, HEIC — multiple pages allowed).',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. Or pull from LinkedIn',
    step3Badge: '3. Or share plain info with AI'
  },
  es: {
    headerTitle: 'Sube tu CV anterior o pasa tus datos a la IA',
    headerSubtitle: 'Sube un currículum anterior (PDF, Word o foto), importa tu LinkedIn o simplemente escribe/pega tus datos — la IA lo estructura y lo adapta a tu vacante.',
    preferManualLabel: '¿Prefieres empezar de cero?',
    openEditorLink: 'Abrir editor manual',
    optionsBtn: 'Opciones',
    step1Badge: '1. Subir archivo o foto del CV',
    dropzoneTitle: 'Subir currículum existente o foto',
    dropzoneHint: 'Toca aquí para elegir PDF, Word (.docx), TXT o fotos del CV (JPG, PNG, WEBP, HEIC — varias páginas permitidas).',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. O importar de LinkedIn',
    step3Badge: '3. O pasar tus datos a la IA'
  },
  fr: {
    headerTitle: 'Importez votre ancien CV ou donnez vos infos à l’IA',
    headerSubtitle: 'Importez un ancien CV (PDF, Word ou photo), votre profil LinkedIn ou écrivez/collez vos informations en texte libre — l’IA structure tout et l’adapte au poste.',
    preferManualLabel: 'Commencer de zéro ?',
    openEditorLink: 'Ouvrir l’éditeur',
    optionsBtn: 'Options',
    step1Badge: '1. Importer un fichier ou une photo',
    dropzoneTitle: 'Charger un CV existant ou photo',
    dropzoneHint: 'Appuyez ici pour choisir PDF, Word (.docx), TXT ou photos du CV (JPG, PNG, WEBP, HEIC — plusieurs pages).',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. Ou importer LinkedIn',
    step3Badge: '3. Ou saisir vos infos pour l’IA'
  },
  de: {
    headerTitle: 'Alten Lebenslauf hochladen oder Infos an die KI geben',
    headerSubtitle: 'Laden Sie eine Datei oder ein Foto hoch (PDF, Word, JPG, PNG), importieren Sie Ihr LinkedIn-Profil oder geben Sie Ihre Eckdaten frei ein — die KI strukturiert alles passend zur Wunschstelle.',
    preferManualLabel: 'Lieber neu starten?',
    openEditorLink: 'Leeren Editor öffnen',
    optionsBtn: 'Optionen',
    step1Badge: '1. Datei oder Foto hochladen',
    dropzoneTitle: 'Vorhandenen Lebenslauf oder Foto wählen',
    dropzoneHint: 'Tippen, um PDF, Word (.docx), TXT oder Fotos (JPG, PNG, WEBP, HEIC — auch mehrere Seiten) auszuwählen.',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. Oder von LinkedIn laden',
    step3Badge: '3. Oder Infos für die KI eingeben'
  },
  it: {
    headerTitle: 'Carica il vecchio CV o passa i tuoi dati all’IA',
    headerSubtitle: 'Carica un vecchio curriculum (PDF, Word o foto), importa da LinkedIn o scrivi/incolla i tuoi dati in testo libero — l’IA struttura tutto e lo adatta all’offerta.',
    preferManualLabel: 'Preferisci iniziare da zero?',
    openEditorLink: 'Apri editor vuoto',
    optionsBtn: 'Opzioni',
    step1Badge: '1. Carica file o foto del CV',
    dropzoneTitle: 'Carica curriculum esistente o foto',
    dropzoneHint: 'Tocca qui per scegliere PDF, Word (.docx), TXT o foto del CV (JPG, PNG, WEBP, HEIC — anche più pagine).',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. Oppure importa da LinkedIn',
    step3Badge: '3. Oppure passa i dati all’IA'
  },
  zh: {
    headerTitle: '上传旧简历，或把经历发给 AI 智能整理',
    headerSubtitle: '上传现有的 PDF/Word 简历或照片、从领英导入，或直接自由输入/粘贴您的背景要点 — AI 自动排版并针对目标岗位优化。',
    preferManualLabel: '想手动填写每一项？',
    openEditorLink: '打开手动编辑器',
    optionsBtn: '导入方式',
    step1Badge: '1. 上传简历文件或照片',
    dropzoneTitle: '上传现有简历或照片',
    dropzoneHint: '点击此处选择 PDF、Word (.docx)、TXT 或简历照片（JPG、PNG、WEBP、HEIC — 支持多页选择）。',
    dropzoneFormats: 'PDF · DOCX · JPG · PNG',
    step2Badge: '2. 或从领英导入档案',
    step3Badge: '3. 或直接给 AI 提供零散资料'
  }
};

interface RawInputGeneratorProps {
  onCVGenerated: (generatedCV: CVData, meta?: { source?: 'ai' | 'client' }) => void;
  currentJobDescription: string;
  onUpdateJobDescription: (desc: string) => void;
  onOpenPreview: () => void;
  guideMode?: StudioCreationMode;
  onGoToSoloEditor?: () => void;
}

export const RawInputGenerator: React.FC<RawInputGeneratorProps> = ({
  onCVGenerated,
  currentJobDescription,
  onUpdateJobDescription,
  onOpenPreview,
  guideMode = 'guided',
  onGoToSoloEditor
}) => {
  const { siteLanguage } = useLanguage();
  const ui = (TOOLS_UI_TRANSLATIONS[siteLanguage] || TOOLS_UI_TRANSLATIONS.en).rawGenerator;
  const introUi = IMPORT_INTRO_COPY[siteLanguage] || IMPORT_INTRO_COPY.en;
  void guideMode;

  const [generationMode, setGenerationMode] = useState<'standard' | 'tailored'>(() => {
    try {
      const pendingJob = sessionStorage.getItem('resumespec_pending_raw_job_v1');
      if (pendingJob && pendingJob.trim().length > 10) {
        return 'tailored';
      }
      const savedJob = localStorage.getItem('curriculo_job_draft_v1');
      if (savedJob && savedJob.trim().length > 20 && !SAMPLE_JOB_OFFERS.some((j) => j.description === savedJob)) {
        return 'tailored';
      }
    } catch {
      // ignore storage errors
    }
    return 'standard';
  });
  const [candidateRawText, setCandidateRawText] = useState<string>(() => {
    try {
      return sessionStorage.getItem('resumespec_pending_raw_notes_v1') || '';
    } catch {
      return '';
    }
  });
  const [jobDescription, setJobDescription] = useState<string>(() => {
    if (currentJobDescription) return currentJobDescription;
    try {
      return sessionStorage.getItem('resumespec_pending_raw_job_v1') || '';
    } catch {
      return '';
    }
  });
  const [linkedInUrl, setLinkedInUrl] = useState<string>('');
  const [showLinkedInHelper, setShowLinkedInHelper] = useState<boolean>(false);
  const [showImportOptions, setShowImportOptions] = useState<boolean>(false);
  const [isLinkedInExtracting, setIsLinkedInExtracting] = useState<boolean>(false);
  const lkUi = LINKEDIN_DEEP_COPY[siteLanguage] || LINKEDIN_DEEP_COPY.en;
  const [linkedInJobState, setLinkedInJobState] = useState<{
    jobId: string;
    step: number;
    stepLabel: string;
    percent: number;
    extractedCV: CVData | null;
    extractionReport?: LinkedInExtractionReport;
    logs: string[];
  } | null>(null);
  const [lkSelectedStyle, setLkSelectedStyle] = useState<TemplateStyle>('executive_harvard');
  const [lkSelectedAccent, setLkSelectedAccent] = useState<string>('#0f172a');
  const [lkIncludePhoto, setLkIncludePhoto] = useState<boolean>(false);
  const [targetStandard, setTargetStandard] = useState<
    'onu' | 'tech' | 'harvard' | 'ats' | 'europass'
  >('onu');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [platformSettings, setPlatformSettings] = useState(() => getStoredPlatformSettingsSync());

  useEffect(() => {
    const syncHandler = () => setPlatformSettings(getStoredPlatformSettingsSync());
    window.addEventListener('admin-config-updated', syncHandler);
    return () => window.removeEventListener('admin-config-updated', syncHandler);
  }, []);

  const candidateFileInputRef = useRef<HTMLInputElement>(null);
  const linkedInPdfInputRef = useRef<HTMLInputElement>(null);
  const jobFileInputRef = useRef<HTMLInputElement>(null);
  const [isExtractingCandidateFile, setIsExtractingCandidateFile] = useState<boolean>(false);
  const [isExtractingJobFile, setIsExtractingJobFile] = useState<boolean>(false);

  // Load Executive Preset Profile
  const handleLoadExecutiveProfile = () => {
    const presetText = `${AGOSTINHO_CV.personalDetails.name}
${AGOSTINHO_CV.personalDetails.title}
${AGOSTINHO_CV.personalDetails.location} | ${AGOSTINHO_CV.personalDetails.phone} | ${AGOSTINHO_CV.personalDetails.email} | ${AGOSTINHO_CV.personalDetails.linkedin}
Website/Portfolio: ${AGOSTINHO_CV.personalDetails.website || 'https://beatrizfonseca.io'}

RESUMO PROFISSIONAL:
${AGOSTINHO_CV.summary}

EXPERIÊNCIAS PROFISSIONAIS:
1. ${AGOSTINHO_CV.experiences[0].company}
Cargo: ${AGOSTINHO_CV.experiences[0].role} (${AGOSTINHO_CV.experiences[0].period})
Principais entregas:
${AGOSTINHO_CV.experiences[0].highlights.map((h: string) => `- ${h}`).join('\n')}

2. ${AGOSTINHO_CV.experiences[1].company}
Cargo: ${AGOSTINHO_CV.experiences[1].role} (${AGOSTINHO_CV.experiences[1].period})
${AGOSTINHO_CV.experiences[1].highlights.map((h: string) => `- ${h}`).join('\n')}

FORMAÇÃO ACADÉMICA:
${AGOSTINHO_CV.educations.map((e: any) => `- ${e.degree}, ${e.institution} (${e.period})`).join('\n')}

COMPETÊNCIAS & FERRAMENTAS:
Estratégia Corporativa, M&A, Finanças Globais, Due Diligence, Governança, Power BI, IFRS, Gestão de Stakeholders.`;

    setCandidateRawText(presetText);
    setLinkedInUrl(AGOSTINHO_CV.personalDetails.linkedin || 'https://linkedin.com/in/beatriz-fonseca-exec');
    setTargetStandard('onu');
    setSuccessMessage(ui.msgExecLoaded);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  // Load Tech Lead Profile
  const handleLoadTechLeadProfile = () => {
    const presetText = `${TECH_LEAD_CV.personalDetails.name}
${TECH_LEAD_CV.personalDetails.title}
${TECH_LEAD_CV.personalDetails.location} | ${TECH_LEAD_CV.personalDetails.phone} | ${TECH_LEAD_CV.personalDetails.email} | ${TECH_LEAD_CV.personalDetails.linkedin}
Portfolio: ${TECH_LEAD_CV.personalDetails.website}

RESUMO PROFISSIONAL:
${TECH_LEAD_CV.summary}

EXPERIÊNCIAS PROFISSIONAIS:
1. ${TECH_LEAD_CV.experiences[0].company}
Cargo: ${TECH_LEAD_CV.experiences[0].role} (${TECH_LEAD_CV.experiences[0].period})
${TECH_LEAD_CV.experiences[0].highlights.map((h: string) => `- ${h}`).join('\n')}

2. ${TECH_LEAD_CV.experiences[1].company}
Cargo: ${TECH_LEAD_CV.experiences[1].role} (${TECH_LEAD_CV.experiences[1].period})
${TECH_LEAD_CV.experiences[1].highlights.map((h: string) => `- ${h}`).join('\n')}

FORMAÇÃO ACADÉMICA:
${TECH_LEAD_CV.educations.map((e: any) => `- ${e.degree}, ${e.institution} (${e.period})`).join('\n')}

COMPETÊNCIAS & STACK TÉCNICA:
Kubernetes, Docker, AWS (ECS, Lambda), Node.js, TypeScript, React, Python, PostgreSQL, Redis, CI/CD, DevSecOps, Microserviços.`;

    setCandidateRawText(presetText);
    setLinkedInUrl(TECH_LEAD_CV.personalDetails.linkedin || 'https://linkedin.com/in/manuelsilva-tech');
    setTargetStandard('tech');
    setSuccessMessage(ui.msgTechLoaded);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  // Load Finance Executive Profile
  const handleLoadFinanceProfile = () => {
    const presetText = `ISABEL AFONSO CARDOSO
Diretora Financeira & Controller de Risco | CFO Corporativo
Luanda, Angola | +244 923 888 999 | isabel.cardoso@financas.ao | linkedin.com/in/isabelcardoso-cfo

RESUMO PROFISSIONAL:
Executiva de finanças corporativas com 10+ anos de experiência na liderança de controladoria, auditoria externa, planeamento tributário e gestão de tesouraria de grande porte. Histórico comprovado de reestruturação de custos, negociação de linhas de crédito bancárias e reporte executivo segundo as normas IFRS/NIRF.

EXPERIÊNCIAS PROFISSIONAIS:
1. Grupo Empresarial Horizonte S.A.
Cargo: Diretora de Finanças & Contabilidade (2020 – Presente)
- Liderou equipa de 20 analistas financeiros e contabilistas gerindo orçamento anual superior a $45M USD.
- Implementou sistema ERP SAP S/4HANA Finance, reduzindo o tempo de fecho mensal de 15 para 4 dias úteis.
- Otimizou o capital de giro e tesouraria, reduzindo custos financeiros bancários em 28%.

2. Consultoria & Auditoria Big Four
Cargo: Gerente Sénior de Auditoria & Governação (2016 – 2020)
- Conduziu auditorias de demonstrações financeiras em bancos comerciais e multinacionais petrolíferas.
- Elaborou relatórios de conformidade tributária e prevenção contra branqueamento de capitais.

FORMAÇÃO ACADÉMICA:
- Mestrado Executivo em Finanças Corporativas (2018)
- Licenciatura em Economia e Gestão de Empresas (2012)

COMPETÊNCIAS CHAVE:
IFRS, Controladoria, Modelagem Financeira, SAP ERP, Auditoria, Governação Corporativa, Análise de Risco.`;

    setCandidateRawText(presetText);
    setLinkedInUrl('https://linkedin.com/in/isabelcardoso-cfo');
    setTargetStandard('harvard');
    setSuccessMessage(ui.msgFinLoaded);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  // Clear all fields to start completely fresh
  const handleClearAll = () => {
    setCandidateRawText('');
    setLinkedInUrl('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Helper to extract clean text from TXT, MD, JSON, PDF, DOCX, DOC, RTF, or image photos (JPG, PNG, WEBP, HEIC, etc.)
  const extractTextFromFile = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const plainTextExts = ['txt', 'md', 'json', 'csv'];

    if (plainTextExts.includes(ext)) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve((event.target?.result as string) || '');
        reader.onerror = () => reject(new Error('Falha ao ler ficheiro de texto.'));
        reader.readAsText(file, 'UTF-8');
      });
    }

    // Binary documents & photos (.pdf, .docx, .doc, .rtf, .jpg, .png, .webp, .heic...): send base64 to /api/extract-document
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => resolve((event.target?.result as string) || '');
      reader.onerror = () => reject(new Error('Falha ao carregar ficheiro.'));
      reader.readAsDataURL(file);
    });

    const response = await authorizedFetch('/api/extract-document', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        base64Data
      })
    });

    const data = await response.json();
    if (!response.ok || !data.text) {
      throw new Error(data.error || ui.msgErrExtract);
    }

    return data.text;
  };

  // File/photo upload reader for Candidate Text / Document (supports multi-page photos)
  const handleCandidateFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    e.target.value = '';
    if (files.length === 0) return;

    setIsExtractingCandidateFile(true);
    setErrorMessage(null);
    try {
      const extractedChunks: string[] = [];
      for (const file of files) {
        const text = (await extractTextFromFile(file)).trim();
        if (text) {
          extractedChunks.push(
            files.length > 1 ? `--- ${file.name} ---\n${text}` : text
          );
        }
      }
      if (extractedChunks.length > 0) {
        const combined = extractedChunks.join('\n\n');
        const label = files.length === 1 ? files[0].name : `${files.length} ficheiros/fotos`;
        setCandidateRawText((prev) =>
          prev ? `${prev}\n\n--- IMPORTED (${label}) ---\n${combined}` : combined
        );
        setSuccessMessage(`${ui.msgDocImportedPrefix} "${label}" ${ui.msgDocImportedSuffix}`);
        setTimeout(() => setSuccessMessage(null), 3500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || ui.msgErrExtract);
    } finally {
      setIsExtractingCandidateFile(false);
    }
  };

  // File/photo upload reader for Job Description / TdR / ToR Document
  const handleJobFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    e.target.value = '';
    if (files.length === 0) return;

    setIsExtractingJobFile(true);
    setErrorMessage(null);
    try {
      const chunks: string[] = [];
      for (const file of files) {
        const text = (await extractTextFromFile(file)).trim();
        if (text) chunks.push(text);
      }
      if (chunks.length > 0) {
        const combined = chunks.join('\n\n');
        const label = files.length === 1 ? files[0].name : `${files.length} ficheiros/fotos`;
        setJobDescription(combined);
        onUpdateJobDescription(combined);
        setSuccessMessage(`${ui.msgJobDocImportedPrefix} "${label}" ${ui.msgJobDocImportedSuffix}`);
        setTimeout(() => setSuccessMessage(null), 3500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || ui.msgErrExtract);
    } finally {
      setIsExtractingJobFile(false);
    }
  };

  // Public LinkedIn Full Profile Deep Extraction Job (URL + Public HTML/JSON-LD + Web Grounding + Optional PDF/Text)
  const handleExtractLinkedInBackgroundJob = async (overrideRawText?: string) => {
    const effectiveRawText = typeof overrideRawText === 'string' ? overrideRawText : candidateRawText;
    if (!linkedInUrl.trim() && !effectiveRawText.trim()) {
      setErrorMessage(ui.msgErrLinkedInUrl);
      return;
    }

    setIsLinkedInExtracting(true);
    setErrorMessage(null);

    const initialJobId = `job_lk_${Math.random().toString(36).substring(2, 8)}`;
    setLinkedInJobState({
      jobId: initialJobId,
      step: 1,
      stepLabel: ui.step1Label,
      percent: 25,
      extractedCV: null,
      logs: [ui.logStart]
    });

    const stepTimer1 = setTimeout(() => {
      setLinkedInJobState((prev) =>
        prev && prev.percent < 60
          ? {
              ...prev,
              step: 2,
              stepLabel: ui.step2Label,
              percent: 58,
              logs: [...prev.logs, ui.logStep2]
            }
          : prev
      );
    }, 650);

    const stepTimer2 = setTimeout(() => {
      setLinkedInJobState((prev) =>
        prev && prev.percent < 85
          ? {
              ...prev,
              step: 3,
              stepLabel: ui.generatingStandard,
              percent: 82,
              logs: prev.logs
            }
          : prev
      );
    }, 2200);

    try {
      const res = await authorizedFetch('/api/extract-linkedin', {
        method: 'POST',
        body: JSON.stringify({
          url: linkedInUrl.trim(),
          rawText: effectiveRawText,
          targetStandard,
          language: siteLanguage
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 429 || res.ok) {
        window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
      }
      if (!res.ok && !data.extractedCV) {
        throw new Error(data.error || ui.msgErrExtract);
      }

      const extractedCV: CVData = data.extractedCV;
      setLkSelectedStyle(extractedCV.templateStyle || 'executive_harvard');
      setLkSelectedAccent(extractedCV.accentColor || '#0f172a');
      setLkIncludePhoto(Boolean(extractedCV.personalDetails?.photoUrl && extractedCV.personalDetails?.showPhoto));

      setLinkedInJobState({
        jobId: data.jobId || initialJobId,
        step: 4,
        stepLabel: ui.step4Label,
        percent: 100,
        extractedCV,
        extractionReport: data.extractionReport,
        logs: data.logs || [ui.logDone1, ui.logDone2, ui.logDone3]
      });

      setSuccessMessage(ui.msgLinkedInSuccess);
    } catch (err: any) {
      console.error('Erro na extração do LinkedIn:', err);
      setErrorMessage(err.message || ui.msgErrExtract);
      setLinkedInJobState(null);
    } finally {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setIsLinkedInExtracting(false);
    }
  };

  // One-click LinkedIn PDF ("More -> Save to PDF") uploader & immediate full extractor
  const handleLinkedInPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLinkedInExtracting(true);
    setErrorMessage(null);
    try {
      const text = await extractTextFromFile(file);
      if (text) {
        setCandidateRawText(text);
        await handleExtractLinkedInBackgroundJob(text);
      }
    } catch (err: any) {
      setErrorMessage(err.message || ui.msgErrExtract);
      setIsLinkedInExtracting(false);
    } finally {
      e.target.value = '';
    }
  };

  // Apply styled LinkedIn CV directly and jump to beautiful A4 preview
  const handleApplyLinkedInCV = (openPreviewImmediately = true) => {
    if (!linkedInJobState?.extractedCV) return;
    const base = linkedInJobState.extractedCV;
    const finalCV: CVData = {
      ...base,
      templateStyle: lkSelectedStyle,
      accentColor: lkSelectedAccent,
      fontFamily: lkSelectedStyle === 'executive_harvard' || lkSelectedStyle === 'un_classic' ? 'garamond' : 'jakarta',
      personalDetails: {
        ...base.personalDetails,
        photoUrl: base.personalDetails.photoUrl || undefined,
        showPhoto: Boolean(
          base.personalDetails.photoUrl &&
            (lkIncludePhoto || lkSelectedStyle === 'european_europass')
        )
      }
    };
    onCVGenerated(finalCV, { source: 'ai' });
    setSuccessMessage(ui.msgLinkedInApplied);
    if (openPreviewImmediately) {
      setTimeout(() => onOpenPreview(), 250);
    }
  };

  // Section-aware heuristic parser fallback preserving all real CV sections (zero omission)
  const parseRawTextToCV = (
    rawText: string,
    jobDesc: string,
    mode: 'standard' | 'tailored'
  ): CVData => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('--- DOCUMENTO IMPORTADO') && !l.startsWith('--- IMPORTED'));
    const firstLine = lines[0] || '';
    const secondLine = lines[1] || '';

    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = emailMatch ? emailMatch[0] : '';

    const phoneMatch = rawText.match(/(\+?\d[\d\s()-]{7,}\d)/);
    const phone = phoneMatch ? phoneMatch[0].trim() : '';

    const lMatch = rawText.match(/(https?:\/\/[^\s]*linkedin\.com\/[^\s]+|linkedin\.com\/in\/[^\s]+)/i);
    const linkedin = lMatch ? lMatch[0] : linkedInUrl || '';

    const siteMatch = rawText.match(/https?:\/\/(?![^\s]*linkedin\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s]*/i);
    const website = siteMatch ? siteMatch[0] : undefined;

    const sectionBuckets: Record<
      'summary' | 'experience' | 'education' | 'skills' | 'trainings' | 'languages' | 'references',
      string[]
    > = {
      summary: [],
      experience: [],
      education: [],
      skills: [],
      trainings: [],
      languages: [],
      references: []
    };

    const detectSection = (line: string): keyof typeof sectionBuckets | null => {
      const clean = line.replace(/[:\-–—_]+$/g, '').trim().toLowerCase();
      if (clean.length > 52) return null;
      if (/^(resumo|sobre|about|summary|profile|perfil|objetivo|objectivo|apresenta[cç][aã]o)/.test(clean)) return 'summary';
      if (/^(experi[eê]ncias?|experience|hist[oó]rico profissional|work history|carreira|empregos)/.test(clean)) return 'experience';
      if (/^(forma[cç][aã]o|educa[cç][aã]o|education|academic|estudos|habilita[cç][oõ]es)/.test(clean)) return 'education';
      if (/^(compet[eê]ncias?|skills?|habilidades|tecnologias|ferramentas|stack|conhecimentos)/.test(clean)) return 'skills';
      if (/^(certifica[cç][oõ]es?|certifications?|licenses?|licen[cç]as|cursos|forma[cç][aã]o complementar|trainings?|projetos|projects?|pr[eê]mios|awards?|publica[cç][oõ]es|voluntariado|volunteer|outros|informa[cç][oõ]es adicionais)/.test(clean)) return 'trainings';
      if (/^(idiomas?|l[ií]nguas?|languages?)/.test(clean)) return 'languages';
      if (/^(refer[eê]ncias?|references?|recomenda[cç][oõ]es|recommendations?)/.test(clean)) return 'references';
      return null;
    };

    let currentSection: keyof typeof sectionBuckets = 'summary';
    for (let i = 2; i < lines.length; i += 1) {
      const line = lines[i];
      const heading = detectSection(line);
      if (heading) {
        currentSection = heading;
        continue;
      }
      sectionBuckets[currentSection].push(line);
    }

    const cleanBullet = (l: string) => l.replace(/^[-•*▪●–]\s*/, '').trim();

    const expLines = sectionBuckets.experience.map(cleanBullet).filter(Boolean);
    const fallbackBodyLines = lines
      .slice(2)
      .filter((l) => !detectSection(l))
      .map(cleanBullet)
      .filter((l) => l.length > 8);

    const parsedEducations = sectionBuckets.education
      .map(cleanBullet)
      .filter(Boolean)
      .map((item, idx) => ({
        id: `edu-${idx + 1}`,
        degree: item,
        institution: '',
        period: ''
      }));

    const parsedTrainings = sectionBuckets.trainings
      .map(cleanBullet)
      .filter(Boolean);

    const parsedLanguages = sectionBuckets.languages
      .map(cleanBullet)
      .filter(Boolean)
      .map((item) => {
        const parts = item.split(/\s*[:\-–—|/(]\s*/);
        return {
          language: (parts[0] || item).trim(),
          level: (parts[1] || '').replace(/\)$/, '').trim()
        };
      })
      .filter((lg) => lg.language.length > 0);

    const parsedReferences = sectionBuckets.references
      .map(cleanBullet)
      .filter(Boolean)
      .map((item, idx) => ({
        id: `ref-${idx + 1}`,
        name: item,
        institutionAndPosition: '',
        contact: ''
      }));

    const skillItems = sectionBuckets.skills.map(cleanBullet).filter(Boolean);

    const resolvedTemplateStyle =
      targetStandard === 'harvard'
        ? 'executive_harvard'
        : targetStandard === 'tech'
        ? 'tech_modern'
        : targetStandard === 'ats'
        ? 'ats_compact'
        : targetStandard === 'europass'
        ? 'european_europass'
        : 'un_classic';

    const summaryBase = sectionBuckets.summary.join(' ').trim();

    return {
      personalDetails: {
        name: firstLine.replace(/[:|].*$/, '').toUpperCase().slice(0, 80),
        title: secondLine.slice(0, 120),
        location: '',
        phone,
        email,
        linkedin,
        website,
        photoUrl: undefined,
        showPhoto: false
      },
      summary:
        summaryBase ||
        (mode === 'tailored' && jobDesc.trim()
          ? `Profissional com experiência em ${secondLine}, adaptado aos requisitos de ${jobDesc.slice(0, 120).replace(/\n/g, ' ')}.`
          : ''),
      competencies: skillItems.length > 0
        ? [
            {
              id: 'comp-1',
              category: 'Competências & Ferramentas',
              description: skillItems.join(', ')
            }
          ]
        : [],
      experiences: (expLines.length > 0 ? expLines : fallbackBodyLines).length > 0
        ? [
            {
              id: 'exp-1',
              company: 'Experiência Extraída do Documento',
              role: secondLine.slice(0, 100),
              period: '',
              highlights: expLines.length > 0 ? expLines : fallbackBodyLines
            }
          ]
        : [],
      educations: parsedEducations,
      trainings: parsedTrainings,
      languages: parsedLanguages,
      references: parsedReferences,
      templateStyle: resolvedTemplateStyle
    };
  };

  // Generate CV (either Standard CV only OR Tailored to a specific job)
  const handleGenerateCV = async (overrideMode?: 'standard' | 'tailored') => {
    const activeMode = overrideMode || generationMode;
    if (overrideMode && overrideMode !== generationMode) {
      setGenerationMode(overrideMode);
    }

    if (!candidateRawText.trim() && !linkedInUrl.trim()) {
      setErrorMessage(ui.msgErrNoInput);
      return;
    }

    if (activeMode === 'tailored' && !jobDescription.trim()) {
      setErrorMessage(ui.msgErrNoJob);
      return;
    }

    if (platformSettings.enableAiFeaturesGlobally === false) {
      const fallbackCV = parseRawTextToCV(candidateRawText, jobDescription, activeMode);
      onCVGenerated(fallbackCV, { source: 'client' });
      setSuccessMessage(
        activeMode === 'standard'
          ? ui.msgAiPausedStandard
          : ui.msgAiPausedTailored
      );
      setTimeout(() => onOpenPreview(), 900);
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const adminPromptConfig = getStoredPromptSync('resumeSummary');

    try {
      const response = await authorizedFetch('/api/generate-from-raw', {
        method: 'POST',
        body: JSON.stringify({
          generationMode: activeMode,
          rawCandidateInfo: candidateRawText,
          jobDescription: activeMode === 'tailored' ? jobDescription : '',
          candidateLinkedIn: linkedInUrl,
          targetStandard:
            targetStandard === 'tech'
              ? 'Big Tech & Google XYZ Formula (Quantified Accomplishments)'
              : targetStandard === 'harvard'
              ? 'Harvard Business School Executive & Corporate Finance'
              : targetStandard === 'ats'
              ? 'Universal ATS Keyword Density (Zero-Rejection)'
              : targetStandard === 'europass'
              ? 'Formato Europeu (Europass) com Foto e CEFR'
              : 'Padrão Corporativo & Projetos Globais (Governança e Resultados Estratégicos)',
          adminPromptConfig
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        if (
          response.status === 401 ||
          response.status === 402 ||
          response.status === 403 ||
          response.status === 429 ||
          errData?.quotaExceeded ||
          errData?.dailyLimitReached ||
          errData?.authRequired ||
          errData?.planRequired
        ) {
          window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
          const gateErr: any = new Error(errData?.error || `Erro do servidor (${response.status})`);
          gateErr.isQuotaOrAuthBlocked = true;
          throw gateErr;
        }
        throw new Error(errData?.error || `Erro do servidor (${response.status})`);
      }

      const generatedData = await response.json();
      window.dispatchEvent(new CustomEvent('resumespec:ai-usage-updated'));
      trackFrontendTelemetry({ type: 'ai_called', feature: 'rawImport', tokens: 2100 });

      if (generatedData && generatedData.personalDetails) {
        const fullCV: CVData = {
          personalDetails: {
            name: generatedData.personalDetails.name || '',
            title: generatedData.personalDetails.title || '',
            location: generatedData.personalDetails.location || '',
            phone: generatedData.personalDetails.phone || '',
            email: generatedData.personalDetails.email || '',
            linkedin: generatedData.personalDetails.linkedin || linkedInUrl || '',
            website: generatedData.personalDetails.website || undefined,
            photoUrl: undefined,
            showPhoto: false
          },
          summary: typeof generatedData.summary === 'string' ? generatedData.summary : '',
          competencies: Array.isArray(generatedData.competencies)
            ? generatedData.competencies.map((c: any, idx: number) => ({
                id: c?.id || `comp-${idx + 1}`,
                category: String(c?.category || 'Competências'),
                description: String(c?.description || '')
              }))
            : [],
          experiences: Array.isArray(generatedData.experiences)
            ? generatedData.experiences.map((e: any, idx: number) => ({
                id: e?.id || `exp-${idx + 1}`,
                company: String(e?.company || ''),
                role: String(e?.role || ''),
                period: String(e?.period || ''),
                location: e?.location ? String(e.location) : undefined,
                donor: e?.donor ? String(e.donor) : undefined,
                highlights: Array.isArray(e?.highlights) ? e.highlights.map((h: any) => String(h)).filter(Boolean) : []
              }))
            : [],
          educations: Array.isArray(generatedData.educations)
            ? generatedData.educations.map((ed: any, idx: number) => ({
                id: ed?.id || `edu-${idx + 1}`,
                degree: String(ed?.degree || ''),
                institution: String(ed?.institution || ''),
                period: String(ed?.period || ''),
                gpaOrHonors: ed?.gpaOrHonors ? String(ed.gpaOrHonors) : undefined
              }))
            : [],
          trainings: Array.isArray(generatedData.trainings)
            ? generatedData.trainings.map((t: any) => String(t)).filter(Boolean)
            : [],
          languages: Array.isArray(generatedData.languages)
            ? generatedData.languages
                .map((lg: any) => ({
                  language: String(lg?.language || ''),
                  level: String(lg?.level || '')
                }))
                .filter((lg: { language: string }) => lg.language.length > 0)
            : [],
          references: Array.isArray(generatedData.references)
            ? generatedData.references.map((r: any, idx: number) => ({
                id: r?.id || `ref-${idx + 1}`,
                name: String(r?.name || ''),
                institutionAndPosition: String(r?.institutionAndPosition || ''),
                contact: String(r?.contact || '')
              }))
            : [],
          templateStyle:
            targetStandard === 'harvard'
              ? 'executive_harvard'
              : targetStandard === 'tech'
              ? 'tech_modern'
              : targetStandard === 'ats'
              ? 'ats_compact'
              : targetStandard === 'europass'
              ? 'european_europass'
              : 'un_classic'
        };

        onCVGenerated(fullCV, { source: 'ai' });
        setSuccessMessage(
          activeMode === 'standard'
            ? ui.msgSuccessStandard
            : ui.msgSuccessTailored
        );
        setTimeout(() => {
          onOpenPreview();
        }, 1200);
      } else {
        throw new Error('Formato retornado inválido.');
      }
    } catch (err: any) {
      if (err?.isQuotaOrAuthBlocked) {
        setErrorMessage(err.message);
        return;
      }
      console.warn('API indisponível ou em fallback, acionando gerador estruturado inteligente:', err);
      logGenerationError({
        timestamp: new Date().toISOString(),
        userEmail: 'raw-generator@client',
        operationType: 'gemini_ai_call',
        errorMessage: `[RawInputGenerator] ${err?.message || 'Fallback acionado'}`,
        modelUsed: adminPromptConfig?.preferredModel || 'gemini-4-hydrogen',
        resolved: false
      });
      // Smart client-side fallback parsing the actual candidate's input
      const fallbackCV = parseRawTextToCV(candidateRawText, jobDescription, activeMode);
      onCVGenerated(fallbackCV, { source: 'client' });
      setSuccessMessage(
        activeMode === 'standard'
          ? ui.msgFallbackStandard
          : ui.msgFallbackTailored
      );
      setTimeout(() => {
        onOpenPreview();
      }, 1000);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Clear Import Header + Collapsible Advanced Options */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {introUi.headerTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {introUi.headerSubtitle}
            </p>
            {onGoToSoloEditor && (
              <div className="pt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span>{introUi.preferManualLabel}</span>
                <button
                  type="button"
                  onClick={onGoToSoloEditor}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <span>{introUi.openEditorLink}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowImportOptions((prev) => !prev)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                showImportOptions
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
              aria-expanded={showImportOptions}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>{introUi.optionsBtn}</span>
              <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${showImportOptions ? 'rotate-180' : ''}`} />
            </button>

            {candidateRawText && (
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[38px] p-2 text-slate-400 hover:text-rose-600 bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                title={ui.clearTitle}
                aria-label={ui.clearBtn}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {showImportOptions && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 animate-in fade-in slide-in-from-top-1">
            {/* Mode & Presets Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setGenerationMode('standard');
                    setErrorMessage(null);
                  }}
                  title={ui.modeStandardDesc}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                    generationMode === 'standard'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {ui.modeStandardTitle}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGenerationMode('tailored');
                    setErrorMessage(null);
                  }}
                  title={ui.modeTailoredDesc}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                    generationMode === 'tailored'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {ui.modeTailoredTitle}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 font-medium">{ui.presetsLabel}:</span>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadExecutiveProfile();
                    setShowImportOptions(false);
                  }}
                  className="px-2 py-1 bg-slate-50 dark:bg-slate-800 hover:bg-slate-900 hover:text-white border border-slate-200 dark:border-slate-700 rounded-md text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  title={ui.presetExecTitle}
                >
                  {ui.presetExec}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadTechLeadProfile();
                    setShowImportOptions(false);
                  }}
                  className="px-2 py-1 bg-slate-50 dark:bg-slate-800 hover:bg-slate-900 hover:text-white border border-slate-200 dark:border-slate-700 rounded-md text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  title={ui.presetTechTitle}
                >
                  {ui.presetTech}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadFinanceProfile();
                    setShowImportOptions(false);
                  }}
                  className="px-2 py-1 bg-slate-50 dark:bg-slate-800 hover:bg-slate-900 hover:text-white border border-slate-200 dark:border-slate-700 rounded-md text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  title={ui.presetFinTitle}
                >
                  {ui.presetFin}
                </button>
              </div>
            </div>

            {/* Target Standard Selector */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 font-medium">{ui.targetLabel}</span>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'onu', label: ui.stdOnu, title: ui.stdOnuTitle },
                    { id: 'tech', label: ui.stdTech, title: ui.stdTechTitle },
                    { id: 'harvard', label: ui.stdHarvard, title: ui.stdHarvardTitle },
                    { id: 'europass', label: ui.stdEuropass, title: ui.stdEuropassTitle },
                    { id: 'ats', label: ui.stdAts, title: ui.stdAtsTitle }
                  ] as const
                ).map((std) => (
                  <button
                    key={std.id}
                    type="button"
                    onClick={() => setTargetStandard(std.id)}
                    title={std.title}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors ${
                      targetStandard === std.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-950'
                    }`}
                  >
                    {std.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Layout: Full Width in Standard Mode, 2-Column Split in Tailored Mode */}
      <div className={`grid grid-cols-1 ${generationMode === 'tailored' ? 'xl:grid-cols-2' : ''} gap-5`}>
        {/* COLUMN 1: 1) Ficheiro PDF/Word -> 2) LinkedIn -> 3) Colar texto */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Step 1: Prominent PDF / Word Upload Dropzone */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                {introUi.step1Badge}
              </span>
              <input
                type="file"
                multiple
                ref={candidateFileInputRef}
                onChange={handleCandidateFileUpload}
                accept=".txt,.md,.json,.pdf,.docx,.doc,.rtf,.jpg,.jpeg,.png,.webp,.heic,.heif,.gif,.bmp,.tif,.tiff,image/jpeg,image/png,image/webp,image/heic,image/heif"
                className="hidden"
              />
              <button
                type="button"
                disabled={isExtractingCandidateFile}
                onClick={() => candidateFileInputRef.current?.click()}
                className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 bg-slate-50/70 transition-colors flex flex-col sm:flex-row items-center justify-between gap-3 text-left disabled:opacity-60 touch-manipulation"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                    {isExtractingCandidateFile ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {isExtractingCandidateFile ? ui.importingFileBtn : introUi.dropzoneTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {introUi.dropzoneHint}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-600 shrink-0">
                  {introUi.dropzoneFormats}
                </span>
              </button>
            </div>

            {/* Step 3: Candidate Raw Text Area */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {introUi.step3Badge}
              </label>
              <textarea
                rows={7}
                value={candidateRawText}
                onChange={(e) => setCandidateRawText(e.target.value)}
                placeholder={ui.rawPlaceholder}
                className="w-full text-xs p-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-800 leading-relaxed font-sans placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            <span>{candidateRawText.length} {ui.charsInsertedSuffix}</span>
            {generationMode === 'standard' && (
              <button
                type="button"
                onClick={() => setGenerationMode('tailored')}
                className="text-slate-600 hover:text-slate-900 font-semibold underline underline-offset-2"
              >
                {ui.switchToTailoredBtn}
              </button>
            )}
          </div>
        </div>

        {/* COLUMN 2: A Vaga Pretendida & TdR (Only shown in tailored mode) */}
        {generationMode === 'tailored' && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-slate-800" />
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    {ui.sec2Title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="file"
                    multiple
                    ref={jobFileInputRef}
                    onChange={handleJobFileUpload}
                    accept=".txt,.md,.pdf,.docx,.doc,.rtf,.jpg,.jpeg,.png,.webp,.heic,.heif,.gif,.bmp,.tif,.tiff,image/jpeg,image/png,image/webp,image/heic,image/heif"
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isExtractingJobFile}
                    onClick={() => jobFileInputRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md transition-colors"
                    title={ui.importTdrTitle}
                  >
                    {isExtractingJobFile ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Upload className="w-3 h-3" />
                    )}
                    <span>{isExtractingJobFile ? ui.importingTdrBtn : ui.importTdrBtn}</span>
                  </button>
                </div>
              </div>

              {/* Presets Row */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] text-slate-400">{ui.sampleJobsLabel}</span>
                {SAMPLE_JOB_OFFERS.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => {
                      setJobDescription(job.description);
                      onUpdateJobDescription(job.description);
                    }}
                    className={`px-2.5 py-1 text-[11px] rounded-md transition-colors border ${
                      jobDescription.includes(job.title.split(' - ')[0])
                        ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {ui.jobChipLabels[job.id as keyof typeof ui.jobChipLabels] || job.title}
                  </button>
                ))}
              </div>

              {/* Job Text Area */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {ui.jobTextareaLabel}
                </label>
                <textarea
                  rows={8}
                  value={jobDescription}
                  onChange={(e) => {
                    setJobDescription(e.target.value);
                    onUpdateJobDescription(e.target.value);
                  }}
                  placeholder={ui.jobTextareaPlaceholder}
                  className="w-full text-xs p-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-800 leading-relaxed font-sans placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              <span>{jobDescription.length} {ui.charsInJobSuffix}</span>
              <button
                type="button"
                onClick={() => setGenerationMode('standard')}
                className="text-slate-600 hover:text-slate-900 font-semibold underline underline-offset-2"
              >
                {ui.switchToStandardBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Trigger Action Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        {errorMessage && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg animate-in fade-in">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-600">
            {generationMode === 'standard'
              ? ui.bannerDescStandard
              : ui.bannerDescTailored}
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            {generationMode === 'tailored' && (
              <button
                type="button"
                onClick={() => handleGenerateCV('standard')}
                disabled={isGenerating}
                className="px-4 py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{ui.generateOnlyBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleGenerateCV(generationMode)}
              disabled={isGenerating}
              className="w-full sm:w-auto min-h-[44px] px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg whitespace-nowrap shrink-0 touch-manipulation"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  <span>
                    {generationMode === 'standard'
                      ? ui.generatingStandard
                      : ui.generatingTailored}
                  </span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 text-amber-300" />
                  <span>
                    {generationMode === 'standard'
                      ? ui.generateStandardCta
                      : ui.generateTailoredCta}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
