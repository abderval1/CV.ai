import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  limit
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import {
  PromptTemplateConfig,
  AiModelRoutingConfig,
  PlanCreditQuota,
  TemplateAdminItem,
  ProfessionSnippetExample,
  SystemLocaleTranslation,
  ImpersonationAuditLog,
  SystemAnnouncementBanner,
  TechnicalGenerationErrorLog,
  GdprDataRequest,
  AdminRolePermission,
  FinancialMetrics,
  EditablePlanConfig,
  PlatformSettingsConfig,
  FrontendTelemetryData,
  DeviceCategory,
  TrackedSessionSummary
} from '../types/adminModules';
import { CV_TEMPLATES } from '../data/templateCatalog';
import { SECTION_TITLES_BY_LANG } from '../utils/cvDocumentLabels';
import { getClientAuthToken } from '../utils/authHeaders';

// -------------------------------------------------------------
// 1. DEFAULT DATASETS FOR THE 6 MODULES
// -------------------------------------------------------------

export const DEFAULT_PROMPT_CONFIGS: PromptTemplateConfig[] = [
  {
    id: 'coverLetter',
    name: 'Carta de Apresentação Executiva',
    category: 'Candidatura',
    description: 'Redige carta de motivação personalizada para a vaga de acordo com a senioridade e métricas do candidato.',
    systemInstruction: 'Atue como Diretor Executivo de Recrutamento Internacional. Gere cartas em tom formal, direto, sem chavões vazios e estruturadas em introdução, impacto quantificável e conclusão de alto nível.',
    userPromptTemplate: 'Gere uma carta de apresentação para o cargo de {{jobTitle}} na empresa {{companyName}}, destacando as competências: {{skills}} e conquistas: {{highlights}}.',
    variables: ['jobTitle', 'companyName', 'skills', 'highlights'],
    temperature: 0.35,
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  },
  {
    id: 'experienceOptimizer',
    name: 'Otimizador de Conquistas (Fórmula Google XYZ)',
    category: 'Otimização',
    description: 'Transforma descrições passivas de cargos em balas executivas mensuráveis (Atingiu X medido por Y fazendo Z).',
    systemInstruction: 'Transforme qualquer tarefa ou responsabilidade em realizações com métricas, verbos de ação executivos e impacto em receita, custo ou eficiência.',
    userPromptTemplate: 'Otimize a seguinte realização profissional aplicando a fórmula Google XYZ: {{rawText}} para o cargo de {{role}}.',
    variables: ['rawText', 'role'],
    temperature: 0.25,
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  },
  {
    id: 'resumeSummary',
    name: 'Resumo Profissional de Alto Impacto',
    category: 'Otimização',
    description: 'Síntese executiva de 3 a 5 linhas com densidade semântica para indexação em robôs ATS.',
    systemInstruction: 'Gere um resumo profissional conciso, com anos de experiência, especialidade central e 2 conquistas quantificáveis.',
    userPromptTemplate: 'Escreva um resumo executivo para o perfil com as experiências {{experiences}} e foco na área de {{targetRole}}.',
    variables: ['experiences', 'targetRole'],
    temperature: 0.3,
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  },
  {
    id: 'atsScanner',
    name: 'Radar ATS & Extração de Palavras-Chave',
    category: 'Otimização',
    description: 'Audita descrição da vaga contra o currículo e identifica termos faltantes essenciais.',
    systemInstruction: 'Atue como motor semântico OCR para Workday e Taleo. Extraia competências requeridas, ferramentas técnicas e grau de correspondência.',
    userPromptTemplate: 'Analise o currículo {{cvContent}} contra a descrição da vaga {{jobDescription}} e retorne as palavras-chave críticas faltantes.',
    variables: ['cvContent', 'jobDescription'],
    temperature: 0.15,
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  },
  {
    id: 'interviewSim',
    name: 'Simulador de Entrevista STAR',
    category: 'Simulador',
    description: 'Gera 5 perguntas situacionais e técnicas com avaliação STAR e sugestão de melhoria.',
    systemInstruction: 'Simule entrevista de alto nível. Avalie Situação, Tarefa, Ação e Resultado de cada resposta.',
    userPromptTemplate: 'Gere perguntas de entrevista para o cargo de {{targetRole}} no setor de {{industry}}.',
    variables: ['targetRole', 'industry'],
    temperature: 0.4,
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-flash-latest',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  },
  {
    id: 'translateDoc',
    name: 'Tradução Integral de CV & Carta',
    category: 'Tradução',
    description: 'Traduz integralmente termos técnicos e cargos mantendo jargão corporativo nativo.',
    systemInstruction: 'Traduza o documento mantendo fidelidade absoluta à terminologia executiva do país de destino.',
    userPromptTemplate: 'Traduza o conteúdo {{content}} para o idioma {{targetLanguage}} preservando siglas técnicas e estrutura.',
    variables: ['content', 'targetLanguage'],
    temperature: 0.1,
    preferredModel: 'gemini-3.1-flash-lite',
    fallbackModel: 'gemini-4-hydrogen',
    updatedAt: new Date().toISOString(),
    updatedBy: 'gugurai923@gmail.com'
  }
];

export const DEFAULT_AI_ROUTING: AiModelRoutingConfig = {
  primaryModel: 'gemini-4-hydrogen',
  fallbackModel: 'gemini-3.1-flash-lite',
  costSavingModel: 'gemini-3.1-flash-lite',
  advancedReasoningModel: 'gemini-4-hydrogen',
  maxRetries: 3,
  timeoutMs: 30000,
  healthStatus: {
    'gemini-4-hydrogen': { status: 'healthy', latencyMs: 0 },
    'gemini-3.1-flash-lite': { status: 'healthy', latencyMs: 0 },
    'gemini-flash-latest': { status: 'healthy', latencyMs: 0 }
  }
};

export const DEFAULT_PLAN_QUOTAS: PlanCreditQuota[] = [
  {
    planId: 'free',
    planName: 'Gratuito (Degustação)',
    monthlyCredits: 5,
    unlimited: false,
    maxResumes: 1,
    allowAiTailor: false,
    allowInterviewSim: false,
    allowCoverLetter: false,
    allowAtsRadar: false
  },
  {
    planId: 'pro',
    planName: 'Profissional Pro',
    monthlyCredits: 9999,
    unlimited: true,
    maxResumes: 9999,
    allowAiTailor: true,
    allowInterviewSim: false,
    allowCoverLetter: true,
    allowAtsRadar: true
  },
  {
    planId: 'executive',
    planName: 'Executivo VIP',
    monthlyCredits: 9999,
    unlimited: true,
    maxResumes: 9999,
    allowAiTailor: true,
    allowInterviewSim: true,
    allowCoverLetter: true,
    allowAtsRadar: true
  }
];

export const DEFAULT_ADMIN_TEMPLATES: TemplateAdminItem[] = CV_TEMPLATES.map((tmpl, idx) => ({
  id: tmpl.id,
  name: tmpl.name,
  shortName: tmpl.shortName,
  category: tmpl.category,
  hasPhoto: tmpl.hasPhoto,
  tierRequired: ['executive_harvard', 'un_classic', 'finance_wallstreet', 'executive_board'].includes(tmpl.id)
    ? 'executive'
    : 'pro',
  isActive: true,
  displayOrder: idx + 1,
  atsScore: tmpl.atsScore,
  badge: tmpl.badge
}));

export const DEFAULT_PROFESSION_SNIPPETS: ProfessionSnippetExample[] = [
  {
    id: 'snip-eng',
    profession: 'Engenheiro de Software & Tech Lead',
    area: 'Tecnologia',
    sampleTitle: 'Staff Cloud Architect | Kubernetes, AWS & Microsserviços',
    sampleSummary: 'Arquiteto de sistemas distribuídos com 10+ anos de experiência liderando migrações cloud em larga escala, reduzindo custos de infraestrutura e elevando SLAs para 99.99%.',
    sampleBullets: [
      'Reduziu a latência p99 de 420ms para 58ms em microsserviços com tráfego superior a 40k req/s.',
      'Liderou migração de monólito para Kubernetes (EKS) diminuindo custos de cloud em $180k/ano.',
      'Supervisionou equipa de 14 engenheiros sênior implementando práticas de CI/CD automatizadas.'
    ],
    sampleSkills: ['Kubernetes', 'AWS Solutions Architect', 'gRPC', 'Golang', 'Terraform', 'PostgreSQL', 'Docker']
  },
  {
    id: 'snip-coo',
    profession: 'Diretor de Operações (COO)',
    area: 'Gestão & Executivo',
    sampleTitle: 'Chief Operating Officer (COO) | Gestão de Operações & P&L',
    sampleSummary: 'Executivo de operações com mais de 12 anos liderando reestruturações corporativas, gestão de orçamento multinacional de $35M e liderança de equipas com mais de 140 colaboradores.',
    sampleBullets: [
      'Reestruturou cadeia de suprimentos e processos operacionais, gerando economia auditada de US$ 4.2M.',
      'Aumentou a margem operacional bruta em 8.4 pontos percentuais através de automação de fluxos Lean.',
      'Liderou comités de governança e auditoria operacional em conformidade com normas ISO 9001 e SOX.'
    ],
    sampleSkills: ['Gestão P&L', 'Lean Six Sigma', 'Governança Corporativa', 'OKRs Estratégicos', 'Due Diligence M&A']
  },
  {
    id: 'snip-cfo',
    profession: 'Diretor Financeiro (CFO)',
    area: 'Finanças',
    sampleTitle: 'VP de Finanças Corporativas & Tesouraria Global',
    sampleSummary: 'Líder financeiro experiente em captação de dívida estruturada, modelagem DCF, auditorias Big 4 e relações internacionais com investidores institucionais.',
    sampleBullets: [
      'Conduziu captação de dívida sindicalizada de €60M com taxa de juro 1.8% abaixo da média de mercado.',
      'Coordenou due diligence financeira em 3 processos de fusões e aquisições avaliados em $95M.',
      'Implantou políticas ativas de proteção cambial (hedging), protegendo 98% da exposição líquida.'
    ],
    sampleSkills: ['IFRS / US GAAP', 'Modelagem DCF', 'Hedging Cambial', 'Sarbanes-Oxley (SOX)', 'Planeamento Tributário']
  },
  {
    id: 'snip-sales',
    profession: 'Diretor Comercial & Vendas B2B',
    area: 'Comercial',
    sampleTitle: 'Head of Sales & Parcerias Estratégicas B2B',
    sampleSummary: 'Líder comercial especialista em vendas consultivas enterprise, expansão de canais internacionais e construção de pipelines previsíveis acima de $20M.',
    sampleBullets: [
      'Superou metas de faturamento anual em 134%, adicionando €14.8M de ARR em contas Fortune 500.',
      'Estruturou equipa comercial de 22 executivos (SDRs e Account Executives) com redução de 40% no ciclo de vendas.',
      'Fechou contrato corporativo de 5 anos no valor de $8.5M com conglomerado líder do setor.'
    ],
    sampleSkills: ['Vendas B2B Enterprise', 'Gestão de Pipeline', 'CRM Salesforce', 'Negociação C-Level', 'Previsão de Receita']
  }
];

export const DEFAULT_LOCALES: SystemLocaleTranslation[] = [
  {
    languageCode: 'pt',
    languageName: 'Português',
    flag: '🇵🇹',
    sectionSummary: SECTION_TITLES_BY_LANG.pt.summary,
    sectionExperiences: SECTION_TITLES_BY_LANG.pt.experiences,
    sectionEducations: SECTION_TITLES_BY_LANG.pt.educations,
    sectionCompetencies: SECTION_TITLES_BY_LANG.pt.competencies,
    sectionLanguages: SECTION_TITLES_BY_LANG.pt.languages,
    sectionTrainings: SECTION_TITLES_BY_LANG.pt.trainings,
    sectionReferences: SECTION_TITLES_BY_LANG.pt.references,
    lastUpdated: new Date().toISOString()
  },
  {
    languageCode: 'en',
    languageName: 'English (US/UK)',
    flag: '🇺🇸',
    sectionSummary: SECTION_TITLES_BY_LANG.en.summary,
    sectionExperiences: SECTION_TITLES_BY_LANG.en.experiences,
    sectionEducations: SECTION_TITLES_BY_LANG.en.educations,
    sectionCompetencies: SECTION_TITLES_BY_LANG.en.competencies,
    sectionLanguages: SECTION_TITLES_BY_LANG.en.languages,
    sectionTrainings: SECTION_TITLES_BY_LANG.en.trainings,
    sectionReferences: SECTION_TITLES_BY_LANG.en.references,
    lastUpdated: new Date().toISOString()
  },
  {
    languageCode: 'es',
    languageName: 'Español',
    flag: '🇪🇸',
    sectionSummary: SECTION_TITLES_BY_LANG.es.summary,
    sectionExperiences: SECTION_TITLES_BY_LANG.es.experiences,
    sectionEducations: SECTION_TITLES_BY_LANG.es.educations,
    sectionCompetencies: SECTION_TITLES_BY_LANG.es.competencies,
    sectionLanguages: SECTION_TITLES_BY_LANG.es.languages,
    sectionTrainings: SECTION_TITLES_BY_LANG.es.trainings,
    sectionReferences: SECTION_TITLES_BY_LANG.es.references,
    lastUpdated: new Date().toISOString()
  },
  {
    languageCode: 'fr',
    languageName: 'Français',
    flag: '🇫🇷',
    sectionSummary: SECTION_TITLES_BY_LANG.fr.summary,
    sectionExperiences: SECTION_TITLES_BY_LANG.fr.experiences,
    sectionEducations: SECTION_TITLES_BY_LANG.fr.educations,
    sectionCompetencies: SECTION_TITLES_BY_LANG.fr.competencies,
    sectionLanguages: SECTION_TITLES_BY_LANG.fr.languages,
    sectionTrainings: SECTION_TITLES_BY_LANG.fr.trainings,
    sectionReferences: SECTION_TITLES_BY_LANG.fr.references,
    lastUpdated: new Date().toISOString()
  },
  {
    languageCode: 'de',
    languageName: 'Deutsch',
    flag: '🇩🇪',
    sectionSummary: SECTION_TITLES_BY_LANG.de.summary,
    sectionExperiences: SECTION_TITLES_BY_LANG.de.experiences,
    sectionEducations: SECTION_TITLES_BY_LANG.de.educations,
    sectionCompetencies: SECTION_TITLES_BY_LANG.de.competencies,
    sectionLanguages: SECTION_TITLES_BY_LANG.de.languages,
    sectionTrainings: SECTION_TITLES_BY_LANG.de.trainings,
    sectionReferences: SECTION_TITLES_BY_LANG.de.references,
    lastUpdated: new Date().toISOString()
  }
];

export const DEFAULT_BANNERS: SystemAnnouncementBanner[] = [];

export const DEFAULT_ERROR_LOGS: TechnicalGenerationErrorLog[] = [];

export const DEFAULT_GDPR_REQUESTS: GdprDataRequest[] = [];

export const DEFAULT_RBAC_PERMISSIONS: AdminRolePermission[] = [
  {
    role: 'super_admin',
    title: 'Super Administrador (Owner)',
    description: 'Acesso irrestrito a todos os módulos, faturamento, prompts, templates e eliminação definitiva de dados.',
    canViewFinances: true,
    canEditPrompts: true,
    canManageTemplates: true,
    canImpersonateUsers: true,
    canRefundOrders: true,
    canManagePrices: true,
    canViewErrorLogs: true,
    canProcessGdpr: true
  },
  {
    role: 'support_agent',
    title: 'Agente de Suporte ao Cliente',
    description: 'Pode consultar utilizadores, conceder créditos cortesia, ver erros e aceder via Impersonate, sem alterar preços ou prompts.',
    canViewFinances: false,
    canEditPrompts: false,
    canManageTemplates: false,
    canImpersonateUsers: true,
    canRefundOrders: true,
    canManagePrices: false,
    canViewErrorLogs: true,
    canProcessGdpr: false
  },
  {
    role: 'content_manager',
    title: 'Gestor de Conteúdo & Marketing',
    description: 'Gere templates, snippets de profissões, textos de idiomas, cupons e banners de comunicação.',
    canViewFinances: false,
    canEditPrompts: true,
    canManageTemplates: true,
    canImpersonateUsers: false,
    canRefundOrders: false,
    canManagePrices: false,
    canViewErrorLogs: false,
    canProcessGdpr: false
  }
];

// -------------------------------------------------------------
// ONE-TIME LEGACY SEED CLEANUP FOR PRODUCTION
// -------------------------------------------------------------

function purgeLegacySeedStorageOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem('curriculopro_prod_reset_v1') === '1') return;

    const legacyBannerIds = new Set(['ban-launch', 'ban-upgrade']);
    const rawBanners = localStorage.getItem('curriculopro_banners');
    if (rawBanners) {
      try {
        const parsed = JSON.parse(rawBanners);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((b: any) => !legacyBannerIds.has(b?.id));
          localStorage.setItem('curriculopro_banners', JSON.stringify(filtered));
        }
      } catch {
        localStorage.removeItem('curriculopro_banners');
      }
    }

    const legacyErrorIds = new Set(['err-101', 'err-102', 'err-103']);
    const rawErrors = localStorage.getItem('curriculopro_error_logs');
    if (rawErrors) {
      try {
        const parsed = JSON.parse(rawErrors);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((e: any) => !legacyErrorIds.has(e?.id));
          localStorage.setItem('curriculopro_error_logs', JSON.stringify(filtered));
        }
      } catch {
        localStorage.removeItem('curriculopro_error_logs');
      }
    }

    const legacyGdprIds = new Set(['gdpr-201', 'gdpr-202']);
    const rawGdpr = localStorage.getItem('curriculopro_gdpr_requests');
    if (rawGdpr) {
      try {
        const parsed = JSON.parse(rawGdpr);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((g: any) => !legacyGdprIds.has(g?.id));
          localStorage.setItem('curriculopro_gdpr_requests', JSON.stringify(filtered));
        }
      } catch {
        localStorage.removeItem('curriculopro_gdpr_requests');
      }
    }

    const legacyImpIds = new Set(['imp-001']);
    const rawImp = localStorage.getItem('curriculopro_impersonation_logs');
    if (rawImp) {
      try {
        const parsed = JSON.parse(rawImp);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((i: any) => !legacyImpIds.has(i?.id));
          localStorage.setItem('curriculopro_impersonation_logs', JSON.stringify(filtered));
        }
      } catch {
        localStorage.removeItem('curriculopro_impersonation_logs');
      }
    }

    const rawTelemetry = localStorage.getItem('curriculopro_frontend_telemetry');
    if (rawTelemetry) {
      try {
        const parsed = JSON.parse(rawTelemetry);
        if (
          parsed &&
          parsed.resumesStartedCount === 18 &&
          parsed.checkoutOpenedCount === 9 &&
          parsed.aiCallsCount === 42
        ) {
          localStorage.removeItem('curriculopro_frontend_telemetry');
        }
      } catch {
        localStorage.removeItem('curriculopro_frontend_telemetry');
      }
    }

    localStorage.setItem('curriculopro_prod_reset_v1', '1');
  } catch {
    // ignore storage access issues
  }
}

purgeLegacySeedStorageOnce();

// -------------------------------------------------------------
// LOCAL CACHING, EXPRESS API & FIRESTORE SYNC HELPERS
// -------------------------------------------------------------

const AUTH_TOKEN_KEY = 'curriculopro_auth_token';

function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function adminApiFetch(path: string, options: RequestInit = {}): Promise<any> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (auth.currentUser) {
    try {
      const fbToken = await auth.currentUser.getIdToken();
      if (fbToken) {
        headers['x-firebase-id-token'] = fbToken;
      }
    } catch {
      // ignore Firebase token error
    }
  }
  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include'
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    (err as any).status = res.status;
    throw err;
  }
  return data;
}

function getStored<T>(key: string, defaultVal: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

export function emitAdminConfigUpdated(scope: string = 'all'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('admin-config-updated', { detail: { scope, timestamp: Date.now() } }));
  }
}

function setStored<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.warn(`Erro ao guardar ${key} em cache local:`, e);
  }
}

async function fetchPublicAdminConfig(): Promise<Record<string, any> | null> {
  try {
    return await adminApiFetch('/api/public/config', { method: 'GET' });
  } catch {
    return null;
  }
}

async function saveAdminConfigScope(scope: string, payload: any): Promise<{ ok: boolean; firestoreSynced?: boolean }> {
  try {
    const res = await adminApiFetch(`/api/admin/config/${encodeURIComponent(scope)}`, {
      method: 'POST',
      body: JSON.stringify({ data: payload })
    });
    return { ok: true, firestoreSynced: Boolean(res?.firestoreSynced) };
  } catch (e: any) {
    if (e?.status && e.status !== 401) {
      throw e;
    }
    console.warn(`Aviso ao sincronizar ${scope} no servidor:`, e);
    return { ok: false, firestoreSynced: false };
  }
}

// -------------------------------------------------------------
// SERVICE METHODS
// -------------------------------------------------------------

export async function fetchPromptsConfig(): Promise<PromptTemplateConfig[]> {
  if (auth.currentUser) {
    try {
      const colRef = collection(db, 'promptsConfig');
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const byId = new Map<string, PromptTemplateConfig>(DEFAULT_PROMPT_CONFIGS.map((p) => [p.id, p]));
        snap.docs.forEach((d) => {
          const item = d.data() as PromptTemplateConfig;
          if (item?.id) byId.set(item.id, { ...(byId.get(item.id) || {}), ...item });
        });
        const list = Array.from(byId.values());
        setStored('curriculopro_prompts_config', list);
        return list;
      }
    } catch (e) {
      console.warn('Usando configuração local de prompts:', e);
    }
  }

  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    const list = overview?.config?.promptsConfig || overview?.adminConfig?.promptsConfig;
    if (Array.isArray(list) && list.length > 0) {
      setStored('curriculopro_prompts_config', list);
      return list;
    }
  } catch {
    // fall through
  }

  return getStored('curriculopro_prompts_config', DEFAULT_PROMPT_CONFIGS);
}

export async function savePromptConfig(item: PromptTemplateConfig): Promise<void> {
  const current = await fetchPromptsConfig();
  const idx = current.findIndex((p) => p.id === item.id);
  const updatedItem = { ...item, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    current[idx] = updatedItem;
  } else {
    current.push(updatedItem);
  }
  setStored('curriculopro_prompts_config', current);
  emitAdminConfigUpdated('prompts');

  await saveAdminConfigScope('promptsConfig', current);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'promptsConfig', item.id), updatedItem, { merge: true });
    } catch (e) {
      console.warn('Erro ao sincronizar prompt no Firestore:', e);
    }
  }
}

export async function fetchAiRoutingConfig(): Promise<AiModelRoutingConfig> {
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    const cfg = overview?.config?.aiRouting || overview?.adminConfig?.aiRouting;
    if (cfg && typeof cfg === 'object' && cfg.primaryModel) {
      setStored('curriculopro_ai_routing', cfg);
      return cfg;
    }
  } catch {
    // fall through
  }

  if (auth.currentUser) {
    try {
      const docRef = doc(db, 'systemSettings', 'aiRouting');
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as AiModelRoutingConfig;
        setStored('curriculopro_ai_routing', data);
        return data;
      }
    } catch (e) {
      console.warn('Usando configuração local de routing de IA:', e);
    }
  }
  return getStored('curriculopro_ai_routing', DEFAULT_AI_ROUTING);
}

export async function saveAiRoutingConfig(config: AiModelRoutingConfig): Promise<void> {
  setStored('curriculopro_ai_routing', config);
  emitAdminConfigUpdated('aiRouting');

  await saveAdminConfigScope('aiRouting', config);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'systemSettings', 'aiRouting'), config, { merge: true });
    } catch (e) {
      console.warn('Erro ao guardar aiRouting no Firestore:', e);
    }
  }
}

export async function fetchPlanQuotas(): Promise<PlanCreditQuota[]> {
  try {
    const colRef = collection(db, 'planQuotas');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const byPlan = new Map<string, PlanCreditQuota>(DEFAULT_PLAN_QUOTAS.map((q) => [q.planId, q]));
      snap.docs.forEach((d) => {
        const q = d.data() as PlanCreditQuota;
        if (q?.planId) {
          byPlan.set(q.planId, { ...(byPlan.get(q.planId) || {}), ...q });
        }
      });
      const list = Array.from(byPlan.values());
      setStored('curriculopro_plan_quotas', list);
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para quotas de planos:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.planQuotas) && pub.planQuotas.length > 0) {
    const byPlan = new Map<string, PlanCreditQuota>(DEFAULT_PLAN_QUOTAS.map((q) => [q.planId, q]));
    (pub.planQuotas as PlanCreditQuota[]).forEach((q) => {
      if (q?.planId) byPlan.set(q.planId, { ...(byPlan.get(q.planId) || {}), ...q });
    });
    const list = Array.from(byPlan.values());
    setStored('curriculopro_plan_quotas', list);
    return list;
  }

  return getStored('curriculopro_plan_quotas', DEFAULT_PLAN_QUOTAS);
}

export async function savePlanQuota(quota: PlanCreditQuota): Promise<void> {
  const list = await fetchPlanQuotas();
  const idx = list.findIndex((q) => q.planId === quota.planId);
  if (idx >= 0) list[idx] = quota;
  else list.push(quota);
  setStored('curriculopro_plan_quotas', list);
  emitAdminConfigUpdated('quotas');

  await saveAdminConfigScope('planQuotas', list);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'planQuotas', quota.planId), quota, { merge: true });
    } catch (e) {
      console.warn('Erro ao salvar quota no Firestore:', e);
    }
  }
}

export async function fetchAdminTemplates(): Promise<TemplateAdminItem[]> {
  try {
    const colRef = collection(db, 'templateCatalogConfig');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const byId = new Map<string, TemplateAdminItem>(DEFAULT_ADMIN_TEMPLATES.map((t) => [t.id, t]));
      snap.docs.forEach((d) => {
        const item = d.data() as TemplateAdminItem;
        if (item?.id) byId.set(item.id, { ...(byId.get(item.id) || {}), ...item });
      });
      const list = Array.from(byId.values()).sort((a, b) => a.displayOrder - b.displayOrder);
      setStored('curriculopro_admin_templates', list);
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para catálogo de templates:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.adminTemplates) && pub.adminTemplates.length > 0) {
    const byId = new Map<string, TemplateAdminItem>(DEFAULT_ADMIN_TEMPLATES.map((t) => [t.id, t]));
    pub.adminTemplates.forEach((item: TemplateAdminItem) => {
      if (item?.id) byId.set(item.id, { ...(byId.get(item.id) || {}), ...item });
    });
    const sorted = Array.from(byId.values()).sort((a, b) => a.displayOrder - b.displayOrder);
    setStored('curriculopro_admin_templates', sorted);
    return sorted;
  }

  return getStoredTemplatesSync();
}

export async function saveAdminTemplate(tmpl: TemplateAdminItem): Promise<void> {
  const list = await fetchAdminTemplates();
  const idx = list.findIndex((t) => t.id === tmpl.id);
  if (idx >= 0) list[idx] = tmpl;
  else list.push(tmpl);
  setStored('curriculopro_admin_templates', list);
  emitAdminConfigUpdated('templates');

  await saveAdminConfigScope('adminTemplates', list);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'templateCatalogConfig', tmpl.id), tmpl, { merge: true });
    } catch (e) {
      console.warn('Erro ao sincronizar template no Firestore:', e);
    }
  }
}

export async function fetchProfessionSnippets(): Promise<ProfessionSnippetExample[]> {
  try {
    const colRef = collection(db, 'professionSnippets');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const list = snap.docs.map((d) => d.data() as ProfessionSnippetExample);
      setStored('curriculopro_snippets', list);
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para biblioteca de profissões:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.professionSnippets) && pub.professionSnippets.length > 0) {
    setStored('curriculopro_snippets', pub.professionSnippets);
    return pub.professionSnippets;
  }

  return getStored('curriculopro_snippets', DEFAULT_PROFESSION_SNIPPETS);
}

export async function saveProfessionSnippet(snip: ProfessionSnippetExample): Promise<void> {
  const list = await fetchProfessionSnippets();
  const idx = list.findIndex((s) => s.id === snip.id);
  if (idx >= 0) list[idx] = snip;
  else list.push(snip);
  setStored('curriculopro_snippets', list);
  emitAdminConfigUpdated('snippets');

  await saveAdminConfigScope('professionSnippets', list);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'professionSnippets', snip.id), snip, { merge: true });
    } catch (e) {
      console.warn('Erro ao sincronizar snippet:', e);
    }
  }
}

export async function deleteProfessionSnippet(id: string): Promise<void> {
  const list = (await fetchProfessionSnippets()).filter((s) => s.id !== id);
  setStored('curriculopro_snippets', list);
  emitAdminConfigUpdated('snippets');

  await saveAdminConfigScope('professionSnippets', list);

  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'professionSnippets', id));
    } catch (e) {
      console.warn('Erro ao apagar snippet no Firestore:', e);
    }
  }
}

export function getStoredAiRoutingSync(): AiModelRoutingConfig {
  return getStored('curriculopro_ai_routing', DEFAULT_AI_ROUTING);
}

export function getStoredPromptsSync(): PromptTemplateConfig[] {
  return getStored('curriculopro_prompts_config', DEFAULT_PROMPT_CONFIGS);
}

export function getStoredTemplatesSync(): TemplateAdminItem[] {
  const stored = getStored<TemplateAdminItem[]>('curriculopro_admin_templates', DEFAULT_ADMIN_TEMPLATES);
  const byId = new Map<string, TemplateAdminItem>(DEFAULT_ADMIN_TEMPLATES.map((t) => [t.id, t]));
  if (Array.isArray(stored)) {
    stored.forEach((item) => {
      if (item?.id && byId.has(item.id)) {
        const def = byId.get(item.id)!;
        byId.set(item.id, {
          ...def,
          ...item,
          displayOrder: def.displayOrder,
          shortName: item.id === 'european_europass' ? def.shortName : item.shortName
        });
      }
    });
  }
  return Array.from(byId.values()).sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getStoredLocalesSync(): SystemLocaleTranslation[] {
  return getStored('curriculopro_locales', DEFAULT_LOCALES);
}

export function getStoredQuotasSync(): PlanCreditQuota[] {
  return getStored('curriculopro_plan_quotas', DEFAULT_PLAN_QUOTAS);
}

export function getStoredSnippetsSync(): ProfessionSnippetExample[] {
  return getStored('curriculopro_snippets', DEFAULT_PROFESSION_SNIPPETS);
}

export function getStoredPromptSync(id: string): PromptTemplateConfig | undefined {
  const prompts = getStored('curriculopro_prompts_config', DEFAULT_PROMPT_CONFIGS);
  return prompts.find((p) => p.id === id);
}

export async function fetchSystemLocales(): Promise<SystemLocaleTranslation[]> {
  try {
    const colRef = collection(db, 'systemLocales');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const byLang = new Map<string, SystemLocaleTranslation>(DEFAULT_LOCALES.map((l) => [l.languageCode, l]));
      snap.docs.forEach((d) => {
        const item = d.data() as SystemLocaleTranslation;
        if (item?.languageCode) byLang.set(item.languageCode, { ...(byLang.get(item.languageCode) || {}), ...item });
      });
      const list = Array.from(byLang.values());
      setStored('curriculopro_locales', list);
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para idiomas padrão:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.systemLocales) && pub.systemLocales.length > 0) {
    setStored('curriculopro_locales', pub.systemLocales);
    return pub.systemLocales;
  }

  return getStored('curriculopro_locales', DEFAULT_LOCALES);
}

export async function saveSystemLocale(locale: SystemLocaleTranslation): Promise<void> {
  const list = await fetchSystemLocales();
  const idx = list.findIndex((l) => l.languageCode === locale.languageCode);
  const updated = { ...locale, lastUpdated: new Date().toISOString() };
  if (idx >= 0) list[idx] = updated;
  else list.push(updated);
  setStored('curriculopro_locales', list);
  emitAdminConfigUpdated('locales');

  await saveAdminConfigScope('systemLocales', list);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'systemLocales', locale.languageCode), updated, { merge: true });
    } catch (e) {
      console.warn('Erro ao guardar idioma no Firestore:', e);
    }
  }
}

export async function fetchSystemBanners(): Promise<SystemAnnouncementBanner[]> {
  try {
    const colRef = collection(db, 'systemBanners');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const list = snap.docs.map((d) => d.data() as SystemAnnouncementBanner);
      setStored('curriculopro_banners', list);
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para banners locais:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.systemBanners)) {
    setStored('curriculopro_banners', pub.systemBanners);
    return pub.systemBanners;
  }

  return getStored('curriculopro_banners', DEFAULT_BANNERS);
}

export async function saveSystemBanner(banner: SystemAnnouncementBanner): Promise<void> {
  const list = await fetchSystemBanners();
  const idx = list.findIndex((b) => b.id === banner.id);
  if (idx >= 0) list[idx] = banner;
  else list.push(banner);
  setStored('curriculopro_banners', list);
  emitAdminConfigUpdated('banners');

  await saveAdminConfigScope('systemBanners', list);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'systemBanners', banner.id), banner, { merge: true });
    } catch (e) {
      console.warn('Erro ao salvar banner no Firestore:', e);
    }
  }
}

export async function deleteSystemBanner(id: string): Promise<void> {
  const list = (await fetchSystemBanners()).filter((b) => b.id !== id);
  setStored('curriculopro_banners', list);
  emitAdminConfigUpdated('banners');

  await saveAdminConfigScope('systemBanners', list);

  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'systemBanners', id));
    } catch (e) {
      console.warn('Erro ao apagar banner:', e);
    }
  }
}

export async function fetchErrorLogs(): Promise<TechnicalGenerationErrorLog[]> {
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    if (Array.isArray(overview?.errorLogs)) {
      setStored('curriculopro_error_logs', overview.errorLogs);
      return overview.errorLogs;
    }
  } catch {
    // fall through
  }

  if (auth.currentUser) {
    try {
      const colRef = collection(db, 'generationErrorLogs');
      const q = query(colRef, limit(50));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as TechnicalGenerationErrorLog);
        setStored('curriculopro_error_logs', list);
        return list;
      }
    } catch (e) {
      console.warn('Usando logs de erro locais:', e);
    }
  }
  return getStored('curriculopro_error_logs', DEFAULT_ERROR_LOGS);
}

export async function logGenerationError(log: Omit<TechnicalGenerationErrorLog, 'id'>): Promise<void> {
  const newLog: TechnicalGenerationErrorLog = {
    ...log,
    id: `err-${Date.now()}`
  };
  const current = getStored<TechnicalGenerationErrorLog[]>('curriculopro_error_logs', []);
  const list = [newLog, ...current].slice(0, 100);
  setStored('curriculopro_error_logs', list);

  try {
    await adminApiFetch('/api/error-logs', {
      method: 'POST',
      body: JSON.stringify(newLog)
    });
  } catch {
    // ignore transient logging failure
  }

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'generationErrorLogs', newLog.id), newLog, { merge: true });
    } catch (e) {
      console.warn('Erro ao gravar log no Firestore:', e);
    }
  }
}

export async function resolveErrorLog(logId: string, adminEmail: string): Promise<void> {
  const resolvedAt = new Date().toISOString();
  const list = await fetchErrorLogs();
  const idx = list.findIndex((l) => l.id === logId);
  if (idx >= 0) {
    list[idx].resolved = true;
    list[idx].resolvedAt = resolvedAt;
    list[idx].resolvedBy = adminEmail;
    setStored('curriculopro_error_logs', list);
  }

  try {
    await adminApiFetch(`/api/admin/error-logs/${encodeURIComponent(logId)}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ resolvedAt, resolvedBy: adminEmail })
    });
  } catch (e: any) {
    if (e?.status && e.status !== 401) throw e;
    console.warn('Aviso ao resolver log no backend:', e);
  }

  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'generationErrorLogs', logId), {
        resolved: true,
        resolvedAt,
        resolvedBy: adminEmail
      });
    } catch (e) {
      console.warn('Erro ao atualizar log:', e);
    }
  }
}

export async function fetchGdprRequests(): Promise<GdprDataRequest[]> {
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    if (Array.isArray(overview?.gdprRequests)) {
      setStored('curriculopro_gdpr_requests', overview.gdprRequests);
      return overview.gdprRequests;
    }
  } catch {
    // fall through
  }

  if (auth.currentUser) {
    try {
      const colRef = collection(db, 'gdprRequests');
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as GdprDataRequest);
        setStored('curriculopro_gdpr_requests', list);
        return list;
      }
    } catch (e) {
      console.warn('Usando solicitações RGPD locais:', e);
    }
  }
  return getStored('curriculopro_gdpr_requests', DEFAULT_GDPR_REQUESTS);
}

export async function submitGdprRequest(
  requestType: GdprDataRequest['requestType'],
  notes?: string
): Promise<GdprDataRequest> {
  const data = await adminApiFetch('/api/gdpr/request', {
    method: 'POST',
    body: JSON.stringify({ requestType, notes })
  });
  const created: GdprDataRequest = data?.request || {
    id: `gdpr-${Date.now()}`,
    userId: auth.currentUser?.uid || 'user',
    userEmail: auth.currentUser?.email || '',
    requestType,
    status: 'pending',
    requestedAt: new Date().toISOString(),
    notes
  };

  const current = getStored<GdprDataRequest[]>('curriculopro_gdpr_requests', []);
  setStored('curriculopro_gdpr_requests', [created, ...current].slice(0, 100));

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'gdprRequests', created.id), created, { merge: true });
    } catch (e) {
      console.warn('Erro ao sincronizar pedido RGPD no Firestore:', e);
    }
  }
  return created;
}

export async function updateGdprRequestStatus(
  requestId: string,
  status: GdprDataRequest['status'],
  notes?: string
): Promise<void> {
  const list = await fetchGdprRequests();
  const idx = list.findIndex((r) => r.id === requestId);
  const completedAt = status === 'completed' ? new Date().toISOString() : undefined;
  if (idx >= 0) {
    list[idx].status = status;
    if (completedAt) list[idx].completedAt = completedAt;
    if (notes) list[idx].notes = notes;
    setStored('curriculopro_gdpr_requests', list);
  }

  try {
    await adminApiFetch(`/api/admin/gdpr/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes })
    });
  } catch (e: any) {
    if (e?.status && e.status !== 401) throw e;
    console.warn('Aviso ao atualizar pedido RGPD no backend:', e);
  }

  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'gdprRequests', requestId), {
        status,
        ...(completedAt ? { completedAt } : {}),
        ...(notes ? { notes } : {})
      });
    } catch (e) {
      console.warn('Erro ao atualizar pedido RGPD:', e);
    }
  }
}

export async function logImpersonationAction(log: Omit<ImpersonationAuditLog, 'id'>): Promise<void> {
  const item: ImpersonationAuditLog = {
    ...log,
    id: `imp-${Date.now()}`
  };
  const list = [item, ...getStored<ImpersonationAuditLog[]>('curriculopro_impersonation_logs', [])].slice(0, 100);
  setStored('curriculopro_impersonation_logs', list);

  try {
    await adminApiFetch('/api/admin/impersonation-logs', {
      method: 'POST',
      body: JSON.stringify(item)
    });
  } catch (e) {
    console.warn('Aviso ao guardar registo de personificação no backend:', e);
  }

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'impersonationAuditLogs', item.id), item, { merge: true });
    } catch (e) {
      console.warn('Erro ao guardar registo de personificação:', e);
    }
  }
}

export function fetchImpersonationLogs(): ImpersonationAuditLog[] {
  return getStored<ImpersonationAuditLog[]>('curriculopro_impersonation_logs', []);
}

export async function fetchImpersonationLogsAsync(): Promise<ImpersonationAuditLog[]> {
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    if (Array.isArray(overview?.impersonationLogs)) {
      setStored('curriculopro_impersonation_logs', overview.impersonationLogs);
      return overview.impersonationLogs;
    }
  } catch {
    // fall through
  }

  if (auth.currentUser) {
    try {
      const colRef = collection(db, 'impersonationAuditLogs');
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as ImpersonationAuditLog);
        setStored('curriculopro_impersonation_logs', list);
        return list;
      }
    } catch {
      // fall through
    }
  }

  return getStored<ImpersonationAuditLog[]>('curriculopro_impersonation_logs', []);
}

// -------------------------------------------------------------
// 7. LIVE EDITABLE PLANS ($8 PRO / $12 VIP)
// -------------------------------------------------------------
export const DEFAULT_EDITABLE_PLANS: EditablePlanConfig[] = [
  {
    id: 'pro',
    name: 'Profissional Pro',
    tagline: 'O plano ideal para profissionais que querem acelerar convites de entrevista com ATS.',
    priceMonthlyValue: 8,
    priceQuarterlyValue: 21.6,
    priceSemiannualValue: 39.36,
    priceYearlyValue: 72,
    badgeText: 'Mais Escolhido',
    isPopular: true,
    active: true,
    features: [
      'Desbloqueio Imediato de Download Oficial (PDF & Word .docx)',
      'Documentos 100% Limpos e sem Marca de Água',
      'Criação & Edição de Currículos e Cartas Ilimitadas',
      'Otimização com Inteligência Artificial Ilimitada',
      'Radar ATS 95%+ com Análise Semântica de Vagas',
      'Cartas de Apresentação Estratégicas com IA',
      'Tradução Integral para 5 Idiomas (PT, EN, ES, FR, DE)',
      'Sincronização na Nuvem em Tempo Real'
    ],
    updatedAt: new Date().toISOString()
  },
  {
    id: 'executive',
    name: 'Executivo VIP',
    tagline: 'Para líderes, diretores e consultores que disputam posições de topo no mercado global.',
    priceMonthlyValue: 12,
    priceQuarterlyValue: 32.4,
    priceSemiannualValue: 59.04,
    priceYearlyValue: 108,
    badgeText: 'C-Level & Global',
    isPopular: false,
    active: true,
    features: [
      'Tudo incluído no Plano Profissional Pro',
      'Downloads Ilimitados Oficiais em PDF e Word (.docx)',
      'Simulador de Entrevista STAR com Ditado por Voz & Scoring',
      'Todos os Modelos Executivos C-Level, Harvard, Europass e Big Tech',
      'Auditoria Avançada de Perfil LinkedIn',
      'Consultoria & Suporte Executivo Prioritário'
    ],
    updatedAt: new Date().toISOString()
  }
];

function migrateLegacyPlanPricing(plans: EditablePlanConfig[]): { list: EditablePlanConfig[]; changed: boolean } {
  if (!Array.isArray(plans) || plans.length === 0) return { list: DEFAULT_EDITABLE_PLANS, changed: true };
  try {
    if (localStorage.getItem('curriculopro_plans_v8_12_migrated') === '1') {
      return { list: plans, changed: false };
    }
  } catch {
    // ignore storage read
  }
  const hasLegacyDefaults = plans.some(
    (p) => (p.id === 'pro' && p.priceMonthlyValue === 2) || (p.id === 'executive' && p.priceMonthlyValue === 4)
  );
  if (!hasLegacyDefaults) {
    try {
      localStorage.setItem('curriculopro_plans_v8_12_migrated', '1');
    } catch {}
    return { list: plans, changed: false };
  }
  const upgraded = plans.map((p) => {
    if (p.id === 'pro' && p.priceMonthlyValue === 2) {
      return { ...p, priceMonthlyValue: 8, priceYearlyValue: 72, updatedAt: new Date().toISOString() };
    }
    if (p.id === 'executive' && p.priceMonthlyValue === 4) {
      return { ...p, priceMonthlyValue: 12, priceYearlyValue: 108, updatedAt: new Date().toISOString() };
    }
    return p;
  });
  try {
    localStorage.setItem('curriculopro_plans_v8_12_migrated', '1');
  } catch {}
  return { list: upgraded, changed: true };
}

export function getStoredPlansSync(): EditablePlanConfig[] {
  const raw = getStored('curriculopro_editable_plans', DEFAULT_EDITABLE_PLANS);
  const { list, changed } = migrateLegacyPlanPricing(raw);
  if (changed) {
    setStored('curriculopro_editable_plans', list);
  }
  return list;
}

export async function fetchEditablePlans(): Promise<EditablePlanConfig[]> {
  try {
    const docRef = doc(db, 'systemSettings', 'editablePlans');
    const snap = await getDoc(docRef);
    if (snap.exists() && Array.isArray(snap.data()?.plans)) {
      const { list, changed } = migrateLegacyPlanPricing(snap.data().plans as EditablePlanConfig[]);
      setStored('curriculopro_editable_plans', list);
      if (changed && auth.currentUser) {
        await setDoc(docRef, { plans: list, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
      }
      return list;
    }
  } catch (e) {
    console.warn('Usando fallback para planos locais:', e);
  }

  const pub = await fetchPublicAdminConfig();
  if (Array.isArray(pub?.editablePlans) && pub.editablePlans.length > 0) {
    const { list } = migrateLegacyPlanPricing(pub.editablePlans as EditablePlanConfig[]);
    setStored('curriculopro_editable_plans', list);
    return list;
  }

  return getStoredPlansSync();
}

export async function saveEditablePlan(plan: EditablePlanConfig): Promise<void> {
  const list = getStoredPlansSync();
  const idx = list.findIndex((p) => p.id === plan.id);
  const updated = { ...plan, updatedAt: new Date().toISOString() };
  if (idx >= 0) list[idx] = updated;
  else list.push(updated);

  setStored('curriculopro_editable_plans', list);
  emitAdminConfigUpdated('plans');

  await saveAdminConfigScope('editablePlans', list);

  if (auth.currentUser) {
    try {
      await setDoc(
        doc(db, 'systemSettings', 'editablePlans'),
        { plans: list, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (e) {
      console.warn('Erro ao sincronizar planos no Firestore:', e);
    }
  }
}

// -------------------------------------------------------------
// 8. PLATFORM GLOBAL SETTINGS & MAINTENANCE MODE
// -------------------------------------------------------------
export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsConfig = {
  maintenanceMode: false,
  maintenanceMessage: 'Estamos a realizar melhorias programadas nos servidores de IA. Voltamos em instantes.',
  allowNewRegistrations: true,
  enableBotProtection: true,
  requirePaidPlanForExport: true,
  enableAiFeaturesGlobally: true,
  maxDailyFreeAiCalls: 5,
  pixKey: '092.033.758.99',
  pixKeyType: 'cpf',
  pixBeneficiaryName: 'CURRICULO ESTRATEGICO',
  pixCity: 'SAO PAULO',
  pixStaticQrImage: '',
  pixActivationHours: 'Ativação em até 30 minutos no horário comercial (Segunda a Sexta, 08h–20h). Suporte fechado aos fins de semana.',
  pixSupportWhatsApp: '',
  ibanNumber: '0040.0000.5481.7076.1016.6',
  ibanBeneficiaryName: 'Agostinho do Rosario',
  multicaixaExpressLabel: 'Multicaixa Express / Transferência Bancária (IBAN)',
  stripePaymentLinks: {},
  stripePaymentLinkIds: {},
  updatedAt: new Date().toISOString(),
  updatedBy: 'gugurai923@gmail.com'
};

function mergePlatformSettings(raw: Partial<PlatformSettingsConfig> | null | undefined): PlatformSettingsConfig {
  const cleanPixKey = raw?.pixKey !== undefined ? String(raw.pixKey).trim() : '';
  const rawHours = raw?.pixActivationHours !== undefined ? String(raw.pixActivationHours).trim() : '';
  const normalizedHours = rawHours
    ? rawHours.replace(', Sáb 09h–14h', '').replace('(Seg–Sex 08h–20h)', '(Segunda a Sexta, 08h–20h)')
    : '';
  return {
    ...DEFAULT_PLATFORM_SETTINGS,
    ...(raw || {}),
    enableBotProtection: raw?.enableBotProtection !== false,
    pixKey: cleanPixKey || DEFAULT_PLATFORM_SETTINGS.pixKey,
    pixKeyType: cleanPixKey
      ? raw?.pixKeyType || DEFAULT_PLATFORM_SETTINGS.pixKeyType
      : DEFAULT_PLATFORM_SETTINGS.pixKeyType,
    pixBeneficiaryName: raw?.pixBeneficiaryName || DEFAULT_PLATFORM_SETTINGS.pixBeneficiaryName,
    pixCity: raw?.pixCity || DEFAULT_PLATFORM_SETTINGS.pixCity,
    pixStaticQrImage:
      raw?.pixStaticQrImage !== undefined ? raw.pixStaticQrImage : DEFAULT_PLATFORM_SETTINGS.pixStaticQrImage,
    pixActivationHours: normalizedHours || DEFAULT_PLATFORM_SETTINGS.pixActivationHours,
    pixSupportWhatsApp:
      raw?.pixSupportWhatsApp !== undefined ? raw.pixSupportWhatsApp : DEFAULT_PLATFORM_SETTINGS.pixSupportWhatsApp,
    ibanNumber:
      raw?.ibanNumber !== undefined && String(raw.ibanNumber).trim()
        ? raw.ibanNumber
        : DEFAULT_PLATFORM_SETTINGS.ibanNumber,
    ibanBeneficiaryName:
      raw?.ibanBeneficiaryName !== undefined && String(raw.ibanBeneficiaryName).trim()
        ? raw.ibanBeneficiaryName
        : DEFAULT_PLATFORM_SETTINGS.ibanBeneficiaryName,
    multicaixaExpressLabel:
      raw?.multicaixaExpressLabel !== undefined && String(raw.multicaixaExpressLabel).trim()
        ? raw.multicaixaExpressLabel
        : DEFAULT_PLATFORM_SETTINGS.multicaixaExpressLabel,
    stripePaymentLinks:
      raw?.stripePaymentLinks && typeof raw.stripePaymentLinks === 'object'
        ? { ...raw.stripePaymentLinks }
        : {},
    stripePaymentLinkIds:
      raw?.stripePaymentLinkIds && typeof raw.stripePaymentLinkIds === 'object'
        ? { ...raw.stripePaymentLinkIds }
        : {}
  };
}

export function getStoredPlatformSettingsSync(): PlatformSettingsConfig {
  return mergePlatformSettings(getStored('curriculopro_platform_settings', DEFAULT_PLATFORM_SETTINGS));
}

export async function fetchPlatformSettings(): Promise<PlatformSettingsConfig> {
  let firestoreData: PlatformSettingsConfig | null = null;
  try {
    const docRef = doc(db, 'systemSettings', 'platformGovernance');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      firestoreData = mergePlatformSettings(snap.data() as PlatformSettingsConfig);
    }
  } catch (e) {
    console.warn('Usando fallback para configurações globais locais:', e);
  }

  let publicGov: PlatformSettingsConfig | null = null;
  try {
    const pub = await fetchPublicAdminConfig();
    if (pub?.platformGovernance && typeof pub.platformGovernance === 'object') {
      publicGov = mergePlatformSettings(pub.platformGovernance);
    }
  } catch {
    // ignore public config error
  }

  if (firestoreData && publicGov) {
    const fsTs = firestoreData.updatedAt ? Date.parse(String(firestoreData.updatedAt)) : 0;
    const pubTs = publicGov.updatedAt ? Date.parse(String(publicGov.updatedAt)) : 0;
    const base = Number.isFinite(pubTs) && pubTs > fsTs ? publicGov : firestoreData;
    const merged = mergePlatformSettings({
      ...base,
      pixKey: String(base.pixKey || publicGov.pixKey || firestoreData.pixKey || DEFAULT_PLATFORM_SETTINGS.pixKey).trim(),
      stripePaymentLinks:
        base.stripePaymentLinks && Object.keys(base.stripePaymentLinks).length > 0
          ? base.stripePaymentLinks
          : publicGov.stripePaymentLinks && Object.keys(publicGov.stripePaymentLinks).length > 0
          ? publicGov.stripePaymentLinks
          : firestoreData.stripePaymentLinks || {}
    });
    setStored('curriculopro_platform_settings', merged);
    return merged;
  }

  if (firestoreData) {
    setStored('curriculopro_platform_settings', firestoreData);
    return firestoreData;
  }

  if (publicGov) {
    setStored('curriculopro_platform_settings', publicGov);
    return publicGov;
  }

  return getStoredPlatformSettingsSync();
}

export async function savePlatformSettings(
  settings: PlatformSettingsConfig
): Promise<{ serverSynced: boolean; firestoreSynced: boolean; reason?: string }> {
  const updated = mergePlatformSettings({ ...settings, updatedAt: new Date().toISOString() });
  setStored('curriculopro_platform_settings', updated);
  emitAdminConfigUpdated('platform');

  const serverRes = await saveAdminConfigScope('platformGovernance', updated);
  let firestoreSynced = Boolean(serverRes.firestoreSynced);
  let reason: string | undefined;

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'systemSettings', 'platformGovernance'), updated, { merge: true });
      firestoreSynced = true;
    } catch (e: any) {
      console.warn('Erro ao salvar configurações da plataforma no Firestore:', e);
      if (!firestoreSynced) {
        reason = e?.code || 'firestore-write-failed';
      }
    }
  } else if (!firestoreSynced) {
    reason = 'no-firebase-session';
  }

  return {
    serverSynced: serverRes.ok,
    firestoreSynced,
    reason
  };
}

// -------------------------------------------------------------
// 9. REAL FRONTEND TELEMETRY TRACKING (PRODUCTION CLEAN STATE)
// -------------------------------------------------------------
const DEFAULT_TELEMETRY: FrontendTelemetryData = {
  resumesStartedCount: 0,
  resumesCompletedCount: 0,
  resumesAbandonedCount: 0,
  checkoutOpenedCount: 0,
  wordExportsCount: 0,
  pdfExportsCount: 0,
  siteVisitsCount: 0,
  uniqueVisitorsCount: 0,
  guestSessionsCount: 0,
  registeredSessionsCount: 0,
  totalClicksCount: 0,
  aiCallsCount: 0,
  todayAiCallsDate: new Date().toISOString().slice(0, 10),
  todayAiCallsCount: 0,
  estimatedTokensUsed: 0,
  templateSelections: {},
  languageSelections: {},
  devices: {
    mobile: 0,
    desktop: 0,
    tablet: 0
  },
  operatingSystems: {},
  browsers: {},
  countries: {},
  topCities: {},
  trafficSources: {},
  utmCampaigns: {},
  pageViews: {},
  clickEvents: {},
  recentClicks: [],
  hourlyTraffic: {},
  dailyTraffic: {},
  blockedMaliciousUploads: 0,
  recentBlockedUploads: [],
  livePresence: {
    onlineNow: 0,
    onlineGuests: 0,
    onlineFree: 0,
    onlinePaid: 0,
    onlineAdmins: 0,
    onlineByCountry: {},
    onlineByPage: {},
    activeVisitors: [],
    updatedAt: new Date().toISOString()
  },
  funnelSteps: {
    home: 0,
    rawImport: 0,
    step1Personal: 0,
    step2Experience: 0,
    step3Education: 0,
    step4Finish: 0,
    completed: 0,
    wordExported: 0,
    pdfExported: 0,
    authOpened: 0,
    checkoutOpened: 0
  },
  dropOffReasons: {},
  sessionDurationsSec: {
    totalSec: 0,
    count: 0
  },
  uxFeedback: {
    totalRatings: 0,
    sumRatings: 0,
    ratingDistribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
    positiveCount: 0,
    negativeCount: 0,
    recentComments: []
  },
  recentSessions: [],
  featureUsage: {
    aiTailor: 0,
    atsRadar: 0,
    coverLetter: 0,
    interviewSim: 0,
    rawImport: 0
  },
  lastUpdated: new Date().toISOString()
};

export interface AiLiveModelHealth {
  status: 'healthy' | 'degraded' | 'cooldown' | 'unavailable' | 'idle';
  latencyMs: number | null;
  lastLatencyMs: number | null;
  callsCount: number;
  successCount: number;
  errorCount: number;
  lastUsedAt: string | null;
  lastError: string | null;
  cooldownRemainingSec: number;
}

export interface AiLiveHealthSnapshot {
  configured: boolean;
  aiPaused: boolean;
  models: Record<string, AiLiveModelHealth>;
  checkedAt: string;
}

export async function fetchAiHealthStatus(probe: boolean = false): Promise<AiLiveHealthSnapshot | null> {
  try {
    return await adminApiFetch(`/api/admin/ai-health${probe ? '?probe=1' : ''}`, { method: 'GET' });
  } catch {
    return null;
  }
}

function mergeTelemetryPayload(
  srv: any,
  local: FrontendTelemetryData
): FrontendTelemetryData {
  const todayYmd = new Date().toISOString().slice(0, 10);
  const srvToday = srv.todayAiCallsDate === todayYmd ? Number(srv.todayAiCallsCount) || 0 : 0;
  const localToday = local.todayAiCallsDate === todayYmd ? Number(local.todayAiCallsCount) || 0 : 0;
  return {
    resumesStartedCount: Math.max(Number(srv.resumesStartedCount) || 0, local.resumesStartedCount || 0),
    resumesCompletedCount: Math.max(Number(srv.resumesCompletedCount) || 0, local.resumesCompletedCount || 0),
    resumesAbandonedCount: Math.max(Number(srv.resumesAbandonedCount) || 0, local.resumesAbandonedCount || 0),
    checkoutOpenedCount: Math.max(Number(srv.checkoutOpenedCount) || 0, local.checkoutOpenedCount || 0),
    wordExportsCount: Math.max(Number(srv.wordExportsCount) || 0, local.wordExportsCount || 0),
    pdfExportsCount: Math.max(Number(srv.pdfExportsCount) || 0, local.pdfExportsCount || 0),
    siteVisitsCount: Math.max(Number(srv.siteVisitsCount) || 0, local.siteVisitsCount || 0),
    uniqueVisitorsCount: Math.max(Number(srv.uniqueVisitorsCount) || 0, local.uniqueVisitorsCount || 0),
    guestSessionsCount: Number(srv.guestSessionsCount) || local.guestSessionsCount || 0,
    registeredSessionsCount: Number(srv.registeredSessionsCount) || local.registeredSessionsCount || 0,
    totalClicksCount: Math.max(Number(srv.totalClicksCount) || 0, local.totalClicksCount || 0),
    aiCallsCount: Math.max(Number(srv.aiCallsCount) || 0, local.aiCallsCount || 0),
    todayAiCallsDate: todayYmd,
    todayAiCallsCount: Math.max(srvToday, localToday),
    estimatedTokensUsed: Math.max(Number(srv.estimatedTokensUsed) || 0, local.estimatedTokensUsed || 0),
    templateSelections: { ...(local.templateSelections || {}), ...(srv.templateSelections || {}) },
    languageSelections: { ...(local.languageSelections || {}), ...(srv.languageSelections || {}) },
    devices: {
      mobile: Number(srv.devices?.mobile) || local.devices?.mobile || 0,
      desktop: Number(srv.devices?.desktop) || local.devices?.desktop || 0,
      tablet: Number(srv.devices?.tablet) || local.devices?.tablet || 0
    },
    operatingSystems: srv.operatingSystems || local.operatingSystems || {},
    browsers: srv.browsers || local.browsers || {},
    countries: srv.countries && typeof srv.countries === 'object' ? srv.countries : local.countries || {},
    topCities: srv.topCities && typeof srv.topCities === 'object' ? srv.topCities : local.topCities || {},
    trafficSources:
      srv.trafficSources && typeof srv.trafficSources === 'object'
        ? srv.trafficSources
        : local.trafficSources || {},
    utmCampaigns:
      srv.utmCampaigns && typeof srv.utmCampaigns === 'object' ? srv.utmCampaigns : local.utmCampaigns || {},
    pageViews: srv.pageViews && typeof srv.pageViews === 'object' ? srv.pageViews : local.pageViews || {},
    clickEvents:
      srv.clickEvents && typeof srv.clickEvents === 'object' ? srv.clickEvents : local.clickEvents || {},
    recentClicks: Array.isArray(srv.recentClicks) ? srv.recentClicks : local.recentClicks || [],
    hourlyTraffic:
      srv.hourlyTraffic && typeof srv.hourlyTraffic === 'object' ? srv.hourlyTraffic : local.hourlyTraffic || {},
    dailyTraffic:
      srv.dailyTraffic && typeof srv.dailyTraffic === 'object' ? srv.dailyTraffic : local.dailyTraffic || {},
    blockedMaliciousUploads: Math.max(
      Number(srv.blockedMaliciousUploads) || 0,
      local.blockedMaliciousUploads || 0
    ),
    recentBlockedUploads: Array.isArray(srv.recentBlockedUploads)
      ? srv.recentBlockedUploads
      : local.recentBlockedUploads || [],
    livePresence:
      srv.livePresence && typeof srv.livePresence === 'object'
        ? {
            onlineNow: Number(srv.livePresence.onlineNow) || 0,
            onlineGuests: Number(srv.livePresence.onlineGuests) || 0,
            onlineFree: Number(srv.livePresence.onlineFree) || 0,
            onlinePaid: Number(srv.livePresence.onlinePaid) || 0,
            onlineAdmins: Number(srv.livePresence.onlineAdmins) || 0,
            onlineByCountry: srv.livePresence.onlineByCountry || {},
            onlineByPage: srv.livePresence.onlineByPage || {},
            activeVisitors: Array.isArray(srv.livePresence.activeVisitors)
              ? srv.livePresence.activeVisitors
              : [],
            updatedAt: srv.livePresence.updatedAt || new Date().toISOString()
          }
        : local.livePresence || DEFAULT_TELEMETRY.livePresence,
    funnelSteps: {
      ...DEFAULT_TELEMETRY.funnelSteps,
      ...(local.funnelSteps || {}),
      ...(srv.funnelSteps || {})
    },
    dropOffReasons: srv.dropOffReasons || local.dropOffReasons || {},
    sessionDurationsSec: srv.sessionDurationsSec || local.sessionDurationsSec || { totalSec: 0, count: 0 },
    uxFeedback: {
      ...DEFAULT_TELEMETRY.uxFeedback,
      ...(srv.uxFeedback || {}),
      ratingDistribution: {
        ...DEFAULT_TELEMETRY.uxFeedback.ratingDistribution,
        ...(srv.uxFeedback?.ratingDistribution || {})
      },
      recentComments: Array.isArray(srv.uxFeedback?.recentComments) ? srv.uxFeedback.recentComments : []
    },
    recentSessions: (() => {
      const srvSessions = Array.isArray(srv.recentSessions) ? srv.recentSessions : [];
      const localSessions = Array.isArray(local.recentSessions) ? local.recentSessions : [];
      const map = new Map<string, any>();
      for (const s of [...srvSessions, ...localSessions]) {
        if (s?.sessionId) map.set(s.sessionId, s);
      }
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
      );
    })(),
    featureUsage: {
      aiTailor: Math.max(Number(srv.featureUsage?.aiTailor) || 0, local.featureUsage?.aiTailor || 0),
      atsRadar: Math.max(Number(srv.featureUsage?.atsRadar) || 0, local.featureUsage?.atsRadar || 0),
      coverLetter: Math.max(Number(srv.featureUsage?.coverLetter) || 0, local.featureUsage?.coverLetter || 0),
      interviewSim: Math.max(Number(srv.featureUsage?.interviewSim) || 0, local.featureUsage?.interviewSim || 0),
      rawImport: Math.max(Number(srv.featureUsage?.rawImport) || 0, local.featureUsage?.rawImport || 0)
    },
    lastUpdated: srv.lastUpdated || local.lastUpdated || new Date().toISOString()
  };
}

export async function fetchServerTelemetry(): Promise<FrontendTelemetryData> {
  const local = getFrontendTelemetry();
  let dbSessions: TrackedSessionSummary[] = [];
  try {
    dbSessions = await fetchPersistentAnalyticsSessions();
  } catch {
    // ignore
  }
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    const srv = overview?.telemetry;
    if (srv && typeof srv === 'object') {
      const merged = mergeTelemetryPayload(srv, {
        ...local,
        recentSessions: [...dbSessions, ...(local.recentSessions || [])]
      });
      setStored('curriculopro_frontend_telemetry', merged);
      return merged;
    }
  } catch {
    // fallback to local
  }
  return {
    ...local,
    recentSessions: dbSessions.length > 0 ? dbSessions : local.recentSessions || []
  };
}

export async function fetchLiveAnalytics(): Promise<FrontendTelemetryData | null> {
  const local = getFrontendTelemetry();
  let dbSessions: TrackedSessionSummary[] = [];
  try {
    dbSessions = await fetchPersistentAnalyticsSessions();
  } catch {
    // ignore
  }
  try {
    const res = await adminApiFetch('/api/admin/analytics/live', { method: 'GET' });
    const srv = res?.telemetry;
    if (srv && typeof srv === 'object') {
      const merged = mergeTelemetryPayload(
        {
          ...srv,
          livePresence: res.livePresence || srv.livePresence
        },
        {
          ...local,
          recentSessions: [...dbSessions, ...(local.recentSessions || [])]
        }
      );
      setStored('curriculopro_frontend_telemetry', merged);
      return merged;
    }
  } catch {
    // ignore transient fetch errors
  }
  return null;
}

export function getFrontendTelemetry(): FrontendTelemetryData {
  const stored = getStored<Partial<FrontendTelemetryData>>('curriculopro_frontend_telemetry', DEFAULT_TELEMETRY);
  return {
    ...DEFAULT_TELEMETRY,
    ...stored,
    devices: { ...DEFAULT_TELEMETRY.devices, ...(stored?.devices || {}) },
    countries: stored?.countries && typeof stored.countries === 'object' ? stored.countries : {},
    topCities: stored?.topCities && typeof stored.topCities === 'object' ? stored.topCities : {},
    trafficSources: stored?.trafficSources && typeof stored.trafficSources === 'object' ? stored.trafficSources : {},
    utmCampaigns: stored?.utmCampaigns && typeof stored.utmCampaigns === 'object' ? stored.utmCampaigns : {},
    pageViews: stored?.pageViews && typeof stored.pageViews === 'object' ? stored.pageViews : {},
    clickEvents: stored?.clickEvents && typeof stored.clickEvents === 'object' ? stored.clickEvents : {},
    recentClicks: Array.isArray(stored?.recentClicks) ? stored.recentClicks : [],
    hourlyTraffic: stored?.hourlyTraffic && typeof stored.hourlyTraffic === 'object' ? stored.hourlyTraffic : {},
    dailyTraffic: stored?.dailyTraffic && typeof stored.dailyTraffic === 'object' ? stored.dailyTraffic : {},
    recentBlockedUploads: Array.isArray(stored?.recentBlockedUploads) ? stored.recentBlockedUploads : [],
    livePresence: stored?.livePresence || DEFAULT_TELEMETRY.livePresence,
    funnelSteps: { ...DEFAULT_TELEMETRY.funnelSteps, ...(stored?.funnelSteps || {}) },
    sessionDurationsSec: { ...DEFAULT_TELEMETRY.sessionDurationsSec, ...(stored?.sessionDurationsSec || {}) },
    uxFeedback: {
      ...DEFAULT_TELEMETRY.uxFeedback,
      ...(stored?.uxFeedback || {}),
      ratingDistribution: {
        ...DEFAULT_TELEMETRY.uxFeedback.ratingDistribution,
        ...(stored?.uxFeedback?.ratingDistribution || {})
      },
      recentComments: Array.isArray(stored?.uxFeedback?.recentComments) ? stored.uxFeedback.recentComments : []
    },
    recentSessions: Array.isArray(stored?.recentSessions) ? stored.recentSessions : [],
    featureUsage: { ...DEFAULT_TELEMETRY.featureUsage, ...(stored?.featureUsage || {}) }
  };
}

// -------------------------------------------------------------
// LIVE SESSION, DEVICE, FUNNEL & UX FEEDBACK TRACKING
// -------------------------------------------------------------
const sessionTrackerState = {
  initialized: false,
  visitorId: '',
  sessionId: '',
  startedAtMs: Date.now(),
  device: 'desktop' as DeviceCategory,
  os: 'Outro',
  browser: 'Outro',
  lastStage: 'home',
  startedCv: false,
  completedCv: false,
  exportedWord: false,
  exportedPdf: false,
  registered: false,
  sentStages: new Set<string>(),
  finalized: false
};

export function detectClientEnvironment(): { device: DeviceCategory; os: string; browser: string } {
  if (typeof navigator === 'undefined') {
    return { device: 'desktop', os: 'Outro', browser: 'Outro' };
  }
  const ua = navigator.userAgent || '';
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const isTablet = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) || (width >= 640 && width <= 1024 && /Touch|Android|iPad/i.test(ua));
  const isMobile = !isTablet && (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || width < 640);
  const device: DeviceCategory = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  let os = 'Outro';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Outro';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium|Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return { device, os, browser };
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'anon';
  try {
    const existing = localStorage.getItem('curriculo_visitor_id');
    if (existing) return existing;
    const created = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('curriculo_visitor_id', created);
    return created;
  } catch {
    return `vis_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return `sess_${Date.now()}`;
  try {
    const existing = sessionStorage.getItem('curriculo_session_id');
    if (existing) return existing;
    const created = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem('curriculo_session_id', created);
    return created;
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

const TZ_COUNTRY_HINTS: Record<string, string> = {
  'Africa/Luanda': 'AO',
  'Europe/Lisbon': 'PT',
  'Atlantic/Azores': 'PT',
  'Atlantic/Madeira': 'PT',
  'America/Sao_Paulo': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Bahia': 'BR',
  'America/Manaus': 'BR',
  'America/Belem': 'BR',
  'America/Cuiaba': 'BR',
  'America/Porto_Velho': 'BR',
  'America/Boa_Vista': 'BR',
  'America/Rio_Branco': 'BR',
  'America/Campo_Grande': 'BR',
  'Africa/Maputo': 'MZ',
  'Atlantic/Cape_Verde': 'CV',
  'Africa/Bissau': 'GW',
  'Africa/Sao_Tome': 'ST',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Zurich': 'CH',
  'Europe/Brussels': 'BE',
  'Europe/Amsterdam': 'NL',
  'Europe/Dublin': 'IE',
  'Europe/Luxembourg': 'LU',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'Africa/Johannesburg': 'ZA',
  'Africa/Windhoek': 'NA',
  'Africa/Kinshasa': 'CD',
  'Africa/Lubumbashi': 'CD',
  'Africa/Lagos': 'NG',
  'Asia/Dubai': 'AE',
  'Asia/Macau': 'MO'
};

function inferCountryFromTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (TZ_COUNTRY_HINTS[tz]) return TZ_COUNTRY_HINTS[tz];
    if (tz.startsWith('America/Argentina/')) return 'AR';
    if (tz.startsWith('Australia/')) return 'AU';
  } catch {
    // ignore
  }
  return '';
}

function getUtmParams(): { utmSource: string; utmCampaign: string } {
  try {
    const sp = new URLSearchParams(window.location.search);
    return {
      utmSource: (sp.get('utm_source') || '').trim().slice(0, 60),
      utmCampaign: (sp.get('utm_campaign') || '').trim().slice(0, 80)
    };
  } catch {
    return { utmSource: '', utmCampaign: '' };
  }
}

let lastTrackedPage = '';
let clickTrackingInitialized = false;
let pendingClickBatch: Array<{
  target: string;
  category: string;
  label: string;
  page: string;
  ts: string;
}> = [];
let clickFlushTimer: ReturnType<typeof setTimeout> | null = null;
let lastClickFingerprint = '';
let lastClickAtMs = 0;

function persistAnalyticsSessionToFirestore(extra?: Record<string, any>) {
  if (typeof window === 'undefined' || !sessionTrackerState.sessionId) return;
  try {
    const ref = doc(db, 'analyticsSessions', sessionTrackerState.sessionId);
    const data = {
      sessionId: sessionTrackerState.sessionId,
      visitorId: sessionTrackerState.visitorId,
      country: inferCountryFromTimezone() || 'ZZ',
      device: sessionTrackerState.device,
      os: sessionTrackerState.os,
      browser: sessionTrackerState.browser,
      lastStage: sessionTrackerState.lastStage,
      registered: sessionTrackerState.registered,
      startedCv: sessionTrackerState.startedCv,
      completedCv: sessionTrackerState.completedCv,
      exportedWord: sessionTrackerState.exportedWord,
      exportedPdf: sessionTrackerState.exportedPdf,
      startedAt: new Date(sessionTrackerState.startedAtMs).toISOString(),
      lastActiveAt: new Date().toISOString(),
      durationSec: Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000)),
      ...(extra || {})
    };
    void setDoc(ref, data, { merge: true }).catch(() => {});
  } catch {
    // non-blocking
  }
}

export async function fetchPersistentAnalyticsSessions(): Promise<TrackedSessionSummary[]> {
  try {
    const q = query(collection(db, 'analyticsSessions'), limit(300));
    const snap = await getDocs(q);
    const list: TrackedSessionSummary[] = [];
    snap.forEach((d) => {
      const data = d.data() as any;
      if (data && data.sessionId) {
        list.push({
          sessionId: data.sessionId,
          visitorId: data.visitorId || 'anon',
          country: data.country || 'ZZ',
          device: data.device || 'desktop',
          os: data.os || 'Outro',
          browser: data.browser || 'Outro',
          startedAt: data.startedAt || new Date().toISOString(),
          lastActiveAt: data.lastActiveAt || new Date().toISOString(),
          lastStage: data.lastStage || 'home',
          registered: Boolean(data.registered),
          startedCv: Boolean(data.startedCv),
          completedCv: Boolean(data.completedCv),
          exportedWord: Boolean(data.exportedWord),
          exportedPdf: Boolean(data.exportedPdf),
          abandoned: false,
          durationSec: Number(data.durationSec) || 0
        });
      }
    });
    return list.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
  } catch {
    return [];
  }
}

function sendTelemetryBeacon(payload: Record<string, any>): void {
  if (typeof window === 'undefined') return;
  persistAnalyticsSessionToFirestore();
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = getClientAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    fetch('/api/telemetry/event', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {
    // non-blocking
  }
}

function flushClickBatch(): void {
  if (clickFlushTimer) {
    clearTimeout(clickFlushTimer);
    clickFlushTimer = null;
  }
  if (pendingClickBatch.length === 0) return;
  const batch = pendingClickBatch.splice(0, 20);
  sendTelemetryBeacon({
    type: 'clicks_batch',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId,
    countryHint: inferCountryFromTimezone(),
    clicks: batch
  });
}

export function trackTelemetryClick(
  target: string,
  category: string,
  label: string,
  page?: string
): void {
  if (typeof window === 'undefined') return;
  initTelemetrySession();
  const safeTarget = String(target || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const safeLabel = String(label || safeTarget).trim().replace(/\s+/g, ' ').slice(0, 100);
  const safeCategory = String(category || 'interacao').trim().slice(0, 32);
  const safePage = String(page || lastTrackedPage || window.location.pathname || 'home').slice(0, 60);
  if (!safeTarget) return;

  const fp = `${safePage}|${safeTarget}`;
  const now = Date.now();
  if (fp === lastClickFingerprint && now - lastClickAtMs < 600) return;
  lastClickFingerprint = fp;
  lastClickAtMs = now;

  pendingClickBatch.push({
    target: safeTarget,
    category: safeCategory,
    label: safeLabel,
    page: safePage,
    ts: new Date(now).toISOString()
  });

  if (pendingClickBatch.length >= 10) {
    flushClickBatch();
  } else if (!clickFlushTimer) {
    clickFlushTimer = setTimeout(flushClickBatch, 4000);
  }
}

export function initGlobalClickTracking(getCurrentPage: () => string): () => void {
  if (typeof window === 'undefined' || clickTrackingInitialized) return () => {};
  clickTrackingInitialized = true;

  const handleClick = (event: MouseEvent) => {
    const rawTarget = event.target as HTMLElement | null;
    if (!rawTarget || typeof rawTarget.closest !== 'function') return;

    // Never inspect form input values or sensitive containers
    const tag = rawTarget.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option') return;
    if (rawTarget.closest('input, textarea, select, [contenteditable="true"], [data-no-track]')) return;

    const el = rawTarget.closest('[data-track], button, a, [role="tab"], [role="button"]') as HTMLElement | null;
    if (!el) return;

    const explicitTrack = el.getAttribute('data-track');
    const explicitCat = el.getAttribute('data-track-category');
    const explicitLabel = el.getAttribute('data-track-label');

    // Derive a short, safe, non-PII label from aria-label/title/data-track/short text
    let rawLabel =
      explicitLabel ||
      explicitTrack ||
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);

    // Strip potential email-like strings or long digit sequences
    rawLabel = rawLabel
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .replace(/\d{6,}/g, '[num]')
      .trim();

    if (!rawLabel || rawLabel.length < 2) return;

    const elTag = el.tagName.toLowerCase();
    const isLink = elTag === 'a';
    const isTab = el.getAttribute('role') === 'tab';
    const category =
      explicitCat ||
      (isTab
        ? 'navegacao'
        : isLink
        ? 'link'
        : /export|baixar|download|pdf|word|docx/i.test(rawLabel)
        ? 'exportacao'
        : /plan|plano|pagar|comprar|assinar|express|iban|pix|checkout|upgrade/i.test(rawLabel)
        ? 'conversao'
        : /modelo|template|exemplo/i.test(rawLabel)
        ? 'modelos'
        : /ia|ai|ats|carta|entrevista|analis/i.test(rawLabel)
        ? 'ferramenta_ia'
        : /entrar|login|regist|conta|sair/i.test(rawLabel)
        ? 'autenticacao'
        : 'botao');

    const slug = rawLabel
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48);

    const currentPage = getCurrentPage() || 'home';
    trackTelemetryClick(explicitTrack || slug || category, category, rawLabel.slice(0, 80), currentPage);
  };

  const handleFlush = () => flushClickBatch();

  document.addEventListener('click', handleClick, { capture: true, passive: true });
  window.addEventListener('pagehide', handleFlush);
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushClickBatch();
  });

  return () => {
    document.removeEventListener('click', handleClick, true);
    window.removeEventListener('pagehide', handleFlush);
    flushClickBatch();
    clickTrackingInitialized = false;
  };
}

export function trackPageView(page: string): void {
  if (typeof window === 'undefined') return;
  const cleanPage = String(page || 'home').trim().slice(0, 60);
  if (!cleanPage || cleanPage === lastTrackedPage) return;
  lastTrackedPage = cleanPage;
  initTelemetrySession();
  sendTelemetryBeacon({
    type: 'page_view',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId,
    page: cleanPage,
    countryHint: inferCountryFromTimezone(),
    language: navigator.language || ''
  });
}

export function sendTelemetryHeartbeat(currentPage?: string): void {
  if (typeof window === 'undefined') return;
  if (document.visibilityState === 'hidden') return;
  initTelemetrySession();
  const page = String(currentPage || lastTrackedPage || 'home').trim().slice(0, 60);
  sendTelemetryBeacon({
    type: 'heartbeat',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId,
    currentPage: page,
    device: sessionTrackerState.device,
    os: sessionTrackerState.os,
    browser: sessionTrackerState.browser,
    countryHint: inferCountryFromTimezone(),
    language: navigator.language || '',
    durationSec: Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000))
  });
}

export function initTelemetrySession(): void {
  if (typeof window === 'undefined' || sessionTrackerState.initialized) return;
  sessionTrackerState.initialized = true;
  sessionTrackerState.visitorId = getOrCreateVisitorId();
  sessionTrackerState.sessionId = getOrCreateSessionId();
  sessionTrackerState.startedAtMs = Date.now();
  const env = detectClientEnvironment();
  sessionTrackerState.device = env.device;
  sessionTrackerState.os = env.os;
  sessionTrackerState.browser = env.browser;
  sessionTrackerState.sentStages.add('home');

  const alreadySentVisitInTab = (() => {
    try {
      return sessionStorage.getItem('curriculo_visit_logged') === '1';
    } catch {
      return false;
    }
  })();

  const { utmSource, utmCampaign } = getUtmParams();
  const countryHint = inferCountryFromTimezone();

  if (!alreadySentVisitInTab) {
    try {
      sessionStorage.setItem('curriculo_visit_logged', '1');
    } catch {
      // ignore
    }
    const cur = getFrontendTelemetry();
    cur.siteVisitsCount += 1;
    cur.devices[env.device] = (cur.devices[env.device] || 0) + 1;
    cur.operatingSystems[env.os] = (cur.operatingSystems[env.os] || 0) + 1;
    cur.browsers[env.browser] = (cur.browsers[env.browser] || 0) + 1;
    cur.funnelSteps.home += 1;
    cur.lastUpdated = new Date().toISOString();
    setStored('curriculopro_frontend_telemetry', cur);

    sendTelemetryBeacon({
      type: 'visit',
      visitorId: sessionTrackerState.visitorId,
      sessionId: sessionTrackerState.sessionId,
      device: env.device,
      os: env.os,
      browser: env.browser,
      referrer: document.referrer || '',
      utmSource,
      utmCampaign,
      language: navigator.language || '',
      countryHint,
      currentPage: window.location.pathname || '/'
    });
  } else {
    // Returning active tab reload: keep live presence accurate immediately
    sendTelemetryHeartbeat(window.location.pathname || '/');
  }
}

export function trackSessionStage(
  stage:
    | 'home'
    | 'rawImport'
    | 'step1Personal'
    | 'step2Experience'
    | 'step3Education'
    | 'step4Finish'
    | 'completed'
    | 'authOpened'
    | 'auth_abandoned'
    | 'pricing_abandoned',
  opts?: { startedCv?: boolean; completedCv?: boolean; registered?: boolean }
): void {
  initTelemetrySession();
  sessionTrackerState.lastStage = stage;
  if (opts?.startedCv) sessionTrackerState.startedCv = true;
  if (opts?.completedCv || stage === 'completed') sessionTrackerState.completedCv = true;
  if (opts?.registered) sessionTrackerState.registered = true;

  if (sessionTrackerState.sentStages.has(stage)) return;
  sessionTrackerState.sentStages.add(stage);

  const cur = getFrontendTelemetry();
  if (stage in cur.funnelSteps) {
    const key = stage as keyof FrontendTelemetryData['funnelSteps'];
    cur.funnelSteps[key] = (cur.funnelSteps[key] || 0) + 1;
  }
  if (stage === 'completed') {
    cur.resumesCompletedCount += 1;
  }
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  sendTelemetryBeacon({
    type: 'stage',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId,
    stage,
    startedCv: sessionTrackerState.startedCv,
    completedCv: sessionTrackerState.completedCv,
    registered: sessionTrackerState.registered
  });
}

export function trackSessionRegistered(): void {
  initTelemetrySession();
  if (sessionTrackerState.registered) return;
  sessionTrackerState.registered = true;
  sendTelemetryBeacon({
    type: 'session_registered',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId
  });
}

export function reportDropOffReason(reasonKey: string, explicitStage?: string): void {
  initTelemetrySession();
  const lastStage = explicitStage || sessionTrackerState.lastStage;
  const cur = getFrontendTelemetry();
  cur.dropOffReasons[reasonKey] = (cur.dropOffReasons[reasonKey] || 0) + 1;
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  sendTelemetryBeacon({
    type: 'drop_off_reason',
    sessionId: sessionTrackerState.sessionId,
    reasonKey,
    lastStage
  });
}

export function submitUxFeedback(input: {
  rating: number;
  category?: string;
  comment?: string;
  stage?: string;
  userType?: 'visitor' | 'free' | 'paid';
}): void {
  initTelemetrySession();
  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const comment = (input.comment || '').trim().slice(0, 400);
  const category = input.category || 'geral';
  const stage = input.stage || sessionTrackerState.lastStage;
  const userType = input.userType || 'visitor';

  const cur = getFrontendTelemetry();
  cur.uxFeedback.totalRatings += 1;
  cur.uxFeedback.sumRatings += rating;
  const rk = String(rating);
  cur.uxFeedback.ratingDistribution[rk] = (cur.uxFeedback.ratingDistribution[rk] || 0) + 1;
  if (rating >= 4) cur.uxFeedback.positiveCount += 1;
  else if (rating <= 2) cur.uxFeedback.negativeCount += 1;
  if (comment || rating <= 3) {
    cur.uxFeedback.recentComments = [
      {
        id: `ux_${Date.now()}`,
        rating,
        category,
        comment: comment || `Avaliação ${rating}/5 (${category})`,
        device: sessionTrackerState.device,
        stage,
        createdAt: new Date().toISOString(),
        userType
      },
      ...cur.uxFeedback.recentComments
    ].slice(0, 60);
  }
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  sendTelemetryBeacon({
    type: 'ux_feedback',
    sessionId: sessionTrackerState.sessionId,
    rating,
    category,
    comment,
    device: sessionTrackerState.device,
    stage,
    userType
  });
}

export function finalizeTelemetrySession(): void {
  if (typeof window === 'undefined' || !sessionTrackerState.initialized || sessionTrackerState.finalized) return;
  sessionTrackerState.finalized = true;
  const durationSec = Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000));
  const payload = {
    type: 'session_end',
    sessionId: sessionTrackerState.sessionId,
    durationSec,
    lastStage: sessionTrackerState.lastStage,
    startedCv: sessionTrackerState.startedCv,
    completedCv: sessionTrackerState.completedCv,
    exportedWord: sessionTrackerState.exportedWord,
    exportedPdf: sessionTrackerState.exportedPdf,
    registered: sessionTrackerState.registered
  };
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      navigator.sendBeacon('/api/telemetry/event', blob);
      return;
    }
  } catch {
    // fallback to fetch keepalive
  }
  sendTelemetryBeacon(payload);
}

export function trackFrontendTelemetry(
  event:
    | { type: 'resume_started' }
    | { type: 'checkout_opened' }
    | { type: 'word_exported'; templateStyle?: string }
    | { type: 'pdf_exported'; templateStyle?: string }
    | { type: 'template_selected'; templateStyle: string }
    | { type: 'language_switched'; language: string }
    | { type: 'ai_called'; feature: keyof FrontendTelemetryData['featureUsage']; tokens?: number }
): void {
  initTelemetrySession();
  const cur = getFrontendTelemetry();
  const todayYmd = new Date().toISOString().slice(0, 10);
  if (cur.todayAiCallsDate !== todayYmd) {
    cur.todayAiCallsDate = todayYmd;
    cur.todayAiCallsCount = 0;
  }
  if (event.type === 'resume_started') {
    cur.resumesStartedCount += 1;
    sessionTrackerState.startedCv = true;
    sessionTrackerState.lastStage = 'step1Personal';
  } else if (event.type === 'checkout_opened') {
    cur.checkoutOpenedCount += 1;
    sessionTrackerState.lastStage = 'checkoutOpened';
  } else if (event.type === 'word_exported') {
    cur.wordExportsCount += 1;
    cur.funnelSteps.wordExported += 1;
    sessionTrackerState.exportedWord = true;
    if (!sessionTrackerState.completedCv) {
      sessionTrackerState.completedCv = true;
      cur.resumesCompletedCount += 1;
    }
    if (event.templateStyle) {
      cur.templateSelections[event.templateStyle] = (cur.templateSelections[event.templateStyle] || 0) + 1;
    }
  } else if (event.type === 'pdf_exported') {
    cur.pdfExportsCount += 1;
    cur.funnelSteps.pdfExported += 1;
    sessionTrackerState.exportedPdf = true;
    if (!sessionTrackerState.completedCv) {
      sessionTrackerState.completedCv = true;
      cur.resumesCompletedCount += 1;
    }
    if (event.templateStyle) {
      cur.templateSelections[event.templateStyle] = (cur.templateSelections[event.templateStyle] || 0) + 1;
    }
  } else if (event.type === 'template_selected') {
    cur.templateSelections[event.templateStyle] = (cur.templateSelections[event.templateStyle] || 0) + 1;
  } else if (event.type === 'language_switched') {
    cur.languageSelections[event.language] = (cur.languageSelections[event.language] || 0) + 1;
  } else if (event.type === 'ai_called') {
    cur.aiCallsCount += 1;
    cur.todayAiCallsCount = (cur.todayAiCallsCount || 0) + 1;
    cur.estimatedTokensUsed += event.tokens || 1400;
    cur.featureUsage[event.feature] = (cur.featureUsage[event.feature] || 0) + 1;
  }
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  if (typeof window !== 'undefined' && event.type !== 'ai_called') {
    sendTelemetryBeacon({
      ...event,
      sessionId: sessionTrackerState.sessionId
    });
  }
}


