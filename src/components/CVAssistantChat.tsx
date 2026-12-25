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
  Settings,
  KeyRound
} from 'lucide-react';
import { CVData, Competency, Education, Experience, LanguageItem } from '../types/cv';
import { useLanguage, SiteLanguageCode } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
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
const DAILY_USAGE_KEY = 'resume2job_chat_daily_usage_v1';
const USER_GEMINI_KEY_STORAGE = 'resume2job_user_gemini_key_v1';
const MAX_DAILY_MESSAGES = 20;

function getTodayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function readDailyChatCount(): number {
  try {
    const raw = localStorage.getItem(DAILY_USAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === getTodayYmd() && typeof parsed.count === 'number') {
      return Math.max(0, parsed.count);
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

function saveDailyChatCount(count: number): void {
  try {
    localStorage.setItem(
      DAILY_USAGE_KEY,
      JSON.stringify({ date: getTodayYmd(), count: Math.max(0, count) })
    );
  } catch {
    // ignore storage errors
  }
}

function readUserGeminiKey(): string {
  try {
    const val = localStorage.getItem(USER_GEMINI_KEY_STORAGE);
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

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
    launcherLabel: 'CV Assistant',
    launcherSub: 'Optional AI chat',
    pullFromEdgeLabel: 'Pull out CV Assistant',
    pushToEdgeLabel: 'Tuck to edge',
    title: 'Career & CV Assistant',
    subtitle: 'Optional · Discuss your target role & update CV',
    autoApplyLabel: 'Auto-apply',
    autoApplyHintOn: 'Changes apply directly to your live CV',
    autoApplyHintOff: 'Review mode: click to apply changes',
    clearChat: 'New chat',
    closeLabel: 'Minimize chat',
    emptyTitle: 'Which role are you applying for?',
    emptyDesc:
      'Describe the job, paste a job posting, or ask what to fill in and optimize next on your resume.',
    placeholder: 'E.g. I am applying for Product Manager — what should I improve?',
    sendLabel: 'Send',
    thinkingLabel: 'Reviewing your resume...',
    appliedTitle: 'Applied to your CV',
    pendingTitle: 'Suggested CV update',
    applyBtn: 'Apply to CV',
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
        prompt: 'I want to apply for a role and tailor my CV. The position is: '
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
    launcherLabel: 'Asistente CV',
    launcherSub: 'Chat opcional · IA',
    pullFromEdgeLabel: 'Sacar Asistente CV',
    pushToEdgeLabel: 'Recoger al borde',
    title: 'Asistente de Carrera y CV',
    subtitle: 'Opcional · Habla sobre la vacante y optimiza tu CV',
    autoApplyLabel: 'Auto-aplicar',
    autoApplyHintOn: 'Cambios aplicados automáticamente al CV',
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
    applyBtn: 'Aplicar al CV',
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
        prompt: 'Analiza mi CV actual y dime qué falta completar o qué sección optimizar primero.'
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
    launcherLabel: 'CV-Assistent',
    launcherSub: 'Optionaler KI-Chat',
    pullFromEdgeLabel: 'CV-Assistent vorziehen',
    pushToEdgeLabel: 'An den Rand schieben',
    title: 'Karriere- & CV-Assistent',
    subtitle: 'Optional · Zielstelle besprechen & CV anpassen',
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
    launcherLabel: 'Assistente CV',
    launcherSub: 'Chat opzionale · IA',
    pullFromEdgeLabel: 'Estrai Assistente CV',
    pushToEdgeLabel: 'Spingi sul bordo',
    title: 'Assistente Carriera & CV',
    subtitle: 'Opzionale · Parla dell’offerta e aggiorna il CV',
    autoApplyLabel: 'Auto-applica',
    autoApplyHintOn: 'Modifiche applicate subito al CV',
    autoApplyHintOff: 'Modalità revisione: clicca per applicare',
    clearChat: 'Nuova chat',
    closeLabel: 'Riduci',
    emptyTitle: 'Per quale ruolo ti stai candidando?',
    emptyDesc:
      'Spiega la posizione, incolla l’annuncio o chiedi cosa compilare o migliorare nel tuo curriculum.',
    placeholder: 'Es.: Mi candido come Project Manager, cosa dovrei migliorare?',
    sendLabel: 'Invia',
    thinkingLabel: 'Analisi del CV in corso...',
    appliedTitle: 'Aggiornato nel CV',
    pendingTitle: 'Suggerimento pronto',
    applyBtn: 'Applica al CV',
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
        prompt: 'Analizza il mio CV attuale e dimmi cosa manca o quale sezione ottimizzare per prima.'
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
  const { siteLanguage } = useLanguage();
  const { showSuccess } = useToast();
  const copy = COPY[siteLanguage] || COPY.pt;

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
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [userGeminiKey, setUserGeminiKey] = useState<string>(() => readUserGeminiKey());
  const [keyDraft, setKeyDraft] = useState<string>(() => readUserGeminiKey());
  const [dailyCount, setDailyCount] = useState<number>(() => readDailyChatCount());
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

  const handleSaveUserGeminiKey = () => {
    const trimmed = keyDraft.trim();
    try {
      if (trimmed) {
        localStorage.setItem(USER_GEMINI_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
      }
    } catch {
      // ignore storage errors
    }
    setUserGeminiKey(trimmed);
    setShowSettings(false);
    setErrorState(null);
    if (trimmed) {
      showSuccess('API Key guardada', 'A sua chave Gemini será usada apenas neste navegador.');
    }
  };

  const handleClearUserGeminiKey = () => {
    try {
      localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
    } catch {
      // ignore storage errors
    }
    setUserGeminiKey('');
    setKeyDraft('');
    setErrorState(null);
  };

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

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || isSending) return;

    const currentTodayCount = readDailyChatCount();
    setDailyCount(currentTodayCount);
    const hasPersonalKey = userGeminiKey.trim().length >= 15;
    if (!hasPersonalKey && currentTodayCount >= MAX_DAILY_MESSAGES) {
      setErrorState({
        message: `Atingiu o limite diário gratuito de ${MAX_DAILY_MESSAGES} mensagens hoje. Aguarde até amanhã ou adicione a sua própria API Key do Gemini nas configurações.`,
        type: 'quota'
      });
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
      const headers: Record<string, string> = {};
      if (hasPersonalKey) {
        headers['x-user-gemini-api-key'] = userGeminiKey.trim();
      }

      const response = await authorizedFetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          cvData: cv,
          jobDescription,
          language: contentLanguage || siteLanguage
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 429 && data?.dailyLimitReached) {
          saveDailyChatCount(MAX_DAILY_MESSAGES);
          setDailyCount(MAX_DAILY_MESSAGES);
          setErrorState({
            message:
              data?.error ||
              `Atingiu o limite diário gratuito de ${MAX_DAILY_MESSAGES} mensagens hoje.`,
            type: 'quota'
          });
        } else if (response.status === 429 || response.status === 402 || data?.quotaExceeded) {
          setErrorState({
            message:
              data?.error ||
              'O limite gratuito de IA foi atingido temporariamente. Aguarde 1 minuto e tente novamente.',
            type: response.status === 402 ? 'quota' : 'generic'
          });
        } else if (response.status === 401) {
          setErrorState({
            message: data?.error || 'Inicie sessão para continuar.',
            type: 'auth'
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

      if (typeof data?.remainingToday === 'number' && !data?.usedOwnKey) {
        const synced = Math.max(0, MAX_DAILY_MESSAGES - data.remainingToday);
        saveDailyChatCount(synced);
        setDailyCount(synced);
      } else if (!hasPersonalKey && !data?.usedOwnKey) {
        const nextCount = currentTodayCount + 1;
        saveDailyChatCount(nextCount);
        setDailyCount(nextCount);
      }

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
              <button
                type="button"
                onClick={() => {
                  setKeyDraft(userGeminiKey);
                  setShowSettings((v) => !v);
                }}
                title="Configurações da API Key"
                aria-label="Configurações da API Key"
                className={`p-1.5 rounded-lg transition-colors ${
                  showSettings || userGeminiKey
                    ? 'text-blue-300 bg-slate-800 hover:bg-slate-700'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
              {messages.length > 0 && (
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

          {/* Collapsible Optional Personal Gemini API Key Settings */}
          {showSettings && (
            <div className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 space-y-2 shrink-0">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                <KeyRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Usar minha própria API Key do Gemini (Opcional)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="password"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="AIza..."
                  autoComplete="off"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleSaveUserGeminiKey}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-[10px] font-bold hover:opacity-90 shrink-0"
                >
                  Guardar
                </button>
                {userGeminiKey && (
                  <button
                    type="button"
                    onClick={handleClearUserGeminiKey}
                    className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 text-[10px] font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                  >
                    Remover
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                Salva apenas no armazenamento local deste navegador (localStorage) e usada com prioridade sobre o limite gratuito.
              </p>
            </div>
          )}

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
                className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"
                title={
                  userGeminiKey
                    ? 'A usar a sua API Key pessoal do Gemini'
                    : `Limite diário gratuito: ${MAX_DAILY_MESSAGES} mensagens`
                }
              >
                {userGeminiKey ? 'Key própria' : `${dailyCount}/${MAX_DAILY_MESSAGES} hoje`}
              </span>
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
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70 dark:bg-slate-950/60">
            {messages.length === 0 ? (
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
                      onClick={() => handleUseStarter(item.prompt)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-slate-800/90 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors flex items-center justify-between gap-2 group"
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
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={copy.placeholder}
                className="flex-1 resize-none px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isSending}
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
