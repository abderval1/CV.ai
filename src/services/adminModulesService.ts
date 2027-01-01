import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  limit,
  orderBy,
  writeBatch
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
  TrackedSessionSummary,
  AnalyticsHistoryEvent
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

export async function saveSystemBanner(
  banner: SystemAnnouncementBanner,
  existingList?: SystemAnnouncementBanner[]
): Promise<void> {
  const baseList = Array.isArray(existingList) ? [...existingList] : await fetchSystemBanners();
  const dedupedMap = new Map<string, SystemAnnouncementBanner>();
  for (const b of baseList) {
    if (b?.id) dedupedMap.set(b.id, b);
  }
  dedupedMap.set(banner.id, banner);
  const list = Array.from(dedupedMap.values());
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
      'Adaptação do currículo à vaga com IA e nota de compatibilidade ATS',
      'Desbloqueio Imediato de Download Oficial (PDF & Word .docx)',
      'Documentos 100% Limpos e sem Marca de Água',
      'Criação & Edição de Currículos e Cartas Ilimitadas',
      'Cartas de Apresentação Estratégicas com IA & Links de Vagas',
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
      'Otimizador Completo do LinkedIn (gera e melhora todas as seções a partir do CV)',
      'Simulador de Entrevista STAR com Ditado por Voz & Avaliação',
      'Todos os Modelos Executivos C-Level, Harvard, Europass e Big Tech',
      'Downloads Ilimitados Oficiais em PDF e Word (.docx)',
      'Suporte Executivo Prioritário por chat e email'
    ],
    updatedAt: new Date().toISOString()
  },
  {
    id: 'careerpilot',
    name: 'CareerPilot AI',
    tagline: 'Agente inteligente de preparação e gestão de candidaturas internacionais com aprovação humana obrigatória.',
    priceMonthlyValue: 30,
    priceQuarterlyValue: 81,
    priceSemiannualValue: 147.6,
    priceYearlyValue: 270,
    badgeText: 'Agente IA • $30/mês',
    isPopular: false,
    active: true,
    features: [
      'Tudo incluído no Plano Executivo VIP',
      'Agente CareerPilot AI para análise de vagas (URL ou descrição) com nota transparente 0–100',
      'Redator de respostas, motivação, cartas e perguntas STAR ancoradas no teu CV verificado',
      'Mapeador inteligente de formulários (Workday, Greenhouse, Lever, Oracle, SuccessFactors, iCIMS)',
      'Porta obrigatória de revisão e aprovação humana antes de cada submissão (nunca envia sozinho)',
      'Painel de acompanhamento com 13 estados, deteção de duplicados e exportação de pacotes',
      'Privacidade reforçada: zero armazenamento de palavras-passe do Gmail ou portais'
    ],
    updatedAt: new Date().toISOString()
  }
];

function ensureCareerPilotPlanPresent(plans: EditablePlanConfig[]): { list: EditablePlanConfig[]; changed: boolean } {
  if (!Array.isArray(plans) || plans.length === 0) return { list: DEFAULT_EDITABLE_PLANS, changed: true };
  if (plans.some((p) => p?.id === 'careerpilot')) return { list: plans, changed: false };
  const cpDefault = DEFAULT_EDITABLE_PLANS.find((p) => p.id === 'careerpilot');
  if (!cpDefault) return { list: plans, changed: false };
  return { list: [...plans, cpDefault], changed: true };
}

function migrateLegacyPlanPricing(plans: EditablePlanConfig[]): { list: EditablePlanConfig[]; changed: boolean } {
  if (!Array.isArray(plans) || plans.length === 0) return { list: DEFAULT_EDITABLE_PLANS, changed: true };
  let working = plans;
  let changed = false;
  let alreadyMigrated = false;
  try {
    alreadyMigrated = localStorage.getItem('curriculopro_plans_v8_12_migrated') === '1';
  } catch {
    // ignore storage read
  }
  if (!alreadyMigrated) {
    const hasLegacyDefaults = plans.some(
      (p) => (p.id === 'pro' && p.priceMonthlyValue === 2) || (p.id === 'executive' && p.priceMonthlyValue === 4)
    );
    if (hasLegacyDefaults) {
      working = plans.map((p) => {
        if (p.id === 'pro' && p.priceMonthlyValue === 2) {
          return { ...p, priceMonthlyValue: 8, priceYearlyValue: 72, updatedAt: new Date().toISOString() };
        }
        if (p.id === 'executive' && p.priceMonthlyValue === 4) {
          return { ...p, priceMonthlyValue: 12, priceYearlyValue: 108, updatedAt: new Date().toISOString() };
        }
        return p;
      });
      changed = true;
    }
    try {
      localStorage.setItem('curriculopro_plans_v8_12_migrated', '1');
    } catch {}
  }
  const cpCheck = ensureCareerPilotPlanPresent(working);
  return { list: cpCheck.list, changed: changed || cpCheck.changed };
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
  topRegions: {},
  topCities: {},
  topIsps: {},
  connectionTypes: {},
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

function pickUserTypeRank(t?: string): number {
  if (t === 'admin') return 4;
  if (t === 'paid') return 3;
  if (t === 'free') return 2;
  return 1;
}

function pickBestCountry(
  a?: string,
  aSrc?: 'geoip' | 'header' | 'timezone' | 'unknown',
  b?: string,
  bSrc?: 'geoip' | 'header' | 'timezone' | 'unknown'
): { country: string; countrySource: 'geoip' | 'header' | 'timezone' | 'unknown' } {
  const rank = (c?: string, s?: string) => {
    const clean = (c || '').toUpperCase().trim();
    if (!clean || clean === 'ZZ' || clean === 'XX') return 0;
    if (s === 'geoip') return 4;
    if (s === 'header') return 3;
    if (s === 'timezone') return 2;
    return 1;
  };
  if (rank(b, bSrc) > rank(a, aSrc)) {
    return { country: (b || 'ZZ').toUpperCase(), countrySource: bSrc || 'unknown' };
  }
  return { country: (a || b || 'ZZ').toUpperCase(), countrySource: aSrc || bSrc || 'unknown' };
}

function mergeUniqueStrings(a?: string[], b?: string[], maxLen = 25): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of [...(a || []), ...(b || [])]) {
    const clean = String(item || '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function mergeSessionRecord(
  a: TrackedSessionSummary,
  b: TrackedSessionSummary
): TrackedSessionSummary {
  const aStart = new Date(a.startedAt || a.lastActiveAt || 0).getTime() || Date.now();
  const bStart = new Date(b.startedAt || b.lastActiveAt || 0).getTime() || Date.now();
  const aLast = new Date(a.lastActiveAt || a.startedAt || 0).getTime() || 0;
  const bLast = new Date(b.lastActiveAt || b.startedAt || 0).getTime() || 0;
  const newer = bLast >= aLast ? b : a;
  const older = bLast >= aLast ? a : b;
  const bestGeo = pickBestCountry(a.country, a.countrySource, b.country, b.countrySource);
  const mergedEmail = newer.userEmail || older.userEmail || undefined;
  const hasVerifiedIdentity = Boolean(mergedEmail && mergedEmail.trim());
  let bestUserType =
    pickUserTypeRank(b.userType) >= pickUserTypeRank(a.userType)
      ? b.userType || a.userType
      : a.userType || b.userType;
  if (!hasVerifiedIdentity && bestUserType === 'free') {
    bestUserType = 'guest';
  }
  const validIp = (v?: string) => (v && v !== 'desconhecido' && v !== 'unknown' && v !== '—' ? v : '');
  const validSrc = (v?: string) => (v && v !== 'Direto' ? v : '');
  const registered = Boolean(hasVerifiedIdentity || bestUserType === 'paid' || bestUserType === 'admin');

  return {
    ...older,
    ...newer,
    sessionId: a.sessionId || b.sessionId,
    visitorId: newer.visitorId || older.visitorId || 'anon',
    userType: bestUserType || (registered ? 'free' : 'guest'),
    userEmail: mergedEmail,
    userName: newer.userName || older.userName || undefined,
    ip: validIp(newer.ip) || validIp(older.ip) || newer.ip || older.ip || undefined,
    country: bestGeo.country,
    countrySource: bestGeo.countrySource,
    region: newer.region || older.region || undefined,
    city: newer.city || older.city || undefined,
    postal: newer.postal || older.postal || undefined,
    latitude: typeof newer.latitude === 'number' ? newer.latitude : older.latitude,
    longitude: typeof newer.longitude === 'number' ? newer.longitude : older.longitude,
    timezone: newer.timezone || older.timezone || undefined,
    isp: newer.isp || older.isp || undefined,
    org: newer.org || older.org || undefined,
    asn: newer.asn || older.asn || undefined,
    connectionType: newer.connectionType || older.connectionType || undefined,
    screenResolution: newer.screenResolution || older.screenResolution || undefined,
    language: newer.language || older.language || undefined,
    source: validSrc(newer.source) || validSrc(older.source) || newer.source || older.source || 'Direto',
    referrer: newer.referrer || older.referrer || undefined,
    utmCampaign: newer.utmCampaign || older.utmCampaign || undefined,
    device: newer.device || older.device || 'desktop',
    os: newer.os && newer.os !== 'Outro' ? newer.os : older.os || 'Outro',
    browser: newer.browser && newer.browser !== 'Outro' ? newer.browser : older.browser || 'Outro',
    startedAt: new Date(Math.min(aStart, bStart)).toISOString(),
    lastActiveAt: new Date(Math.max(aLast, bLast)).toISOString(),
    lastStage: newer.lastStage || older.lastStage || 'home',
    currentPage: newer.currentPage || older.currentPage || newer.lastStage || 'home',
    lastAction: newer.lastAction || older.lastAction || undefined,
    stagesReached: mergeUniqueStrings(older.stagesReached, newer.stagesReached, 24),
    recentClicks: mergeUniqueStrings(newer.recentClicks, older.recentClicks, 25),
    pageViewsCount: Math.max(Number(a.pageViewsCount) || 0, Number(b.pageViewsCount) || 0),
    clicksCount: Math.max(Number(a.clicksCount) || 0, Number(b.clicksCount) || 0),
    durationSec: Math.max(Number(a.durationSec) || 0, Number(b.durationSec) || 0),
    registered,
    startedCv: Boolean(a.startedCv || b.startedCv),
    completedCv: Boolean(a.completedCv || b.completedCv),
    openedCheckout: Boolean(a.openedCheckout || b.openedCheckout),
    exportedWord: Boolean(a.exportedWord || b.exportedWord),
    exportedPdf: Boolean(a.exportedPdf || b.exportedPdf),
    abandoned: Boolean((a.abandoned || b.abandoned) && !(a.exportedPdf || b.exportedPdf || a.exportedWord || b.exportedWord)),
    dropOffReason: newer.dropOffReason || older.dropOffReason || undefined,
    isOnline: Boolean(a.isOnline || b.isOnline)
  };
}

function enrichAggregatesFromSessions(
  base: FrontendTelemetryData,
  sessions: TrackedSessionSummary[]
): FrontendTelemetryData {
  if (!sessions.length) return base;
  const countries: Record<string, any> = { ...(base.countries || {}) };
  const regions: Record<string, number> = { ...(base.topRegions || {}) };
  const cities: Record<string, number> = { ...(base.topCities || {}) };
  const isps: Record<string, number> = { ...(base.topIsps || {}) };
  const connTypes: Record<string, number> = { ...(base.connectionTypes || {}) };
  const sources: Record<string, number> = { ...(base.trafficSources || {}) };
  const utms: Record<string, number> = { ...(base.utmCampaigns || {}) };
  const pageViews: Record<string, number> = { ...(base.pageViews || {}) };
  const deviceCounts = { mobile: 0, desktop: 0, tablet: 0 };

  const countryRollup = new Map<
    string,
    { visits: number; visitors: Set<string>; guests: number; registered: number; checkouts: number; exports: number; lastVisitAt: string; topCity?: string }
  >();
  const regionCounts = new Map<string, number>();
  const cityCounts = new Map<string, number>();
  const ispCounts = new Map<string, number>();
  const connCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  const utmCounts = new Map<string, number>();
  const pvCounts = new Map<string, number>();
  const uniqueVis = new Set<string>();
  let guestCount = 0;
  let regCount = 0;
  let totalClicksFromSessions = 0;

  for (const s of sessions) {
    uniqueVis.add(s.registered && s.userEmail ? s.userEmail.toLowerCase() : s.sessionId);
    const isReg = Boolean((s.userEmail && s.userEmail.trim()) || s.userType === 'paid' || s.userType === 'admin');
    if (isReg) regCount += 1;
    else guestCount += 1;
    totalClicksFromSessions += Number(s.clicksCount) || 0;

    if (s.device === 'mobile' || s.device === 'desktop' || s.device === 'tablet') {
      deviceCounts[s.device] += 1;
    }

    let cc = (s.country || 'ZZ').toUpperCase();
    if ((cc === 'ZZ' || cc === 'XX') && s.timezone) {
      const inferred = inferCountryFromTimezone(s.timezone);
      if (inferred) cc = inferred;
    }
    let cr = countryRollup.get(cc);
    if (!cr) {
      cr = { visits: 0, visitors: new Set(), guests: 0, registered: 0, checkouts: 0, exports: 0, lastVisitAt: s.lastActiveAt || s.startedAt };
      countryRollup.set(cc, cr);
    }
    cr.visits += 1;
    cr.visitors.add(isReg && s.userEmail ? s.userEmail.toLowerCase() : s.sessionId);
    if (isReg) cr.registered += 1;
    else cr.guests += 1;
    if (s.openedCheckout) cr.checkouts += 1;
    if (s.exportedPdf || s.exportedWord) cr.exports += 1;
    if ((s.lastActiveAt || s.startedAt) > cr.lastVisitAt) {
      cr.lastVisitAt = s.lastActiveAt || s.startedAt;
    }
    if (s.region) {
      const regKey = `${s.region} (${cc})`;
      regionCounts.set(regKey, (regionCounts.get(regKey) || 0) + 1);
    }
    if (s.city) {
      cr.topCity = s.city;
      const cityKey = `${s.city} (${cc})`;
      cityCounts.set(cityKey, (cityCounts.get(cityKey) || 0) + 1);
    }
    if (s.isp) {
      ispCounts.set(s.isp, (ispCounts.get(s.isp) || 0) + 1);
    }
    if (s.connectionType) {
      connCounts.set(s.connectionType, (connCounts.get(s.connectionType) || 0) + 1);
    }
    const src = s.source || 'Direto';
    sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
    if (s.utmCampaign) utmCounts.set(s.utmCampaign, (utmCounts.get(s.utmCampaign) || 0) + 1);
    const pg = s.currentPage || s.lastStage || 'home';
    pvCounts.set(pg, (pvCounts.get(pg) || 0) + Math.max(1, Number(s.pageViewsCount) || 1));
  }

  countryRollup.forEach((cr, cc) => {
    const existing = countries[cc];
    countries[cc] = {
      code: cc,
      visits: Math.max(Number(existing?.visits) || 0, cr.visits),
      uniqueVisitors: Math.max(Number(existing?.uniqueVisitors) || 0, cr.visitors.size),
      guests: Math.max(Number(existing?.guests) || 0, cr.guests),
      registered: Math.max(Number(existing?.registered) || 0, cr.registered),
      checkouts: Math.max(Number(existing?.checkouts) || 0, cr.checkouts),
      exports: Math.max(Number(existing?.exports) || 0, cr.exports),
      lastVisitAt:
        existing?.lastVisitAt && existing.lastVisitAt > cr.lastVisitAt ? existing.lastVisitAt : cr.lastVisitAt,
      topCity: existing?.topCity || cr.topCity
    };
  });

  regionCounts.forEach((val, k) => {
    regions[k] = Math.max(Number(regions[k]) || 0, val);
  });
  cityCounts.forEach((val, k) => {
    cities[k] = Math.max(Number(cities[k]) || 0, val);
  });
  ispCounts.forEach((val, k) => {
    isps[k] = Math.max(Number(isps[k]) || 0, val);
  });
  connCounts.forEach((val, k) => {
    connTypes[k] = Math.max(Number(connTypes[k]) || 0, val);
  });
  sourceCounts.forEach((val, k) => {
    sources[k] = Math.max(Number(sources[k]) || 0, val);
  });
  utmCounts.forEach((val, k) => {
    utms[k] = Math.max(Number(utms[k]) || 0, val);
  });
  pvCounts.forEach((val, k) => {
    pageViews[k] = Math.max(Number(pageViews[k]) || 0, val);
  });

  return {
    ...base,
    siteVisitsCount: Math.max(base.siteVisitsCount || 0, sessions.length),
    uniqueVisitorsCount: Math.max(base.uniqueVisitorsCount || 0, uniqueVis.size),
    guestSessionsCount: Math.max(Number(base.guestSessionsCount) || 0, guestCount),
    registeredSessionsCount: Math.max(Number(base.registeredSessionsCount) || 0, regCount),
    totalClicksCount: Math.max(Number(base.totalClicksCount) || 0, totalClicksFromSessions),
    devices: {
      mobile: Math.max(base.devices?.mobile || 0, deviceCounts.mobile),
      desktop: Math.max(base.devices?.desktop || 0, deviceCounts.desktop),
      tablet: Math.max(base.devices?.tablet || 0, deviceCounts.tablet)
    },
    countries,
    topRegions: regions,
    topCities: cities,
    topIsps: isps,
    connectionTypes: connTypes,
    trafficSources: sources,
    utmCampaigns: utms,
    pageViews
  };
}

function mergeTelemetryPayload(
  srv: any,
  local: FrontendTelemetryData,
  dbSyncStatus?: FrontendTelemetryData['dbSyncStatus']
): FrontendTelemetryData {
  const todayYmd = new Date().toISOString().slice(0, 10);
  const srvToday = srv.todayAiCallsDate === todayYmd ? Number(srv.todayAiCallsCount) || 0 : 0;
  const localToday = local.todayAiCallsDate === todayYmd ? Number(local.todayAiCallsCount) || 0 : 0;
  const mergedSessions: TrackedSessionSummary[] = (() => {
    const srvSessions = Array.isArray(srv.recentSessions) ? srv.recentSessions : [];
    const localSessions = Array.isArray(local.recentSessions) ? local.recentSessions : [];
    const map = new Map<string, TrackedSessionSummary>();
    for (const s of [...localSessions, ...srvSessions]) {
      if (!s?.sessionId) continue;
      const prev = map.get(s.sessionId);
      map.set(s.sessionId, prev ? mergeSessionRecord(prev, s) : s);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
    );
  })();

  const base: FrontendTelemetryData = {
    resumesStartedCount: Math.max(Number(srv.resumesStartedCount) || 0, local.resumesStartedCount || 0),
    resumesCompletedCount: Math.max(Number(srv.resumesCompletedCount) || 0, local.resumesCompletedCount || 0),
    resumesAbandonedCount: Math.max(Number(srv.resumesAbandonedCount) || 0, local.resumesAbandonedCount || 0),
    checkoutOpenedCount: Math.max(Number(srv.checkoutOpenedCount) || 0, local.checkoutOpenedCount || 0),
    wordExportsCount: Math.max(Number(srv.wordExportsCount) || 0, local.wordExportsCount || 0),
    pdfExportsCount: Math.max(Number(srv.pdfExportsCount) || 0, local.pdfExportsCount || 0),
    siteVisitsCount: Math.max(Number(srv.siteVisitsCount) || 0, local.siteVisitsCount || 0),
    uniqueVisitorsCount: Math.max(Number(srv.uniqueVisitorsCount) || 0, local.uniqueVisitorsCount || 0),
    guestSessionsCount: Math.max(Number(srv.guestSessionsCount) || 0, local.guestSessionsCount || 0),
    registeredSessionsCount: Math.max(Number(srv.registeredSessionsCount) || 0, local.registeredSessionsCount || 0),
    totalClicksCount: Math.max(Number(srv.totalClicksCount) || 0, local.totalClicksCount || 0),
    aiCallsCount: Math.max(Number(srv.aiCallsCount) || 0, local.aiCallsCount || 0),
    todayAiCallsDate: todayYmd,
    todayAiCallsCount: Math.max(srvToday, localToday),
    estimatedTokensUsed: Math.max(Number(srv.estimatedTokensUsed) || 0, local.estimatedTokensUsed || 0),
    templateSelections: { ...(local.templateSelections || {}), ...(srv.templateSelections || {}) },
    languageSelections: { ...(local.languageSelections || {}), ...(srv.languageSelections || {}) },
    devices: {
      mobile: Math.max(Number(srv.devices?.mobile) || 0, local.devices?.mobile || 0),
      desktop: Math.max(Number(srv.devices?.desktop) || 0, local.devices?.desktop || 0),
      tablet: Math.max(Number(srv.devices?.tablet) || 0, local.devices?.tablet || 0)
    },
    operatingSystems: srv.operatingSystems || local.operatingSystems || {},
    browsers: srv.browsers || local.browsers || {},
    countries: srv.countries && typeof srv.countries === 'object' ? srv.countries : local.countries || {},
    topRegions: srv.topRegions && typeof srv.topRegions === 'object' ? srv.topRegions : local.topRegions || {},
    topCities: srv.topCities && typeof srv.topCities === 'object' ? srv.topCities : local.topCities || {},
    topIsps: srv.topIsps && typeof srv.topIsps === 'object' ? srv.topIsps : local.topIsps || {},
    connectionTypes: srv.connectionTypes && typeof srv.connectionTypes === 'object' ? srv.connectionTypes : local.connectionTypes || {},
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
    dbSyncStatus: dbSyncStatus || local.dbSyncStatus,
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
    recentSessions: mergedSessions,
    featureUsage: {
      aiTailor: Math.max(Number(srv.featureUsage?.aiTailor) || 0, local.featureUsage?.aiTailor || 0),
      atsRadar: Math.max(Number(srv.featureUsage?.atsRadar) || 0, local.featureUsage?.atsRadar || 0),
      coverLetter: Math.max(Number(srv.featureUsage?.coverLetter) || 0, local.featureUsage?.coverLetter || 0),
      interviewSim: Math.max(Number(srv.featureUsage?.interviewSim) || 0, local.featureUsage?.interviewSim || 0),
      rawImport: Math.max(Number(srv.featureUsage?.rawImport) || 0, local.featureUsage?.rawImport || 0)
    },
    lastUpdated: srv.lastUpdated || local.lastUpdated || new Date().toISOString()
  };

  return enrichAggregatesFromSessions(base, mergedSessions);
}

export async function fetchServerTelemetry(): Promise<FrontendTelemetryData> {
  const local = getFrontendTelemetry();
  const dbRes = await fetchPersistentAnalyticsSessions();
  const enrichedDbSessions = await enrichMissingSessionCountries(dbRes.sessions);
  const dbSyncStatus = {
    connected: dbRes.connected,
    sessionsCount: enrichedDbSessions.length,
    error: dbRes.error,
    lastSyncedAt: new Date().toISOString()
  };
  try {
    const overview = await adminApiFetch('/api/admin/overview', { method: 'GET' });
    const srv = overview?.telemetry;
    if (srv && typeof srv === 'object') {
      const merged = mergeTelemetryPayload(
        srv,
        {
          ...local,
          recentSessions: [...enrichedDbSessions, ...(local.recentSessions || [])]
        },
        dbSyncStatus
      );
      setStored('curriculopro_frontend_telemetry', merged);
      return merged;
    }
  } catch {
    // fallback to Firestore + local
  }
  const mergedFallback = mergeTelemetryPayload(
    {},
    {
      ...local,
      recentSessions: [...enrichedDbSessions, ...(local.recentSessions || [])]
    },
    dbSyncStatus
  );
  return mergedFallback;
}

export async function fetchLiveAnalytics(): Promise<FrontendTelemetryData | null> {
  const local = getFrontendTelemetry();
  const dbRes = await fetchPersistentAnalyticsSessions();
  const enrichedDbSessions = await enrichMissingSessionCountries(dbRes.sessions);
  const dbSyncStatus = {
    connected: dbRes.connected,
    sessionsCount: enrichedDbSessions.length,
    error: dbRes.error,
    lastSyncedAt: new Date().toISOString()
  };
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
          recentSessions: [...enrichedDbSessions, ...(local.recentSessions || [])]
        },
        dbSyncStatus
      );
      setStored('curriculopro_frontend_telemetry', merged);
      return merged;
    }
  } catch {
    // return Firestore-backed telemetry if server endpoint fails transiently
    if (enrichedDbSessions.length > 0) {
      return mergeTelemetryPayload(
        {},
        {
          ...local,
          recentSessions: [...enrichedDbSessions, ...(local.recentSessions || [])]
        },
        dbSyncStatus
      );
    }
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
  userType: 'guest' as 'guest' | 'free' | 'paid' | 'admin',
  userEmail: '',
  userName: '',
  ip: '',
  country: '',
  countrySource: 'unknown' as 'geoip' | 'header' | 'timezone' | 'unknown',
  region: '',
  city: '',
  postal: '',
  latitude: undefined as number | undefined,
  longitude: undefined as number | undefined,
  timezone: '',
  isp: '',
  org: '',
  asn: '',
  connectionType: '',
  screenResolution: '',
  language: '',
  source: 'Direto',
  referrer: '',
  utmCampaign: '',
  currentPage: 'home',
  lastAction: '',
  lastStage: 'home',
  stagesReached: [] as string[],
  recentClicks: [] as string[],
  pageViewsCount: 0,
  clicksCount: 0,
  startedCv: false,
  completedCv: false,
  exportedWord: false,
  exportedPdf: false,
  openedCheckout: false,
  abandoned: false,
  dropOffReason: '',
  registered: false,
  sentStages: new Set<string>(),
  finalized: false,
  eventsWrittenCount: 0,
  lastFirestoreSyncMs: 0
};

function sanitizeRuleId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function makeAnalyticsEventId(prefix = 'evt'): string {
  return sanitizeRuleId(
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    prefix
  );
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function deriveClientTrafficSource(referrer: string, utmSource: string): string {
  if (utmSource) return utmSource.trim().slice(0, 100);
  if (!referrer) return 'Direto';
  try {
    const u = new URL(referrer);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    if (!host || (typeof window !== 'undefined' && host === window.location.hostname.replace(/^www\./i, '').toLowerCase())) {
      return 'Direto';
    }
    if (/google\./.test(host)) return 'Google';
    if (/bing\./.test(host)) return 'Bing';
    if (/yahoo\./.test(host)) return 'Yahoo';
    if (/instagram\./.test(host)) return 'Instagram';
    if (/facebook\.|fb\./.test(host)) return 'Facebook';
    if (/linkedin\.|lnkd\.in/.test(host)) return 'LinkedIn';
    if (/tiktok\./.test(host)) return 'TikTok';
    if (/youtube\.|youtu\.be/.test(host)) return 'YouTube';
    if (/whatsapp\.|wa\.me/.test(host)) return 'WhatsApp';
    if (/twitter\.|x\.com|t\.co/.test(host)) return 'X / Twitter';
    if (/chatgpt\.|openai\./.test(host)) return 'ChatGPT';
    return host.slice(0, 100);
  } catch {
    return 'Direto';
  }
}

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
    if (existing) return sanitizeRuleId(existing, 'vis');
    const created = sanitizeRuleId(
      `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      'vis'
    );
    localStorage.setItem('curriculo_visitor_id', created);
    return created;
  } catch {
    return sanitizeRuleId(`vis_${Math.random().toString(36).slice(2, 10)}`, 'vis');
  }
}

function getOrCreateSessionMeta(): { sessionId: string; startedAtMs: number } {
  const nowMs = Date.now();
  if (typeof window === 'undefined') {
    return { sessionId: sanitizeRuleId(`sess_${nowMs}`, 'sess'), startedAtMs: nowMs };
  }
  try {
    const rawMeta = sessionStorage.getItem('curriculo_session_meta_v2');
    if (rawMeta) {
      const parsed = JSON.parse(rawMeta);
      if (parsed?.sessionId && typeof parsed.startedAtMs === 'number' && Number.isFinite(parsed.startedAtMs)) {
        return {
          sessionId: sanitizeRuleId(parsed.sessionId, 'sess'),
          startedAtMs: parsed.startedAtMs
        };
      }
    }
    const createdId = sanitizeRuleId(
      `sess_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      'sess'
    );
    sessionStorage.setItem('curriculo_session_meta_v2', JSON.stringify({ sessionId: createdId, startedAtMs: nowMs }));
    sessionStorage.setItem('curriculo_session_id', createdId);
    return { sessionId: createdId, startedAtMs: nowMs };
  } catch {
    return {
      sessionId: sanitizeRuleId(`sess_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 8)}`, 'sess'),
      startedAtMs: nowMs
    };
  }
}

const TZ_COUNTRY_HINTS: Record<string, string> = {
  // Lusofonia & África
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
  'America/Maceio': 'BR',
  'America/Araguaina': 'BR',
  'America/Santarem': 'BR',
  'America/Noronha': 'BR',
  'Africa/Maputo': 'MZ',
  'Atlantic/Cape_Verde': 'CV',
  'Africa/Bissau': 'GW',
  'Africa/Sao_Tome': 'ST',
  'Africa/Johannesburg': 'ZA',
  'Africa/Windhoek': 'NA',
  'Africa/Kinshasa': 'CD',
  'Africa/Lubumbashi': 'CD',
  'Africa/Lagos': 'NG',
  'Africa/Cairo': 'EG',
  'Africa/Nairobi': 'KE',
  'Africa/Casablanca': 'MA',
  'Africa/El_Aaiun': 'MA',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Africa/Accra': 'GH',
  'Africa/Dakar': 'SN',
  'Africa/Abidjan': 'CI',
  'Africa/Addis_Ababa': 'ET',
  'Africa/Kampala': 'UG',
  'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Lusaka': 'ZM',
  'Africa/Harare': 'ZW',
  'Africa/Gaborone': 'BW',
  'Africa/Douala': 'CM',
  // América do Norte (EUA & Canadá)
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Detroit': 'US',
  'America/Anchorage': 'US',
  'America/Juneau': 'US',
  'America/Boise': 'US',
  'America/Nome': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/Regina': 'CA',
  'America/St_Johns': 'CA',
  'America/Moncton': 'CA',
  'America/Whitehorse': 'CA',
  'America/Yellowknife': 'CA',
  // América Latina
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Tijuana': 'MX',
  'America/Cancun': 'MX',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'America/Montevideo': 'UY',
  'America/Asuncion': 'PY',
  'America/La_Paz': 'BO',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/Costa_Rica': 'CR',
  'America/Panama': 'PA',
  // Europa
  'Europe/London': 'GB',
  'Europe/Belfast': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Berlin': 'DE',
  'Europe/Busingen': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Zurich': 'CH',
  'Europe/Brussels': 'BE',
  'Europe/Amsterdam': 'NL',
  'Europe/Dublin': 'IE',
  'Europe/Luxembourg': 'LU',
  'Europe/Vienna': 'AT',
  'Europe/Warsaw': 'PL',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI',
  'Europe/Prague': 'CZ',
  'Europe/Budapest': 'HU',
  'Europe/Athens': 'GR',
  'Europe/Bucharest': 'RO',
  'Europe/Sofia': 'BG',
  'Europe/Istanbul': 'TR',
  'Europe/Kiev': 'UA',
  'Europe/Kyiv': 'UA',
  'Europe/Moscow': 'RU',
  // Médio Oriente & Ásia / Pacífico (incl. Israel & Taiwan)
  'Asia/Jerusalem': 'IL',
  'Asia/Tel_Aviv': 'IL',
  'Asia/Taipei': 'TW',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Macau': 'MO',
  'Asia/Hong_Kong': 'HK',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Singapore': 'SG',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Shanghai': 'CN',
  'Asia/Chongqing': 'CN',
  'Asia/Bangkok': 'TH',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Pacific/Auckland': 'NZ'
};

function inferCountryFromTimezone(tzOverride?: string): string {
  try {
    const tz = (tzOverride || Intl.DateTimeFormat().resolvedOptions().timeZone || '').trim();
    if (!tz) return '';
    if (TZ_COUNTRY_HINTS[tz]) return TZ_COUNTRY_HINTS[tz];
    if (tz.startsWith('America/Argentina/')) return 'AR';
    if (tz.startsWith('America/Indiana/') || tz.startsWith('America/Kentucky/') || tz.startsWith('US/')) return 'US';
    if (tz.startsWith('Canada/')) return 'CA';
    if (tz.startsWith('Australia/')) return 'AU';
    if (tz.startsWith('Brazil/')) return 'BR';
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

function recordStageInState(stage: string) {
  const clean = String(stage || '').trim().slice(0, 64);
  if (!clean) return;
  sessionTrackerState.lastStage = clean;
  if (!sessionTrackerState.stagesReached.includes(clean)) {
    sessionTrackerState.stagesReached = [...sessionTrackerState.stagesReached, clean].slice(-24);
  }
}

function buildAnalyticsSessionPayload(extra?: Record<string, any>): Record<string, any> {
  const countryCode = (sessionTrackerState.country || inferCountryFromTimezone() || 'ZZ').toUpperCase().slice(0, 10);
  const countrySource: 'geoip' | 'header' | 'timezone' | 'unknown' =
    sessionTrackerState.countrySource === 'geoip'
      ? 'geoip'
      : sessionTrackerState.countrySource === 'header'
      ? 'header'
      : countryCode !== 'ZZ'
      ? 'timezone'
      : 'unknown';

  const base: Record<string, any> = {
    sessionId: sanitizeRuleId(sessionTrackerState.sessionId, 'sess'),
    visitorId: String(sessionTrackerState.visitorId || 'anon').slice(0, 128),
    userType: sessionTrackerState.userType || (sessionTrackerState.registered ? 'free' : 'guest'),
    country: countryCode,
    countrySource,
    device: sessionTrackerState.device,
    os: String(sessionTrackerState.os || 'Outro').slice(0, 50),
    browser: String(sessionTrackerState.browser || 'Outro').slice(0, 50),
    startedAt: new Date(sessionTrackerState.startedAtMs).toISOString(),
    lastActiveAt: new Date().toISOString(),
    lastStage: String(sessionTrackerState.lastStage || 'home').slice(0, 64),
    currentPage: String(sessionTrackerState.currentPage || sessionTrackerState.lastStage || 'home').slice(0, 64),
    stagesReached: sessionTrackerState.stagesReached.slice(-24),
    recentClicks: sessionTrackerState.recentClicks.slice(0, 25),
    pageViewsCount: Math.max(0, Math.round(sessionTrackerState.pageViewsCount)),
    clicksCount: Math.max(0, Math.round(sessionTrackerState.clicksCount)),
    durationSec: Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000)),
    registered: Boolean(sessionTrackerState.registered),
    startedCv: Boolean(sessionTrackerState.startedCv),
    completedCv: Boolean(sessionTrackerState.completedCv),
    openedCheckout: Boolean(sessionTrackerState.openedCheckout),
    exportedWord: Boolean(sessionTrackerState.exportedWord),
    exportedPdf: Boolean(sessionTrackerState.exportedPdf),
    abandoned: Boolean(sessionTrackerState.abandoned)
  };

  if (sessionTrackerState.userEmail) base.userEmail = sessionTrackerState.userEmail.slice(0, 180);
  if (sessionTrackerState.userName) base.userName = sessionTrackerState.userName.slice(0, 120);
  if (sessionTrackerState.ip) base.ip = sessionTrackerState.ip.slice(0, 80);
  if (sessionTrackerState.region) base.region = sessionTrackerState.region.slice(0, 80);
  if (sessionTrackerState.city) base.city = sessionTrackerState.city.slice(0, 100);
  if (sessionTrackerState.postal) base.postal = sessionTrackerState.postal.slice(0, 32);
  if (typeof sessionTrackerState.latitude === 'number' && Number.isFinite(sessionTrackerState.latitude) && sessionTrackerState.latitude >= -90 && sessionTrackerState.latitude <= 90) {
    base.latitude = sessionTrackerState.latitude;
  }
  if (typeof sessionTrackerState.longitude === 'number' && Number.isFinite(sessionTrackerState.longitude) && sessionTrackerState.longitude >= -180 && sessionTrackerState.longitude <= 180) {
    base.longitude = sessionTrackerState.longitude;
  }
  if (sessionTrackerState.timezone) base.timezone = sessionTrackerState.timezone.slice(0, 64);
  if (sessionTrackerState.isp) base.isp = sessionTrackerState.isp.slice(0, 120);
  if (sessionTrackerState.org) base.org = sessionTrackerState.org.slice(0, 120);
  if (sessionTrackerState.asn) base.asn = sessionTrackerState.asn.slice(0, 48);
  if (sessionTrackerState.connectionType) base.connectionType = sessionTrackerState.connectionType.slice(0, 32);
  if (sessionTrackerState.screenResolution) base.screenResolution = sessionTrackerState.screenResolution.slice(0, 32);
  if (sessionTrackerState.language) base.language = sessionTrackerState.language.slice(0, 24);
  if (sessionTrackerState.source) base.source = sessionTrackerState.source.slice(0, 100);
  if (sessionTrackerState.referrer) base.referrer = sessionTrackerState.referrer.slice(0, 240);
  if (sessionTrackerState.utmCampaign) base.utmCampaign = sessionTrackerState.utmCampaign.slice(0, 100);
  if (sessionTrackerState.lastAction) base.lastAction = sessionTrackerState.lastAction.slice(0, 140);
  if (sessionTrackerState.dropOffReason) base.dropOffReason = sessionTrackerState.dropOffReason.slice(0, 80);

  return stripUndefined({ ...base, ...(extra || {}) });
}

function persistAnalyticsSessionToFirestore(force = false, extra?: Record<string, any>) {
  if (typeof window === 'undefined' || !sessionTrackerState.sessionId) return;
  const now = Date.now();
  if (!force && now - sessionTrackerState.lastFirestoreSyncMs < 1000) return;
  sessionTrackerState.lastFirestoreSyncMs = now;
  try {
    const sid = sanitizeRuleId(sessionTrackerState.sessionId, 'sess');
    const ref = doc(db, 'analyticsSessions', sid);
    const data = buildAnalyticsSessionPayload(extra);
    void setDoc(ref, data, { merge: true }).catch((err) => {
      console.warn('[Analytics DB] Falha ao guardar sessão no Firestore:', err?.code || err?.message || err);
    });
  } catch (err: any) {
    console.warn('[Analytics DB] Erro local ao preparar sessão:', err?.message || err);
  }
}

function persistAnalyticsEventsBatch(
  events: Array<{
    type: AnalyticsHistoryEvent['type'];
    page: string;
    target?: string;
    label?: string;
    category?: string;
    timestamp?: string;
  }>
) {
  if (typeof window === 'undefined' || !sessionTrackerState.sessionId || events.length === 0) return;
  const remainingQuota = 200 - sessionTrackerState.eventsWrittenCount;
  const sid = sanitizeRuleId(sessionTrackerState.sessionId, 'sess');
  const sessionRef = doc(db, 'analyticsSessions', sid);
  const sessionPayload = buildAnalyticsSessionPayload();
  sessionTrackerState.lastFirestoreSyncMs = Date.now();

  if (remainingQuota <= 0) {
    void setDoc(sessionRef, sessionPayload, { merge: true }).catch(() => {});
    return;
  }

  try {
    const batch = writeBatch(db);
    // Upsert parent session atomically so existsAfter() in Firestore rules always passes
    batch.set(sessionRef, sessionPayload, { merge: true });
    const slice = events.slice(0, Math.min(20, remainingQuota));
    const country = sessionPayload.country as string;
    const ip = sessionTrackerState.ip ? sessionTrackerState.ip.slice(0, 80) : undefined;
    const city = sessionTrackerState.city ? sessionTrackerState.city.slice(0, 100) : undefined;

    for (const ev of slice) {
      const evId = makeAnalyticsEventId(ev.type);
      const evRef = doc(db, 'analyticsSessions', sid, 'events', evId);
      const evPayload = stripUndefined({
        id: evId,
        sessionId: sid,
        visitorId: String(sessionTrackerState.visitorId || 'anon').slice(0, 128),
        type: ev.type,
        timestamp: ev.timestamp || new Date().toISOString(),
        page: String(ev.page || sessionTrackerState.currentPage || 'home').slice(0, 64),
        target: ev.target ? String(ev.target).slice(0, 100) : undefined,
        label: ev.label ? String(ev.label).slice(0, 140) : undefined,
        category: ev.category ? String(ev.category).slice(0, 48) : undefined,
        ip,
        country,
        city
      });
      batch.set(evRef, evPayload);
    }

    sessionTrackerState.eventsWrittenCount += slice.length;
    void batch.commit().catch((err) => {
      console.warn('[Analytics DB] Falha ao guardar eventos no Firestore:', err?.code || err?.message || err);
    });
  } catch (err: any) {
    console.warn('[Analytics DB] Erro ao montar lote de eventos:', err?.message || err);
  }
}

export async function fetchPersistentAnalyticsSessions(): Promise<{
  sessions: TrackedSessionSummary[];
  connected: boolean;
  error?: string;
}> {
  const mapSnap = (snap: any): TrackedSessionSummary[] => {
    const list: TrackedSessionSummary[] = [];
    snap.forEach((d: any) => {
      const data = d.data() as any;
      if (!data || !data.sessionId) return;
      const hasIdentity = Boolean((data.userEmail && String(data.userEmail).trim()) || data.userType === 'paid' || data.userType === 'admin');
      const normalizedUserType = !hasIdentity && data.userType === 'free' ? 'guest' : data.userType || (hasIdentity ? 'free' : 'guest');
      let resolvedCountry = String(data.country || 'ZZ').toUpperCase();
      let resolvedCountrySource = data.countrySource || 'unknown';
      if ((resolvedCountry === 'ZZ' || resolvedCountry === 'XX') && data.timezone) {
        const inferred = inferCountryFromTimezone(String(data.timezone));
        if (inferred) {
          resolvedCountry = inferred;
          resolvedCountrySource = 'timezone';
        }
      }
      list.push({
        sessionId: String(data.sessionId),
        visitorId: String(data.visitorId || 'anon'),
        userType: normalizedUserType,
        userEmail: data.userEmail || undefined,
        userName: data.userName || undefined,
        ip: data.ip || undefined,
        country: resolvedCountry,
        countrySource: resolvedCountrySource,
        region: data.region || undefined,
        city: data.city || undefined,
        postal: data.postal || undefined,
        latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
        longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
        timezone: data.timezone || undefined,
        isp: data.isp || undefined,
        org: data.org || undefined,
        asn: data.asn || undefined,
        connectionType: data.connectionType || undefined,
        screenResolution: data.screenResolution || undefined,
        language: data.language || undefined,
        source: data.source || 'Direto',
        referrer: data.referrer || undefined,
        utmCampaign: data.utmCampaign || undefined,
        device: data.device || 'desktop',
        os: data.os || 'Outro',
        browser: data.browser || 'Outro',
        startedAt: data.startedAt || new Date().toISOString(),
        lastActiveAt: data.lastActiveAt || data.startedAt || new Date().toISOString(),
        lastStage: data.lastStage || 'home',
        currentPage: data.currentPage || data.lastStage || 'home',
        lastAction: data.lastAction || undefined,
        stagesReached: Array.isArray(data.stagesReached) ? data.stagesReached : [],
        recentClicks: Array.isArray(data.recentClicks) ? data.recentClicks : [],
        pageViewsCount: Number(data.pageViewsCount) || 0,
        clicksCount: Number(data.clicksCount) || 0,
        registered: Boolean(hasIdentity),
        startedCv: Boolean(data.startedCv),
        completedCv: Boolean(data.completedCv),
        openedCheckout: Boolean(data.openedCheckout),
        exportedWord: Boolean(data.exportedWord),
        exportedPdf: Boolean(data.exportedPdf),
        abandoned: Boolean(data.abandoned),
        dropOffReason: data.dropOffReason || undefined,
        durationSec: Number(data.durationSec) || 0
      });
    });
    return list.sort(
      (a, b) => new Date(b.lastActiveAt || b.startedAt).getTime() - new Date(a.lastActiveAt || a.startedAt).getTime()
    );
  };

  try {
    const q = query(collection(db, 'analyticsSessions'), orderBy('lastActiveAt', 'desc'), limit(1500));
    const snap = await getDocs(q);
    return { sessions: mapSnap(snap), connected: true };
  } catch (err: any) {
    try {
      const fallbackQ = query(collection(db, 'analyticsSessions'), limit(1500));
      const snap = await getDocs(fallbackQ);
      return { sessions: mapSnap(snap), connected: true };
    } catch (fallbackErr: any) {
      return {
        sessions: [],
        connected: false,
        error: fallbackErr?.code || fallbackErr?.message || err?.code || err?.message || 'Erro de permissão no Firestore'
      };
    }
  }
}

const resolvedGeoBackfillCache = new Map<string, any>();
async function enrichMissingSessionCountries(
  sessions: TrackedSessionSummary[]
): Promise<TrackedSessionSummary[]> {
  if (!sessions.length) return sessions;
  const ipsToLookup = Array.from(
    new Set(
      sessions
        .filter((s) => (s.country === 'ZZ' || s.country === 'XX' || !s.country) && s.ip && s.ip !== 'local' && !resolvedGeoBackfillCache.has(s.ip))
        .map((s) => String(s.ip))
    )
  ).slice(0, 15);

  if (ipsToLookup.length > 0) {
    try {
      const res = await adminApiFetch('/api/admin/analytics/resolve-ips', {
        method: 'POST',
        body: JSON.stringify({ ips: ipsToLookup })
      });
      if (res?.resolved && typeof res.resolved === 'object') {
        for (const [ip, geo] of Object.entries(res.resolved)) {
          resolvedGeoBackfillCache.set(ip, geo);
        }
      }
    } catch {
      // non-blocking
    }
  }

  const updatesForFirestore: Array<{ sid: string; patch: Record<string, any> }> = [];
  const next = sessions.map((s) => {
    const curCountry = (s.country || 'ZZ').toUpperCase();
    if (curCountry !== 'ZZ' && curCountry !== 'XX') return s;
    const geo = s.ip ? resolvedGeoBackfillCache.get(s.ip) : null;
    if (geo && geo.country && geo.country !== 'XX' && geo.country !== 'ZZ') {
      const patch: Record<string, any> = {
        country: geo.country,
        countrySource: geo.countrySource || 'geoip'
      };
      if (geo.region && !s.region) patch.region = geo.region;
      if (geo.city && !s.city) patch.city = geo.city;
      if (geo.isp && !s.isp) patch.isp = geo.isp;
      if (geo.org && !s.org) patch.org = geo.org;
      if (geo.asn && !s.asn) patch.asn = geo.asn;
      if (geo.timezone && !s.timezone) patch.timezone = geo.timezone;
      if (typeof geo.latitude === 'number' && s.latitude === undefined) patch.latitude = geo.latitude;
      if (typeof geo.longitude === 'number' && s.longitude === undefined) patch.longitude = geo.longitude;
      updatesForFirestore.push({ sid: s.sessionId, patch });
      return { ...s, ...patch };
    }
    const tzCountry = s.timezone ? inferCountryFromTimezone(s.timezone) : '';
    if (tzCountry) {
      const patch = { country: tzCountry, countrySource: 'timezone' as const };
      updatesForFirestore.push({ sid: s.sessionId, patch });
      return { ...s, ...patch };
    }
    return s;
  });

  if (updatesForFirestore.length > 0) {
    void Promise.all(
      updatesForFirestore.slice(0, 20).map(({ sid, patch }) =>
        setDoc(doc(db, 'analyticsSessions', sanitizeRuleId(sid, 'sess')), stripUndefined(patch), { merge: true }).catch(
          () => {}
        )
      )
    );
  }
  return next;
}

export async function fetchVisitorEventsHistory(sessionIds: string[]): Promise<AnalyticsHistoryEvent[]> {
  const uniqueIds = Array.from(new Set(sessionIds.filter(Boolean).map((id) => sanitizeRuleId(id, 'sess')))).slice(0, 8);
  if (uniqueIds.length === 0) return [];

  const results = await Promise.all(
    uniqueIds.map(async (sid) => {
      try {
        const q = query(
          collection(db, 'analyticsSessions', sid, 'events'),
          orderBy('timestamp', 'desc'),
          limit(120)
        );
        const snap = await getDocs(q);
        const out: AnalyticsHistoryEvent[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          if (!data || !data.timestamp) return;
          out.push({
            id: String(data.id || d.id),
            sessionId: String(data.sessionId || sid),
            visitorId: String(data.visitorId || 'anon'),
            type: data.type || 'click',
            timestamp: String(data.timestamp),
            page: String(data.page || 'home'),
            target: data.target || undefined,
            label: data.label || undefined,
            category: data.category || undefined,
            ip: data.ip || undefined,
            country: data.country || undefined,
            city: data.city || undefined
          });
        });
        return out;
      } catch {
        try {
          const qFallback = query(collection(db, 'analyticsSessions', sid, 'events'), limit(120));
          const snap = await getDocs(qFallback);
          const out: AnalyticsHistoryEvent[] = [];
          snap.forEach((d) => {
            const data = d.data() as any;
            if (!data || !data.timestamp) return;
            out.push({
              id: String(data.id || d.id),
              sessionId: String(data.sessionId || sid),
              visitorId: String(data.visitorId || 'anon'),
              type: data.type || 'click',
              timestamp: String(data.timestamp),
              page: String(data.page || 'home'),
              target: data.target || undefined,
              label: data.label || undefined,
              category: data.category || undefined,
              ip: data.ip || undefined,
              country: data.country || undefined,
              city: data.city || undefined
            });
          });
          return out;
        } catch {
          return [] as AnalyticsHistoryEvent[];
        }
      }
    })
  );

  return results
    .flat()
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

function applyServerContext(ctx: any) {
  if (!ctx || typeof ctx !== 'object') return;
  let changed = false;
  if (ctx.ip && ctx.ip !== 'desconhecido' && ctx.ip !== sessionTrackerState.ip) {
    sessionTrackerState.ip = String(ctx.ip).slice(0, 80);
    changed = true;
  }
  const srcRank = (s?: string) => (s === 'geoip' ? 4 : s === 'header' ? 3 : s === 'timezone' ? 2 : 1);
  if (
    ctx.country &&
    ctx.country !== 'ZZ' &&
    ctx.country !== 'XX' &&
    (ctx.country !== sessionTrackerState.country || srcRank(ctx.countrySource) > srcRank(sessionTrackerState.countrySource))
  ) {
    sessionTrackerState.country = String(ctx.country).toUpperCase().slice(0, 10);
    changed = true;
  }
  if (ctx.countrySource && ctx.countrySource !== 'unknown' && srcRank(ctx.countrySource) >= srcRank(sessionTrackerState.countrySource) && ctx.countrySource !== sessionTrackerState.countrySource) {
    sessionTrackerState.countrySource = ctx.countrySource;
    changed = true;
  }
  if (ctx.region && ctx.region !== sessionTrackerState.region) {
    sessionTrackerState.region = String(ctx.region).slice(0, 80);
    changed = true;
  }
  if (ctx.city && ctx.city !== sessionTrackerState.city) {
    sessionTrackerState.city = String(ctx.city).slice(0, 100);
    changed = true;
  }
  if (ctx.postal && ctx.postal !== sessionTrackerState.postal) {
    sessionTrackerState.postal = String(ctx.postal).slice(0, 32);
    changed = true;
  }
  if (typeof ctx.latitude === 'number' && Number.isFinite(ctx.latitude) && ctx.latitude !== sessionTrackerState.latitude) {
    sessionTrackerState.latitude = ctx.latitude;
    changed = true;
  }
  if (typeof ctx.longitude === 'number' && Number.isFinite(ctx.longitude) && ctx.longitude !== sessionTrackerState.longitude) {
    sessionTrackerState.longitude = ctx.longitude;
    changed = true;
  }
  if (ctx.timezone && ctx.timezone !== sessionTrackerState.timezone) {
    sessionTrackerState.timezone = String(ctx.timezone).slice(0, 64);
    changed = true;
  }
  if (ctx.isp && ctx.isp !== sessionTrackerState.isp) {
    sessionTrackerState.isp = String(ctx.isp).slice(0, 120);
    changed = true;
  }
  if (ctx.org && ctx.org !== sessionTrackerState.org) {
    sessionTrackerState.org = String(ctx.org).slice(0, 120);
    changed = true;
  }
  if (ctx.asn && ctx.asn !== sessionTrackerState.asn) {
    sessionTrackerState.asn = String(ctx.asn).slice(0, 48);
    changed = true;
  }
  if (ctx.source && ctx.source !== 'Direto' && ctx.source !== sessionTrackerState.source) {
    sessionTrackerState.source = String(ctx.source).slice(0, 100);
    changed = true;
  }
  if (ctx.userType && pickUserTypeRank(ctx.userType) > pickUserTypeRank(sessionTrackerState.userType)) {
    sessionTrackerState.userType = ctx.userType;
    if (ctx.userType !== 'guest') sessionTrackerState.registered = true;
    changed = true;
  }
  if (ctx.userEmail && !sessionTrackerState.userEmail) {
    sessionTrackerState.userEmail = String(ctx.userEmail).slice(0, 180);
    sessionTrackerState.registered = true;
    changed = true;
  }
  if (ctx.userName && !sessionTrackerState.userName) {
    sessionTrackerState.userName = String(ctx.userName).slice(0, 120);
    changed = true;
  }
  if (changed) {
    persistAnalyticsSessionToFirestore(true);
  }
}

function sendTelemetryBeacon(
  payload: Record<string, any>,
  opts?: { skipFirestoreSession?: boolean; forceFirestoreSession?: boolean }
): void {
  if (typeof window === 'undefined') return;
  if (!opts?.skipFirestoreSession) {
    persistAnalyticsSessionToFirestore(Boolean(opts?.forceFirestoreSession));
  }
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
    })
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (json?.context) {
          applyServerContext(json.context);
        }
      })
      .catch(() => {});
  } catch {
    // non-blocking
  }
}

function flushClickBatch(useBeacon = false): void {
  if (clickFlushTimer) {
    clearTimeout(clickFlushTimer);
    clickFlushTimer = null;
  }
  if (pendingClickBatch.length === 0) return;
  const batch = pendingClickBatch.splice(0, 20);

  // Persist every single click into Firestore /analyticsSessions/{sid}/events atomically
  persistAnalyticsEventsBatch(
    batch.map((c) => ({
      type: 'click' as const,
      page: c.page,
      target: c.target,
      label: c.label,
      category: c.category,
      timestamp: c.ts
    }))
  );

  const payload = {
    type: 'clicks_batch',
    sessionId: sessionTrackerState.sessionId,
    visitorId: sessionTrackerState.visitorId,
    countryHint: inferCountryFromTimezone(),
    clicks: batch
  };

  if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
    try {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      navigator.sendBeacon('/api/telemetry/event', blob);
      return;
    } catch {
      // fallback to fetch keepalive
    }
  }

  sendTelemetryBeacon(payload, { skipFirestoreSession: true });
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
  const safeLabel = String(label || safeTarget).trim().replace(/\s+/g, ' ').slice(0, 120);
  const safeCategory = String(category || 'interacao').trim().slice(0, 40);
  const safePage = String(page || lastTrackedPage || sessionTrackerState.currentPage || 'home').slice(0, 60);
  if (!safeTarget) return;

  const fp = `${safePage}|${safeTarget}`;
  const now = Date.now();
  if (fp === lastClickFingerprint && now - lastClickAtMs < 350) return;
  lastClickFingerprint = fp;
  lastClickAtMs = now;

  sessionTrackerState.clicksCount += 1;
  sessionTrackerState.lastAction = safeLabel;
  sessionTrackerState.currentPage = safePage;
  sessionTrackerState.recentClicks = [
    safeLabel,
    ...sessionTrackerState.recentClicks.filter((item) => item !== safeLabel)
  ].slice(0, 25);

  pendingClickBatch.push({
    target: safeTarget,
    category: safeCategory,
    label: safeLabel,
    page: safePage,
    ts: new Date(now).toISOString()
  });

  if (pendingClickBatch.length >= 6) {
    flushClickBatch(false);
  } else if (!clickFlushTimer) {
    clickFlushTimer = setTimeout(() => flushClickBatch(false), 1200);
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

    const el = rawTarget.closest(
      '[data-track], button, a, [role="tab"], [role="button"], label, summary, [class*="cursor-pointer"]'
    ) as HTMLElement | null;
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
      (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70);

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
    trackTelemetryClick(explicitTrack || slug || category, category, rawLabel.slice(0, 100), currentPage);
  };

  const handleFlush = () => flushClickBatch(true);
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushClickBatch(true);
  };

  document.addEventListener('click', handleClick, { capture: true, passive: true });
  window.addEventListener('pagehide', handleFlush);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    document.removeEventListener('click', handleClick, true);
    window.removeEventListener('pagehide', handleFlush);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    flushClickBatch(true);
    clickTrackingInitialized = false;
  };
}

export function trackPageView(page: string): void {
  if (typeof window === 'undefined') return;
  const cleanPage = String(page || 'home').trim().slice(0, 60);
  if (!cleanPage || cleanPage === lastTrackedPage) return;
  lastTrackedPage = cleanPage;
  initTelemetrySession();
  sessionTrackerState.currentPage = cleanPage;
  sessionTrackerState.pageViewsCount += 1;
  recordStageInState(cleanPage);

  persistAnalyticsEventsBatch([
    {
      type: 'page_view',
      page: cleanPage,
      label: `Visitou ${cleanPage}`,
      category: 'navegacao'
    }
  ]);

  sendTelemetryBeacon(
    {
      type: 'page_view',
      sessionId: sessionTrackerState.sessionId,
      visitorId: sessionTrackerState.visitorId,
      page: cleanPage,
      countryHint: inferCountryFromTimezone(),
      language: navigator.language || ''
    },
    { skipFirestoreSession: true }
  );
}

function detectClientNetworkAndScreen(): { timezone: string; connectionType: string; screenResolution: string } {
  let timezone = '';
  let connectionType = '';
  let screenResolution = '';
  try {
    timezone = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').slice(0, 64);
  } catch {
    // ignore
  }
  try {
    const navConn = (navigator as any)?.connection || (navigator as any)?.mozConnection || (navigator as any)?.webkitConnection;
    const rawConn = navConn?.effectiveType || navConn?.type || '';
    if (rawConn) connectionType = String(rawConn).slice(0, 32);
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.screen?.width && window.screen?.height) {
      screenResolution = `${window.screen.width}x${window.screen.height}`.slice(0, 32);
    } else if (typeof window !== 'undefined') {
      screenResolution = `${window.innerWidth}x${window.innerHeight}`.slice(0, 32);
    }
  } catch {
    // ignore
  }
  return { timezone, connectionType, screenResolution };
}

export function sendTelemetryHeartbeat(currentPage?: string): void {
  if (typeof window === 'undefined') return;
  if (document.visibilityState === 'hidden') return;
  initTelemetrySession();
  const page = String(currentPage || lastTrackedPage || sessionTrackerState.currentPage || 'home').trim().slice(0, 60);
  sessionTrackerState.currentPage = page;
  const shouldSyncFirestore = Date.now() - sessionTrackerState.lastFirestoreSyncMs >= 60000;
  sendTelemetryBeacon(
    {
      type: 'heartbeat',
      sessionId: sessionTrackerState.sessionId,
      visitorId: sessionTrackerState.visitorId,
      currentPage: page,
      device: sessionTrackerState.device,
      os: sessionTrackerState.os,
      browser: sessionTrackerState.browser,
      countryHint: inferCountryFromTimezone(),
      timezone: sessionTrackerState.timezone,
      connectionType: sessionTrackerState.connectionType,
      screenResolution: sessionTrackerState.screenResolution,
      language: navigator.language || '',
      durationSec: Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000))
    },
    { skipFirestoreSession: !shouldSyncFirestore, forceFirestoreSession: shouldSyncFirestore }
  );
}

export function initTelemetrySession(): void {
  if (typeof window === 'undefined' || sessionTrackerState.initialized) return;
  sessionTrackerState.initialized = true;
  sessionTrackerState.visitorId = getOrCreateVisitorId();
  const meta = getOrCreateSessionMeta();
  sessionTrackerState.sessionId = meta.sessionId;
  sessionTrackerState.startedAtMs = meta.startedAtMs;
  const env = detectClientEnvironment();
  const netAndScreen = detectClientNetworkAndScreen();
  sessionTrackerState.device = env.device;
  sessionTrackerState.os = env.os;
  sessionTrackerState.browser = env.browser;
  sessionTrackerState.timezone = netAndScreen.timezone;
  sessionTrackerState.connectionType = netAndScreen.connectionType;
  sessionTrackerState.screenResolution = netAndScreen.screenResolution;
  const { utmSource, utmCampaign } = getUtmParams();
  const countryHint = inferCountryFromTimezone();
  sessionTrackerState.country = countryHint || 'ZZ';
  sessionTrackerState.countrySource = countryHint ? 'timezone' : 'unknown';
  sessionTrackerState.language = (navigator.language || '').slice(0, 24);
  sessionTrackerState.referrer = (document.referrer || '').slice(0, 240);
  sessionTrackerState.utmCampaign = utmCampaign.slice(0, 100);
  sessionTrackerState.source = deriveClientTrafficSource(sessionTrackerState.referrer, utmSource);
  sessionTrackerState.currentPage = (window.location.pathname || '/').slice(0, 64);
  recordStageInState('home');
  sessionTrackerState.sentStages.add('home');

  const alreadySentVisitInTab = (() => {
    try {
      return sessionStorage.getItem('curriculo_visit_logged') === '1';
    } catch {
      return false;
    }
  })();

  if (!alreadySentVisitInTab) {
    try {
      sessionStorage.setItem('curriculo_visit_logged', '1');
    } catch {
      // ignore
    }
    sessionTrackerState.pageViewsCount = 1;
    const cur = getFrontendTelemetry();
    cur.siteVisitsCount += 1;
    cur.devices[env.device] = (cur.devices[env.device] || 0) + 1;
    cur.operatingSystems[env.os] = (cur.operatingSystems[env.os] || 0) + 1;
    cur.browsers[env.browser] = (cur.browsers[env.browser] || 0) + 1;
    cur.funnelSteps.home += 1;
    cur.lastUpdated = new Date().toISOString();
    setStored('curriculopro_frontend_telemetry', cur);

    // Immediately create persistent session + visit event in Firestore (even if guest leaves quickly!)
    persistAnalyticsEventsBatch([
      {
        type: 'visit',
        page: sessionTrackerState.currentPage,
        label: `Entrou via ${sessionTrackerState.source}`,
        category: 'entrada'
      }
    ]);

    sendTelemetryBeacon(
      {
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
        timezone: netAndScreen.timezone,
        connectionType: netAndScreen.connectionType,
        screenResolution: netAndScreen.screenResolution,
        currentPage: window.location.pathname || '/'
      },
      { skipFirestoreSession: true }
    );
  } else {
    persistAnalyticsSessionToFirestore(true);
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
  recordStageInState(stage);
  if (opts?.startedCv) sessionTrackerState.startedCv = true;
  if (opts?.completedCv || stage === 'completed') sessionTrackerState.completedCv = true;
  if (opts?.registered) sessionTrackerState.registered = true;
  if (stage === 'auth_abandoned' || stage === 'pricing_abandoned') {
    sessionTrackerState.abandoned = true;
  }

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

  persistAnalyticsEventsBatch([
    {
      type: 'stage',
      page: sessionTrackerState.currentPage || 'home',
      target: stage,
      label: `Etapa: ${stage}`,
      category: 'funil'
    }
  ]);

  sendTelemetryBeacon(
    {
      type: 'stage',
      sessionId: sessionTrackerState.sessionId,
      visitorId: sessionTrackerState.visitorId,
      stage,
      startedCv: sessionTrackerState.startedCv,
      completedCv: sessionTrackerState.completedCv,
      registered: sessionTrackerState.registered
    },
    { skipFirestoreSession: true }
  );
}

export function trackSessionRegistered(info?: {
  email?: string;
  name?: string;
  plan?: string;
  role?: string;
}): void {
  const cleanEmail = String(info?.email || '').trim().slice(0, 180);
  if (!cleanEmail) return;
  initTelemetrySession();
  const prevEmail = sessionTrackerState.userEmail;
  const prevType = sessionTrackerState.userType;
  const wasRegistered = sessionTrackerState.registered;

  sessionTrackerState.registered = true;
  sessionTrackerState.userEmail = cleanEmail;
  if (info?.name) sessionTrackerState.userName = String(info.name).trim().slice(0, 120);
  if (info?.role === 'admin') sessionTrackerState.userType = 'admin';
  else if (info?.plan === 'pro' || info?.plan === 'executive' || info?.plan === 'careerpilot') sessionTrackerState.userType = 'paid';
  else if (sessionTrackerState.userType === 'guest') sessionTrackerState.userType = 'free';

  const identityUpdated =
    !wasRegistered ||
    prevEmail !== sessionTrackerState.userEmail ||
    prevType !== sessionTrackerState.userType;

  if (!identityUpdated) return;

  if (!wasRegistered) {
    persistAnalyticsEventsBatch([
      {
        type: 'registered',
        page: sessionTrackerState.currentPage || 'home',
        label: sessionTrackerState.userEmail ? `Autenticado (${sessionTrackerState.userType})` : 'Conta autenticada',
        category: 'autenticacao'
      }
    ]);
  } else {
    persistAnalyticsSessionToFirestore(true);
  }

  sendTelemetryBeacon(
    {
      type: 'session_registered',
      sessionId: sessionTrackerState.sessionId,
      visitorId: sessionTrackerState.visitorId
    },
    { skipFirestoreSession: true }
  );
}

export function reportDropOffReason(reasonKey: string, explicitStage?: string): void {
  initTelemetrySession();
  const lastStage = explicitStage || sessionTrackerState.lastStage;
  sessionTrackerState.abandoned = true;
  sessionTrackerState.dropOffReason = String(reasonKey || '').slice(0, 80);
  const cur = getFrontendTelemetry();
  cur.dropOffReasons[reasonKey] = (cur.dropOffReasons[reasonKey] || 0) + 1;
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  persistAnalyticsEventsBatch([
    {
      type: 'stage',
      page: lastStage,
      target: reasonKey,
      label: `Motivo saída: ${reasonKey}`,
      category: 'abandono'
    }
  ]);

  sendTelemetryBeacon(
    {
      type: 'drop_off_reason',
      sessionId: sessionTrackerState.sessionId,
      reasonKey,
      lastStage
    },
    { skipFirestoreSession: true }
  );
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

  persistAnalyticsEventsBatch([
    {
      type: 'feedback',
      page: stage,
      label: `Feedback ${rating}/5 (${category})`,
      category: 'ux'
    }
  ]);

  sendTelemetryBeacon(
    {
      type: 'ux_feedback',
      sessionId: sessionTrackerState.sessionId,
      rating,
      category,
      comment,
      device: sessionTrackerState.device,
      stage,
      userType
    },
    { skipFirestoreSession: true }
  );
}

export function finalizeTelemetrySession(): void {
  if (typeof window === 'undefined' || !sessionTrackerState.initialized || sessionTrackerState.finalized) return;
  sessionTrackerState.finalized = true;
  flushClickBatch(true);
  const durationSec = Math.max(1, Math.round((Date.now() - sessionTrackerState.startedAtMs) / 1000));
  persistAnalyticsEventsBatch([
    {
      type: 'session_end',
      page: sessionTrackerState.currentPage || 'home',
      label: `Saiu após ${durationSec}s`,
      category: 'saida'
    }
  ]);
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
  sendTelemetryBeacon(payload, { skipFirestoreSession: true });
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
    recordStageInState('step1Personal');
    persistAnalyticsEventsBatch([{ type: 'stage', page: sessionTrackerState.currentPage || 'editor', target: 'resume_started', label: 'Iniciou criação de CV', category: 'funil' }]);
  } else if (event.type === 'checkout_opened') {
    cur.checkoutOpenedCount += 1;
    sessionTrackerState.openedCheckout = true;
    recordStageInState('checkoutOpened');
    persistAnalyticsEventsBatch([{ type: 'checkout', page: sessionTrackerState.currentPage || 'pricing', target: 'checkout_opened', label: 'Abriu Checkout / Planos', category: 'conversao' }]);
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
    persistAnalyticsEventsBatch([{ type: 'export', page: sessionTrackerState.currentPage || 'editor', target: 'word_exported', label: `Exportou Word${event.templateStyle ? ` (${event.templateStyle})` : ''}`, category: 'exportacao' }]);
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
    persistAnalyticsEventsBatch([{ type: 'export', page: sessionTrackerState.currentPage || 'editor', target: 'pdf_exported', label: `Exportou PDF${event.templateStyle ? ` (${event.templateStyle})` : ''}`, category: 'exportacao' }]);
  } else if (event.type === 'template_selected') {
    cur.templateSelections[event.templateStyle] = (cur.templateSelections[event.templateStyle] || 0) + 1;
    persistAnalyticsEventsBatch([{ type: 'click', page: sessionTrackerState.currentPage || 'models-cv', target: event.templateStyle, label: `Selecionou modelo ${event.templateStyle}`, category: 'modelos' }]);
  } else if (event.type === 'language_switched') {
    cur.languageSelections[event.language] = (cur.languageSelections[event.language] || 0) + 1;
    persistAnalyticsEventsBatch([{ type: 'click', page: sessionTrackerState.currentPage || 'home', target: event.language, label: `Mudou idioma para ${event.language}`, category: 'configuracao' }]);
  } else if (event.type === 'ai_called') {
    cur.aiCallsCount += 1;
    cur.todayAiCallsCount = (cur.todayAiCallsCount || 0) + 1;
    cur.estimatedTokensUsed += event.tokens || 1400;
    cur.featureUsage[event.feature] = (cur.featureUsage[event.feature] || 0) + 1;
  }
  cur.lastUpdated = new Date().toISOString();
  setStored('curriculopro_frontend_telemetry', cur);

  if (typeof window !== 'undefined' && event.type !== 'ai_called') {
    sendTelemetryBeacon(
      {
        ...event,
        sessionId: sessionTrackerState.sessionId
      },
      { skipFirestoreSession: true }
    );
  }
}


