import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  X,
  Send,
  Loader2,
  CheckCircle2,
  RotateCcw,
  Wand2,
  Trash2,
  Briefcase,
  ArrowUpRight,
  AlertCircle,
  MessageSquarePlus,
  ChevronLeft,
  ChevronRight,
  Lock
} from 'lucide-react';
import { CVData, Competency, Education, Experience, LanguageItem } from '../types/cv';
import { useAuth } from '../context/AuthContext';
import { useLanguage, SiteLanguageCode } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { isUserAdmin } from '../services/saasDbService';
import { authorizedFetch } from '../utils/authHeaders';
import { trackFrontendTelemetry } from '../services/adminModulesService';

export interface CVAssistantPatch {
  hasChanges: boolean;
  changeSummary: string[];
  jobDescription?: string;
  personalDetails?: Partial<CVData['personalDetails']>;
  summary?: string;
  competenciesAction?: 'keep' | 'merge' | 'replace';
  competencies?: Array<{ category: string; description: string }>;
  experiencesAction?: 'keep' | 'append' | 'update' | 'replace';
  experiences?: Array<{
    id?: string;
    company: string;
    role: string;
    period: string;
    location?: string;
    donor?: string;
    highlights: string[];
  }>;
  educationsAction?: 'keep' | 'append' | 'replace';
  educations?: Array<{
    degree: string;
    institution: string;
    period: string;
    gpaOrHonors?: string;
  }>;
  trainingsAction?: 'keep' | 'append' | 'replace';
  trainings?: string[];
  languagesAction?: 'keep' | 'merge' | 'replace';
  languages?: LanguageItem[];
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  suggestedNextSection?: string;
  quickReplies?: string[];
  cvPatch?: CVAssistantPatch;
  patchApplied?: boolean;
  patchUndone?: boolean;
  snapshotBefore?: {
    cv: CVData;
    jobDescription: string;
  };
}

interface CVAssistantChatProps {
  cv: CVData;
  onUpdateCV: (updater: CVData | ((prev: CVData) => CVData)) => void;
  jobDescription: string;
  onUpdateJobDescription: (desc: string) => void;
  contentLanguage: string;
  onOpenPricingModal?: (msg?: string) => void;
  onOpenAuthModal?: (msg?: string) => void;
  hideLauncher?: boolean;
}

const SESSION_STORAGE_KEY = 'resume2job_cv_assistant_v1';
const DOCK_STORAGE_KEY = 'resume2job_cv_assistant_docked_v1';

const GATE_COPY: Record<
  SiteLanguageCode,
  {
    authTitle: string;
    authDesc: string;
    planTitle: string;
    planDesc: string;
    quotaReachedTitle: string;
    quotaReachedDescPro: string;
    quotaReachedDescExec: string;
    todayUnit: string;
    unlimitedLabel: string;
    lockedBadge: string;
  }
> = {
  pt: {
    authTitle: 'Assistente IA exclusivo para assinantes',
    authDesc: 'Inicie sessão e ative um plano pago para conversar com a IA sobre a vaga e otimizar o seu CV (Pro: 5 usos/dia · Executivo VIP: 50 usos/dia).',
    planTitle: 'Ative um plano para usar o Chat IA',
    planDesc: 'O Assistente IA requer um plano ativo. Plano Pro inclui 5 utilizações de IA por dia (no chat e ferramentas) e o Executivo VIP inclui 50 por dia.',
    quotaReachedTitle: 'Limite diário de IA atingido',
    quotaReachedDescPro: 'Atingiu o limite diário do Plano Pro (5 utilizações de IA hoje entre chat e ferramentas). Volte amanhã ou faça upgrade para o Executivo VIP (50/dia).',
    quotaReachedDescExec: 'Atingiu o limite diário de 50 utilizações de IA hoje do Executivo VIP. O contador renova amanhã.',
    todayUnit: 'hoje',
    unlimitedLabel: 'Ilimitado',
    lockedBadge: 'Bloqueado'
  },
  en: {
    authTitle: 'AI Assistant for subscribers only',
    authDesc: 'Sign in and activate a paid plan to chat with AI about your target job and tailor your resume (Pro: 5 AI uses/day · Executive VIP: 50/day).',
    planTitle: 'Activate a plan to unlock AI Chat',
    planDesc: 'AI Career Chat requires an active subscription. Pro includes 5 total AI uses/day across chat and AI tools, and Executive VIP includes 50/day.',
    quotaReachedTitle: 'Daily AI limit reached',
    quotaReachedDescPro: 'You reached your Pro daily quota (5 total AI uses today across chat & AI tools). Come back tomorrow or upgrade to Executive VIP (50/day).',
    quotaReachedDescExec: 'You reached your Executive VIP daily quota (50 AI uses today). Your quota resets tomorrow.',
    todayUnit: 'today',
    unlimitedLabel: 'Unlimited',
    lockedBadge: 'Locked'
  },
  es: {
    authTitle: 'Asistente IA exclusivo para suscriptores',
    authDesc: 'Inicia sesión y activa un plan de pago para usar el chat IA (Pro: 5 usos de IA/día · Ejecutivo VIP: 50 usos/día).',
    planTitle: 'Activa un plan para usar el Chat IA',
    planDesc: 'El Asistente IA requiere suscripción activa. Pro incluye 5 usos diarios totales (chat y herramientas IA) y Ejecutivo VIP incluye 50/día.',
    quotaReachedTitle: 'Límite diario de IA alcanzado',
    quotaReachedDescPro: 'Alcanzaste el límite diario del Plan Pro (5 usos de IA hoy entre chat y herramientas). Vuelve mañana o sube a Ejecutivo VIP (50/día).',
    quotaReachedDescExec: 'Alcanzaste el límite diario de 50 usos de IA hoy en Ejecutivo VIP. Se renueva mañana.',
    todayUnit: 'hoy',
    unlimitedLabel: 'Ilimitado',
    lockedBadge: 'Bloqueado'
  },
  fr: {
    authTitle: 'Assistant IA réservé aux abonnés',
    authDesc: 'Connectez-vous et activez un forfait payant pour utiliser le chat IA (Pro : 5 utilisations/jour · Exécutif VIP : 50/jour).',
    planTitle: 'Activez un forfait pour débloquer le Chat IA',
    planDesc: 'L’Assistant IA nécessite un abonnement actif. Pro inclut 5 usages IA/jour au total et Exécutif VIP en inclut 50/jour.',
    quotaReachedTitle: 'Limite quotidienne d’IA atteinte',
    quotaReachedDescPro: 'Vous avez atteint votre limite Pro (5 usages IA aujourd’hui). Revenez demain ou passez à Exécutif VIP (50/jour).',
    quotaReachedDescExec: 'Vous avez atteint la limite de 50 usages IA aujourd’hui. Compteur réinitialisé demain.',
    todayUnit: 'auj.',
    unlimitedLabel: 'Illimité',
    lockedBadge: 'Verrouillé'
  },
  de: {
    authTitle: 'KI-Assistent nur für Abonnenten',
    authDesc: 'Melden Sie sich an und aktivieren Sie einen kostenpflichtigen Tarif (Pro: 5 KI-Nutzungen/Tag · Executive VIP: 50/Tag).',
    planTitle: 'Tarif aktivieren für KI-Chat',
    planDesc: 'Der KI-Chat erfordert ein aktives Abo. Pro umfasst 5 KI-Nutzungen/Tag gesamt, Executive VIP 50/Tag.',
    quotaReachedTitle: 'Tägliches KI-Limit erreicht',
    quotaReachedDescPro: 'Sie haben Ihr Pro-Tageslimit (5 KI-Nutzungen heute) erreicht. Morgen erneut verfügbar oder Upgrade auf Executive VIP (50/Tag).',
    quotaReachedDescExec: 'Tageslimit von 50 KI-Nutzungen erreicht. Morgen wird das Kontingent zurückgesetzt.',
    todayUnit: 'heute',
    unlimitedLabel: 'Unbegrenzt',
    lockedBadge: 'Gesperrt'
  },
  it: {
    authTitle: 'Assistente IA riservato agli abbonati',
    authDesc: 'Accedi e attiva un piano a pagamento per usare la chat IA (Pro: 5 utilizzi/giorno · Executive VIP: 50/giorno).',
    planTitle: 'Attiva un piano per sbloccare la Chat IA',
    planDesc: 'La Chat IA richiede un abbonamento attivo. Pro include 5 utilizzi IA/giorno totali ed Executive VIP 50/giorno.',
    quotaReachedTitle: 'Limite giornaliero IA raggiunto',
    quotaReachedDescPro: 'Hai raggiunto il limite giornaliero Pro (5 utilizzi IA oggi tra chat e strumenti). Torna domani o passa a Executive VIP (50/giorno).',
    quotaReachedDescExec: 'Hai raggiunto il limite di 50 utilizzi IA oggi. Il contatore si aggiorna domani.',
    todayUnit: 'oggi',
    unlimitedLabel: 'Illimitato',
    lockedBadge: 'Bloccato'
  },
  zh: {
    authTitle: '订阅会员专属 AI 助手',
    authDesc: '登录并开通付费套餐即可与 AI 讨论目标职位并优化简历（Pro：每日 5 次 · Executive VIP：每日 50 次）。',
    planTitle: '开通套餐即可使用 AI 对话',
    planDesc: 'AI 求职助手仅限有效订阅用户使用。Pro 套餐每日含 5 次 AI 调用，Executive VIP 每日含 50 次。',
    quotaReachedTitle: '今日 AI 配额已用完',
    quotaReachedDescPro: '您今日的 Pro 套餐配额（共 5 次 AI 调用）已用完，请明天再试或升级至 Executive VIP（每日 50 次）。',
    quotaReachedDescExec: '您今日的 Executive VIP 50 次 AI 配额已用完，配额将于明日重置。',
    todayUnit: '今日',
    unlimitedLabel: '无限制',
    lockedBadge: '已锁定'
  }
};

const COPY: Record<
  SiteLanguageCode,
  {
    launcherLabel: string;
    launcherSub: string;
    pullFromEdgeLabel: string;
    pushToEdgeLabel: string;
    title: string;
    subtitle: string;
    autoApplyLabel: string;
    autoApplyHintOn: string;
    autoApplyHintOff: string;
    clearChat: string;
    closeLabel: string;
    emptyTitle: string;
    emptyDesc: string;
    placeholder: string;
    sendLabel: string;
    thinkingLabel: string;
    appliedTitle: string;
    pendingTitle: string;
    applyBtn: string;
    undoBtn: string;
    undoneBadge: string;
    nextSectionPrefix: string;
    jobActiveLabel: string;
    jobEmptyLabel: string;
    upgradeBtn: string;
    signInBtn: string;
    starterPrompts: Array<{ label: string; prompt: string }>;
    sectionLabels: Record<string, string>;
  }
> = {
  pt: {
    launcherLabel: 'Assistente CV',
    launcherSub: 'Chat opcional · IA',
    pullFromEdgeLabel: 'Puxar Assistente CV',
    pushToEdgeLabel: 'Recolher para o canto',
    title: 'Assistente de Carreira & CV',
    subtitle: 'Opcional · Fale sobre a vaga e otimize o currículo',
    autoApplyLabel: 'Auto-aplicar',
    autoApplyHintOn: 'Alterações aplicadas automaticamente ao CV',
    autoApplyHintOff: 'Modo revisão: clique para aplicar alterações',
    clearChat: 'Nova conversa',
    closeLabel: 'Minimizar chat',
    emptyTitle: 'Para qual vaga quer candidatar-se?',
    emptyDesc:
      'Explique a função, cole a descrição da vaga ou peça ajuda para saber o que preencher ou otimizar agora no seu currículo.',
    placeholder: 'Ex.: Quero aplicar para Gestor de Projetos, o que devo melhorar no CV?',
    sendLabel: 'Enviar',
    thinkingLabel: 'A analisar o currículo...',
    appliedTitle: 'Atualizado no currículo',
    pendingTitle: 'Sugestão pronta para aplicar',
    applyBtn: 'Aplicar no CV',
    undoBtn: 'Desfazer',
    undoneBadge: 'Alteração desfeita',
    nextSectionPrefix: 'Próxima secção sugerida:',
    jobActiveLabel: 'Vaga alvo ativa',
    jobEmptyLabel: 'Sem vaga definida ainda',
    upgradeBtn: 'Ver planos',
    signInBtn: 'Entrar na conta',
    starterPrompts: [
      {
        label: 'Explicar vaga alvo',
        prompt: 'Quero candidatar-me a uma nova vaga. Podes ajudar-me a adaptar o currículo? A função é: '
      },
      {
        label: 'O que melhorar agora?',
        prompt: 'Analisa o meu currículo atual e diz-me o que falta preencher ou o que devo otimizar primeiro.'
      },
      {
        label: 'Melhorar resumo',
        prompt: 'Reescreve o meu resumo profissional para ficar mais forte e focado em resultados.'
      },
      {
        label: 'Otimizar experiências',
        prompt: 'Ajuda-me a melhorar as minhas experiências profissionais com impacto e palavras-chave ATS.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Vaga alvo',
      personalDetails: 'Dados pessoais',
      summary: 'Resumo profissional',
      competencies: 'Competências',
      experiences: 'Experiências',
      educations: 'Formação académica',
      trainings: 'Cursos & Certificações',
      languages: 'Idiomas',
      references: 'Referências'
    }
  },
  en: {
    launcherLabel: 'Resume Assistant',
    launcherSub: 'Optional AI chat',
    pullFromEdgeLabel: 'Pull out Resume Assistant',
    pushToEdgeLabel: 'Tuck to edge',
    title: 'Career & Resume Assistant',
    subtitle: 'Optional · Discuss your target role & update resume',
    autoApplyLabel: 'Auto-apply',
    autoApplyHintOn: 'Changes apply directly to your live resume',
    autoApplyHintOff: 'Review mode: click to apply changes',
    clearChat: 'New chat',
    closeLabel: 'Minimize chat',
    emptyTitle: 'Which role are you applying for?',
    emptyDesc:
      'Describe the job, paste a job posting, or ask what to fill in and optimize next on your resume.',
    placeholder: 'E.g. I am applying for Product Manager — what should I improve?',
    sendLabel: 'Send',
    thinkingLabel: 'Reviewing your resume...',
    appliedTitle: 'Applied to your resume',
    pendingTitle: 'Suggested Resume update',
    applyBtn: 'Apply to Resume',
    undoBtn: 'Undo',
    undoneBadge: 'Reverted',
    nextSectionPrefix: 'Suggested next section:',
    jobActiveLabel: 'Target job active',
    jobEmptyLabel: 'No target role set yet',
    upgradeBtn: 'View plans',
    signInBtn: 'Sign in',
    starterPrompts: [
      {
        label: 'Explain target job',
        prompt: 'I want to apply for a role and tailor my resume. The position is: '
      },
      {
        label: 'What to improve next?',
        prompt: 'Review my current resume and tell me what is missing or which section I should optimize first.'
      },
      {
        label: 'Upgrade summary',
        prompt: 'Rewrite my professional summary so it sounds stronger and more results-driven.'
      },
      {
        label: 'Optimize experience',
        prompt: 'Help me improve my experience bullet points with stronger ATS keywords and impact.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Target role',
      personalDetails: 'Personal details',
      summary: 'Summary',
      competencies: 'Skills',
      experiences: 'Experience',
      educations: 'Education',
      trainings: 'Certifications',
      languages: 'Languages',
      references: 'References'
    }
  },
  es: {
    launcherLabel: 'Asistente Currículum',
    launcherSub: 'Chat opcional · IA',
    pullFromEdgeLabel: 'Sacar Asistente Currículum',
    pushToEdgeLabel: 'Recoger al borde',
    title: 'Asistente de Carrera y Currículum',
    subtitle: 'Opcional · Habla sobre la vacante y optimiza tu currículum',
    autoApplyLabel: 'Auto-aplicar',
    autoApplyHintOn: 'Cambios aplicados automáticamente al currículum',
    autoApplyHintOff: 'Modo revisión: haz clic para aplicar',
    clearChat: 'Nueva conversación',
    closeLabel: 'Minimizar chat',
    emptyTitle: '¿A qué puesto quieres postular?',
    emptyDesc:
      'Explica el puesto, pega la descripción de la oferta o pide ayuda sobre qué completar u optimizar ahora.',
    placeholder: 'Ej.: Quiero postular a Project Manager, ¿qué debo mejorar?',
    sendLabel: 'Enviar',
    thinkingLabel: 'Analizando tu currículum...',
    appliedTitle: 'Actualizado en el currículum',
    pendingTitle: 'Sugerencia lista para aplicar',
    applyBtn: 'Aplicar al currículum',
    undoBtn: 'Deshacer',
    undoneBadge: 'Cambio deshecho',
    nextSectionPrefix: 'Siguiente sección sugerida:',
    jobActiveLabel: 'Vacante objetivo activa',
    jobEmptyLabel: 'Sin vacante definida',
    upgradeBtn: 'Ver planes',
    signInBtn: 'Iniciar sesión',
    starterPrompts: [
      {
        label: 'Explicar vacante',
        prompt: 'Quiero postular a una vacante. El puesto es: '
      },
      {
        label: '¿Qué mejorar ahora?',
        prompt: 'Analiza mi currículum actual y dime qué falta completar o qué sección optimizar primero.'
      },
      {
        label: 'Mejorar resumen',
        prompt: 'Reescribe mi resumen profesional con más impacto y orientación a resultados.'
      },
      {
        label: 'Optimizar experiencia',
        prompt: 'Ayúdame a mejorar mis experiencias laborales con logros y palabras clave ATS.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Vacante objetivo',
      personalDetails: 'Datos personales',
      summary: 'Resumen profesional',
      competencies: 'Competencias',
      experiences: 'Experiencia',
      educations: 'Formación',
      trainings: 'Cursos',
      languages: 'Idiomas',
      references: 'Referencias'
    }
  },
  fr: {
    launcherLabel: 'Assistant CV',
    launcherSub: 'Chat optionnel · IA',
    pullFromEdgeLabel: 'Tirer l’Assistant CV',
    pushToEdgeLabel: 'Replier au bord',
    title: 'Assistant Carrière & CV',
    subtitle: 'Optionnel · Décrivez le poste et optimisez le CV',
    autoApplyLabel: 'Auto-appliquer',
    autoApplyHintOn: 'Modifications appliquées directement au CV',
    autoApplyHintOff: 'Mode révision : cliquez pour appliquer',
    clearChat: 'Nouveau chat',
    closeLabel: 'Réduire',
    emptyTitle: 'À quel poste postulez-vous ?',
    emptyDesc:
      'Expliquez le poste visé, collez l’offre ou demandez quelle rubrique compléter ou optimiser.',
    placeholder: 'Ex. : Je postule comme Chef de Projet, que dois-je améliorer ?',
    sendLabel: 'Envoyer',
    thinkingLabel: 'Analyse du CV en cours...',
    appliedTitle: 'Mis à jour dans le CV',
    pendingTitle: 'Suggestion prête à appliquer',
    applyBtn: 'Appliquer au CV',
    undoBtn: 'Annuler',
    undoneBadge: 'Annulé',
    nextSectionPrefix: 'Prochaine rubrique suggérée :',
    jobActiveLabel: 'Poste cible actif',
    jobEmptyLabel: 'Aucun poste cible défini',
    upgradeBtn: 'Voir les forfaits',
    signInBtn: 'Se connecter',
    starterPrompts: [
      {
        label: 'Décrire le poste',
        prompt: 'Je souhaite postuler à une offre. Le poste visé est : '
      },
      {
        label: 'Que améliorer ?',
        prompt: 'Analyse mon CV actuel et dis-moi ce qu’il manque ou quelle section optimiser en priorité.'
      },
      {
        label: 'Améliorer le résumé',
        prompt: 'Réécris mon profil professionnel pour le rendre plus percutant.'
      },
      {
        label: 'Optimiser expériences',
        prompt: 'Aide-moi à renforcer mes expériences avec des mots-clés ATS et des résultats.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Poste cible',
      personalDetails: 'Coordonnées',
      summary: 'Profil',
      competencies: 'Compétences',
      experiences: 'Expériences',
      educations: 'Formation',
      trainings: 'Certifications',
      languages: 'Langues',
      references: 'Références'
    }
  },
  de: {
    launcherLabel: 'Lebenslauf-Assistent',
    launcherSub: 'Optionaler KI-Chat',
    pullFromEdgeLabel: 'Lebenslauf-Assistent vorziehen',
    pushToEdgeLabel: 'An den Rand schieben',
    title: 'Karriere- & Lebenslauf-Assistent',
    subtitle: 'Optional · Zielstelle besprechen & Lebenslauf anpassen',
    autoApplyLabel: 'Auto-Anwenden',
    autoApplyHintOn: 'Änderungen werden direkt übernommen',
    autoApplyHintOff: 'Prüfmodus: zum Übernehmen klicken',
    clearChat: 'Neuer Chat',
    closeLabel: 'Minimieren',
    emptyTitle: 'Für welche Stelle bewerben Sie sich?',
    emptyDesc:
      'Beschreiben Sie die Position, fügen Sie die Stellenanzeige ein oder fragen Sie, was als Nächstes optimiert werden sollte.',
    placeholder: 'Z. B.: Ich bewerbe mich als Projektmanager, was soll ich verbessern?',
    sendLabel: 'Senden',
    thinkingLabel: 'Lebenslauf wird analysiert...',
    appliedTitle: 'Im Lebenslauf aktualisiert',
    pendingTitle: 'Vorschlag bereit',
    applyBtn: 'Übernehmen',
    undoBtn: 'Rückgängig',
    undoneBadge: 'Zurückgesetzt',
    nextSectionPrefix: 'Nächster empfohlener Bereich:',
    jobActiveLabel: 'Zielstelle aktiv',
    jobEmptyLabel: 'Noch keine Zielstelle',
    upgradeBtn: 'Tarife ansehen',
    signInBtn: 'Anmelden',
    starterPrompts: [
      {
        label: 'Zielstelle erklären',
        prompt: 'Ich möchte mich auf eine Stelle bewerben. Die Position ist: '
      },
      {
        label: 'Was fehlt noch?',
        prompt: 'Prüfe meinen aktuellen Lebenslauf und sage mir, was fehlt oder optimiert werden sollte.'
      },
      {
        label: 'Profil stärken',
        prompt: 'Formuliere mein Kurzprofil ergebnisorientierter.'
      },
      {
        label: 'Erfahrung optimieren',
        prompt: 'Hilf mir, meine Berufserfahrung mit ATS-Keywords zu schärfen.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Zielstelle',
      personalDetails: 'Kontaktdaten',
      summary: 'Kurzprofil',
      competencies: 'Kompetenzen',
      experiences: 'Berufserfahrung',
      educations: 'Ausbildung',
      trainings: 'Zertifikate',
      languages: 'Sprachen',
      references: 'Referenzen'
    }
  },
  it: {
    launcherLabel: 'Assistente Curriculum',
    launcherSub: 'Chat opzionale · IA',
    pullFromEdgeLabel: 'Estrai Assistente Curriculum',
    pushToEdgeLabel: 'Spingi sul bordo',
    title: 'Assistente Carriera & Curriculum',
    subtitle: 'Opzionale · Parla dell’offerta e aggiorna il curriculum',
    autoApplyLabel: 'Auto-applica',
    autoApplyHintOn: 'Modifiche applicate subito al curriculum',
    autoApplyHintOff: 'Modalità revisione: clicca per applicare',
    clearChat: 'Nuova chat',
    closeLabel: 'Riduci',
    emptyTitle: 'Per quale ruolo ti stai candidando?',
    emptyDesc:
      'Spiega la posizione, incolla l’annuncio o chiedi cosa compilare o migliorare nel tuo curriculum.',
    placeholder: 'Es.: Mi candido come Project Manager, cosa dovrei migliorare?',
    sendLabel: 'Invia',
    thinkingLabel: 'Analisi del curriculum in corso...',
    appliedTitle: 'Aggiornato nel curriculum',
    pendingTitle: 'Suggerimento pronto',
    applyBtn: 'Applica al curriculum',
    undoBtn: 'Annulla',
    undoneBadge: 'Annullato',
    nextSectionPrefix: 'Prossima sezione consigliata:',
    jobActiveLabel: 'Offerta attiva',
    jobEmptyLabel: 'Nessun ruolo impostato',
    upgradeBtn: 'Vedi piani',
    signInBtn: 'Accedi',
    starterPrompts: [
      {
        label: 'Spiega l’offerta',
        prompt: 'Voglio candidarmi per un ruolo. La posizione è: '
      },
      {
        label: 'Cosa migliorare?',
        prompt: 'Analizza il mio curriculum attuale e dimmi cosa manca o quale sezione ottimizzare per prima.'
      },
      {
        label: 'Migliora il profilo',
        prompt: 'Riscrivi il mio profilo professionale in modo più efficace.'
      },
      {
        label: 'Ottimizza esperienze',
        prompt: 'Aiutami a migliorare le esperienze lavorative con parole chiave ATS.'
      }
    ],
    sectionLabels: {
      jobTarget: 'Ruolo target',
      personalDetails: 'Dati personali',
      summary: 'Profilo',
      competencies: 'Competenze',
      experiences: 'Esperienze',
      educations: 'Istruzione',
      trainings: 'Corsi',
      languages: 'Lingue',
      references: 'Referenze'
    }
  },
  zh: {
    launcherLabel: '简历 AI 助手',
    launcherSub: '可选 AI 对话',
    pullFromEdgeLabel: '展开简历助手',
    pushToEdgeLabel: '收起到侧边',
    title: '职业发展与简历助手',
    subtitle: '可选 · 讨论目标职位并实时优化简历',
    autoApplyLabel: '自动应用',
    autoApplyHintOn: '修改建议将直接应用到您的简历',
    autoApplyHintOff: '审核模式：点击按钮后再应用修改',
    clearChat: '新建对话',
    closeLabel: '最小化对话',
    emptyTitle: '您计划申请什么职位？',
    emptyDesc: '说明目标岗位、粘贴招聘JD，或询问接下来应该完善与优化哪部分简历内容。',
    placeholder: '例如：我想应聘高级产品经理，简历有哪些地方需要优化？',
    sendLabel: '发送',
    thinkingLabel: '正在分析您的简历...',
    appliedTitle: '已更新到简历',
    pendingTitle: '优化建议已就绪',
    applyBtn: '应用到简历',
    undoBtn: '撤销',
    undoneBadge: '已撤销修改',
    nextSectionPrefix: '建议下一步完善：',
    jobActiveLabel: '目标职位已激活',
    jobEmptyLabel: '尚未设置目标职位',
    upgradeBtn: '查看套餐',
    signInBtn: '登录账号',
    starterPrompts: [
      {
        label: '说明目标岗位',
        prompt: '我想应聘一个新职位并针对性修改简历，目标职位是：'
      },
      {
        label: '下一步优化什么？',
        prompt: '请检查我当前的简历，告诉我缺少哪些内容或优先优化哪部分。'
      },
      {
        label: '升级个人简介',
        prompt: '请重写我的个人简介，使其更具专业说服力并突出量化成果。'
      },
      {
        label: '优化工作经历',
        prompt: '请帮我用 ATS 核心关键词和可量化成果来优化工作经历描述。'
      }
    ],
    sectionLabels: {
      jobTarget: '目标职位',
      personalDetails: '基本信息',
      summary: '个人简介',
      competencies: '核心技能',
      experiences: '工作经历',
      educations: '教育背景',
      trainings: '培训与证书',
      languages: '语言能力',
      references: '推荐人'
    }
  }
};

export function applyCvPatch(prev: CVData, patch: CVAssistantPatch): CVData {
  if (!patch || !patch.hasChanges) return prev;

  const next: CVData = {
    ...prev,
    personalDetails: { ...prev.personalDetails },
    competencies: [...(prev.competencies || [])],
    experiences: [...(prev.experiences || [])],
    educations: [...(prev.educations || [])],
    trainings: [...(prev.trainings || [])],
    languages: [...(prev.languages || [])],
    references: [...(prev.references || [])]
  };

  if (patch.personalDetails && typeof patch.personalDetails === 'object') {
    const pd = patch.personalDetails;
    next.personalDetails = {
      ...next.personalDetails,
      ...(typeof pd.name === 'string' && pd.name.trim() ? { name: pd.name.trim() } : {}),
      ...(typeof pd.title === 'string' && pd.title.trim() ? { title: pd.title.trim() } : {}),
      ...(typeof pd.location === 'string' && pd.location.trim() ? { location: pd.location.trim() } : {}),
      ...(typeof pd.phone === 'string' && pd.phone.trim() ? { phone: pd.phone.trim() } : {}),
      ...(typeof pd.email === 'string' && pd.email.trim() ? { email: pd.email.trim() } : {}),
      ...(typeof pd.linkedin === 'string' && pd.linkedin.trim() ? { linkedin: pd.linkedin.trim() } : {}),
      ...(typeof pd.website === 'string' && pd.website.trim() ? { website: pd.website.trim() } : {})
    };
  }

  if (typeof patch.summary === 'string' && patch.summary.trim()) {
    next.summary = patch.summary.trim();
  }

  if (Array.isArray(patch.competencies) && patch.competencies.length > 0) {
    const cleaned: Competency[] = patch.competencies
      .filter((c) => c && (c.category?.trim() || c.description?.trim()))
      .map((c, idx) => ({
        id: `comp-chat-${Date.now()}-${idx}`,
        category: String(c.category || '').trim() || 'Competências',
        description: String(c.description || '').trim()
      }));

    if (patch.competenciesAction === 'replace') {
      next.competencies = cleaned;
    } else if (patch.competenciesAction === 'merge') {
      const merged = [...next.competencies];
      for (const item of cleaned) {
        const existingIdx = merged.findIndex(
          (m) => m.category.trim().toLowerCase() === item.category.trim().toLowerCase()
        );
        if (existingIdx >= 0) {
          merged[existingIdx] = { ...merged[existingIdx], description: item.description };
        } else {
          merged.push(item);
        }
      }
      next.competencies = merged;
    }
  }

  if (Array.isArray(patch.experiences) && patch.experiences.length > 0) {
    const incoming: Experience[] = patch.experiences
      .filter((e) => e && (e.role?.trim() || e.company?.trim()))
      .map((e, idx) => ({
        id: e.id && String(e.id).trim() ? String(e.id).trim() : `exp-chat-${Date.now()}-${idx}`,
        company: String(e.company || '').trim(),
        role: String(e.role || '').trim(),
        period: String(e.period || '').trim(),
        ...(typeof e.location === 'string' && e.location.trim() ? { location: e.location.trim() } : {}),
        ...(typeof e.donor === 'string' && e.donor.trim() ? { donor: e.donor.trim() } : {}),
        highlights: Array.isArray(e.highlights)
          ? e.highlights.map((h) => String(h || '').trim()).filter(Boolean)
          : []
      }));

    if (patch.experiencesAction === 'replace') {
      next.experiences = incoming;
    } else if (patch.experiencesAction === 'append') {
      next.experiences = [...incoming, ...next.experiences];
    } else if (patch.experiencesAction === 'update') {
      const updated = [...next.experiences];
      for (const item of incoming) {
        const matchIdx = updated.findIndex(
          (ex) =>
            (item.id && ex.id === item.id) ||
            (ex.company.trim().toLowerCase() === item.company.trim().toLowerCase() &&
              ex.role.trim().toLowerCase() === item.role.trim().toLowerCase())
        );
        if (matchIdx >= 0) {
          updated[matchIdx] = {
            ...updated[matchIdx],
            ...item,
            id: updated[matchIdx].id,
            company: updated[matchIdx].company || item.company,
            role: item.role || updated[matchIdx].role,
            period: updated[matchIdx].period || item.period,
            highlights: item.highlights.length > 0 ? item.highlights : updated[matchIdx].highlights
          };
        } else {
          updated.push(item);
        }
      }
      next.experiences = updated;
    }
  }

  if (Array.isArray(patch.educations) && patch.educations.length > 0) {
    const cleanedEdu: Education[] = patch.educations
      .filter((ed) => ed && (ed.degree?.trim() || ed.institution?.trim()))
      .map((ed, idx) => ({
        id: `edu-chat-${Date.now()}-${idx}`,
        degree: String(ed.degree || '').trim(),
        institution: String(ed.institution || '').trim(),
        period: String(ed.period || '').trim(),
        ...(typeof ed.gpaOrHonors === 'string' && ed.gpaOrHonors.trim()
          ? { gpaOrHonors: ed.gpaOrHonors.trim() }
          : {})
      }));

    if (patch.educationsAction === 'replace') {
      next.educations = cleanedEdu;
    } else if (patch.educationsAction === 'append') {
      next.educations = [...cleanedEdu, ...next.educations];
    }
  }

  if (Array.isArray(patch.trainings) && patch.trainings.length > 0) {
    const cleanedTr = patch.trainings.map((t) => String(t || '').trim()).filter(Boolean);
    if (patch.trainingsAction === 'replace') {
      next.trainings = cleanedTr;
    } else if (patch.trainingsAction === 'append') {
      const existingSet = new Set(next.trainings.map((t) => t.toLowerCase()));
      const deduped = cleanedTr.filter((t) => !existingSet.has(t.toLowerCase()));
      next.trainings = [...next.trainings, ...deduped];
    }
  }

  if (Array.isArray(patch.languages) && patch.languages.length > 0) {
    const cleanedLangs = patch.languages
      .filter((l) => l && l.language?.trim())
      .map((l) => ({
        language: String(l.language || '').trim(),
        level: String(l.level || '').trim() || 'Intermédio'
      }));

    if (patch.languagesAction === 'replace') {
      next.languages = cleanedLangs;
    } else if (patch.languagesAction === 'merge') {
      const merged = [...next.languages];
      for (const item of cleanedLangs) {
        const idx = merged.findIndex(
          (m) => m.language.trim().toLowerCase() === item.language.trim().toLowerCase()
        );
        if (idx >= 0) {
          merged[idx] = item;
        } else {
          merged.push(item);
        }
      }
      next.languages = merged;
    }
  }

  return next;
}

export const CVAssistantChat: React.FC<CVAssistantChatProps> = ({
  cv,
  onUpdateCV,
  jobDescription,
  onUpdateJobDescription,
  contentLanguage,
  onOpenPricingModal,
  onOpenAuthModal,
  hideLauncher = false
}) => {
  const { user, isAuthenticated, hasActivePlan } = useAuth();
  const { siteLanguage } = useLanguage();
  const { showSuccess } = useToast();
  const copy = COPY[siteLanguage] || COPY.pt;
  const gateCopy = GATE_COPY[siteLanguage] || GATE_COPY.pt;

  const isAdmin = isUserAdmin(user?.email, user?.role);
  const canUseChat = isAdmin || (isAuthenticated && hasActivePlan);
  const defaultLimitForPlan: number | null = isAdmin
    ? null
    : user?.plan === 'executive'
    ? 50
    : user?.plan === 'pro'
    ? 5
    : 0;

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isEdgeDocked, setIsEdgeDocked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(DOCK_STORAGE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore storage errors
    }
    return typeof window !== 'undefined' ? window.innerWidth < 1024 : false;
  });
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const [isDraggingLauncher, setIsDraggingLauncher] = useState<boolean>(false);
  const [autoApply, setAutoApply] = useState<boolean>(true);
  const [dailyUsed, setDailyUsed] = useState<number>(() => {
    const today = new Date().toISOString().slice(0, 10);
    return user?.dailyAiCallsDate === today ? Math.max(0, user?.dailyAiCallsCount || 0) : 0;
  });
  const [dailyLimit, setDailyLimit] = useState<number | null>(() =>
    user?.dailyAiLimit !== undefined ? user.dailyAiLimit : defaultLimitForPlan
  );
  const [draft, setDraft] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    type?: 'quota' | 'auth' | 'generic';
  } | null>(null);

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(-24) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setDailyLimit(user?.dailyAiLimit !== undefined ? user.dailyAiLimit : defaultLimitForPlan);
    if (user?.dailyAiCallsDate === today && typeof user.dailyAiCallsCount === 'number') {
      setDailyUsed(Math.max(0, user.dailyAiCallsCount));
    } else if (!canUseChat) {
      setDailyUsed(0);
    }
  }, [user?.id, user?.plan, user?.dailyAiCallsDate, user?.dailyAiCallsCount, user?.dailyAiLimit, defaultLimitForPlan, canUseChat]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    const syncQuota = async () => {
      try {
        const resp = await authorizedFetch('/api/ai/usage', { method: 'GET' });
        if (!resp.ok || !active) return;
        const json = await resp.json().catch(() => null);
        if (!json || !active) return;
        if (typeof json.dailyUsed === 'number') setDailyUsed(Math.max(0, json.dailyUsed));
        if (json.dailyLimit === null || typeof json.dailyLimit === 'number') {
          setDailyLimit(json.dailyLimit);
        }
      } catch {
        // ignore network error
      }
    };
    if (isOpen) {
      void syncQuota();
    }
    const onUsageUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail && typeof detail.dailyUsed === 'number') {
        setDailyUsed(Math.max(0, detail.dailyUsed));
        if (detail.dailyLimit === null || typeof detail.dailyLimit === 'number') {
          setDailyLimit(detail.dailyLimit);
        }
      } else {
        void syncQuota();
      }
    };
    window.addEventListener('resumespec:ai-usage-updated', onUsageUpdated);
    return () => {
      active = false;
      window.removeEventListener('resumespec:ai-usage-updated', onUsageUpdated);
    };
  }, [isOpen, isAuthenticated, user?.id, user?.plan]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const updateEdgeDocked = (docked: boolean) => {
    setIsEdgeDocked(docked);
    try {
      localStorage.setItem(DOCK_STORAGE_KEY, docked ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  };

  const handleLauncherPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const startX = e.clientX;
    const startY = e.clientY;
    let draggingHoriz = false;
    let currentDx = 0;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!draggingHoriz) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          draggingHoriz = true;
          setIsDraggingLauncher(true);
        } else if (Math.abs(dy) > 12) {
          cleanup();
          return;
        }
      }
      if (draggingHoriz) {
        currentDx = isEdgeDocked
          ? Math.max(-135, Math.min(0, dx))
          : Math.max(0, Math.min(135, dx));
        setDragOffsetX(currentDx);
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      setIsDraggingLauncher(false);
      setDragOffsetX(0);
    };

    const onEnd = () => {
      if (draggingHoriz) {
        suppressClickUntilRef.current = Date.now() + 200;
        if (isEdgeDocked) {
          if (currentDx <= -95) {
            updateEdgeDocked(false);
            setIsOpen(true);
          } else if (currentDx <= -26) {
            updateEdgeDocked(false);
          }
        } else if (currentDx >= 26) {
          updateEdgeDocked(true);
        }
      }
      cleanup();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  useEffect(() => {
    try {
      const serializable = messages.slice(-24).map(({ snapshotBefore: _snap, ...rest }) => rest);
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages.length, isSending]);

  const missingHints = useMemo(() => {
    const hints: string[] = [];
    if (!cv.summary?.trim() || cv.summary.trim().length < 40) hints.push(copy.sectionLabels.summary);
    if (!cv.experiences?.length) hints.push(copy.sectionLabels.experiences);
    if (!cv.competencies?.length) hints.push(copy.sectionLabels.competencies);
    if (!cv.educations?.length) hints.push(copy.sectionLabels.educations);
    return hints;
  }, [cv.summary, cv.experiences, cv.competencies, cv.educations, copy.sectionLabels]);

  const applyPatchFromMessage = (msgId: string, patch: CVAssistantPatch) => {
    const snapshot = {
      cv,
      jobDescription
    };

    const nextCv = applyCvPatch(cv, patch);
    onUpdateCV(nextCv);
    if (typeof patch.jobDescription === 'string' && patch.jobDescription.trim()) {
      onUpdateJobDescription(patch.jobDescription.trim());
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              patchApplied: true,
              patchUndone: false,
              snapshotBefore: snapshot
            }
          : m
      )
    );

    showSuccess(copy.appliedTitle, patch.changeSummary?.[0] || copy.title);
  };

  const handleUndoPatch = (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.snapshotBefore) return;
    onUpdateCV(target.snapshotBefore.cv);
    onUpdateJobDescription(target.snapshotBefore.jobDescription);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              patchApplied: false,
              patchUndone: true
            }
          : m
      )
    );
  };

  const isQuotaExhausted = !isAdmin && dailyLimit !== null && dailyLimit > 0 && dailyUsed >= dailyLimit;

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || isSending) return;

    if (!isAuthenticated) {
      setErrorState({ message: gateCopy.authDesc, type: 'auth' });
      onOpenAuthModal?.(gateCopy.authDesc);
      return;
    }

    if (!canUseChat) {
      setErrorState({ message: gateCopy.planDesc, type: 'quota' });
      onOpenPricingModal?.(gateCopy.planDesc);
      return;
    }

    if (isQuotaExhausted) {
      const quotaMsg = user?.plan === 'pro' ? gateCopy.quotaReachedDescPro : gateCopy.quotaReachedDescExec;
      setErrorState({ message: quotaMsg, type: 'quota' });
      return;
    }

    const userMsg: ChatMessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString()
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setDraft('');
    setErrorState(null);
    setIsSending(true);

    try {
      const response = await authorizedFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          cvData: cv,
          jobDescription,
          language: contentLanguage || siteLanguage
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401 || data?.authRequired) {
          setErrorState({
            message: data?.error || gateCopy.authDesc,
            type: 'auth'
          });
        } else if (response.status === 429 && data?.dailyLimitReached) {
          if (typeof data?.dailyLimit === 'number') setDailyLimit(data.dailyLimit);
          if (typeof data?.dailyUsed === 'number') setDailyUsed(data.dailyUsed);
          window.dispatchEvent(
            new CustomEvent('resumespec:ai-usage-updated', {
              detail: { dailyUsed: data?.dailyUsed, dailyLimit: data?.dailyLimit }
            })
          );
          setErrorState({
            message:
              data?.error ||
              (user?.plan === 'pro' ? gateCopy.quotaReachedDescPro : gateCopy.quotaReachedDescExec),
            type: 'quota'
          });
        } else if (response.status === 402 || response.status === 403 || data?.quotaExceeded || data?.planRequired) {
          setErrorState({
            message: data?.error || gateCopy.planDesc,
            type: 'quota'
          });
        } else if (response.status === 429) {
          setErrorState({
            message:
              data?.error ||
              'O limite temporário de pedidos foi atingido. Aguarde 1 minuto e tente novamente.',
            type: 'generic'
          });
        } else {
          setErrorState({
            message: data?.error || `Erro HTTP ${response.status}`,
            type: 'generic'
          });
        }
        setIsSending(false);
        return;
      }

      if (typeof data?.dailyUsed === 'number') {
        setDailyUsed(data.dailyUsed);
      } else {
        setDailyUsed((prev) => prev + 1);
      }
      if (data?.dailyLimit === null || typeof data?.dailyLimit === 'number') {
        setDailyLimit(data.dailyLimit);
      }
      window.dispatchEvent(
        new CustomEvent('resumespec:ai-usage-updated', {
          detail: { dailyUsed: data?.dailyUsed, dailyLimit: data?.dailyLimit }
        })
      );

      const patch: CVAssistantPatch | undefined =
        data?.cvPatch && typeof data.cvPatch === 'object' ? data.cvPatch : undefined;

      const hasValidPatch = Boolean(
        patch?.hasChanges &&
          (patch.summary ||
            patch.jobDescription ||
            patch.personalDetails ||
            (patch.competencies && patch.competencies.length > 0) ||
            (patch.experiences && patch.experiences.length > 0) ||
            (patch.educations && patch.educations.length > 0) ||
            (patch.trainings && patch.trainings.length > 0) ||
            (patch.languages && patch.languages.length > 0))
      );

      let snapshotBefore: ChatMessageItem['snapshotBefore'] | undefined;
      let appliedNow = false;

      if (hasValidPatch && patch && autoApply) {
        snapshotBefore = { cv, jobDescription };
        const updatedCv = applyCvPatch(cv, patch);
        onUpdateCV(updatedCv);
        if (typeof patch.jobDescription === 'string' && patch.jobDescription.trim()) {
          onUpdateJobDescription(patch.jobDescription.trim());
        }
        appliedNow = true;
      }

      const assistantMsg: ChatMessageItem = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: typeof data?.reply === 'string' ? data.reply : 'Pronto.',
        createdAt: new Date().toISOString(),
        suggestedNextSection: data?.suggestedNextSection,
        quickReplies: Array.isArray(data?.quickReplies) ? data.quickReplies : [],
        cvPatch: hasValidPatch ? patch : undefined,
        patchApplied: appliedNow,
        patchUndone: false,
        snapshotBefore
      };

      setMessages((prev) => [...prev, assistantMsg]);
      trackFrontendTelemetry({ type: 'ai_called', feature: 'aiTailor', tokens: 950 });
    } catch (err: any) {
      setErrorState({
        message: err?.message || 'Não foi possível ligar ao assistente agora.',
        type: 'generic'
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setErrorState(null);
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleUseStarter = (prompt: string) => {
    if (prompt.endsWith(': ')) {
      setDraft(prompt);
      setTimeout(() => textareaRef.current?.focus(), 40);
    } else {
      void sendMessage(prompt);
    }
  };

  const lastAssistantMsgId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  if (hideLauncher && !isOpen) return null;

  return (
    <div className="print:hidden">
      {/* Collapsed Floating Side Launcher (tuckable & pullable edge handle) */}
      {!isOpen && (
        <div
          onPointerDown={handleLauncherPointerDown}
          style={{
            transform: dragOffsetX !== 0 ? `translateX(${dragOffsetX}px)` : undefined
          }}
          className={`fixed bottom-[84px] lg:bottom-5 z-40 touch-pan-y select-none ${
            isDraggingLauncher ? '' : 'transition-transform duration-200 ease-out'
          } ${isEdgeDocked ? 'right-0' : 'right-2 sm:right-5'}`}
        >
          {isEdgeDocked ? (
            <button
              type="button"
              onClick={() => {
                if (Date.now() < suppressClickUntilRef.current) return;
                updateEdgeDocked(false);
              }}
              aria-label={copy.pullFromEdgeLabel}
              title={copy.pullFromEdgeLabel}
              className="min-h-[46px] pl-2 pr-2.5 py-2 rounded-l-2xl rounded-r-none border border-r-0 bg-slate-900/95 hover:bg-slate-800 dark:bg-blue-600/95 dark:hover:bg-blue-500 text-white shadow-lg border-slate-700/80 dark:border-blue-400/40 flex items-center gap-1 active:scale-95 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-slate-300 dark:text-blue-100 shrink-0" />
              <span className="w-7 h-7 rounded-lg bg-blue-500/20 dark:bg-white/15 border border-blue-400/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-blue-300 dark:text-white" />
              </span>
            </button>
          ) : (
            <div className="flex items-stretch rounded-2xl bg-slate-900 dark:bg-blue-600 text-white shadow-xl border border-slate-700/80 dark:border-blue-400/40 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  if (Date.now() < suppressClickUntilRef.current) return;
                  setIsOpen(true);
                }}
                className="group flex items-center gap-2.5 pl-3 pr-2.5 py-2.5 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors"
                aria-label={copy.launcherLabel}
                title={copy.title}
              >
                <span className="w-8 h-8 rounded-xl bg-blue-500/20 dark:bg-white/15 border border-blue-400/30 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-blue-300 dark:text-white" />
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-xs font-bold tracking-tight whitespace-nowrap">
                    {copy.launcherLabel}
                  </span>
                  <span className="hidden sm:block text-[10px] text-slate-300 dark:text-blue-100 font-medium whitespace-nowrap">
                    {copy.launcherSub}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (Date.now() < suppressClickUntilRef.current) return;
                  updateEdgeDocked(true);
                }}
                aria-label={copy.pushToEdgeLabel}
                title={copy.pushToEdgeLabel}
                className="px-2 flex items-center justify-center border-l border-slate-700/80 dark:border-blue-400/30 text-slate-300 hover:text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Expanded Floating Side Chat Drawer */}
      {isOpen && (
        <aside
          role="dialog"
          aria-label={copy.title}
          className="fixed bottom-[76px] lg:bottom-5 right-3 sm:right-5 z-50 w-[calc(100vw-1.5rem)] sm:w-[400px] lg:w-[420px] h-[min(74dvh,630px)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          {/* Header */}
          <div className="px-3.5 py-3 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold truncate leading-tight">{copy.title}</h2>
                <p className="text-[10px] text-slate-300 truncate">{copy.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && canUseChat && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  title={copy.clearChat}
                  aria-label={copy.clearChat}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title={copy.closeLabel}
                aria-label={copy.closeLabel}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context & Auto-apply Control Strip */}
          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0 text-slate-600 dark:text-slate-300">
              <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate font-medium">
                {jobDescription.trim()
                  ? `${copy.jobActiveLabel}`
                  : missingHints.length > 0
                  ? `${missingHints.slice(0, 2).join(', ')}`
                  : copy.jobEmptyLabel}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-[10px] font-semibold whitespace-nowrap ${
                  !canUseChat
                    ? 'text-amber-600 dark:text-amber-400'
                    : isQuotaExhausted
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {!canUseChat
                  ? gateCopy.lockedBadge
                  : isAdmin || dailyLimit === null
                  ? gateCopy.unlimitedLabel
                  : `${dailyUsed}/${dailyLimit} ${gateCopy.todayUnit}`}
              </span>
              {canUseChat && (
                <button
                  type="button"
                  onClick={() => setAutoApply((v) => !v)}
                  title={autoApply ? copy.autoApplyHintOn : copy.autoApplyHintOff}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors shrink-0 ${
                    autoApply
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      autoApply ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  <span>{copy.autoApplyLabel}</span>
                </button>
              )}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70 dark:bg-slate-950/60">
            {!canUseChat ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-blue-600/20 border border-slate-700 dark:border-blue-500/40 text-amber-400 flex items-center justify-center shadow-sm">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 max-w-xs">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {!isAuthenticated ? gateCopy.authTitle : gateCopy.planTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {!isAuthenticated ? gateCopy.authDesc : gateCopy.planDesc}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {!isAuthenticated && onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={() => onOpenAuthModal(gateCopy.authDesc)}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors"
                    >
                      {copy.signInBtn}
                    </button>
                  )}
                  {onOpenPricingModal && (
                    <button
                      type="button"
                      onClick={() => onOpenPricingModal(gateCopy.planDesc)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
                    >
                      {copy.upgradeBtn}
                    </button>
                  )}
                </div>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col justify-between gap-3 py-1">
                <div className="text-center px-2 pt-3 space-y-2">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                    <MessageSquarePlus className="w-5 h-5" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {copy.emptyTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {copy.emptyDesc}
                  </p>
                </div>

                <div className="space-y-1.5">
                  {copy.starterPrompts.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={isQuotaExhausted}
                      onClick={() => handleUseStarter(item.prompt)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-slate-800/90 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors flex items-center justify-between gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-300">
                        {item.label}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isAssistant = msg.role === 'assistant';
                  const nextSecLabel =
                    msg.suggestedNextSection &&
                    msg.suggestedNextSection !== 'none' &&
                    copy.sectionLabels[msg.suggestedNextSection];

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAssistant ? 'items-start' : 'items-end'} space-y-1.5`}
                    >
                      <div
                        className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap wrap-break-word shadow-2xs ${
                          isAssistant
                            ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-xs'
                            : 'bg-slate-900 dark:bg-blue-600 text-white rounded-tr-xs font-medium'
                        }`}
                      >
                        {msg.text}

                        {isAssistant && nextSecLabel && (
                          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-700/80 text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Wand2 className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>
                              {copy.nextSectionPrefix}{' '}
                              <strong className="text-slate-700 dark:text-slate-200">{nextSecLabel}</strong>
                            </span>
                          </div>
                        )}
                      </div>

                      {/* CV Patch Feedback / Apply / Undo Card */}
                      {isAssistant && msg.cvPatch && msg.cvPatch.hasChanges && (
                        <div className="max-w-[90%] w-full rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/30 p-2.5 text-[11px] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              {msg.patchApplied
                                ? copy.appliedTitle
                                : msg.patchUndone
                                ? copy.undoneBadge
                                : copy.pendingTitle}
                            </span>

                            {msg.patchApplied && msg.snapshotBefore ? (
                              <button
                                type="button"
                                onClick={() => handleUndoPatch(msg.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                {copy.undoBtn}
                              </button>
                            ) : !msg.patchApplied ? (
                              <button
                                type="button"
                                onClick={() => applyPatchFromMessage(msg.id, msg.cvPatch!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition-colors shrink-0"
                              >
                                <Wand2 className="w-2.5 h-2.5" />
                                {copy.applyBtn}
                              </button>
                            ) : null}
                          </div>

                          {msg.cvPatch.changeSummary?.length > 0 && (
                            <ul className="space-y-0.5 text-[10px] text-emerald-900/90 dark:text-emerald-200/90 list-disc list-inside">
                              {msg.cvPatch.changeSummary.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Clickable Quick Replies on the latest assistant message */}
                      {isAssistant &&
                        msg.id === lastAssistantMsgId &&
                        !isSending &&
                        Array.isArray(msg.quickReplies) &&
                        msg.quickReplies.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5 max-w-[95%]">
                            {msg.quickReplies.map((qr, qIdx) => (
                              <button
                                key={qIdx}
                                type="button"
                                onClick={() => void sendMessage(qr)}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500 text-[10px] font-semibold text-slate-700 dark:text-slate-200 transition-colors text-left"
                              >
                                {qr}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex items-start">
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-300 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                      <span>{copy.thinkingLabel}</span>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Error Strip */}
          {errorState && (
            <div className="px-3.5 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{errorState.message}</span>
              </div>
              {errorState.type === 'quota' && onOpenPricingModal && (
                <button
                  type="button"
                  onClick={() => onOpenPricingModal(errorState.message)}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold shrink-0 hover:bg-rose-700"
                >
                  {copy.upgradeBtn}
                </button>
              )}
              {errorState.type === 'auth' && onOpenAuthModal && (
                <button
                  type="button"
                  onClick={() => onOpenAuthModal(errorState.message)}
                  className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold shrink-0"
                >
                  {copy.signInBtn}
                </button>
              )}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={2}
                maxLength={3000}
                value={draft}
                disabled={!canUseChat || isQuotaExhausted}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  !canUseChat
                    ? !isAuthenticated
                      ? gateCopy.authTitle
                      : gateCopy.planTitle
                    : isQuotaExhausted
                    ? gateCopy.quotaReachedTitle
                    : copy.placeholder
                }
                className="flex-1 resize-none px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-400 disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <button
                type="submit"
                disabled={!canUseChat || isQuotaExhausted || !draft.trim() || isSending}
                aria-label={copy.sendLabel}
                title={copy.sendLabel}
                className="min-w-[42px] h-[42px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white flex items-center justify-center disabled:opacity-45 transition-colors shrink-0"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </form>
        </aside>
      )}
    </div>
  );
};
