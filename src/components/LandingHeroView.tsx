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
import { getJobSectorLabel } from '../data/jobSectors';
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
  sector?: string;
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

interface PainMetric {
  stat: string;
  text: string;
}

interface ObjectionItem {
  question: string;
  answer: string;
  actionLabel?: string;
  actionType?: 'raw' | 'models';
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
  const [heroMatchMode, setHeroMatchMode] = useState<'tailored' | 'generic'>('tailored');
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
            source: 'all',
            area: 'all',
            diversifyAreas: true
          })
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const list = Array.isArray(json?.matchedJobs) ? json.matchedJobs.slice(0, 8) : [];
        setLatestJobs(
          list.map((j: any) => ({
            id: String(j.id || ''),
            title: String(j.title || ''),
            company: String(j.company || ''),
            workplace: String(j.workplace || 'remote'),
            locations: Array.isArray(j.locations) ? j.locations.map(String) : [],
            sector: j.sector ? String(j.sector) : undefined,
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
    findJobBtn: string;
    positioningStatement: string;
    matchScoreTitle: string;
    matchScoreSub: string;
    matchScoreGenericLabel: string;
    matchScoreTailoredLabel: string;
    matchScoreCheckCta: string;
    painTitle: string;
    painBody: string;
    painMetrics: PainMetric[];
    objectionsTitle: string;
    objectionsSubtitle: string;
    objections: ObjectionItem[];
    spotlightKicker: string;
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
          importCv: 'Upload my PDF',
          findJobBtn: 'Explore 40,000+ jobs',
          positioningStatement:
            'Everyone has a CV. Few have the right CV for that job. We build both and show you the score before you hit "send".',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Recruiters and ATS read your CV in ~7 seconds — we translate your history for those 7 seconds.',
          matchScoreGenericLabel: 'Generic CV',
          matchScoreTailoredLabel: '1-click tailored',
          matchScoreCheckCta: 'Test my Match Score',
          painTitle: 'You do not lack experience. You lack the CV for that job.',
          painBody:
            'The same Analyst title shows up 200 times on the same board, and 200 postings ask for different things. Sending the same PDF to all 200 is why you get silence. It is not a rejection of your talent — it is a rejection of how your story is formatted.',
          painMetrics: [
            { stat: '4 of 5', text: '4 out of 5 CVs are discarded before any human reads them' },
            { stat: '38 min → 90s', text: 'Each application took 38 min of manual tweaking. Now it takes 90 seconds' },
            { stat: '3.1×', text: 'A tailored candidate is contacted 3.1× more often than a generic one' }
          ],
          objectionsTitle: 'Questions before choosing a plan',
          objectionsSubtitle:
            'Everyone has a CV. Few have the right CV for that job — and you see the score before clicking send.',
          objections: [
            {
              question: '"Is this just another CV generator?"',
              answer:
                'No. A generator gives you paper. We give you a decision: whether the role is worth applying to and exactly where you are losing points.'
            },
            {
              question: '"Will I have to write everything from scratch?"',
              answer:
                'No. Upload the PDF you already have and the system returns the mirrored version.',
              actionLabel: 'Upload my PDF',
              actionType: 'raw'
            },
            {
              question: '"My industry is not digital?"',
              answer:
                'Templates for industry, logistics, healthcare, sales, legal, and creative roles — all run through the exact same keyword engine.',
              actionLabel: 'Browse industry templates',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Featured job right now',
          jobsSubtitle: 'Live opportunities across Finance, Healthcare, Engineering, Legal, Marketing, Sales, HR, Education, Operations, and Tech.',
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
          importCv: 'Subir mi PDF',
          findJobBtn: 'Explorar 40 mil vacantes',
          positioningStatement:
            'Todo el mundo tiene CV. Pocos tienen el CV correcto para esa vacante. Hacemos ambos y te mostramos la nota antes de pulsar "enviar".',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Reclutadores y ATS leen tu CV en ~7 segundos — traducimos tu historial para esos 7 segundos.',
          matchScoreGenericLabel: 'CV genérico',
          matchScoreTailoredLabel: 'Adaptado en 1 clic',
          matchScoreCheckCta: 'Calcular mi Match Score',
          painTitle: 'No te falta experiencia. Te falta el CV de esa vacante.',
          painBody:
            'El mismo puesto de Analista aparece 200 veces en el mismo portal y 200 vacantes piden cosas distintas. Enviar el mismo PDF a las 200 es por qué recibes silencio. No es rechazo a tu talento — es rechazo al formato de tu historia.',
          painMetrics: [
            { stat: '4 de 5', text: '4 de cada 5 CVs son descartados antes de que un humano los lea' },
            { stat: '38 min → 90s', text: 'Cada vacante llevaba 38 min de retoque manual. Ahora lleva 90 segundos' },
            { stat: '3,1×', text: 'El candidato adaptado es contactado 3,1× más que el candidato genérico' }
          ],
          objectionsTitle: 'Antes de elegir tu plan',
          objectionsSubtitle:
            'Todo el mundo tiene CV. Pocos tienen el CV correcto para esa vacante — y ves tu nota antes de enviar.',
          objections: [
            {
              question: '"¿Es solo otro generador de CV?"',
              answer:
                'No. Un generador entrega papel. Nosotros entregamos decisión: si esa vacante vale tu postulación y dónde pierdes puntos.'
            },
            {
              question: '"¿Tendré que escribir desde cero?"',
              answer:
                'No. Subes el PDF que ya tienes y el sistema devuelve la versión espejada.',
              actionLabel: 'Subir mi PDF',
              actionType: 'raw'
            },
            {
              question: '"¿Mi área no es digital?"',
              answer:
                'Plantillas de industria, logística, salud, comercial, jurídico y diseño — todas pasan por el mismo motor de keywords.',
              actionLabel: 'Ver plantillas por área',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Vacante destacada ahora',
          jobsSubtitle: 'Ofertas activas en Finanzas, Salud, Ingeniería, Derecho, Marketing, Ventas, RRHH, Educación, Operaciones y Tecnología.',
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
          importCv: 'Importer mon PDF',
          findJobBtn: 'Explorer 40 000 offres',
          positioningStatement:
            'Tout le monde a un CV. Peu ont le bon CV pour ce poste. Nous faisons les deux et vous montrons la note avant de cliquer sur "envoyer".',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Recruteurs et ATS lisent votre CV en ~7 secondes — nous traduisons votre parcours pour ces 7 secondes.',
          matchScoreGenericLabel: 'CV générique',
          matchScoreTailoredLabel: 'Adapté en 1 clic',
          matchScoreCheckCta: 'Tester mon Match Score',
          painTitle: 'Vous ne manquez pas d’expérience. Il vous manque le CV de cette offre.',
          painBody:
            'Le même intitulé d’Analyste apparaît 200 fois sur le même portail et 200 offres exigent des critères différents. Envoyer le même PDF aux 200 explique le silence. Ce n’est pas un rejet de votre talent — c’est un rejet de la mise en forme de votre histoire.',
          painMetrics: [
            { stat: '4 sur 5', text: '4 CV sur 5 sont écartés avant même qu’un humain ne les lise' },
            { stat: '38 min → 90s', text: 'Chaque candidature prenait 38 min de retouche manuelle. Désormais 90 secondes' },
            { stat: '3,1×', text: 'Un candidat adapté est contacté 3,1× plus souvent qu’un candidat générique' }
          ],
          objectionsTitle: 'Questions avant de choisir',
          objectionsSubtitle:
            'Tout le monde a un CV. Peu ont le bon CV pour ce poste — et vous voyez la note avant d’envoyer.',
          objections: [
            {
              question: '"Est-ce juste un énième générateur de CV ?"',
              answer:
                'Non. Un générateur livre du papier. Nous livrons une décision : cette offre vaut-elle votre candidature et où perdez-vous des points.'
            },
            {
              question: '"Vais-je devoir tout réécrire de zéro ?"',
              answer:
                'Non. Importez le PDF que vous avez déjà et le système vous renvoie la version miroir.',
              actionLabel: 'Importer mon PDF',
              actionType: 'raw'
            },
            {
              question: '"Mon secteur n’est pas numérique ?"',
              answer:
                'Modèles pour industrie, logistique, santé, commerce, juridique et création — tous passent par le même moteur de mots-clés.',
              actionLabel: 'Voir les modèles par secteur',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Offre à la une',
          jobsSubtitle: 'Opportunités en direct en Finance, Santé, Ingénierie, Droit, Marketing, Ventes, RH, Éducation, Opérations et Tech.',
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
          importCv: 'PDF hochladen',
          findJobBtn: '40.000 Stellen ansehen',
          positioningStatement:
            'Jeder hat einen Lebenslauf. Wenige haben den richtigen Lebenslauf für genau diese Stelle. Wir liefern beides und zeigen Ihnen den Score, bevor Sie auf "Senden" klicken.',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Recruiter und ATS lesen Ihren Lebenslauf in ~7 Sekunden — wir übersetzen Ihren Werdegang für genau diese 7 Sekunden.',
          matchScoreGenericLabel: 'Standard-CV',
          matchScoreTailoredLabel: '1-Klick-angepasst',
          matchScoreCheckCta: 'Meinen Match-Score prüfen',
          painTitle: 'Ihnen fehlt keine Erfahrung. Ihnen fehlt der CV für genau diese Stelle.',
          painBody:
            'Derselbe Analysten-Titel steht 200-mal im selben Portal — und 200 Stellen verlangen unterschiedliche Schwerpunkte. Dasselbe PDF an alle 200 zu schicken erklärt das Schweigen. Keine Ablehnung Ihres Talents, sondern der Formatierung Ihrer Geschichte.',
          painMetrics: [
            { stat: '4 von 5', text: '4 von 5 Lebensläufen werden aussortiert, bevor ein Mensch sie liest' },
            { stat: '38 Min → 90s', text: 'Jede Bewerbung kostete 38 Min Feinschliff. Jetzt dauert es 90 Sekunden' },
            { stat: '3,1×', text: 'Angepasste Kandidaten werden 3,1× häufiger kontaktiert als generische Bewerber' }
          ],
          objectionsTitle: 'Vor Ihrer Entscheidung',
          objectionsSubtitle:
            'Jeder hat einen Lebenslauf. Wenige haben den richtigen für diese Stelle — Sie sehen den Score vor dem Absenden.',
          objections: [
            {
              question: '"Ist das nur ein weiterer CV-Generator?"',
              answer:
                'Nein. Ein Generator liefert Papier. Wir liefern eine Entscheidung: Lohnt sich die Bewerbung und wo verlieren Sie Punkte.'
            },
            {
              question: '"Muss ich alles von Grund auf neu schreiben?"',
              answer:
                'Nein. Laden Sie Ihr vorhandenes PDF hoch und das System erstellt die gespiegelte Version.',
              actionLabel: 'Mein PDF hochladen',
              actionType: 'raw'
            },
            {
              question: '"Meine Branche ist nicht digital?"',
              answer:
                'Vorlagen für Industrie, Logistik, Gesundheit, Vertrieb, Recht und Kreation — alle laufen über dieselbe Keyword-Engine.',
              actionLabel: 'Branchen-Vorlagen ansehen',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Aktuelle Top-Stelle',
          jobsSubtitle: 'Aktuelle Stellen aus Finanzen, Gesundheit, Ingenieurwesen, Recht, Marketing, Vertrieb, HR, Bildung, Logistik und IT.',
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
          importCv: 'Carica il tuo PDF',
          findJobBtn: 'Esplora 40 mila offerte',
          positioningStatement:
            'Tutti hanno un CV. Pochi hanno il CV giusto per quell’offerta. Facciamo entrambi e ti mostriamo il punteggio prima che tu clicchi "invia".',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Recruiter e ATS leggono il tuo CV in ~7 secondi — traduciamo la tua esperienza per quei 7 secondi.',
          matchScoreGenericLabel: 'CV generico',
          matchScoreTailoredLabel: 'Adattato in 1 clic',
          matchScoreCheckCta: 'Verifica il mio Match Score',
          painTitle: 'Non ti manca esperienza. Ti manca il CV per quell’annuncio.',
          painBody:
            'Lo stesso ruolo di Analista compare 200 volte sullo stesso portale e 200 annunci chiedono cose diverse. Inviare lo stesso PDF a tutti e 200 è il motivo del silenzio. Non è un rifiuto al tuo talento — è un rifiuto al formato della tua storia.',
          painMetrics: [
            { stat: '4 su 5', text: '4 CV su 5 vengono scartati prima ancora che un umano li legga' },
            { stat: '38 min → 90s', text: 'Ogni candidatura richiedeva 38 min di ritocco manuale. Ora richiede 90 secondi' },
            { stat: '3,1×', text: 'Un candidato adattato viene contattato 3,1× volte in più rispetto a uno generico' }
          ],
          objectionsTitle: 'Prima di scegliere il piano',
          objectionsSubtitle:
            'Tutti hanno un CV. Pochi hanno quello giusto per l’offerta — e vedi il voto prima di inviare.',
          objections: [
            {
              question: '"È solo un altro generatore di CV?"',
              answer:
                'No. Un generatore consegna carta. Noi consegniamo decisione: se l’offerta merita la candidatura e dove stai perdendo punti.'
            },
            {
              question: '"Dovrò riscrivere tutto da zero?"',
              answer:
                'No. Carica il PDF che hai già e il sistema restituisce la versione specchiata.',
              actionLabel: 'Carica il mio PDF',
              actionType: 'raw'
            },
            {
              question: '"Il mio settore non è digitale?"',
              answer:
                'Modelli per industria, logistica, sanità, commerciale, legale e creatività — tutti passano dallo stesso motore di parole chiave.',
              actionLabel: 'Vedi modelli per settore',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Offerta in evidenza',
          jobsSubtitle: 'Posizioni attive in Finanza, Salute, Ingegneria, Legale, Marketing, Vendite, HR, Istruzione, Operazioni e Tecnologia.',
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
          importCv: 'Subir meu PDF',
          findJobBtn: 'Ver 40 mil vagas',
          positioningStatement:
            'Todo mundo tem CV. Poucos têm o CV certo para aquela vaga. Nós fazemos os dois e te mostramos a nota antes de você clicar em "enviar".',
          matchScoreTitle: 'Match Score %',
          matchScoreSub:
            'Recrutador e ATS leem seu CV em ~7 segundos — traduzimos seu histórico para essa janela.',
          matchScoreGenericLabel: 'CV genérico',
          matchScoreTailoredLabel: 'Adaptado em 1 clique',
          matchScoreCheckCta: 'Ver minha nota agora',
          painTitle: 'Você não está sem experiência. Você está sem o CV dela.',
          painBody:
            'O mesmo Cargo de Analista aparece 200 vezes no mesmo portal e 200 vagas exigem coisas diferentes. Mandar o mesmo PDF para as 200 é por que você recebe silêncio. Não é rejeição ao seu talento — é rejeição à formatação da sua história.',
          painMetrics: [
            { stat: '4 de 5', text: '4 de 5 CVs são descartados antes de qualquer humano ler' },
            { stat: '38 min → 90s', text: 'Cada vaga levava 38 min de retoque manual. Agora leva 90 segundos' },
            { stat: '3,1×', text: 'Candidato adaptado é contatado 3,1× mais que candidato genérico' }
          ],
          objectionsTitle: 'Antes de escolher o seu plano',
          objectionsSubtitle:
            'Todo mundo tem CV. Poucos têm o CV certo para aquela vaga — e você confere a nota antes de enviar.',
          objections: [
            {
              question: '"Isso é só mais um gerador de CV?"',
              answer:
                'Não. Gerador entrega papel. Nós entregamos decisão: essa vaga vale sua candidatura e onde você está perdendo ponto.'
            },
            {
              question: '"Vou precisar escrever do zero?"',
              answer:
                'Não. Sobe o PDF que você já tem e o sistema devolve a versão espelhada.',
              actionLabel: 'Subir meu PDF',
              actionType: 'raw'
            },
            {
              question: '"Minha área não é digital?"',
              answer:
                'Templates de indústria, logística, saúde, comercial, jurídico e criação — todos passam pelo mesmo motor de keywords.',
              actionLabel: 'Ver modelos por área',
              actionType: 'models'
            }
          ],
          spotlightKicker: 'Vaga em destaque agora',
          jobsSubtitle: 'Oportunidades ao vivo em Finanças, Saúde, Engenharia, Direito, Marketing, Vendas, RH, Educação, Logística e Tecnologia.',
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
      {/* 1. CLEAN FOCUSED HERO + MATCH SCORE % & LIVE A4 PREVIEW */}
      <section className="pt-10 pb-14 lg:pt-16 lg:pb-18 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Core Proposition + Positioning + Primary Actions */}
            <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.08em] text-blue-700 dark:text-blue-400">
                {l.heroKicker}
              </p>

              <h1
                className="font-bold tracking-[-0.03em] text-slate-950 dark:text-slate-50 leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 3.4vw, 3.05rem)', textWrap: 'balance' }}
              >
                {l.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
                {l.heroSubtitle}
              </p>

              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed max-w-xl mx-auto lg:mx-0 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                {uiCopy.positioningStatement}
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
                  onClick={() => (onNavigateTab ? onNavigateTab('jobs') : onOpenPricing())}
                  className="marketing-sheen-btn marketing-sheen-btn-subtle px-4 py-2 rounded-lg border border-blue-200 dark:border-blue-500/40 bg-blue-50/90 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 hover:-translate-y-0.5 text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 whitespace-nowrap group shadow-2xs"
                >
                  <Search className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span>{uiCopy.findJobBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Match Score % + A4 Stage */}
            <div className="lg:col-span-6">
              <div className="bg-slate-50/90 dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                {/* Match Score % Interactive Translator Bar */}
                <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {uiCopy.matchScoreTitle}
                      </span>
                      <span
                        className={`text-2xl font-extrabold tabular-nums tracking-tight transition-colors ${
                          heroMatchMode === 'tailored'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {heroMatchMode === 'tailored' ? '94%' : '41%'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() => setHeroMatchMode('generic')}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                          heroMatchMode === 'generic'
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {uiCopy.matchScoreGenericLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroMatchMode('tailored')}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                          heroMatchMode === 'tailored'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {uiCopy.matchScoreTailoredLabel}
                      </button>
                    </div>
                  </div>

                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        heroMatchMode === 'tailored'
                          ? 'w-[94%] bg-emerald-600 dark:bg-emerald-400'
                          : 'w-[41%] bg-amber-500 dark:bg-amber-400'
                      }`}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-400 leading-snug">
                      {uiCopy.matchScoreSub}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateTab ? onNavigateTab('ai') : (onStartGuided || onStartCreating)()
                      }
                      className="font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-auto"
                    >
                      <span>{uiCopy.matchScoreCheckCta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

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
                  className="flex items-center justify-center py-1 cursor-pointer group"
                >
                  <div className="a4-paper-preserve w-full max-w-[275px] aspect-[210/297] bg-white shadow-xl border border-slate-200/80 rounded-xs overflow-hidden transition-transform duration-200 group-hover:scale-[1.015]">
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

      {/* 2. PAIN / MIRROR SECTION + 3 COST ANCHORS */}
      <section
        id="diagnostico"
        className="py-14 lg:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-9">
          <div className="max-w-3xl space-y-4">
            <h2
              className="text-2xl sm:text-3xl lg:text-[2.25rem] font-extrabold text-slate-950 dark:text-white tracking-[-0.025em] leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              {uiCopy.painTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {uiCopy.painBody}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {uiCopy.painMetrics.map((metric, idx) => (
              <div key={metric.stat} className="p-6 sm:p-7 space-y-2.5 flex flex-col justify-between">
                <p
                  className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                    idx === 0
                      ? 'text-slate-950 dark:text-white'
                      : idx === 1
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {metric.stat}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {metric.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. LATEST AVAILABLE JOBS SHOWCASE (LINKS LOCKED UNTIL PAID) */}
      <section
        id="ultimas-vagas"
        onMouseEnter={() => setIsJobsHovered(true)}
        onMouseLeave={() => setIsJobsHovered(false)}
        className="py-12 lg:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80"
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
            <div className="relative overflow-hidden rounded-xl border border-blue-200/90 dark:border-blue-500/30 bg-slate-50/75 dark:bg-[#111724] shadow-xs">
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
                    {activeSpotlightJob.sector ? (
                      <>
                        {' · '}
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {getJobSectorLabel(activeSpotlightJob.sector, siteLanguage)}
                        </span>
                      </>
                    ) : null}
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
                        {job.sector ? (
                          <>
                            {' · '}
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                              {getJobSectorLabel(job.sector, siteLanguage)}
                            </span>
                          </>
                        ) : null}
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

      {/* 4. USER JOURNEY FLOWCHART (REGISTRATION -> APPLYING -> JOB SUCCESS) */}
      <section className="py-12 lg:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80">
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

      {/* 5. ESSENTIAL FLAGSHIP TEMPLATES (JUST 3 KEY STYLES) */}
      <section className="py-12 lg:py-16 bg-white dark:bg-[#0B0F17] border-b border-slate-200/80 dark:border-slate-800/80">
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
                className="text-left bg-slate-50/70 dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors group flex flex-col gap-4"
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

      {/* 6. OBJECTIONS BLOCK (PLACED DIRECTLY BEFORE PRICING) */}
      <section className="py-12 lg:py-16 bg-slate-50/60 dark:bg-[#0E131D] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
          <div className="max-w-2xl space-y-2">
            <h2
              className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {uiCopy.objectionsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {uiCopy.objectionsSubtitle}
            </p>
          </div>

          <div className="bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {uiCopy.objections.map((item) => (
              <div
                key={item.question}
                className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-8 items-baseline"
              >
                <h3 className="md:col-span-5 text-sm sm:text-base font-bold text-slate-950 dark:text-white tracking-tight">
                  {item.question}
                </h3>
                <div className="md:col-span-7 space-y-2">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.answer}
                  </p>
                  {item.actionLabel && item.actionType && (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.actionType === 'raw') {
                          if (onNavigateTab) {
                            onNavigateTab('raw');
                          } else {
                            onOpenShowcase('models-cv');
                          }
                        } else {
                          onOpenShowcase('models-cv');
                        }
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. VISIBLE PRICING PLANS */}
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
