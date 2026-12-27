export type EmailLangCode = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it';

export function escapeEmailHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeEmailUrl(raw: unknown, fallback = 'https://www.resumespec.com'): string {
  const clean = String(raw ?? '').trim();
  if (/^https?:\/\//i.test(clean)) {
    return clean.replace(/\/+$/, '');
  }
  return fallback;
}

export function resolveEmailLang(preferred?: unknown, acceptLanguageHeader?: string): EmailLangCode {
  const candidates: string[] = [];
  if (typeof preferred === 'string' && preferred.trim()) {
    candidates.push(preferred.trim().toLowerCase());
  }
  if (acceptLanguageHeader && acceptLanguageHeader.trim()) {
    for (const part of acceptLanguageHeader.toLowerCase().split(',')) {
      const tag = part.split(';')[0]?.trim();
      if (tag) candidates.push(tag);
    }
  }
  for (const c of candidates) {
    const base = c.split(/[-_]/)[0];
    if (base === 'pt' || base === 'en' || base === 'es' || base === 'fr' || base === 'de' || base === 'it') {
      return base;
    }
  }
  return 'pt';
}

export interface WelcomeEmailInput {
  lang: EmailLangCode;
  name: string;
  email: string;
  targetRole?: string;
  plan?: 'free' | 'pro' | 'executive' | string;
  appUrl: string;
  supportEmail: string;
}

export interface WelcomeEmailOutput {
  lang: EmailLangCode;
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

interface WelcomeLocaleCopy {
  badge: string;
  subject: (firstName: string) => string;
  preheader: string;
  greeting: (firstName: string) => string;
  intro: string;
  roleLabel: string;
  roleIntro: (role: string) => string;
  noRoleIntro: string;
  stepsTitle: string;
  steps: Array<{ title: string; desc: string }>;
  ctaPrimary: string;
  ctaSecondary: string;
  accountTitle: string;
  emailLabel: string;
  planLabel: string;
  planNames: Record<'free' | 'pro' | 'executive', string>;
  supportLabel: string;
  signoff: string;
  teamName: string;
  footerReason: string;
  replyHint: string;
}

const WELCOME_LOCALES: Record<EmailLangCode, WelcomeLocaleCopy> = {
  pt: {
    badge: 'Bem-vindo(a)',
    subject: (firstName) => `Bem-vindo(a) ao ResumeSpec, ${firstName}!`,
    preheader: 'A sua conta está pronta — comece a criar um currículo profissional em poucos minutos.',
    greeting: (firstName) => `Olá, ${firstName}! É um prazer recebê-lo(a).`,
    intro:
      'A sua conta no ResumeSpec foi criada com sucesso. A partir de agora tem acesso a uma área organizada para preparar currículos claros, modernos e prontos para candidaturas nacionais e internacionais.',
    roleLabel: 'Objetivo profissional registado',
    roleIntro: (role) =>
      `Personalize os nossos modelos para destacar as competências e resultados que mais importam para "${role}".`,
    noRoleIntro:
      'Escolha entre modelos internacionais — incluindo formato Europass e layouts executivos otimizados para leitura rápida por recrutadores.',
    stepsTitle: 'Como começar em 3 passos simples',
    steps: [
      {
        title: 'Crie ou importe o seu currículo',
        desc: 'Comece do zero ou importe um PDF/DOCX existente para editar todas as secções com pré-visualização imediata.'
      },
      {
        title: 'Escolha o modelo e o idioma',
        desc: 'Adapte o visual ao mercado desejado e prepare versões em português, inglês, espanhol, francês, alemão ou italiano.'
      },
      {
        title: 'Exporte e candidate-se com confiança',
        desc: 'Gere ficheiros PDF ou DOCX prontos a enviar e guarde cada versão na sua conta.'
      }
    ],
    ctaPrimary: 'Criar meu currículo agora',
    ctaSecondary: 'Explorar modelos disponíveis',
    accountTitle: 'Resumo da sua conta',
    emailLabel: 'E-mail registado',
    planLabel: 'Plano atual',
    planNames: { free: 'Gratuito', pro: 'Pro', executive: 'Executivo VIP' },
    supportLabel: 'Suporte direto',
    signoff: 'Desejamos-lhe muito sucesso nas suas próximas candidaturas,',
    teamName: 'Equipa ResumeSpec',
    footerReason: 'Recebeu este e-mail porque criou uma conta no ResumeSpec.',
    replyHint: 'Tem alguma dúvida? Responda diretamente a este e-mail:'
  },
  en: {
    badge: 'Welcome',
    subject: (firstName) => `Welcome to ResumeSpec, ${firstName}!`,
    preheader: 'Your account is ready — start creating your professional resume in minutes.',
    greeting: (firstName) => `Hi ${firstName}, welcome aboard!`,
    intro:
      'Your ResumeSpec account is all set. You now have a clean workspace to build clear, modern resumes tailored for local and international opportunities.',
    roleLabel: 'Target role on file',
    roleIntro: (role) =>
      `Tailor our templates to highlight the skills and measurable impact that matter most for "${role}".`,
    noRoleIntro:
      'Choose from our international templates — including Europass-style and executive layouts built for fast recruiter review.',
    stepsTitle: 'Get started in 3 quick steps',
    steps: [
      {
        title: 'Create or import your resume',
        desc: 'Start fresh or import an existing PDF/DOCX and edit every section with instant live preview.'
      },
      {
        title: 'Pick your template & language',
        desc: 'Match the layout to your target market and prepare versions in English, Portuguese, Spanish, French, German, or Italian.'
      },
      {
        title: 'Export and apply with confidence',
        desc: 'Download polished PDF or DOCX files and keep every version organized inside your account.'
      }
    ],
    ctaPrimary: 'Start building my resume',
    ctaSecondary: 'Browse templates',
    accountTitle: 'Your account snapshot',
    emailLabel: 'Registered email',
    planLabel: 'Current plan',
    planNames: { free: 'Free', pro: 'Pro', executive: 'Executive VIP' },
    supportLabel: 'Direct support',
    signoff: 'Wishing you great success with your upcoming applications,',
    teamName: 'The ResumeSpec Team',
    footerReason: 'You received this email because you created a ResumeSpec account.',
    replyHint: 'Need help? Just reply directly to this email:'
  },
  es: {
    badge: 'Bienvenido/a',
    subject: (firstName) => `¡Te damos la bienvenida a ResumeSpec, ${firstName}!`,
    preheader: 'Tu cuenta está lista para crear un currículum profesional en minutos.',
    greeting: (firstName) => `¡Hola, ${firstName}! Qué gusto tenerte aquí.`,
    intro:
      'Tu cuenta en ResumeSpec se ha creado correctamente. Ya tienes un espacio completo para preparar currículums claros, actuales y listos para candidaturas nacionales e internacionales.',
    roleLabel: 'Objetivo profesional',
    roleIntro: (role) =>
      `Personaliza nuestras plantillas para destacar las competencias y logros clave para "${role}".`,
    noRoleIntro:
      'Elige entre nuestras plantillas internacionales, incluido el formato Europass y diseños ejecutivos fáciles de leer.',
    stepsTitle: 'Empieza en 3 sencillos pasos',
    steps: [
      {
        title: 'Crea o importa tu currículum',
        desc: 'Empieza desde cero o importa un PDF/DOCX y edita cada sección con vista previa instantánea.'
      },
      {
        title: 'Elige plantilla e idioma',
        desc: 'Adapta tu diseño al mercado que buscas y genera versiones en español, portugués, inglés, francés, alemán o italiano.'
      },
      {
        title: 'Exporta y postúlate con confianza',
        desc: 'Descarga archivos PDF o DOCX impecables y guarda cada versión en tu cuenta.'
      }
    ],
    ctaPrimary: 'Crear mi currículum ahora',
    ctaSecondary: 'Explorar plantillas',
    accountTitle: 'Resumen de tu cuenta',
    emailLabel: 'Correo registrado',
    planLabel: 'Plan actual',
    planNames: { free: 'Gratuito', pro: 'Pro', executive: 'Ejecutivo VIP' },
    supportLabel: 'Soporte directo',
    signoff: '¡Te deseamos mucho éxito en tus próximas candidaturas!',
    teamName: 'Equipo de ResumeSpec',
    footerReason: 'Recibiste este correo porque creaste una cuenta en ResumeSpec.',
    replyHint: '¿Tienes dudas? Responde directamente a este correo:'
  },
  fr: {
    badge: 'Bienvenue',
    subject: (firstName) => `Bienvenue sur ResumeSpec, ${firstName} !`,
    preheader: 'Votre compte est prêt — créez un CV professionnel en quelques minutes.',
    greeting: (firstName) => `Bonjour ${firstName}, bienvenue !`,
    intro:
      'Votre compte ResumeSpec a bien été créé. Vous disposez désormais d’un espace clair pour concevoir des CV modernes et adaptés aux candidatures nationales et internationales.',
    roleLabel: 'Objectif professionnel',
    roleIntro: (role) =>
      `Adaptez nos modèles pour mettre en valeur les compétences et résultats clés pour « ${role} ».`,
    noRoleIntro:
      'Choisissez parmi nos modèles internationaux, y compris le format Europass et des mises en page exécutives.',
    stepsTitle: 'Démarrez en 3 étapes simples',
    steps: [
      {
        title: 'Créez ou importez votre CV',
        desc: 'Partez de zéro ou importez un PDF/DOCX existant et éditez chaque section avec aperçu en direct.'
      },
      {
        title: 'Choisissez le modèle et la langue',
        desc: 'Adaptez la présentation au marché ciblé en français, anglais, portugais, espagnol, allemand ou italien.'
      },
      {
        title: 'Exportez et postulez sereinement',
        desc: 'Téléchargez vos fichiers PDF ou DOCX propres et conservez chaque version dans votre espace.'
      }
    ],
    ctaPrimary: 'Créer mon CV maintenant',
    ctaSecondary: 'Voir les modèles',
    accountTitle: 'Aperçu de votre compte',
    emailLabel: 'E-mail enregistré',
    planLabel: 'Forfait actuel',
    planNames: { free: 'Gratuit', pro: 'Pro', executive: 'Exécutif VIP' },
    supportLabel: 'Support direct',
    signoff: 'Nous vous souhaitons beaucoup de succès dans vos recherches,',
    teamName: 'L’équipe ResumeSpec',
    footerReason: 'Vous recevez cet e-mail car vous avez créé un compte sur ResumeSpec.',
    replyHint: 'Une question ? Répondez directement à cet e-mail :'
  },
  de: {
    badge: 'Willkommen',
    subject: (firstName) => `Willkommen bei ResumeSpec, ${firstName}!`,
    preheader: 'Ihr Konto ist bereit — erstellen Sie in wenigen Minuten einen überzeugenden Lebenslauf.',
    greeting: (firstName) => `Hallo ${firstName}, schön dass Sie da sind!`,
    intro:
      'Ihr ResumeSpec-Konto wurde erfolgreich eingerichtet. Sie haben jetzt einen übersichtlichen Arbeitsbereich für moderne Lebensläufe im In- und Ausland.',
    roleLabel: 'Zielposition',
    roleIntro: (role) =>
      `Passen Sie unsere Vorlagen gezielt an, um Ihre wichtigsten Ergebnisse für „${role}“ hervorzuheben.`,
    noRoleIntro:
      'Wählen Sie aus internationalen Vorlagen — einschließlich Europass-Stil und klaren Executive-Layouts.',
    stepsTitle: 'So starten Sie in 3 einfachen Schritten',
    steps: [
      {
        title: 'Lebenslauf erstellen oder importieren',
        desc: 'Starten Sie neu oder importieren Sie eine PDF/DOCX-Datei und bearbeiten Sie alles mit Live-Vorschau.'
      },
      {
        title: 'Vorlage und Sprache wählen',
        desc: 'Erstellen Sie passende Versionen auf Deutsch, Englisch, Portugiesisch, Spanisch, Französisch oder Italienisch.'
      },
      {
        title: 'Exportieren und bewerben',
        desc: 'Laden Sie saubere PDF- oder DOCX-Dateien herunter und verwalten Sie alle Versionen zentral.'
      }
    ],
    ctaPrimary: 'Meinen Lebenslauf erstellen',
    ctaSecondary: 'Vorlagen ansehen',
    accountTitle: 'Ihre Kontoübersicht',
    emailLabel: 'Registrierte E-Mail',
    planLabel: 'Aktueller Tarif',
    planNames: { free: 'Kostenlos', pro: 'Pro', executive: 'Executive VIP' },
    supportLabel: 'Direkter Support',
    signoff: 'Wir wünschen Ihnen viel Erfolg bei Ihren nächsten Bewerbungen,',
    teamName: 'Ihr ResumeSpec-Team',
    footerReason: 'Sie erhalten diese E-Mail aufgrund Ihrer Registrierung bei ResumeSpec.',
    replyHint: 'Fragen? Antworten Sie einfach direkt auf diese E-Mail:'
  },
  it: {
    badge: 'Benvenuto/a',
    subject: (firstName) => `Benvenuto/a su ResumeSpec, ${firstName}!`,
    preheader: 'Il tuo account è pronto — crea il tuo curriculum professionale in pochi minuti.',
    greeting: (firstName) => `Ciao ${firstName}, benvenuto/a!`,
    intro:
      'Il tuo account ResumeSpec è stato creato con successo. Ora hai uno spazio ordinato per preparare curriculum chiari e moderni per candidature in Italia e all’estero.',
    roleLabel: 'Ruolo obiettivo',
    roleIntro: (role) =>
      `Personalizza i nostri modelli per mettere in risalto le competenze e i risultati chiave per "${role}".`,
    noRoleIntro:
      'Scegli tra i nostri modelli internazionali, incluso lo stile Europass e layout executive ad alta leggibilità.',
    stepsTitle: 'Inizia in 3 semplici passaggi',
    steps: [
      {
        title: 'Crea o importa il tuo CV',
        desc: 'Inizia da zero o importa un PDF/DOCX esistente e modifica ogni sezione con anteprima immediata.'
      },
      {
        title: 'Scegli modello e lingua',
        desc: 'Adatta il design al mercato desiderato in italiano, inglese, portoghese, spagnolo, francese o tedesco.'
      },
      {
        title: 'Esporta e candidati con fiducia',
        desc: 'Scarica file PDF o DOCX pronti all’invio e conserva ogni versione nel tuo account.'
      }
    ],
    ctaPrimary: 'Crea il mio CV ora',
    ctaSecondary: 'Esplora i modelli',
    accountTitle: 'Riepilogo del tuo account',
    emailLabel: 'Email registrata',
    planLabel: 'Piano attuale',
    planNames: { free: 'Gratuito', pro: 'Pro', executive: 'Executive VIP' },
    supportLabel: 'Supporto diretto',
    signoff: 'Ti auguriamo il massimo successo per le tue prossime candidature,',
    teamName: 'Il Team ResumeSpec',
    footerReason: 'Hai ricevuto questa email perché hai creato un account su ResumeSpec.',
    replyHint: 'Hai bisogno di aiuto? Rispondi direttamente a questa email:'
  }
};

export function buildWelcomeEmailTemplate(input: WelcomeEmailInput): WelcomeEmailOutput {
  const lang: EmailLangCode = WELCOME_LOCALES[input.lang] ? input.lang : 'pt';
  const t = WELCOME_LOCALES[lang];
  const cleanEmail = String(input.email || '').trim().toLowerCase();
  const rawName = String(input.name || '').trim();
  const firstName = (rawName.split(/\s+/)[0] || cleanEmail.split('@')[0] || 'User').slice(0, 60);
  const rawRole = String(input.targetRole || '').trim();
  const hasSpecificRole =
    rawRole.length > 0 &&
    rawRole.toLowerCase() !== 'profissional executivo' &&
    rawRole.length <= 90;

  const planKey: 'free' | 'pro' | 'executive' =
    input.plan === 'pro' || input.plan === 'executive' ? input.plan : 'free';
  const planDisplay = t.planNames[planKey];

  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const templatesUrl = `${baseUrl}/modelos`;
  const supportEmail = String(input.supportEmail || 'support@resumespec.com').trim();
  const year = new Date().getFullYear();

  const safeFirstName = escapeEmailHtml(firstName);
  const safeEmail = escapeEmailHtml(cleanEmail);
  const safeSupport = escapeEmailHtml(supportEmail);
  const safeBaseUrl = escapeEmailHtml(baseUrl);
  const safeTemplatesUrl = escapeEmailHtml(templatesUrl);
  const safeRole = escapeEmailHtml(rawRole);
  const safeGreeting = escapeEmailHtml(t.greeting(firstName));
  const safeRoleText = escapeEmailHtml(hasSpecificRole ? t.roleIntro(rawRole) : t.noRoleIntro);

  const stepsHtml = t.steps
    .map(
      (step, idx) => `
      <tr>
        <td style="padding:0 0 ${idx === t.steps.length - 1 ? '0' : '14px'} 0;vertical-align:top;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td width="38" style="vertical-align:top;padding-top:1px;">
                <div style="width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background-color:#0f172a;color:#fbbf24;font-size:13px;font-weight:800;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                  ${idx + 1}
                </div>
              </td>
              <td style="vertical-align:top;">
                <div style="font-size:14px;font-weight:700;color:#0f172a;line-height:1.35;margin:0 0 2px 0;">
                  ${escapeEmailHtml(step.title)}
                </div>
                <div style="font-size:13px;color:#475569;line-height:1.5;margin:0;">
                  ${escapeEmailHtml(step.desc)}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    )
    .join('');

  const roleCalloutHtml = hasSpecificRole
    ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 22px 0;">
        <tr>
          <td style="background-color:#fffbeb;border:1px solid #fde68a;border-left:4px solid #d97706;border-radius:8px;padding:14px 16px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#92400e;margin:0 0 4px 0;">
              ${escapeEmailHtml(t.roleLabel)}: ${safeRole}
            </div>
            <div style="font-size:13px;line-height:1.55;color:#78350f;margin:0;">
              ${safeRoleText}
            </div>
          </td>
        </tr>
      </table>`
    : `
      <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#475569;">
        ${safeRoleText}
      </p>`;

  const html = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeEmailHtml(t.subject(firstName))}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
      ${escapeEmailHtml(t.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#0f172a;padding:22px 28px;border-bottom:3px solid #fbbf24;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td width="34" style="vertical-align:middle;">
                            <div style="width:28px;height:28px;line-height:28px;text-align:center;border-radius:7px;background-color:#fbbf24;color:#0f172a;font-size:12px;font-weight:900;letter-spacing:-0.03em;">
                              RS
                            </div>
                          </td>
                          <td style="vertical-align:middle;">
                            <span style="font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">ResumeSpec</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td align="right" style="vertical-align:middle;">
                      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#1e293b;border:1px solid #334155;color:#fde68a;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">
                        ${escapeEmailHtml(t.badge)}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding:32px 28px 24px 28px;">
                <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#0f172a;">
                  ${safeGreeting}
                </h1>
                <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#334155;">
                  ${escapeEmailHtml(t.intro)}
                </p>

                ${roleCalloutHtml}

                <!-- CTA Buttons -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 26px 0;">
                  <tr>
                    <td style="border-radius:10px;background-color:#0f172a;">
                      <a href="${safeBaseUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                        ${escapeEmailHtml(t.ctaPrimary)} &rarr;
                      </a>
                    </td>
                    <td width="12"></td>
                    <td style="border-radius:10px;border:1px solid #cbd5e1;background-color:#ffffff;">
                      <a href="${safeTemplatesUrl}" style="display:inline-block;padding:12px 18px;font-size:13px;font-weight:700;color:#0f172a;text-decoration:none;border-radius:10px;">
                        ${escapeEmailHtml(t.ctaSecondary)}
                      </a>
                    </td>
                  </tr>
                </table>

                <!-- 3-Step Quick Start -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:0 0 24px 0;">
                  <tr>
                    <td style="padding:20px 20px 18px 20px;">
                      <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;margin:0 0 14px 0;">
                        ${escapeEmailHtml(t.stepsTitle)}
                      </div>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        ${stepsHtml}
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Account Snapshot -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:12px;margin:0 0 24px 0;">
                  <tr>
                    <td style="padding:14px 18px;background-color:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;">
                      ${escapeEmailHtml(t.accountTitle)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 18px;border-bottom:1px solid #f1f5f9;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">${escapeEmailHtml(t.emailLabel)}</td>
                          <td align="right" style="font-size:13px;font-weight:600;color:#0f172a;">${safeEmail}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 18px;border-bottom:1px solid #f1f5f9;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">${escapeEmailHtml(t.planLabel)}</td>
                          <td align="right" style="font-size:13px;font-weight:700;color:#0f172a;">${escapeEmailHtml(planDisplay)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 18px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">${escapeEmailHtml(t.supportLabel)}</td>
                          <td align="right" style="font-size:13px;font-weight:600;">
                            <a href="mailto:${safeSupport}" style="color:#0f172a;text-decoration:underline;">${safeSupport}</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 4px 0;font-size:14px;line-height:1.6;color:#475569;">
                  ${escapeEmailHtml(t.signoff)}
                </p>
                <p style="margin:0;font-size:14px;font-weight:800;color:#0f172a;">
                  ${escapeEmailHtml(t.teamName)}
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
                <p style="margin:0 0 6px 0;">${escapeEmailHtml(t.footerReason)}</p>
                <p style="margin:0 0 8px 0;">
                  ${escapeEmailHtml(t.replyHint)}
                  <a href="mailto:${safeSupport}" style="color:#0f172a;font-weight:700;text-decoration:underline;">${safeSupport}</a>
                </p>
                <p style="margin:0;font-size:11px;color:#94a3b8;">
                  &copy; ${year} ResumeSpec &middot; <a href="${safeBaseUrl}" style="color:#64748b;text-decoration:none;">resumespec.com</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    t.greeting(firstName),
    '',
    t.intro,
    '',
    hasSpecificRole ? `${t.roleLabel}: ${rawRole}\n${t.roleIntro(rawRole)}` : t.noRoleIntro,
    '',
    t.stepsTitle,
    ...t.steps.map((s, i) => `${i + 1}. ${s.title} — ${s.desc}`),
    '',
    `${t.ctaPrimary}: ${baseUrl}`,
    `${t.ctaSecondary}: ${templatesUrl}`,
    '',
    t.accountTitle,
    `- ${t.emailLabel}: ${cleanEmail}`,
    `- ${t.planLabel}: ${planDisplay}`,
    `- ${t.supportLabel}: ${supportEmail}`,
    '',
    t.signoff,
    t.teamName,
    '',
    `${t.footerReason} ${t.replyHint} ${supportEmail}`
  ].join('\n');

  return {
    lang,
    subject: t.subject(firstName),
    preheader: t.preheader,
    html,
    text
  };
}
