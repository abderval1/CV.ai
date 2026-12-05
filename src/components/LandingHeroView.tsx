import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Lock,
  Search,
  Sparkles,
  Upload,
  UserPlus
} from 'lucide-react';
import { CV_TEMPLATES } from '../data/templateCatalog';
import { GENERIC_DEFAULT_CV, GENERIC_DEFAULT_CV_PT } from '../data/initialCV';
import { TEMPLATE_CATALOG_I18N } from '../i18n/editorUiTranslations';
import { useCurrency } from '../context/CurrencyContext';
import { useLanguage } from '../context/LanguageContext';
import { BillingCycle, CVData, SubscriptionPlan, TemplateStyle } from '../types/cv';
import { DocumentMiniPreview } from './DocumentMiniPreview';
import { ShowcaseMode } from './ShowcaseGalleryView';
import { authorizedFetch } from '../utils/authHeaders';
import {
  BILLING_CYCLES,
  BILLING_CYCLE_META,
  getCyclePriceUSD,
  getMonthlyEquivalentUSD
} from '../utils/billingCycles';
import {
  getStoredTemplatesSync,
  getStoredPlansSync,
  trackFrontendTelemetry
} from '../services/adminModulesService';

interface LandingHeroViewProps {
  onStartCreating: () => void;
  onStartGuided?: () => void;
  onStartSolo?: () => void;
  onOpenPricing: () => void;
  onSelectPlanForCheckout?: (plan: SubscriptionPlan, cycle: BillingCycle) => void;
  onSelectTemplate: (templateId: string) => void;
  onOpenTemplateAdvisor: () => void;
  onOpenShowcase: (mode: ShowcaseMode) => void;
  currentCV?: CVData;
  onNavigateTab?: (tab: 'raw' | 'editor' | 'ats' | 'ai' | 'cover' | 'interview' | 'jobs') => void;
  isAuthenticated?: boolean;
  hasActivePlan?: boolean;
  onOpenAuthModal?: (prompt?: string) => void;
  onOpenPricingModal?: (prompt?: string) => void;
}

interface LandingJobPreview {
  id: string;
  title: string;
  company: string;
  workplace: string;
  locations: string[];
  sourceName: string;
  postedAt?: string | null;
  applyUrl: string;
}

function getSafeHttpJobUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '#';
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '#';
}

const FEATURED_TEMPLATE_IDS: TemplateStyle[] = [
  'executive_harvard',
  'european_europass',
  'modern_editorial'
];

const HERO_PREVIEW_MODELS: Array<{
  id: TemplateStyle;
  label: string;
  accentColor: string;
  hasPhoto: boolean;
}> = [
  {
    id: 'executive_harvard',
    label: 'Harvard ATS',
    accentColor: '#1e293b',
    hasPhoto: false
  },
  {
    id: 'european_europass',
    label: 'Europass',
    accentColor: '#1d4ed8',
    hasPhoto: true
  },
  {
    id: 'modern_editorial',
    label: 'Editorial',
    accentColor: '#334155',
    hasPhoto: true
  }
];

interface FlowchartStep {
  num: string;
  title: string;
  desc: string;
  action?: 'editor' | 'raw' | 'ai' | 'jobs';
  isOutcome?: boolean;
}

interface OutcomeDriver {
  title: string;
  desc: string;
}

export const LandingHeroView: React.FC<LandingHeroViewProps> = ({
  onStartCreating,
  onStartGuided,
  onOpenPricing,
  onSelectPlanForCheckout,
  onSelectTemplate,
  onOpenShowcase,
  currentCV,
  onNavigateTab,
  isAuthenticated = false,
  hasActivePlan = false,
  onOpenAuthModal,
  onOpenPricingModal
}) => {
  const { currency, formatPrice, convertFromUSD } = useCurrency();
  const { siteText, siteLanguage } = useLanguage();
  const l = siteText.landing;
  const cycles = siteText.billingCycles;
  const [heroModelIdx, setHeroModelIdx] = useState<number>(0);
  const [heroPreviewLang, setHeroPreviewLang] = useState<'en' | 'pt'>(
    siteLanguage === 'pt' ? 'pt' : 'en'
  );
  const [pricingCycle, setPricingCycle] = useState<BillingCycle>('monthly');
  const [adminTemplates, setAdminTemplates] = useState(() => getStoredTemplatesSync());
  const [adminPlans, setAdminPlans] = useState(() => getStoredPlansSync());
  const [latestJobs, setLatestJobs] = useState<LandingJobPreview[]>([]);
  const [totalJobsPool, setTotalJobsPool] = useState<number>(0);
  const [isLoadingJobs, setIsLoadingJobs] = useState<boolean>(true);
  const [spotlightIdx, setSpotlightIdx] = useState<number>(0);
  const [isJobsHovered, setIsJobsHovered] = useState<boolean>(false);
  const hasPaidPlan = Boolean(isAuthenticated && hasActivePlan);

  useEffect(() => {
    const refreshConfig = () => {
      setAdminTemplates(getStoredTemplatesSync());
      setAdminPlans(getStoredPlansSync());
    };
    window.addEventListener('admin-config-updated', refreshConfig);
    window.addEventListener('storage', refreshConfig);
    return () => {
      window.removeEventListener('admin-config-updated', refreshConfig);
      window.removeEventListener('storage', refreshConfig);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadLatestJobs = async () => {
      setIsLoadingJobs(true);
      try {
        const res = await authorizedFetch('/api/jobs/match', {
          method: 'POST',
          body: JSON.stringify({
            cv: currentCV || GENERIC_DEFAULT_CV,
            search: '',
            workplace: 'all',
            source: 'all'
          })
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const list = Array.isArray(json?.matchedJobs) ? json.matchedJobs.slice(0, 6) : [];
        setLatestJobs(
          list.map((j: any) => ({
            id: String(j.id || ''),
            title: String(j.title || ''),
            company: String(j.company || ''),
            workplace: String(j.workplace || 'remote'),
            locations: Array.isArray(j.locations) ? j.locations.map(String) : [],
            sourceName: String(j.sourceName || ''),
            postedAt: j.postedAt || null,
            applyUrl: String(j.applyUrl || '')
          }))
        );
        setTotalJobsPool(Number(json?.totalPlatformJobs || list.length || 0));
      } catch {
        // Fallback smoothly to CTA-only state
      } finally {
        if (active) setIsLoadingJobs(false);
      }
    };
    void loadLatestJobs();
    return () => {
      active = false;
    };
  }, [hasPaidPlan]);

  useEffect(() => {
    if (latestJobs.length <= 1 || isJobsHovered) return;
    const timer = window.setInterval(() => {
      setSpotlightIdx((prev) => (prev + 1) % latestJobs.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [latestJobs.length, isJobsHovered]);

  const activeSpotlightJob =
    latestJobs.length > 0 ? latestJobs[spotlightIdx % latestJobs.length] : null;

  const proPlan = adminPlans.find((p) => p.id === 'pro') || adminPlans[0];
  const execPlan = adminPlans.find((p) => p.id === 'executive') || adminPlans[1];
  const activeHeroModel = HERO_PREVIEW_MODELS[heroModelIdx] || HERO_PREVIEW_MODELS[0];

  const uiCopy = useMemo<{
    importCv: string;
    viewLatestJobsBtn: string;
    findJobBtn: string;
    spotlightKicker: string;
    jobsTitle: string;
    jobsSubtitle: string;
    jobsLockHint: string;
    jobsUnlockBtn: string;
    jobsOpenBtn: string;
    jobsEmptyText: string;
    jobsRecent: string;
    jobsToday: string;
    jobsPoolLabel: string;
    jobsAuthPrompt: string;
    jobsPaidPrompt: string;
    featuredTitle: string;
    viewAllModels: string;
    formatsNote: string;
    flowTitle: string;
    flowSubtitle: string;
    flowSteps: FlowchartStep[];
    outcomeTitle: string;
    outcomeDrivers: OutcomeDriver[];
  }>(() => {
    switch (siteLanguage) {
      case 'en':
        return {
          importCv: 'Import CV',
          viewLatestJobsBtn: 'View latest available jobs',
          findJobBtn: 'Find a job',
          spotlightKicker: 'Featured job right now',
          jobsTitle: 'Latest available jobs',
          jobsSubtitle: 'Live opportunities from LinkedIn, ReliefWeb, Remotive, Himalayas and global boards matched to your profile.',
          jobsLockHint: 'Browse all openings freely. Official application links unlock with an active paid plan.',
          jobsUnlockBtn: 'Unlock link',
          jobsOpenBtn: 'Apply now',
          jobsEmptyText: 'Open the full jobs board to filter opportunities by country, role, and remote availability.',
          jobsRecent: 'Recent',
          jobsToday: 'Today',
          jobsPoolLabel: 'live jobs indexed',
          jobsAuthPrompt: 'Register and activate a paid plan to unlock the official job link and tailor your CV with AI!',
          jobsPaidPrompt: 'Activate a paid plan (Pro or Executive) to unlock official job links and AI CV tailoring.',
          featuredTitle: 'Main templates',
          viewAllModels: 'See all templates',
          formatsNote: 'Word (.docx) & PDF · ATS & Europass',
          flowTitle: 'How the system works from sign-up to job offer',
          flowSubtitle:
            'A clear workflow designed to pass automated screening and turn applications into interviews.',
          flowSteps: [
            {
              num: '01',
              title: 'Sign up',
              desc: 'Create your account and pick your goal and target language.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Build or Import CV',
              desc: 'Start with a guided template or extract everything from an existing PDF/Word file.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Tailor to the Role',
              desc: 'Align keywords, ATS formatting, and cover letter to the job posting.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Apply to Jobs',
              desc: 'Export clean Word (.docx) & PDF files and track your applications.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Higher Interview Chances',
              desc: 'Clear recruiter-ready structure + ATS match maximizes callback rates.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'Why candidates increase their chances with this workflow',
          outcomeDrivers: [
            {
              title: 'Clean ATS reading',
              desc: 'Single-column and official Europass structures prevent parsers from scrambling your experience.'
            },
            {
              title: 'Role-matched CV',
              desc: 'Tailoring bullet points and skills to each posting directly improves screening relevance.'
            },
            {
              title: 'Complete application kit',
              desc: 'Editable CV, tailored cover letter, and STAR interview prep ready in minutes.'
            }
          ]
        };
      case 'es':
        return {
          importCv: 'Importar CV',
          viewLatestJobsBtn: 'Ver últimas vacantes disponibles',
          findJobBtn: 'Encuentra una vacante',
          spotlightKicker: 'Vacante destacada ahora',
          jobsTitle: 'Últimas vacantes disponibles',
          jobsSubtitle: 'Ofertas activas de LinkedIn, ReliefWeb, Remotive, Himalayas y portales globales listas para adaptar tu CV.',
          jobsLockHint: 'Consulta todas las vacantes gratis. El enlace oficial de postulación se desbloquea al activar un plan de pago.',
          jobsUnlockBtn: 'Desbloquear enlace',
          jobsOpenBtn: 'Postular',
          jobsEmptyText: 'Abre el panel completo de vacantes para filtrar por país, puesto y modalidad remota.',
          jobsRecent: 'Reciente',
          jobsToday: 'Hoy',
          jobsPoolLabel: 'vacantes indexadas',
          jobsAuthPrompt: '¡Regístrate y activa un plan de pago para desbloquear el enlace oficial de la vacante y adaptar tu CV con IA!',
          jobsPaidPrompt: 'Activa un plan de pago (Pro o Ejecutivo) para desbloquear los enlaces oficiales de las vacantes.',
          featuredTitle: 'Plantillas principales',
          viewAllModels: 'Ver todas las plantillas',
          formatsNote: 'Word (.docx) y PDF · ATS y Europass',
          flowTitle: 'Cómo funciona del registro hasta conseguir el puesto',
          flowSubtitle:
            'Un flujo directo para superar filtros automáticos y convertir postulaciones en entrevistas.',
          flowSteps: [
            {
              num: '01',
              title: 'Registro',
              desc: 'Crea tu cuenta y define tu idioma y objetivo profesional.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Crear o Importar CV',
              desc: 'Elige una plantilla o extrae todo el contenido de tu PDF/Word actual.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Adaptar a la Vacante',
              desc: 'Ajusta palabras clave para ATS, redacta carta y optimiza logros.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Aplicar a Vacantes',
              desc: 'Exporta en Word (.docx) y PDF sin marca de agua y registra envíos.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Más Opciones de Éxito',
              desc: 'CV alineado a la vacante + entrevista preparada multiplica tus llamadas.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'Por qué aumentan tus posibilidades con el sistema',
          outcomeDrivers: [
            {
              title: 'Lectura ATS sin errores',
              desc: 'Diseños limpios que superan filtros de selección automática.'
            },
            {
              title: 'CV adaptado por oferta',
              desc: 'Palabras clave y logros alineados a lo que busca cada empresa.'
            },
            {
              title: 'Postulación completa',
              desc: 'Currículum, carta de presentación y simulador de entrevista juntos.'
            }
          ]
        };
      case 'fr':
        return {
          importCv: 'Importer un CV',
          viewLatestJobsBtn: 'Voir les dernières offres disponibles',
          findJobBtn: 'Trouver une offre',
          spotlightKicker: 'Offre à la une',
          jobsTitle: 'Dernières offres disponibles',
          jobsSubtitle: 'Opportunités en direct de LinkedIn, ReliefWeb, Remotive et portails internationaux.',
          jobsLockHint: 'Parcourez toutes les offres librement. Le lien officiel de candidature est débloqué avec une offre payante.',
          jobsUnlockBtn: 'Débloquer le lien',
          jobsOpenBtn: 'Postuler',
          jobsEmptyText: 'Ouvrez la page des offres pour filtrer par pays, poste et télétravail.',
          jobsRecent: 'Récent',
          jobsToday: 'Aujourd’hui',
          jobsPoolLabel: 'offres en ligne',
          jobsAuthPrompt: 'Inscrivez-vous et activez une offre payante pour débloquer le lien officiel et adapter votre CV !',
          jobsPaidPrompt: 'Activez une offre payante (Pro ou Executive) pour débloquer les liens officiels des offres.',
          featuredTitle: 'Modèles principaux',
          viewAllModels: 'Voir tous les modèles',
          formatsNote: 'Word (.docx) & PDF · ATS & Europass',
          flowTitle: 'Votre parcours de l’inscription jusqu’au poste',
          flowSubtitle:
            'Un flux structuré pour passer les filtres ATS et décrocher davantage d’entretiens.',
          flowSteps: [
            {
              num: '01',
              title: 'Inscription',
              desc: 'Créez votre compte et choisissez votre langue cible.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Créer ou Importer',
              desc: 'Partez d’un modèle ou importez l’intégralité de votre CV PDF/Word.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Optimiser pour l’Offre',
              desc: 'Adaptez mots-clés ATS, réalisations et lettre de motivation.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Postuler',
              desc: 'Exportez en Word (.docx) et PDF propres et suivez vos candidatures.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Chances Maximisées',
              desc: 'Un dossier ciblé et lisible augmente nettement vos retours d’entretien.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'Pourquoi ce processus augmente vos chances',
          outcomeDrivers: [
            {
              title: 'Lecture ATS fiable',
              desc: 'Mises en page conçues pour les logiciels de recrutement.'
            },
            {
              title: 'Adaptation ciblée',
              desc: 'Expériences et compétences ajustées à chaque offre.'
            },
            {
              title: 'Candidature complète',
              desc: 'CV, lettre et préparation aux entretiens réunis au même endroit.'
            }
          ]
        };
      case 'de':
        return {
          importCv: 'CV importieren',
          viewLatestJobsBtn: 'Neueste verfügbare Stellen ansehen',
          findJobBtn: 'Stelle finden',
          spotlightKicker: 'Aktuelle Top-Stelle',
          jobsTitle: 'Neueste verfügbare Stellen',
          jobsSubtitle: 'Aktuelle Stellenangebote von LinkedIn, ReliefWeb, Remotive und globalen Jobportalen.',
          jobsLockHint: 'Alle Stellen frei durchsuchen. Offizielle Bewerbungslinks werden nach Zahlung freigeschaltet.',
          jobsUnlockBtn: 'Link freischalten',
          jobsOpenBtn: 'Bewerben',
          jobsEmptyText: 'Öffnen Sie die Stellenübersicht, um nach Land, Rolle und Remote-Optionen zu filtern.',
          jobsRecent: 'Aktuell',
          jobsToday: 'Heute',
          jobsPoolLabel: 'Stellen indexiert',
          jobsAuthPrompt: 'Registrieren Sie sich und aktivieren Sie einen kostenpflichtigen Tarif, um den offiziellen Stellenlink freizuschalten!',
          jobsPaidPrompt: 'Aktivieren Sie einen kostenpflichtigen Tarif (Pro oder Executive), um offizielle Stellenlinks freizuschalten.',
          featuredTitle: 'Wichtigste Vorlagen',
          viewAllModels: 'Alle Vorlagen ansehen',
          formatsNote: 'Word (.docx) & PDF · ATS & Europass',
          flowTitle: 'Von der Registrierung bis zum Job-Erfolg',
          flowSubtitle:
            'Ein klarer Ablauf, der ATS-Filter besteht und Bewerbungen in Vorstellungsgespräche verwandelt.',
          flowSteps: [
            {
              num: '01',
              title: 'Registrieren',
              desc: 'Konto erstellen und Zielsprache sowie Format wählen.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Erstellen oder Importieren',
              desc: 'Vorlage nutzen oder bestehenden PDF-/Word-Lebenslauf vollständig importieren.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Auf Stelle abstimmen',
              desc: 'ATS-Keywords, Anschreiben und Erfolge gezielt anpassen.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Bewerben',
              desc: 'Sauberes Word (.docx) & PDF exportieren und Bewerbungen verfolgen.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Höhere Erfolgschancen',
              desc: 'Stellenbezogener Lebenslauf + Interview-Training steigert Einladungen.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'Warum Ihre Chancen mit diesem Ablauf steigen',
          outcomeDrivers: [
            {
              title: 'Sauberes ATS-Parsing',
              desc: 'Klare Struktur ohne versteckte Tabellen oder Lesefehler.'
            },
            {
              title: 'Passgenaue Inhalte',
              desc: 'Kompetenzen und Ergebnisse exakt auf die Ausschreibung abgestimmt.'
            },
            {
              title: 'Komplettes Paket',
              desc: 'Lebenslauf, Anschreiben und Interview-Vorbereitung aus einem Guss.'
            }
          ]
        };
      case 'it':
        return {
          importCv: 'Importa CV',
          viewLatestJobsBtn: 'Vedi le ultime offerte disponibili',
          findJobBtn: 'Trova un lavoro',
          spotlightKicker: 'Offerta in evidenza',
          jobsTitle: 'Ultime offerte disponibili',
          jobsSubtitle: 'Posizioni attive da LinkedIn, ReliefWeb, Remotive e portali internazionali.',
          jobsLockHint: 'Consulta le offerte gratuitamente. Il link ufficiale si sblocca attivando un piano a pagamento.',
          jobsUnlockBtn: 'Sblocca link',
          jobsOpenBtn: 'Candidati',
          jobsEmptyText: 'Apri la sezione offerte per filtrare per paese, ruolo e lavoro da remoto.',
          jobsRecent: 'Recente',
          jobsToday: 'Oggi',
          jobsPoolLabel: 'offerte attive',
          jobsAuthPrompt: 'Registrati e attiva un piano a pagamento per sbloccare il link ufficiale dell’offerta!',
          jobsPaidPrompt: 'Attiva un piano a pagamento (Pro o Executive) per sbloccare i link ufficiali delle offerte.',
          featuredTitle: 'Modelli principali',
          viewAllModels: 'Vedi tutti i modelli',
          formatsNote: 'Word (.docx) e PDF · ATS e Europass',
          flowTitle: 'Dalla registrazione fino al successo nella candidatura',
          flowSubtitle:
            'Un flusso chiaro per superare i filtri ATS e ottenere più colloqui.',
          flowSteps: [
            {
              num: '01',
              title: 'Registrazione',
              desc: 'Crea il tuo account e scegli lingua e obiettivo professionale.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Crea o Importa CV',
              desc: 'Scegli un modello o estrai tutti i dati dal tuo vecchio PDF/Word.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Ottimizza per l’Offerta',
              desc: 'Allinea parole chiave ATS, lettera di presentazione e risultati.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Candidati',
              desc: 'Esporta in Word (.docx) e PDF senza filigrana e monitora gli invii.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Più Possibilità di Successo',
              desc: 'CV mirato e preparazione al colloquio aumentano le chiamate.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'Perché aumentano le tue possibilità di assunzione',
          outcomeDrivers: [
            {
              title: 'Lettura ATS pulita',
              desc: 'Layout strutturati per superare i sistemi automatici di selezione.'
            },
            {
              title: 'Aderenza al ruolo',
              desc: 'Contenuti adattati direttamente ai requisiti dell’annuncio.'
            },
            {
              title: 'Candidatura completa',
              desc: 'CV, lettera e simulazione colloquio pronti in pochi minuti.'
            }
          ]
        };
      default:
        return {
          importCv: 'Importar CV',
          viewLatestJobsBtn: 'Ver últimas vagas disponíveis',
          findJobBtn: 'Encontre uma vaga',
          spotlightKicker: 'Vaga em destaque agora',
          jobsTitle: 'Últimas vagas disponíveis',
          jobsSubtitle: 'Oportunidades ao vivo do LinkedIn, ReliefWeb (ONU), Remotive, Himalayas e portais globais.',
          jobsLockHint: 'Consulte todas as vagas gratuitamente. O link oficial da candidatura só é libertado após o pagamento.',
          jobsUnlockBtn: 'Desbloquear link',
          jobsOpenBtn: 'Candidatar-se',
          jobsEmptyText: 'Aceda ao painel de vagas para filtrar por país, cargo pretendido e regime remoto.',
          jobsRecent: 'Recente',
          jobsToday: 'Hoje',
          jobsPoolLabel: 'vagas ativas',
          jobsAuthPrompt: 'Registe-se e ative um plano pago para desbloquear o link oficial desta vaga e adaptar o seu CV com IA!',
          jobsPaidPrompt: 'Ative um plano pago (Pro ou Executivo) para desbloquear os links oficiais das vagas.',
          featuredTitle: 'Modelos principais',
          viewAllModels: 'Ver todos os modelos',
          formatsNote: 'Word (.docx) e PDF · Padrão ATS e Europass',
          flowTitle: 'Como funciona: do registo até conquistar a vaga',
          flowSubtitle:
            'Um fluxo direto para passar nos filtros dos recrutadores e aumentar as suas hipóteses reais de entrevista.',
          flowSteps: [
            {
              num: '01',
              title: 'Registo rápido',
              desc: 'Cria a sua conta e escolhe o modelo e idioma do currículo.',
              action: 'editor'
            },
            {
              num: '02',
              title: 'Criar ou Importar CV',
              desc: 'Preenche no editor ou importa tudo de um CV antigo em PDF ou Word.',
              action: 'raw'
            },
            {
              num: '03',
              title: 'Otimizar & Adaptar',
              desc: 'Ajusta competências aos filtros ATS, gera carta e melhora com o chat.',
              action: 'ai'
            },
            {
              num: '04',
              title: 'Aplicar à Vaga',
              desc: 'Exporta em Word (.docx) e PDF sem marca e regista as candidaturas.',
              action: 'jobs'
            },
            {
              num: '05',
              title: 'Sucesso na Vaga',
              desc: 'CV legível, alinhado ao anúncio e entrevista preparada multiplicam os convites.',
              isOutcome: true
            }
          ],
          outcomeTitle: 'O que aumenta as suas chances de conseguir a vaga',
          outcomeDrivers: [
            {
              title: 'Leitura limpa em filtros ATS',
              desc: 'Modelos estruturados para sistemas de recrutamento (Workday, Gupy, Greenhouse) e Europass oficial.'
            },
            {
              title: 'Currículo ajustado a cada vaga',
              desc: 'Palavras-chave e conquistas mensuráveis alinhadas ao anúncio colocam o seu perfil no topo da triagem.'
            },
            {
              title: 'Candidatura completa num só fluxo',
              desc: 'CV editável, carta de apresentação e treino no simulador de entrevista aumentam a conversão até à oferta.'
            }
          ]
        };
    }
  }, [siteLanguage]);

  const heroPreviewCVData = useMemo<CVData>(() => {
    const base = heroPreviewLang === 'pt' ? GENERIC_DEFAULT_CV_PT : GENERIC_DEFAULT_CV;
    return {
      ...base,
      templateStyle: activeHeroModel.id,
      accentColor: activeHeroModel.accentColor,
      personalDetails: {
        ...base.personalDetails,
        showPhoto: activeHeroModel.hasPhoto
      }
    };
  }, [activeHeroModel, heroPreviewLang]);

  const featuredTemplates = useMemo(() => {
    const adminMap = new Map(adminTemplates.map((t) => [t.id, t]));
    const i18nMap = siteLanguage === 'pt' ? undefined : TEMPLATE_CATALOG_I18N[siteLanguage];

    return FEATURED_TEMPLATE_IDS.map((id) => CV_TEMPLATES.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .map((tmpl) => {
        const cfg = adminMap.get(tmpl.id);
        const loc = i18nMap?.[tmpl.id];
        return {
          ...tmpl,
          shortName:
            loc?.shortName ||
            (siteLanguage === 'pt' ? cfg?.shortName : undefined) ||
            tmpl.shortName,
          atsScore: cfg?.atsScore ?? tmpl.atsScore
        };
      });
  }, [adminTemplates, siteLanguage]);

  const handleCheckoutTrigger = (plan: SubscriptionPlan) => {
    if (onSelectPlanForCheckout) {
      onSelectPlanForCheckout(plan, pricingCycle);
    } else {
      onOpenPricing();
    }
  };

  const handleStepClick = (action?: FlowchartStep['action']) => {
    if (!action) return;
    if (action === 'editor') {
      (onStartGuided || onStartCreating)();
      return;
    }
    if (onNavigateTab) {
      onNavigateTab(action);
    } else {
      (onStartGuided || onStartCreating)();
    }
  };

  const handleLockedLandingJobClick = () => {
    if (!isAuthenticated) {
      if (onOpenAuthModal) {
        onOpenAuthModal(uiCopy.jobsAuthPrompt);
        return;
      }
      onOpenPricing();
      return;
    }
    if (onOpenPricingModal) {
      onOpenPricingModal(uiCopy.jobsPaidPrompt);
      return;
    }
    onOpenPricing();
  };

  const formatJobDate = (iso?: string | null) => {
    if (!iso) return uiCopy.jobsRecent;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return uiCopy.jobsRecent;
    const hours = Math.max(0, Math.floor((Date.now() - ms) / 3600000));
    if (hours < 24) return uiCopy.jobsToday;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d`;
    return new Date(ms).toLocaleDateString(siteLanguage === 'pt' ? 'pt-PT' : siteLanguage);
  };

  const renderStepIcon = (step: FlowchartStep) => {
    if (step.num === '01') return <UserPlus className="w-4 h-4" />;
    if (step.num === '02') return <FileText className="w-4 h-4" />;
    if (step.num === '03') return <Sparkles className="w-4 h-4" />;
    if (step.num === '04') return <Briefcase className="w-4 h-4" />;
    return <Award className="w-4 h-4" />;
  };

  const proCycleUsd = getCyclePriceUSD(proPlan, pricingCycle);
  const execCycleUsd = getCyclePriceUSD(execPlan, pricingCycle);
  const proMonthlyEq = getMonthlyEquivalentUSD(proPlan, pricingCycle);
  const execMonthlyEq = getMonthlyEquivalentUSD(execPlan, pricingCycle);
  const cycleMeta = BILLING_CYCLE_META[pricingCycle] || BILLING_CYCLE_META.monthly;
  const cycleText = cycles[pricingCycle] || cycles.monthly;
  const proDisplayName = siteLanguage === 'pt' ? proPlan?.name || l.proDefaultName : l.proDefaultName;
  const proDisplayBadge =
    siteLanguage === 'pt' ? proPlan?.badgeText || l.proPopularBadge : l.proPopularBadge;
  const proDisplayFeatures =
    siteLanguage === 'pt' && Array.isArray(proPlan?.features) && proPlan.features.length > 0
      ? proPlan.features
      : l.proFeatures;
  const execDisplayName =
    siteLanguage === 'pt' ? execPlan?.name || l.execDefaultName : l.execDefaultName;
  const execDisplayBadge =
    siteLanguage === 'pt' ? execPlan?.badgeText || l.execBadge : l.execBadge;
  const execDisplayFeatures =
    siteLanguage === 'pt' && Array.isArray(execPlan?.features) && execPlan.features.length > 0
      ? execPlan.features
      : l.execFeatures;

  return (
    <div className="theme-dual-native w-full max-w-full bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-white min-h-full overflow-x-hidden selection:bg-amber-400 selection:text-slate-950 transition-colors flex flex-col justify-between">
      {/* 1. CLEAN FOCUSED HERO + LIVE A4 PREVIEW */}
      <section className="pt-10 pb-14 lg:pt-16 lg:pb-18 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Core Proposition + Primary Actions */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <h1
                className="font-bold tracking-[-0.03em] text-slate-950 dark:text-slate-50 leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3.1rem)', textWrap: 'balance' }}
              >
                {l.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto lg:mx-0">
                {l.heroSubtitle}
              </p>

              {/* Focused Action Pair */}
              <div className="pt-1 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-3">
                <button
                  type="button"
                  onClick={onStartGuided || onStartCreating}
                  className="w-full sm:w-auto min-h-[46px] px-7 py-3 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center justify-center gap-2 group whitespace-nowrap touch-manipulation shadow-sm"
                >
                  <span>{l.ctaBuild}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onNavigateTab ? onNavigateTab('raw') : onOpenShowcase('models-cv')
                  }
                  className="w-full sm:w-auto min-h-[46px] px-6 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation"
                >
                  <Upload className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span>{uiCopy.importCv}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{uiCopy.formatsNote}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenShowcase('models-cv')}
                  className="hover:text-slate-900 dark:hover:text-white underline underline-offset-4 transition-colors"
                >
                  {l.linkCvModels}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenShowcase('examples-cv')}
                  className="hover:text-slate-900 dark:hover:text-white underline underline-offset-4 transition-colors"
                >
                  {l.linkRealExamples}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('ultimas-vagas');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    } else if (onNavigateTab) {
                      onNavigateTab('jobs');
                    } else {
                      onOpenPricing();
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap group"
                >
                  <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>{uiCopy.viewLatestJobsBtn}</span>
                  <ArrowDown className="w-3 h-3 text-slate-400 transition-transform group-hover:translate-y-0.5 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                  className="marketing-sheen-btn marketing-sheen-btn-subtle px-4 py-2 rounded-lg border border-blue-200 dark:border-blue-500/40 bg-blue-50/90 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 hover:-translate-y-0.5 text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 whitespace-nowrap group shadow-2xs"
                >
                  <Search className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span>{uiCopy.findJobBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* Right Column: Clean Interactive A4 Stage */}
            <div className="lg:col-span-6">
              <div className="bg-slate-50/90 dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                    {HERO_PREVIEW_MODELS.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setHeroModelIdx(idx)}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          heroModelIdx === idx
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-mono">
                    {(['pt', 'en'] as const).map((lng) => (
                      <button
                        key={lng}
                        type="button"
                        onClick={() => setHeroPreviewLang(lng)}
                        className={`px-2 py-1 rounded-md font-bold uppercase transition-colors ${
                          heroPreviewLang === lng
                            ? 'bg-slate-900 dark:bg-blue-600 text-white'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {lng}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  onClick={() => {
                    trackFrontendTelemetry({
                      type: 'template_selected',
                      templateStyle: activeHeroModel.id
                    });
                    onSelectTemplate(activeHeroModel.id);
                  }}
                  className="flex items-center justify-center py-2 cursor-pointer group"
                >
                  <div className="a4-paper-preserve w-full max-w-[285px] aspect-[210/297] bg-white shadow-xl border border-slate-200/80 rounded-xs overflow-hidden transition-transform duration-200 group-hover:scale-[1.015]">
                    <DocumentMiniPreview
                      kind="cv"
                      templateStyle={activeHeroModel.id}
                      accentColor={activeHeroModel.accentColor}
                      hasPhoto={activeHeroModel.hasPhoto}
                      cvData={heroPreviewCVData}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LATEST AVAILABLE JOBS SHOWCASE (LINKS LOCKED UNTIL PAID) */}
      <section
        id="ultimas-vagas"
        onMouseEnter={() => setIsJobsHovered(true)}
        onMouseLeave={() => setIsJobsHovered(false)}
        className="py-12 lg:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl lg:text-[2.1rem] font-extrabold text-slate-950 dark:text-white tracking-[-0.025em] leading-tight flex items-center gap-2.5">
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-600 text-white inline-flex items-center justify-center shrink-0 shadow-xs">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
                <span>{uiCopy.findJobBtn}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {uiCopy.jobsSubtitle}
                {totalJobsPool > 0 && (
                  <>
                    {' '}
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      ({totalJobsPool.toLocaleString()} {uiCopy.jobsPoolLabel})
                    </span>
                  </>
                )}
              </p>
              {!hasPaidPlan && (
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5 pt-0.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>{uiCopy.jobsLockHint}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                className="min-h-[42px] px-4 py-2 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 group"
              >
                <Briefcase className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" />
                <span>{uiCopy.viewLatestJobsBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                className="marketing-sheen-btn min-h-[42px] px-5 py-2 bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-sm group"
              >
                <Search className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{uiCopy.findJobBtn}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          {/* Animated Rotating Job Spotlight Card */}
          {!isLoadingJobs && activeSpotlightJob && (
            <div className="relative overflow-hidden rounded-xl border border-blue-200/90 dark:border-blue-500/30 bg-white dark:bg-[#0B0F17] shadow-xs">
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div key={activeSpotlightJob.id} className="jobs-spotlight-enter min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    <span>{uiCopy.spotlightKicker}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {String((spotlightIdx % latestJobs.length) + 1).padStart(2, '0')} /{' '}
                      {String(latestJobs.length).padStart(2, '0')}
                    </span>
                  </div>

                  {hasPaidPlan && getSafeHttpJobUrl(activeSpotlightJob.applyUrl) !== '#' ? (
                    <a
                      href={getSafeHttpJobUrl(activeSpotlightJob.applyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-base sm:text-lg font-bold text-slate-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate"
                    >
                      {activeSpotlightJob.title}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLockedLandingJobClick}
                      className="block text-left text-base sm:text-lg font-bold text-slate-950 dark:text-white hover:text-amber-700 dark:hover:text-amber-300 transition-colors truncate max-w-full"
                    >
                      {activeSpotlightJob.title}
                    </button>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {activeSpotlightJob.company}
                    </span>
                    {' · '}
                    <span>{activeSpotlightJob.sourceName}</span>
                    {' · '}
                    <span>
                      {activeSpotlightJob.locations.length > 0
                        ? activeSpotlightJob.locations.slice(0, 2).join(', ')
                        : activeSpotlightJob.workplace}
                    </span>
                    {' · '}
                    <span className="tabular-nums">{formatJobDate(activeSpotlightJob.postedAt)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  {latestJobs.length > 1 && (
                    <div className="flex items-center gap-1 mr-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSpotlightIdx((prev) => (prev - 1 + latestJobs.length) % latestJobs.length)
                        }
                        aria-label="Anterior"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpotlightIdx((prev) => (prev + 1) % latestJobs.length)}
                        aria-label="Seguinte"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {hasPaidPlan && getSafeHttpJobUrl(activeSpotlightJob.applyUrl) !== '#' ? (
                    <a
                      href={getSafeHttpJobUrl(activeSpotlightJob.applyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <span>{uiCopy.jobsOpenBtn}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLockedLandingJobClick}
                      className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{uiCopy.jobsUnlockBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {latestJobs.length > 1 && (
                <div className="h-0.5 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    key={`progress-${activeSpotlightJob.id}`}
                    style={{ animationPlayState: isJobsHovered ? 'paused' : 'running' }}
                    className="jobs-progress-fill h-full w-full bg-blue-600 dark:bg-blue-400"
                  />
                </div>
              )}
            </div>
          )}

          <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {isLoadingJobs ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded w-1/2" />
                  </div>
                  <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded w-28 shrink-0" />
                </div>
              ))
            ) : latestJobs.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {uiCopy.jobsEmptyText}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                    className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>{uiCopy.viewLatestJobsBtn}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                    className="marketing-sheen-btn px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap group"
                  >
                    <Search className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />
                    <span>{uiCopy.findJobBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              latestJobs.map((job, idx) => {
                const safeUrl = getSafeHttpJobUrl(job.applyUrl);
                const locLabel =
                  job.locations && job.locations.length > 0
                    ? job.locations.slice(0, 2).join(', ')
                    : job.workplace;
                const isSpotlighted = idx === spotlightIdx % latestJobs.length;
                return (
                  <div
                    key={job.id}
                    onMouseEnter={() => setSpotlightIdx(idx)}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className={`jobs-spotlight-enter p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isSpotlighted
                        ? 'bg-blue-50/55 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      {hasPaidPlan && safeUrl !== '#' ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-bold text-slate-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors block truncate"
                        >
                          {job.title}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLockedLandingJobClick}
                          className="text-left text-sm font-bold text-slate-950 dark:text-white hover:text-amber-700 dark:hover:text-amber-300 transition-colors block truncate max-w-full"
                        >
                          {job.title}
                        </button>
                      )}
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{job.company}</span>
                        {' · '}
                        <span>{job.sourceName}</span>
                        {locLabel ? (
                          <>
                            {' · '}
                            <span>{locLabel}</span>
                          </>
                        ) : null}
                        {' · '}
                        <span className="tabular-nums">{formatJobDate(job.postedAt)}</span>
                      </p>
                    </div>

                    <div className="shrink-0">
                      {hasPaidPlan && safeUrl !== '#' ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <span>{uiCopy.jobsOpenBtn}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLockedLandingJobClick}
                          className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>{uiCopy.jobsUnlockBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 3. USER JOURNEY FLOWCHART (REGISTRATION -> APPLYING -> JOB SUCCESS) */}
      <section className="py-12 lg:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {uiCopy.flowTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {uiCopy.flowSubtitle}
            </p>
          </div>

          {/* Connected Visual Flowchart Nodes */}
          <div className="flex flex-col lg:flex-row items-stretch gap-2 lg:gap-1.5">
            {uiCopy.flowSteps.map((step, idx) => {
              const isLast = idx === uiCopy.flowSteps.length - 1;
              const isClickable = Boolean(step.action);

              const cardClasses = step.isOutcome
                ? 'flex-1 rounded-xl p-4 border border-emerald-600/40 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 flex flex-col justify-between gap-2.5'
                : 'flex-1 rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] hover:border-blue-400 dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-2.5 text-left';

              const nodeContent = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        step.isOutcome
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {step.num}
                    </span>
                    <span
                      className={
                        step.isOutcome
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-400 dark:text-slate-500'
                      }
                    >
                      {renderStepIcon(step)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3
                      className={`text-sm font-bold tracking-tight ${
                        step.isOutcome
                          ? 'text-emerald-950 dark:text-emerald-100'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        step.isOutcome
                          ? 'text-emerald-900/80 dark:text-emerald-200/80'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {step.desc}
                    </p>
                  </div>
                </>
              );

              return (
                <React.Fragment key={step.num}>
                  {isClickable ? (
                    <button
                      type="button"
                      onClick={() => handleStepClick(step.action)}
                      className={cardClasses}
                    >
                      {nodeContent}
                    </button>
                  ) : (
                    <div className={cardClasses}>{nodeContent}</div>
                  )}

                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="flex items-center justify-center shrink-0 text-slate-400 dark:text-slate-600 py-0.5 lg:px-0.5"
                    >
                      <ArrowRight className="hidden lg:block w-4 h-4" />
                      <ArrowDown className="lg:hidden w-4 h-4" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Concise Outcome / Chances Strip */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-4">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {uiCopy.outcomeTitle}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {uiCopy.outcomeDrivers.map((driver) => (
                <div key={driver.title} className="space-y-1">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{driver.title}</span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-6">
                    {driver.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. ESSENTIAL FLAGSHIP TEMPLATES (JUST 3 KEY STYLES) */}
      <section className="py-12 lg:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {uiCopy.featuredTitle}
            </h2>
            <button
              type="button"
              onClick={() => onOpenShowcase('models-cv')}
              className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{uiCopy.viewAllModels}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {featuredTemplates.map((tmpl) => (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => {
                  trackFrontendTelemetry({ type: 'template_selected', templateStyle: tmpl.id });
                  onSelectTemplate(tmpl.id);
                }}
                className="text-left bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors group flex flex-col gap-4"
              >
                <div className="w-full bg-slate-100 dark:bg-slate-900 rounded-lg py-4 px-3 flex items-center justify-center">
                  <div className="a4-paper-preserve w-full max-w-[155px] aspect-[210/297] bg-white shadow-md rounded-xs overflow-hidden transition-transform duration-200 group-hover:scale-[1.02]">
                    <DocumentMiniPreview
                      kind="cv"
                      templateStyle={tmpl.id}
                      accentColor={tmpl.accentColor}
                      hasPhoto={tmpl.hasPhoto}
                      size="sm"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                      {tmpl.shortName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {tmpl.hasPhoto ? l.badgeWithPhoto : l.badgeNoPhotoAts} · {tmpl.atsScore}% ATS
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. VISIBLE PRICING PLANS */}
      <section id="planos" className="py-12 lg:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {l.pricingTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {l.pricingSubtitle}
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs self-start">
              {BILLING_CYCLES.map((cycle) => {
                const meta = BILLING_CYCLE_META[cycle];
                const isActive = pricingCycle === cycle;
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setPricingCycle(cycle)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <span>{cycles[cycle].label}</span>
                    {meta.badgeText && (
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          isActive ? 'text-blue-100' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {meta.badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* Free Plan */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{l.freeTierName}</span>
                  <span className="text-slate-500 dark:text-slate-400">{l.freeTierTag}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">$0</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      {l.freeTierPriceUnit}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{l.freeTierDesc}</p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-3 border-t border-slate-200 dark:border-slate-800">
                  {l.freeTierFeatures.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onStartGuided || onStartCreating}
                className="mt-6 w-full min-h-[44px] py-2.5 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 touch-manipulation"
              >
                <span>{l.freeTierCta}</span>
              </button>
            </div>

            {/* Pro Plan */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-xl border-2 border-blue-600 dark:border-blue-500 flex flex-col justify-between shadow-sm dark:shadow-none">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-blue-700 dark:text-blue-400">
                    {proDisplayName}
                  </span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    {proDisplayBadge}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">{formatPrice(proCycleUsd)}</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {cycleText.shortUnit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {currency === 'USD' ? (
                      <span key="pro-usd">
                        <span translate="no">${proCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    ) : (
                      <span key="pro-conv">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">
                          ${proCycleUsd} USD · R$ {convertFromUSD(proCycleUsd, 'BRL').toFixed(2).replace('.', ',')} BRL
                        </span>
                      </span>
                    )}
                  </p>
                  {proMonthlyEq && (
                    <p key="pro-eq" className="text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                      <span>{l.equivalentMonthlyPrefix} </span>
                      <span translate="no">{formatPrice(proMonthlyEq)}</span>
                      <span>{`${l.perMonth} (${cycleMeta.badgeText})`}</span>
                    </p>
                  )}
                </div>

                <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200 pt-3 border-t border-slate-200 dark:border-slate-800">
                  {proDisplayFeatures.slice(0, 4).map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleCheckoutTrigger('pro')}
                className="mt-6 w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 touch-manipulation"
              >
                <span>
                  {l.proCtaPrefix} {proDisplayName}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Executive VIP Plan */}
            <div className="bg-white dark:bg-[#0B0F17] p-6 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {execDisplayName}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">{execDisplayBadge}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <span translate="no">{formatPrice(execCycleUsd)}</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {cycleText.shortUnit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {currency === 'USD' ? (
                      <span key="exec-usd">
                        <span translate="no">${execCycleUsd} USD</span> · {l.cardAndPix}
                      </span>
                    ) : (
                      <span key="exec-conv">
                        {l.equivalentPrefix}{' '}
                        <span translate="no">
                          ${execCycleUsd} USD · R$ {convertFromUSD(execCycleUsd, 'BRL').toFixed(2).replace('.', ',')} BRL
                        </span>
                      </span>
                    )}
                  </p>
                  {execMonthlyEq && (
                    <p key="exec-eq" className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>{l.equivalentMonthlyPrefix} </span>
                      <span translate="no">{formatPrice(execMonthlyEq)}</span>
                      <span>{`${l.perMonth} (${cycleMeta.badgeText})`}</span>
                    </p>
                  )}
                </div>

                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-3 border-t border-slate-200 dark:border-slate-800">
                  {execDisplayFeatures.slice(0, 4).map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleCheckoutTrigger('executive')}
                className="mt-6 w-full min-h-[44px] py-2.5 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 touch-manipulation"
              >
                <span>
                  {l.execCtaPrefix} {execDisplayName}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. QUIET FOOTER */}
      <footer className="bg-slate-50/60 dark:bg-[#0E131D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {siteText.brandName}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {uiCopy.viewLatestJobsBtn}
            </button>
            <button
              type="button"
              onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {uiCopy.findJobBtn}
            </button>
            <button
              type="button"
              onClick={() => onOpenShowcase('models-cv')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {l.linkCvModels}
            </button>
            <button
              type="button"
              onClick={() => onOpenShowcase('examples-cv')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {l.linkRealExamples}
            </button>
            <button
              type="button"
              onClick={onOpenPricing}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {siteText.header.navPricing}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
