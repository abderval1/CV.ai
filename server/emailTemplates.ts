export type EmailLangCode = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it' | 'zh';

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
    if (base === 'pt' || base === 'en' || base === 'es' || base === 'fr' || base === 'de' || base === 'it' || base === 'zh') {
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
  },
  zh: {
    badge: '欢迎加入',
    subject: (firstName) => `欢迎使用 ResumeSpec，${firstName}！`,
    preheader: '您的账户已就绪 — 几分钟即可打造专业简历。',
    greeting: (firstName) => `您好，${firstName}！欢迎加入 ResumeSpec。`,
    intro: '您的 ResumeSpec 账户已成功创建。现在您可以轻松编写清晰、现代且符合国内外求职标准的高质量简历。',
    roleLabel: '目标求职岗位',
    roleIntro: (role) => `定制我们的专业模板，精准突出与“${role}”最相关的核心技能与量化成果。`,
    noRoleIntro: '从多款国际专业模板中自由选择 — 包含 Europass 欧洲标准格式及高管简约排版，轻松通过招聘方筛选。',
    stepsTitle: '3 步快速开始',
    steps: [
      {
        title: '创建或导入您的简历',
        desc: '可从零开始，或直接导入现有 PDF/DOCX 文件，实时预览并编辑所有栏目。'
      },
      {
        title: '选择模板与语言',
        desc: '自由切换适合目标市场的版式，并支持中文、英文、葡萄牙语、西班牙语、法语、德语及意大利语版本。'
      },
      {
        title: '一键导出，自信投递',
        desc: '生成清晰的 PDF 或 Word (.docx) 文件，并在您的账户中安全保存每一份简历版本。'
      }
    ],
    ctaPrimary: '立即制作简历',
    ctaSecondary: '浏览精选模板',
    accountTitle: '账户概览',
    emailLabel: '注册邮箱',
    planLabel: '当前套餐',
    planNames: { free: '免费版', pro: 'Pro 专业版', executive: 'VIP 高管版' },
    supportLabel: '官方客服支持',
    signoff: '祝您在接下来的求职旅程中一切顺利、收获理想 Offer！',
    teamName: 'ResumeSpec 团队',
    footerReason: '您收到此邮件是因为您在 ResumeSpec 注册了账户。',
    replyHint: '有任何疑问？欢迎直接回复此邮件联系我们：'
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

function resolveActionUrl(raw: unknown, appUrl: string): string {
  const base = sanitizeEmailUrl(appUrl, 'https://www.resumespec.com');
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return base;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }
  return base;
}

function renderEmailShell(opts: {
  lang: EmailLangCode;
  badge: string;
  badgeBg?: string;
  badgeText?: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  footerReason: string;
  replyHint: string;
  supportEmail: string;
  appUrl: string;
}): string {
  const safeBaseUrl = escapeEmailHtml(sanitizeEmailUrl(opts.appUrl));
  const safeSupport = escapeEmailHtml(opts.supportEmail);
  const year = new Date().getFullYear();
  const badgeBg = opts.badgeBg || '#fef3c7';
  const badgeText = opts.badgeText || '#92400e';

  const primaryBtn =
    opts.ctaLabel && opts.ctaUrl && /^https?:\/\//i.test(opts.ctaUrl)
      ? `<td style="padding:0 10px 10px 0;">
           <a href="${escapeEmailHtml(opts.ctaUrl)}" style="display:inline-block;padding:13px 24px;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;">${escapeEmailHtml(opts.ctaLabel)}</a>
         </td>`
      : '';
  const secondaryBtn =
    opts.secondaryCtaLabel && opts.secondaryCtaUrl && /^https?:\/\//i.test(opts.secondaryCtaUrl)
      ? `<td style="padding:0 0 10px 0;">
           <a href="${escapeEmailHtml(opts.secondaryCtaUrl)}" style="display:inline-block;padding:12px 20px;background-color:#ffffff;color:#0f172a;font-size:13px;font-weight:700;text-decoration:none;border-radius:10px;border:1px solid #cbd5e1;">${escapeEmailHtml(opts.secondaryCtaLabel)}</a>
         </td>`
      : '';
  const ctaBlock =
    primaryBtn || secondaryBtn
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 6px 0;"><tr>${primaryBtn}${secondaryBtn}</tr></table>`
      : '';

  return `<!doctype html>
<html lang="${opts.lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${escapeEmailHtml(opts.heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeEmailHtml(opts.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#0f172a;padding:22px 28px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="left" style="vertical-align:middle;">
                      <span style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">ResumeSpec</span>
                    </td>
                    <td align="right" style="vertical-align:middle;">
                      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${badgeBg};color:${badgeText};font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">
                        ${escapeEmailHtml(opts.badge)}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px 24px 28px;">
                <h1 style="margin:0 0 14px 0;font-size:22px;line-height:1.3;font-weight:800;color:#0f172a;">
                  ${escapeEmailHtml(opts.heading)}
                </h1>
                ${opts.bodyHtml}
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
                <p style="margin:0 0 6px 0;">${escapeEmailHtml(opts.footerReason)}</p>
                <p style="margin:0 0 8px 0;">
                  ${escapeEmailHtml(opts.replyHint)}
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
}

export interface PlanActivatedEmailInput {
  lang: EmailLangCode;
  name: string;
  email: string;
  plan: 'pro' | 'executive' | string;
  billingCycle?: string;
  orderNumber?: string;
  amount?: number;
  currency?: string;
  expiresAt?: string;
  isRenewal?: boolean;
  couponCode?: string;
  appUrl: string;
  supportEmail: string;
}

const PLAN_EMAIL_COPY: Record<
  EmailLangCode,
  {
    badgeNew: string;
    badgeRenew: string;
    subjectNew: (plan: string) => string;
    subjectRenew: (plan: string) => string;
    headingNew: (plan: string) => string;
    headingRenew: (plan: string) => string;
    introNew: (name: string, plan: string) => string;
    introRenew: (name: string, plan: string) => string;
    summaryTitle: string;
    planLabel: string;
    cycleLabel: string;
    orderLabel: string;
    amountLabel: string;
    validUntilLabel: string;
    benefitsTitle: string;
    proBenefits: string[];
    vipBenefits: string[];
    ctaPrimary: string;
    ctaSecondary: string;
    cycles: Record<string, string>;
    footerReason: string;
    replyHint: string;
  }
> = {
  pt: {
    badgeNew: 'Subscrição Ativa',
    badgeRenew: 'Renovação Confirmada',
    subjectNew: (plan) => `Plano ${plan} ativado — ResumeSpec`,
    subjectRenew: (plan) => `Renovação do plano ${plan} confirmada — ResumeSpec`,
    headingNew: (plan) => `O seu plano ${plan} está ativo!`,
    headingRenew: (plan) => `O seu plano ${plan} foi renovado com sucesso!`,
    introNew: (name, plan) =>
      `Olá, ${name}! Confirmamos o seu acesso ao plano ${plan}. Já pode criar, adaptar e transferir currículos sem marca de água.`,
    introRenew: (name, plan) =>
      `Olá, ${name}! Confirmamos a renovação automática do seu plano ${plan}. O seu acesso continua ativo sem interrupções.`,
    summaryTitle: 'Detalhes da subscrição',
    planLabel: 'Plano ativo',
    cycleLabel: 'Periodicidade',
    orderLabel: 'Referência / Fatura',
    amountLabel: 'Valor',
    validUntilLabel: 'Vigência até',
    benefitsTitle: 'O que já está desbloqueado para si',
    proBenefits: [
      'Adaptação do currículo à vaga e pontuação de compatibilidade ATS',
      'Exportação ilimitada em PDF e Word (.docx) sem marca de água',
      'Carta de apresentação e tradução profissional multilíngue'
    ],
    vipBenefits: [
      'Tudo do plano Pro com prioridade máxima e exportações ilimitadas',
      'Otimizador de perfil LinkedIn e simulador de entrevistas STAR',
      'Suporte prioritário direto com a nossa equipa'
    ],
    ctaPrimary: 'Abrir o ResumeSpec',
    ctaSecondary: 'Ver modelos',
    cycles: { monthly: 'Mensal', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' },
    footerReason: 'Recebeu este e-mail como confirmação oficial da sua subscrição no ResumeSpec.',
    replyHint: 'Dúvidas sobre faturação ou recibos? Responda para '
  },
  en: {
    badgeNew: 'Subscription Active',
    badgeRenew: 'Renewal Confirmed',
    subjectNew: (plan) => `${plan} plan activated — ResumeSpec`,
    subjectRenew: (plan) => `${plan} plan renewed — ResumeSpec`,
    headingNew: (plan) => `Your ${plan} plan is now active!`,
    headingRenew: (plan) => `Your ${plan} plan has been renewed!`,
    introNew: (name, plan) =>
      `Hi ${name}, your ${plan} plan is confirmed and ready. You can now tailor resumes to any job and download clean PDF & Word files.`,
    introRenew: (name, plan) =>
      `Hi ${name}, we processed the renewal of your ${plan} subscription. Your full access continues seamlessly.`,
    summaryTitle: 'Subscription summary',
    planLabel: 'Active plan',
    cycleLabel: 'Billing cycle',
    orderLabel: 'Order / Invoice',
    amountLabel: 'Amount',
    validUntilLabel: 'Valid until',
    benefitsTitle: 'Unlocked in your account',
    proBenefits: [
      'Job-specific resume tailoring & ATS compatibility score',
      'Unlimited watermark-free PDF and Word (.docx) downloads',
      'Tailored cover letter generator & multilingual translation'
    ],
    vipBenefits: [
      'Everything in Pro with unlimited priority access',
      'LinkedIn profile optimizer & STAR interview simulator',
      'Priority direct support from our team'
    ],
    ctaPrimary: 'Open ResumeSpec',
    ctaSecondary: 'Browse templates',
    cycles: { monthly: 'Monthly', quarterly: 'Quarterly', semiannual: 'Semiannual', yearly: 'Yearly' },
    footerReason: 'You received this email as an official confirmation of your ResumeSpec subscription.',
    replyHint: 'Billing questions? Reply directly to '
  },
  es: {
    badgeNew: 'Suscripción Activa',
    badgeRenew: 'Renovación Confirmada',
    subjectNew: (plan) => `Plan ${plan} activado — ResumeSpec`,
    subjectRenew: (plan) => `Renovación del plan ${plan} confirmada — ResumeSpec`,
    headingNew: (plan) => `¡Tu plan ${plan} ya está activo!`,
    headingRenew: (plan) => `¡Tu plan ${plan} ha sido renovado!`,
    introNew: (name, plan) =>
      `Hola, ${name}. Tu acceso al plan ${plan} está confirmado. Ya puedes adaptar tu currículum a cada oferta y descargar en PDF y Word sin marca de agua.`,
    introRenew: (name, plan) =>
      `Hola, ${name}. Confirmamos la renovación de tu plan ${plan}. Tu acceso continúa activo sin interrupciones.`,
    summaryTitle: 'Resumen de suscripción',
    planLabel: 'Plan activo',
    cycleLabel: 'Ciclo de facturación',
    orderLabel: 'Referencia / Factura',
    amountLabel: 'Importe',
    validUntilLabel: 'Válido hasta',
    benefitsTitle: 'Lo que ya tienes desbloqueado',
    proBenefits: [
      'Adaptación del currículum a la oferta y puntuación ATS',
      'Descargas ilimitadas en PDF y Word (.docx) sin marca de agua',
      'Carta de presentación y traducción multilingüe'
    ],
    vipBenefits: [
      'Todo lo del plan Pro sin límites',
      'Optimizador de LinkedIn y simulador de entrevistas STAR',
      'Soporte prioritario directo con nuestro equipo'
    ],
    ctaPrimary: 'Abrir ResumeSpec',
    ctaSecondary: 'Ver plantillas',
    cycles: { monthly: 'Mensual', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' },
    footerReason: 'Recibiste este correo como confirmación oficial de tu suscripción en ResumeSpec.',
    replyHint: '¿Dudas de facturación? Responde a '
  },
  fr: {
    badgeNew: 'Abonnement Actif',
    badgeRenew: 'Renouvellement Confirmé',
    subjectNew: (plan) => `Forfait ${plan} activé — ResumeSpec`,
    subjectRenew: (plan) => `Renouvellement du forfait ${plan} confirmé — ResumeSpec`,
    headingNew: (plan) => `Votre forfait ${plan} est actif !`,
    headingRenew: (plan) => `Votre forfait ${plan} a été renouvelé !`,
    introNew: (name, plan) =>
      `Bonjour ${name}, votre accès ${plan} est confirmé. Vous pouvez désormais adapter vos CV et exporter en PDF et Word sans filigrane.`,
    introRenew: (name, plan) =>
      `Bonjour ${name}, le renouvellement de votre abonnement ${plan} est confirmé. Votre accès continue sans interruption.`,
    summaryTitle: 'Détails de l’abonnement',
    planLabel: 'Forfait actif',
    cycleLabel: 'Facturation',
    orderLabel: 'Référence',
    amountLabel: 'Montant',
    validUntilLabel: 'Valable jusqu’au',
    benefitsTitle: 'Inclus dans votre forfait',
    proBenefits: [
      'Adaptation du CV à l’offre et score de compatibilité ATS',
      'Exports illimités en PDF et Word (.docx) sans filigrane',
      'Lettre de motivation et traduction multilingue'
    ],
    vipBenefits: [
      'Tout le forfait Pro en accès prioritaire illimité',
      'Optimiseur LinkedIn et simulateur d’entretien STAR',
      'Support prioritaire direct avec notre équipe'
    ],
    ctaPrimary: 'Ouvrir ResumeSpec',
    ctaSecondary: 'Voir les modèles',
    cycles: { monthly: 'Mensuel', quarterly: 'Trimestriel', semiannual: 'Semestriel', yearly: 'Annuel' },
    footerReason: 'Vous recevez cet e-mail comme confirmation officielle de votre abonnement ResumeSpec.',
    replyHint: 'Une question sur votre facture ? Répondez à '
  },
  de: {
    badgeNew: 'Abo Aktiv',
    badgeRenew: 'Verlängerung Bestätigt',
    subjectNew: (plan) => `${plan}-Tarif aktiviert — ResumeSpec`,
    subjectRenew: (plan) => `${plan}-Tarif verlängert — ResumeSpec`,
    headingNew: (plan) => `Ihr ${plan}-Tarif ist jetzt aktiv!`,
    headingRenew: (plan) => `Ihr ${plan}-Tarif wurde erfolgreich verlängert!`,
    introNew: (name, plan) =>
      `Hallo ${name}, Ihr ${plan}-Tarif wurde bestätigt. Sie können ab sofort Lebensläufe anpassen und ohne Wasserzeichen als PDF & Word herunterladen.`,
    introRenew: (name, plan) =>
      `Hallo ${name}, die Verlängerung Ihres ${plan}-Abos wurde bestätigt. Ihr Zugang bleibt nahtlos aktiv.`,
    summaryTitle: 'Abo-Übersicht',
    planLabel: 'Aktiver Tarif',
    cycleLabel: 'Abrechnungszyklus',
    orderLabel: 'Referenz / Rechnung',
    amountLabel: 'Betrag',
    validUntilLabel: 'Gültig bis',
    benefitsTitle: 'Freigeschaltete Funktionen',
    proBenefits: [
      'Anpassung an Stellenanzeigen & ATS-Kompatibilitätswert',
      'Unbegrenzte PDF- und Word-Exporte (.docx) ohne Wasserzeichen',
      'Anschreiben-Generator & mehrsprachige Übersetzung'
    ],
    vipBenefits: [
      'Alle Pro-Funktionen mit unbegrenztem Zugriff',
      'LinkedIn-Profil-Optimierer & STAR-Interview-Simulator',
      'Direkter Priority-Support durch unser Team'
    ],
    ctaPrimary: 'ResumeSpec öffnen',
    ctaSecondary: 'Vorlagen ansehen',
    cycles: { monthly: 'Monatlich', quarterly: 'Vierteljährlich', semiannual: 'Halbjährlich', yearly: 'Jährlich' },
    footerReason: 'Sie erhalten diese E-Mail als offizielle Bestätigung Ihres ResumeSpec-Abonnements.',
    replyHint: 'Fragen zur Abrechnung? Antworten Sie an '
  },
  it: {
    badgeNew: 'Abbonamento Attivo',
    badgeRenew: 'Rinnovo Confermato',
    subjectNew: (plan) => `Piano ${plan} attivato — ResumeSpec`,
    subjectRenew: (plan) => `Rinnovo del piano ${plan} confermato — ResumeSpec`,
    headingNew: (plan) => `Il tuo piano ${plan} è attivo!`,
    headingRenew: (plan) => `Il tuo piano ${plan} è stato rinnovato!`,
    introNew: (name, plan) =>
      `Ciao ${name}, il tuo piano ${plan} è confermato. Ora puoi adattare il CV all’offerta e scaricare file PDF e Word senza filigrana.`,
    introRenew: (name, plan) =>
      `Ciao ${name}, abbiamo confermato il rinnovo del tuo piano ${plan}. Il tuo accesso prosegue senza interruzioni.`,
    summaryTitle: 'Riepilogo abbonamento',
    planLabel: 'Piano attivo',
    cycleLabel: 'Ciclo di fatturazione',
    orderLabel: 'Riferimento / Fattura',
    amountLabel: 'Importo',
    validUntilLabel: 'Valido fino al',
    benefitsTitle: 'Cosa è sbloccato per te',
    proBenefits: [
      'Adattamento del CV all’offerta e punteggio di compatibilità ATS',
      'Esportazioni illimitate in PDF e Word (.docx) senza filigrana',
      'Lettera di presentazione e traduzione multilingue'
    ],
    vipBenefits: [
      'Tutto il piano Pro con accesso prioritario illimitato',
      'Ottimizzatore profilo LinkedIn e simulatore colloqui STAR',
      'Supporto prioritario diretto dal nostro team'
    ],
    ctaPrimary: 'Apri ResumeSpec',
    ctaSecondary: 'Vedi modelli',
    cycles: { monthly: 'Mensile', quarterly: 'Trimestrale', semiannual: 'Semestrale', yearly: 'Annuale' },
    footerReason: 'Hai ricevuto questa email come conferma ufficiale del tuo abbonamento ResumeSpec.',
    replyHint: 'Domande sulla fatturazione? Rispondi a '
  },
  zh: {
    badgeNew: '订阅已激活',
    badgeRenew: '续费已确认',
    subjectNew: (plan) => `${plan} 套餐已激活 — ResumeSpec`,
    subjectRenew: (plan) => `${plan} 套餐续费已确认 — ResumeSpec`,
    headingNew: (plan) => `您的 ${plan} 套餐现已激活！`,
    headingRenew: (plan) => `您的 ${plan} 套餐已成功续费！`,
    introNew: (name, plan) =>
      `您好，${name}！您的 ${plan} 套餐已确认开通，现在您可以无限适配岗位简历并下载无水印 PDF 与 Word 文件。`,
    introRenew: (name, plan) =>
      `您好，${name}！您的 ${plan} 订阅已成功自动续费，您的所有高级功能将继续无缝使用。`,
    summaryTitle: '订阅详情',
    planLabel: '当前套餐',
    cycleLabel: '计费周期',
    orderLabel: '订单 / 发票号',
    amountLabel: '金额',
    validUntilLabel: '有效期至',
    benefitsTitle: '已为您解锁的权益',
    proBenefits: [
      '针对目标岗位的智能简历定制与 ATS 匹配度评分',
      '无水印 PDF 和 Word (.docx) 无限次导出',
      'AI 定制求职信生成器与多语言专业翻译'
    ],
    vipBenefits: [
      '包含 Pro 全部功能，享最高优先级与无限配额',
      'LinkedIn 领英档案优化器与 STAR 面试模拟器',
      '官方团队一对一优先客服支持'
    ],
    ctaPrimary: '打开 ResumeSpec',
    ctaSecondary: '查看模板',
    cycles: { monthly: '按月', quarterly: '按季', semiannual: '半年', yearly: '按年' },
    footerReason: '此邮件为您的 ResumeSpec 订阅官方确认通知。',
    replyHint: '账单或发票问题？请直接回复至 '
  }
};

export function buildPlanActivatedEmailTemplate(input: PlanActivatedEmailInput): WelcomeEmailOutput {
  const lang = resolveEmailLang(input.lang);
  const t = PLAN_EMAIL_COPY[lang];
  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const firstName =
    String(input.name || '')
      .trim()
      .split(/\s+/)[0] ||
    String(input.email || '').split('@')[0] ||
    'User';
  const isVip = String(input.plan || '').toLowerCase() === 'executive';
  const planDisplay = isVip ? 'VIP Executive' : 'Pro';
  const cycleKey = String(input.billingCycle || 'monthly').toLowerCase();
  const cycleLabel = t.cycles[cycleKey] || cycleKey;
  const currency = String(input.currency || 'USD').toUpperCase();
  const amountNum = Number(input.amount ?? 0);
  const amountLabel = input.couponCode && amountNum === 0
    ? `0 (${input.couponCode})`
    : currency === 'BRL'
    ? `R$ ${amountNum.toFixed(2)} BRL`
    : `$${amountNum.toFixed(2)} ${currency}`;
  const validUntil = input.expiresAt ? String(input.expiresAt).slice(0, 10) : '—';
  const benefits = isVip ? t.vipBenefits : t.proBenefits;

  const subject = input.isRenewal ? t.subjectRenew(planDisplay) : t.subjectNew(planDisplay);
  const heading = input.isRenewal ? t.headingRenew(planDisplay) : t.headingNew(planDisplay);
  const intro = input.isRenewal ? t.introRenew(firstName, planDisplay) : t.introNew(firstName, planDisplay);
  const badge = input.isRenewal ? t.badgeRenew : t.badgeNew;

  const rows: Array<[string, string]> = [
    [t.planLabel, planDisplay],
    [t.cycleLabel, cycleLabel],
    ...(input.orderNumber ? [[t.orderLabel, String(input.orderNumber)] as [string, string]] : []),
    [t.amountLabel, amountLabel],
    [t.validUntilLabel, validUntil]
  ];

  const summaryRowsHtml = rows
    .map(
      ([label, val], idx) => `<tr>
        <td style="padding:10px 16px;${idx < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}font-size:13px;color:#64748b;">${escapeEmailHtml(label)}</td>
        <td align="right" style="padding:10px 16px;${idx < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}font-size:13px;font-weight:700;color:#0f172a;">${escapeEmailHtml(val)}</td>
      </tr>`
    )
    .join('');

  const benefitsHtml = benefits
    .map((b) => `<li style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#1e293b;">${escapeEmailHtml(b)}</li>`)
    .join('');

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">${escapeEmailHtml(intro)}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;margin:0 0 18px 0;">
      <tr>
        <td colspan="2" style="padding:11px 16px;background-color:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;">
          ${escapeEmailHtml(t.summaryTitle)}
        </td>
      </tr>
      ${summaryRowsHtml}
    </table>
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px;margin:0 0 8px 0;">
      <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">${escapeEmailHtml(t.benefitsTitle)}</p>
      <ul style="margin:0;padding-left:18px;">${benefitsHtml}</ul>
    </div>
  `;

  const html = renderEmailShell({
    lang,
    badge,
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    preheader: intro,
    heading,
    bodyHtml,
    ctaLabel: t.ctaPrimary,
    ctaUrl: `${baseUrl}/#editor`,
    secondaryCtaLabel: t.ctaSecondary,
    secondaryCtaUrl: `${baseUrl}/#templates`,
    footerReason: t.footerReason,
    replyHint: t.replyHint,
    supportEmail: input.supportEmail,
    appUrl: baseUrl
  });

  const text = [
    heading,
    '',
    intro,
    '',
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    '',
    t.benefitsTitle + ':',
    ...benefits.map((b) => `* ${b}`),
    '',
    `${t.ctaPrimary}: ${baseUrl}/#editor`,
    '',
    `${t.footerReason} ${t.replyHint}${input.supportEmail}`
  ].join('\n');

  return { lang, subject, preheader: intro, html, text };
}

export interface ResumeDownloadedEmailInput {
  lang: EmailLangCode;
  name: string;
  documentTitle: string;
  documentDetail: string;
  targetResource?: string;
  appUrl: string;
  supportEmail: string;
}

const DOWNLOAD_EMAIL_COPY: Record<
  EmailLangCode,
  {
    badge: string;
    subject: (docLabel: string) => string;
    heading: (firstName: string) => string;
    intro: string;
    detailLabel: string;
    nextStepsTitle: string;
    nextSteps: string[];
    ctaPrimary: string;
    ctaSecondary: string;
    footerReason: string;
    replyHint: string;
  }
> = {
  pt: {
    badge: 'Exportação Concluída',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `O seu documento está pronto, ${firstName}!`,
    intro: 'Registámos o download oficial do seu documento no ResumeSpec. Pode voltar a editar, duplicar ou exportar em novos idiomas sempre que precisar.',
    detailLabel: 'Documento exportado',
    nextStepsTitle: 'Próximos passos recomendados',
    nextSteps: [
      'Compare a sua nota de compatibilidade com a descrição da vaga antes de enviar.',
      'Gere uma carta de apresentação alinhada ao mesmo cargo.',
      'Explore vagas recomendadas diretamente no painel de vagas.'
    ],
    ctaPrimary: 'Voltar ao ResumeSpec',
    ctaSecondary: 'Ver vagas compatíveis',
    footerReason: 'Recebeu este e-mail porque tem ativas as notificações de exportação de documentos no ResumeSpec.',
    replyHint: 'Precisa de ajuda com o formato? Escreva para '
  },
  en: {
    badge: 'Export Complete',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `Your document is ready, ${firstName}!`,
    intro: 'We recorded your official document download on ResumeSpec. You can return anytime to edit, tailor, or export in another language.',
    detailLabel: 'Exported document',
    nextStepsTitle: 'Recommended next steps',
    nextSteps: [
      'Check your ATS match score against the target job description before applying.',
      'Generate a matching cover letter tailored to the same role.',
      'Browse recommended open positions right inside ResumeSpec.'
    ],
    ctaPrimary: 'Back to ResumeSpec',
    ctaSecondary: 'Explore matching jobs',
    footerReason: 'You received this email because document export notifications are enabled on your ResumeSpec account.',
    replyHint: 'Need formatting help? Reply to '
  },
  es: {
    badge: 'Descarga Completada',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `¡Tu documento está listo, ${firstName}!`,
    intro: 'Registramos la descarga oficial de tu documento en ResumeSpec. Puedes volver a editarlo o exportarlo en otros idiomas cuando lo necesites.',
    detailLabel: 'Documento exportado',
    nextStepsTitle: 'Próximos pasos recomendados',
    nextSteps: [
      'Comprueba tu puntuación ATS frente a la oferta antes de postular.',
      'Genera una carta de presentación alineada con el puesto.',
      'Explora vacantes compatibles en nuestro panel de empleos.'
    ],
    ctaPrimary: 'Volver a ResumeSpec',
    ctaSecondary: 'Ver vacantes',
    footerReason: 'Recibiste este correo porque tienes activadas las notificaciones de descarga en ResumeSpec.',
    replyHint: '¿Necesitas ayuda? Escríbenos a '
  },
  fr: {
    badge: 'Export Terminé',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `Votre document est prêt, ${firstName} !`,
    intro: 'Nous avons enregistré le téléchargement de votre document sur ResumeSpec. Vous pouvez revenir le modifier ou le traduire à tout moment.',
    detailLabel: 'Document exporté',
    nextStepsTitle: 'Prochaines étapes conseillées',
    nextSteps: [
      'Vérifiez votre score de compatibilité ATS par rapport à l’offre visée.',
      'Créez une lettre de motivation assortie au poste.',
      'Consultez les offres d’emploi recommandées.'
    ],
    ctaPrimary: 'Retourner sur ResumeSpec',
    ctaSecondary: 'Voir les offres',
    footerReason: 'Vous recevez cet e-mail car les notifications d’exportation sont activées sur votre compte ResumeSpec.',
    replyHint: 'Besoin d’aide ? Répondez à '
  },
  de: {
    badge: 'Export Abgeschlossen',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `Ihr Dokument ist bereit, ${firstName}!`,
    intro: 'Wir haben Ihren offiziellen Dokument-Download auf ResumeSpec erfasst. Sie können es jederzeit weiter bearbeiten oder übersetzen.',
    detailLabel: 'Exportiertes Dokument',
    nextStepsTitle: 'Empfohlene nächste Schritte',
    nextSteps: [
      'Prüfen Sie Ihren ATS-Match-Score passend zur Stellenanzeige.',
      'Erstellen Sie ein abgestimmtes Anschreiben für dieselbe Position.',
      'Entdecken Sie passende Stellenangebote direkt in ResumeSpec.'
    ],
    ctaPrimary: 'Zurück zu ResumeSpec',
    ctaSecondary: 'Passende Jobs ansehen',
    footerReason: 'Sie erhalten diese E-Mail, weil Export-Benachrichtigungen in Ihrem ResumeSpec-Konto aktiviert sind.',
    replyHint: 'Fragen zum Dokument? Antworten Sie an '
  },
  it: {
    badge: 'Esportazione Completata',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `Il tuo documento è pronto, ${firstName}!`,
    intro: 'Abbiamo registrato il download ufficiale del tuo documento su ResumeSpec. Puoi tornare a modificarlo o tradurlo in qualsiasi momento.',
    detailLabel: 'Documento esportato',
    nextStepsTitle: 'Prossimi passi consigliati',
    nextSteps: [
      'Verifica il punteggio ATS rispetto all’offerta prima di candidarti.',
      'Genera una lettera di presentazione allineata al ruolo.',
      'Scopri le offerte di lavoro consigliate.'
    ],
    ctaPrimary: 'Torna su ResumeSpec',
    ctaSecondary: 'Vedi offerte di lavoro',
    footerReason: 'Hai ricevuto questa email perché le notifiche di esportazione sono attive nel tuo account ResumeSpec.',
    replyHint: 'Serve aiuto? Rispondi a '
  },
  zh: {
    badge: '导出完成',
    subject: (docLabel) => `${docLabel} — ResumeSpec`,
    heading: (firstName) => `${firstName}，您的文档已准备就绪！`,
    intro: '我们已记录您在 ResumeSpec 的官方文档下载。您可以随时返回修改、针对岗位微调或导出其他语言版本。',
    detailLabel: '已导出文档',
    nextStepsTitle: '建议的下一步',
    nextSteps: [
      '投递前请对比目标职位描述检查您的 ATS 匹配度评分。',
      '为同一目标岗位生成配套的英文或中文定制求职信。',
      '直接在 ResumeSpec 职位面板探索匹配的精选岗位。'
    ],
    ctaPrimary: '返回 ResumeSpec',
    ctaSecondary: '查看匹配职位',
    footerReason: '您收到此邮件是因为您的 ResumeSpec 账户开启了文档导出通知。',
    replyHint: '需要排版协助？请回复至 '
  }
};

export function buildResumeDownloadedEmailTemplate(input: ResumeDownloadedEmailInput): WelcomeEmailOutput {
  const lang = resolveEmailLang(input.lang);
  const t = DOWNLOAD_EMAIL_COPY[lang];
  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const firstName =
    String(input.name || '')
      .trim()
      .split(/\s+/)[0] || 'User';
  const docTitle = String(input.documentTitle || t.badge).trim();
  const docDetail = String(input.documentDetail || '').trim();

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">${escapeEmailHtml(t.intro)}</p>
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0f172a;border-radius:10px;padding:14px 18px;margin:0 0 18px 0;">
      <p style="margin:0 0 4px 0;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;">${escapeEmailHtml(t.detailLabel)}</p>
      <p style="margin:0 0 4px 0;font-size:14px;font-weight:800;color:#0f172a;">${escapeEmailHtml(docTitle)}</p>
      ${docDetail ? `<p style="margin:0;font-size:13px;line-height:1.5;color:#475569;">${escapeEmailHtml(docDetail)}</p>` : ''}
    </div>
    <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;">${escapeEmailHtml(t.nextStepsTitle)}</p>
    <ul style="margin:0 0 8px 0;padding-left:18px;color:#334155;font-size:13px;line-height:1.6;">
      ${t.nextSteps.map((s) => `<li style="margin:0 0 5px 0;">${escapeEmailHtml(s)}</li>`).join('')}
    </ul>
  `;

  const html = renderEmailShell({
    lang,
    badge: t.badge,
    badgeBg: '#dbeafe',
    badgeText: '#1e40af',
    preheader: docDetail || docTitle,
    heading: t.heading(firstName),
    bodyHtml,
    ctaLabel: t.ctaPrimary,
    ctaUrl: `${baseUrl}/#editor`,
    secondaryCtaLabel: t.ctaSecondary,
    secondaryCtaUrl: `${baseUrl}/#jobs`,
    footerReason: t.footerReason,
    replyHint: t.replyHint,
    supportEmail: input.supportEmail,
    appUrl: baseUrl
  });

  const text = [
    t.heading(firstName),
    '',
    t.intro,
    '',
    `${t.detailLabel}: ${docTitle}${docDetail ? ` — ${docDetail}` : ''}`,
    '',
    t.nextStepsTitle + ':',
    ...t.nextSteps.map((s) => `- ${s}`),
    '',
    `${t.ctaPrimary}: ${baseUrl}/#editor`,
    '',
    `${t.footerReason} ${t.replyHint}${input.supportEmail}`
  ].join('\n');

  return { lang, subject: t.subject(docTitle), preheader: docDetail || docTitle, html, text };
}

export type LifecycleEmailKind =
  | 'payment_failed'
  | 'subscription_canceled'
  | 'order_refunded'
  | 'pix_pending'
  | 'password_reset_code'
  | 'password_reset_confirmed'
  | 'translation_completed';

export interface LifecycleEmailInput {
  kind: LifecycleEmailKind;
  lang: EmailLangCode;
  name?: string;
  email: string;
  orderNumber?: string;
  amountLabel?: string;
  planLabel?: string;
  endDateLabel?: string;
  code?: string;
  detailText?: string;
  appUrl: string;
  supportEmail: string;
}

export function buildLifecycleEmailTemplate(input: LifecycleEmailInput): WelcomeEmailOutput {
  const lang = resolveEmailLang(input.lang);
  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const firstName =
    String(input.name || '')
      .trim()
      .split(/\s+/)[0] ||
    String(input.email || '').split('@')[0] ||
    'User';
  const pt = lang === 'pt';
  const es = lang === 'es';
  const fr = lang === 'fr';
  const de = lang === 'de';
  const it = lang === 'it';
  const zh = lang === 'zh';

  const pick = <T,>(map: { pt: T; en: T; es: T; fr: T; de: T; it: T; zh: T }): T =>
    pt ? map.pt : es ? map.es : fr ? map.fr : de ? map.de : it ? map.it : zh ? map.zh : map.en;

  let badge = 'ResumeSpec';
  let badgeBg = '#f1f5f9';
  let badgeText = '#334155';
  let subject = 'ResumeSpec Notification';
  let heading = 'ResumeSpec';
  let paragraphs: string[] = [];
  let highlightBoxHtml = '';
  let ctaLabel = pick({
    pt: 'Abrir minha conta',
    en: 'Open my account',
    es: 'Abrir mi cuenta',
    fr: 'Ouvrir mon compte',
    de: 'Konto öffnen',
    it: 'Apri il mio account',
    zh: '打开我的账户'
  });
  let ctaUrl = baseUrl;

  if (input.kind === 'payment_failed') {
    badge = pick({ pt: 'Ação Necessária', en: 'Action Required', es: 'Acción Requerida', fr: 'Action Requise', de: 'Aktion Erforderlich', it: 'Azione Richiesta', zh: '需要处理' });
    badgeBg = '#fee2e2';
    badgeText = '#991b1b';
    subject = pick({
      pt: `Falha no pagamento da subscrição${input.orderNumber ? ` (${input.orderNumber})` : ''} — ResumeSpec`,
      en: `Subscription payment failed${input.orderNumber ? ` (${input.orderNumber})` : ''} — ResumeSpec`,
      es: `Fallo en el pago de suscripción — ResumeSpec`,
      fr: `Échec du paiement d’abonnement — ResumeSpec`,
      de: `Abo-Zahlung fehlgeschlagen — ResumeSpec`,
      it: `Pagamento abbonamento non riuscito — ResumeSpec`,
      zh: `订阅付款失败${input.orderNumber ? ` (${input.orderNumber})` : ''} — ResumeSpec`
    });
    heading = pick({
      pt: 'Não conseguimos processar o seu pagamento',
      en: 'We could not process your payment',
      es: 'No pudimos procesar tu pago',
      fr: 'Échec du renouvellement de paiement',
      de: 'Zahlung konnte nicht verarbeitet werden',
      it: 'Impossibile elaborare il pagamento',
      zh: '我们未能成功处理您的付款'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}. A tentativa de cobrança${input.amountLabel ? ` de ${input.amountLabel}` : ''} referente ao plano ${input.planLabel || 'Pro'} foi recusada pelo banco ou emissor.`,
        en: `Hi ${firstName}, the charge attempt${input.amountLabel ? ` of ${input.amountLabel}` : ''} for your ${input.planLabel || 'Pro'} plan was declined by your card issuer.`,
        es: `Hola, ${firstName}. El intento de cobro${input.amountLabel ? ` de ${input.amountLabel}` : ''} de tu plan ${input.planLabel || 'Pro'} fue rechazado.`,
        fr: `Bonjour ${firstName}, la tentative de paiement${input.amountLabel ? ` de ${input.amountLabel}` : ''} pour votre forfait ${input.planLabel || 'Pro'} a été refusée.`,
        de: `Hallo ${firstName}, die Belastung${input.amountLabel ? ` über ${input.amountLabel}` : ''} für Ihren ${input.planLabel || 'Pro'}-Tarif wurde abgelehnt.`,
        it: `Ciao ${firstName}, il tentativo di addebito${input.amountLabel ? ` di ${input.amountLabel}` : ''} per il piano ${input.planLabel || 'Pro'} è stato rifiutato.`,
        zh: `您好，${firstName}。您的 ${input.planLabel || 'Pro'} 套餐扣款尝试${input.amountLabel ? `（${input.amountLabel}）` : ''}被发卡行拒绝。`
      }),
      pick({
        pt: 'Atualize o cartão no seu perfil para evitar a interrupção das exportações e funcionalidades pagas.',
        en: 'Please update your payment method in your account settings to keep uninterrupted access.',
        es: 'Actualiza tu tarjeta en tu perfil para mantener tu acceso sin interrupciones.',
        fr: 'Mettez à jour votre carte dans votre profil pour éviter toute interruption de service.',
        de: 'Bitte aktualisieren Sie Ihre Zahlungsmethode im Profil, um Ihren Zugriff zu behalten.',
        it: 'Aggiorna la carta nel tuo profilo per mantenere attivo l’accesso.',
        zh: '请在账户设置中更新您的支付方式，以确保付费功能不中断。'
      })
    ];
    ctaLabel = pick({ pt: 'Atualizar método de pagamento', en: 'Update payment method', es: 'Actualizar tarjeta', fr: 'Mettre à jour la carte', de: 'Zahlungsart aktualisieren', it: 'Aggiorna pagamento', zh: '更新支付方式' });
    ctaUrl = `${baseUrl}/#profile`;
  } else if (input.kind === 'subscription_canceled') {
    badge = pick({ pt: 'Cancelamento Confirmado', en: 'Cancellation Confirmed', es: 'Cancelación Confirmada', fr: 'Annulation Confirmée', de: 'Kündigung Bestätigt', it: 'Annullamento Confermato', zh: '取消订阅已确认' });
    badgeBg = '#fef3c7';
    badgeText = '#92400e';
    subject = pick({
      pt: 'Confirmação de cancelamento da subscrição — ResumeSpec',
      en: 'Subscription cancellation confirmed — ResumeSpec',
      es: 'Cancelación de suscripción confirmada — ResumeSpec',
      fr: 'Confirmation d’annulation d’abonnement — ResumeSpec',
      de: 'Abo-Kündigung bestätigt — ResumeSpec',
      it: 'Conferma annullamento abbonamento — ResumeSpec',
      zh: '订阅取消确认 — ResumeSpec'
    });
    heading = pick({
      pt: 'A sua subscrição foi cancelada',
      en: 'Your subscription cancellation is confirmed',
      es: 'Tu suscripción ha sido cancelada',
      fr: 'Votre abonnement a bien été annulé',
      de: 'Ihre Kündigung wurde bestätigt',
      it: 'Il tuo abbonamento è stato annullato',
      zh: '您的订阅已确认取消'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}. Confirmamos que não haverá novas cobranças automáticas na sua conta.${input.endDateLabel ? ` O seu acesso pago permanece ativo até ${input.endDateLabel}.` : ''}`,
        en: `Hi ${firstName}, we confirmed no further automatic charges will be billed.${input.endDateLabel ? ` Your paid access stays active until ${input.endDateLabel}.` : ''}`,
        es: `Hola, ${firstName}. Confirmamos que no se realizarán más cobros automáticos.${input.endDateLabel ? ` Tu acceso de pago sigue activo hasta ${input.endDateLabel}.` : ''}`,
        fr: `Bonjour ${firstName}, aucun prélèvement futur ne sera effectué.${input.endDateLabel ? ` Votre accès reste actif jusqu’au ${input.endDateLabel}.` : ''}`,
        de: `Hallo ${firstName}, es erfolgen keine weiteren automatischen Abbuchungen.${input.endDateLabel ? ` Ihr bezahlter Zugang bleibt bis ${input.endDateLabel} aktiv.` : ''}`,
        it: `Ciao ${firstName}, confermiamo che non verranno effettuati altri addebiti automatici.${input.endDateLabel ? ` Il tuo accesso rimane attivo fino al ${input.endDateLabel}.` : ''}`,
        zh: `您好，${firstName}。我们确认您的账户不会再产生自动扣费。${input.endDateLabel ? `您的付费权益将继续有效至 ${input.endDateLabel}。` : ''}`
      }),
      pick({
        pt: 'Todos os seus currículos guardados permanecem protegidos na sua conta e pode reativar quando desejar.',
        en: 'All your saved resumes remain safely stored in your account, and you can reactivate anytime.',
        es: 'Todos tus currículums guardados siguen seguros en tu cuenta y puedes reactivar cuando quieras.',
        fr: 'Tous vos CV enregistrés restent conservés en sécurité et vous pouvez vous réabonner à tout moment.',
        de: 'Alle gespeicherten Lebensläufe bleiben sicher in Ihrem Konto erhalten.',
        it: 'Tutti i tuoi CV salvati restano al sicuro nel tuo account.',
        zh: '您保存的所有简历仍将安全保留在账户中，随时可重新开通订阅。'
      })
    ];
    ctaLabel = pick({ pt: 'Ver minha conta', en: 'View my account', es: 'Ver mi cuenta', fr: 'Voir mon compte', de: 'Konto ansehen', it: 'Vedi account', zh: '查看我的账户' });
    ctaUrl = `${baseUrl}/#pricing`;
  } else if (input.kind === 'order_refunded') {
    badge = pick({ pt: 'Reembolso Processado', en: 'Refund Processed', es: 'Reembolso Procesado', fr: 'Remboursement Effectué', de: 'Erstattung Verarbeitet', it: 'Rimborso Elaborato', zh: '退款已处理' });
    badgeBg = '#e0e7ff';
    badgeText = '#3730a3';
    subject = pick({
      pt: `Reembolso confirmado${input.orderNumber ? ` — Pedido ${input.orderNumber}` : ''} — ResumeSpec`,
      en: `Refund processed${input.orderNumber ? ` — Order ${input.orderNumber}` : ''} — ResumeSpec`,
      es: `Reembolso confirmado — ResumeSpec`,
      fr: `Remboursement confirmé — ResumeSpec`,
      de: `Erstattung bestätigt — ResumeSpec`,
      it: `Rimborso confermato — ResumeSpec`,
      zh: `退款已确认${input.orderNumber ? ` — 订单 ${input.orderNumber}` : ''} — ResumeSpec`
    });
    heading = pick({
      pt: 'O seu reembolso foi registado',
      en: 'Your refund has been processed',
      es: 'Tu reembolso ha sido procesado',
      fr: 'Votre remboursement a été traité',
      de: 'Ihre Rückerstattung wurde veranlasst',
      it: 'Il tuo rimborso è stato elaborato',
      zh: '您的退款已受理'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}. Confirmamos o reembolso${input.orderNumber ? ` do pedido ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}. O valor aparecerá no seu extrato conforme os prazos do seu banco.`,
        en: `Hi ${firstName}, we confirmed the refund${input.orderNumber ? ` for order ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}. Funds will appear according to your bank's schedule.`,
        es: `Hola, ${firstName}. Confirmamos el reembolso${input.orderNumber ? ` del pedido ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}.`,
        fr: `Bonjour ${firstName}, nous confirmons le remboursement${input.orderNumber ? ` de la commande ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}.`,
        de: `Hallo ${firstName}, wir bestätigen die Erstattung${input.orderNumber ? ` für Bestellung ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}.`,
        it: `Ciao ${firstName}, confermiamo il rimborso${input.orderNumber ? ` per l’ordine ${input.orderNumber}` : ''}${input.amountLabel ? ` (${input.amountLabel})` : ''}.`,
        zh: `您好，${firstName}。我们已确认${input.orderNumber ? `订单 ${input.orderNumber} 的` : ''}退款${input.amountLabel ? `（${input.amountLabel}）` : ''}，资金将按您的银行处理周期退回。`
      })
    ];
    ctaUrl = `${baseUrl}/#profile`;
  } else if (input.kind === 'pix_pending') {
    badge = pick({ pt: 'Pedido em Conferência', en: 'Payment Under Review', es: 'Pago en Revisión', fr: 'Paiement en Vérification', de: 'Zahlung in Prüfung', it: 'Pagamento in Verifica', zh: '付款核验中' });
    badgeBg = '#fef3c7';
    badgeText = '#92400e';
    subject = pick({
      pt: `Recebemos o seu pedido ${input.orderNumber || ''} — Em conferência`,
      en: `Order ${input.orderNumber || ''} received — Verification in progress`,
      es: `Pedido ${input.orderNumber || ''} recibido — En revisión`,
      fr: `Commande ${input.orderNumber || ''} reçue — Vérification en cours`,
      de: `Bestellung ${input.orderNumber || ''} erhalten — In Prüfung`,
      it: `Ordine ${input.orderNumber || ''} ricevuto — In verifica`,
      zh: `已收到订单 ${input.orderNumber || ''} — 正在核验付款`
    });
    heading = pick({
      pt: 'Recebemos o seu comprovativo de pagamento!',
      en: 'We received your payment submission!',
      es: '¡Recibimos tu comprobante de pago!',
      fr: 'Nous avons bien reçu votre justificatif !',
      de: 'Zahlungsnachweis erhalten!',
      it: 'Abbiamo ricevuto la tua ricevuta!',
      zh: '我们已收到您的付款凭证！'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}! O pedido ${input.orderNumber || ''}${input.amountLabel ? ` (${input.amountLabel})` : ''} referente ao plano ${input.planLabel || 'Pro'} foi registado com sucesso.`,
        en: `Hi ${firstName}, order ${input.orderNumber || ''}${input.amountLabel ? ` (${input.amountLabel})` : ''} for the ${input.planLabel || 'Pro'} plan is now queued for verification.`,
        es: `Hola, ${firstName}. Tu pedido ${input.orderNumber || ''}${input.amountLabel ? ` (${input.amountLabel})` : ''} está en revisión.`,
        fr: `Bonjour ${firstName}, votre commande ${input.orderNumber || ''} est en cours de vérification.`,
        de: `Hallo ${firstName}, Ihre Bestellung ${input.orderNumber || ''} wird gerade geprüft.`,
        it: `Ciao ${firstName}, il tuo ordine ${input.orderNumber || ''} è in fase di verifica.`,
        zh: `您好，${firstName}！您的 ${input.planLabel || 'Pro'} 套餐订单 ${input.orderNumber || ''}${input.amountLabel ? `（${input.amountLabel}）` : ''}已登记，正在等待核验。`
      }),
      pick({
        pt: 'Assim que a nossa equipa confirmar o crédito bancário, o seu plano será ativado automaticamente e enviaremos um novo e-mail de confirmação.',
        en: 'As soon as our team confirms the transfer, your plan will activate automatically and you will receive another confirmation email.',
        es: 'En cuanto confirmemos la transferencia, tu plan se activará automáticamente.',
        fr: 'Dès validation par notre équipe, votre forfait sera activé automatiquement.',
        de: 'Sobald der Zahlungseingang bestätigt ist, wird Ihr Tarif automatisch aktiviert.',
        it: 'Appena confermato il pagamento, il piano verrà attivato automaticamente.',
        zh: '一旦我们确认款项到账，您的套餐将自动激活，并向您发送确认邮件。'
      })
    ];
    ctaUrl = `${baseUrl}/#profile`;
  } else if (input.kind === 'password_reset_code') {
    badge = pick({ pt: 'Segurança da Conta', en: 'Account Security', es: 'Seguridad de Cuenta', fr: 'Sécurité du Compte', de: 'Kontosicherheit', it: 'Sicurezza Account', zh: '账户安全' });
    badgeBg = '#e2e8f0';
    badgeText = '#0f172a';
    subject = pick({
      pt: 'Código de recuperação de palavra-passe — ResumeSpec',
      en: 'Password reset code — ResumeSpec',
      es: 'Código de recuperación de contraseña — ResumeSpec',
      fr: 'Code de réinitialisation du mot de passe — ResumeSpec',
      de: 'Code zum Zurücksetzen des Passworts — ResumeSpec',
      it: 'Codice di reimpostazione password — ResumeSpec',
      zh: '密码重置验证码 — ResumeSpec'
    });
    heading = pick({
      pt: 'O seu código de verificação',
      en: 'Your password reset code',
      es: 'Tu código de verificación',
      fr: 'Votre code de réinitialisation',
      de: 'Ihr Bestätigungscode',
      it: 'Il tuo codice di verifica',
      zh: '您的安全验证码'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}. Use o código de 6 dígitos abaixo para definir uma nova palavra-passe (válido por 15 minutos):`,
        en: `Hi ${firstName}, use the 6-digit code below to reset your password (valid for 15 minutes):`,
        es: `Hola, ${firstName}. Usa el siguiente código de 6 dígitos (válido por 15 minutos):`,
        fr: `Bonjour ${firstName}, utilisez ce code à 6 chiffres (valable 15 minutes) :`,
        de: `Hallo ${firstName}, nutzen Sie diesen 6-stelligen Code (15 Minuten gültig):`,
        it: `Ciao ${firstName}, usa questo codice a 6 cifre (valido per 15 minuti):`,
        zh: `您好，${firstName}。请使用以下 6 位验证码重置您的密码（15 分钟内有效）：`
      }),
      pick({
        pt: 'Se não solicitou esta alteração, ignore este e-mail — a sua palavra-passe atual continua segura.',
        en: 'If you did not request this change, you can safely ignore this email.',
        es: 'Si no solicitaste este cambio, ignora este mensaje.',
        fr: 'Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.',
        de: 'Falls Sie dies nicht angefordert haben, ignorieren Sie diese E-Mail.',
        it: 'Se non hai richiesto questa modifica, ignora questa email.',
        zh: '如果您未请求此操作，请忽略本邮件，您当前的密码仍安全无虞。'
      })
    ];
    if (input.code) {
      highlightBoxHtml = `<div style="margin:0 0 18px 0;padding:16px 20px;background-color:#f8fafc;border:2px dashed #0f172a;border-radius:12px;text-align:center;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:800;letter-spacing:0.25em;color:#0f172a;">${escapeEmailHtml(input.code)}</span>
      </div>`;
    }
  } else if (input.kind === 'password_reset_confirmed') {
    badge = pick({ pt: 'Palavra-Passe Atualizada', en: 'Password Updated', es: 'Contraseña Actualizada', fr: 'Mot de Passe Modifié', de: 'Passwort Geändert', it: 'Password Aggiornata', zh: '密码已更新' });
    badgeBg = '#d1fae5';
    badgeText = '#065f46';
    subject = pick({
      pt: 'A sua palavra-passe foi alterada — ResumeSpec',
      en: 'Your password was updated — ResumeSpec',
      es: 'Tu contraseña ha sido actualizada — ResumeSpec',
      fr: 'Votre mot de passe a été modifié — ResumeSpec',
      de: 'Ihr Passwort wurde geändert — ResumeSpec',
      it: 'La tua password è stata aggiornata — ResumeSpec',
      zh: '您的密码已更改 — ResumeSpec'
    });
    heading = pick({
      pt: 'Palavra-passe alterada com sucesso',
      en: 'Password successfully changed',
      es: 'Contraseña actualizada correctamente',
      fr: 'Mot de passe mis à jour',
      de: 'Passwort erfolgreich geändert',
      it: 'Password aggiornata con successo',
      zh: '密码修改成功'
    });
    paragraphs = [
      pick({
        pt: `Olá, ${firstName}. Confirmamos que a palavra-passe da sua conta ResumeSpec foi atualizada agora há pouco.`,
        en: `Hi ${firstName}, this confirms the password on your ResumeSpec account was just updated.`,
        es: `Hola, ${firstName}. Confirmamos que la contraseña de tu cuenta ResumeSpec fue cambiada.`,
        fr: `Bonjour ${firstName}, nous confirmons la modification du mot de passe de votre compte ResumeSpec.`,
        de: `Hallo ${firstName}, das Passwort Ihres ResumeSpec-Kontos wurde soeben aktualisiert.`,
        it: `Ciao ${firstName}, confermiamo che la password del tuo account ResumeSpec è stata aggiornata.`,
        zh: `您好，${firstName}。您的 ResumeSpec 账户密码刚刚已成功更改。`
      }),
      pick({
        pt: `Se não reconhece esta ação, responda imediatamente para ${input.supportEmail}.`,
        en: `If you did not authorize this change, contact ${input.supportEmail} immediately.`,
        es: `Si no reconoces este cambio, escríbenos de inmediato a ${input.supportEmail}.`,
        fr: `Si vous n’êtes pas à l’origine de ce changement, contactez immédiatement ${input.supportEmail}.`,
        de: `Falls Sie diese Änderung nicht vorgenommen haben, kontaktieren Sie sofort ${input.supportEmail}.`,
        it: `Se non riconosci questa azione, contatta subito ${input.supportEmail}.`,
        zh: `如果这不是您本人的操作，请立即联系 ${input.supportEmail}。`
      })
    ];
  } else {
    badge = pick({ pt: 'Tradução Concluída', en: 'Translation Ready', es: 'Traducción Lista', fr: 'Traduction Prête', de: 'Übersetzung Bereit', it: 'Traduzione Pronta', zh: '翻译已完成' });
    badgeBg = '#e0f2fe';
    badgeText = '#075985';
    subject = `${input.detailText || 'Translation complete'} — ResumeSpec`;
    heading = pick({
      pt: `O seu currículo traduzido está pronto, ${firstName}!`,
      en: `Your translated resume is ready, ${firstName}!`,
      es: `¡Tu currículum traducido está listo, ${firstName}!`,
      fr: `Votre CV traduit est prêt, ${firstName} !`,
      de: `Ihr übersetzter Lebenslauf ist bereit, ${firstName}!`,
      it: `Il tuo CV tradotto è pronto, ${firstName}!`,
      zh: `${firstName}，您的翻译简历已准备就绪！`
    });
    paragraphs = [
      input.detailText ||
        pick({
          pt: 'A tradução do seu currículo foi concluída com sucesso no ResumeSpec.',
          en: 'Your resume translation is ready inside ResumeSpec.',
          es: 'La traducción de tu currículum se completó correctamente.',
          fr: 'La traduction de votre CV est terminée.',
          de: 'Ihre Lebenslauf-Übersetzung ist abgeschlossen.',
          it: 'La traduzione del tuo CV è pronta.',
          zh: '您的简历已在 ResumeSpec 中成功完成翻译。'
        })
    ];
    ctaUrl = `${baseUrl}/#editor`;
  }

  const bodyHtml = `${paragraphs
    .map((p) => `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#334155;">${escapeEmailHtml(p)}</p>`)
    .join('')}${highlightBoxHtml}`;

  const footerReason = pick({
    pt: 'Notificação automática oficial da sua conta ResumeSpec.',
    en: 'Official automated notification from your ResumeSpec account.',
    es: 'Notificación automática oficial de tu cuenta ResumeSpec.',
    fr: 'Notification automatique officielle de votre compte ResumeSpec.',
    de: 'Offizielle automatische Benachrichtigung Ihres ResumeSpec-Kontos.',
    it: 'Notifica automatica ufficiale del tuo account ResumeSpec.',
    zh: '来自您 ResumeSpec 账户的官方自动通知。'
  });
  const replyHint = pick({
    pt: 'Precisa de ajuda? Responda para ',
    en: 'Need help? Reply to ',
    es: '¿Necesitas ayuda? Responde a ',
    fr: 'Besoin d’aide ? Répondez à ',
    de: 'Hilfe benötigt? Antworten Sie an ',
    it: 'Serve aiuto? Rispondi a ',
    zh: '需要帮助？请回复至 '
  });

  const html = renderEmailShell({
    lang,
    badge,
    badgeBg,
    badgeText,
    preheader: paragraphs[0] || heading,
    heading,
    bodyHtml,
    ctaLabel,
    ctaUrl,
    footerReason,
    replyHint,
    supportEmail: input.supportEmail,
    appUrl: baseUrl
  });

  const text = [
    heading,
    '',
    ...paragraphs,
    ...(input.code ? ['', `CODE: ${input.code}`] : []),
    '',
    `${ctaLabel}: ${ctaUrl}`,
    '',
    `${footerReason} ${replyHint}${input.supportEmail}`
  ].join('\n');

  return { lang, subject, preheader: paragraphs[0] || heading, html, text };
}

export interface JobDigestPreviewItem {
  title: string;
  company: string;
  location?: string;
  workplace?: string | null;
  matchScore: number;
  sourceName?: string;
}

export interface JobAlertDigestEmailInput {
  lang: EmailLangCode;
  name: string;
  targetRole?: string;
  totalMatches: number;
  topJobs: JobDigestPreviewItem[];
  dayOfWeek?: 'monday' | 'friday' | 'manual';
  appUrl: string;
  supportEmail: string;
}

export function buildJobAlertDigestEmailTemplate(input: JobAlertDigestEmailInput): WelcomeEmailOutput {
  const lang = resolveEmailLang(input.lang);
  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const jobsUrl = `${baseUrl}/vagas`;
  const prefsUrl = `${baseUrl}/conta`;

  const pt = lang === 'pt';
  const es = lang === 'es';
  const fr = lang === 'fr';
  const de = lang === 'de';
  const it = lang === 'it';
  const zh = lang === 'zh';
  const pick = <T,>(map: { pt: T; en: T; es: T; fr: T; de: T; it: T; zh: T }): T =>
    pt ? map.pt : es ? map.es : fr ? map.fr : de ? map.de : it ? map.it : zh ? map.zh : map.en;

  const safeFirstName =
    String(input.name || '')
      .trim()
      .split(/\s+/)[0] ||
    pick({
      pt: 'profissional',
      en: 'there',
      es: 'profesional',
      fr: 'cher candidat',
      de: 'Hallo',
      it: 'professionista',
      zh: '您好'
    });

  const cleanRole = String(input.targetRole || '').trim().slice(0, 90);
  const count = Math.max(1, Math.floor(Number(input.totalMatches) || input.topJobs.length || 1));
  const isSingular = count === 1;

  const dayTag =
    input.dayOfWeek === 'monday'
      ? pick({ pt: 'Segunda-feira', en: 'Monday', es: 'Lunes', fr: 'Lundi', de: 'Montag', it: 'Lunedì', zh: '周一' })
      : input.dayOfWeek === 'friday'
      ? pick({ pt: 'Sexta-feira', en: 'Friday', es: 'Viernes', fr: 'Vendredi', de: 'Freitag', it: 'Venerdì', zh: '周五' })
      : '';

  const badge = dayTag
    ? `${pick({
        pt: 'Novas Vagas',
        en: 'Job Alert',
        es: 'Nuevas Vacantes',
        fr: 'Alerte Emploi',
        de: 'Job-Alert',
        it: 'Nuove Offerte',
        zh: '职位提醒'
      })} · ${dayTag}`
    : pick({
        pt: 'Novas Vagas para o Seu CV',
        en: 'New Jobs for Your CV',
        es: 'Nuevas Vacantes para tu CV',
        fr: 'Nouvelles Offres pour votre CV',
        de: 'Neue Jobs für Ihren Lebenslauf',
        it: 'Nuove Offerte per il tuo CV',
        zh: '为您匹配的新职位'
      });

  const subject = pick({
    pt: isSingular
      ? `Tem 1 nova vaga compatível com o seu perfil — ResumeSpec`
      : `Tem ${count} novas vagas compatíveis com o seu perfil — ResumeSpec`,
    en: isSingular
      ? `1 new job matches your resume — ResumeSpec`
      : `${count} new jobs match your resume — ResumeSpec`,
    es: isSingular
      ? `Tienes 1 nueva vacante compatible con tu perfil — ResumeSpec`
      : `Tienes ${count} nuevas vacantes compatibles con tu perfil — ResumeSpec`,
    fr: isSingular
      ? `1 nouvelle offre correspond à votre profil — ResumeSpec`
      : `${count} nouvelles offres correspondent à votre profil — ResumeSpec`,
    de: isSingular
      ? `1 neuer Job passt zu Ihrem Profil — ResumeSpec`
      : `${count} neue Jobs passen zu Ihrem Profil — ResumeSpec`,
    it: isSingular
      ? `Hai 1 nuova offerta compatibile con il tuo profilo — ResumeSpec`
      : `Hai ${count} nuove offerte compatibili con il tuo profilo — ResumeSpec`,
    zh: isSingular
      ? `有 1 个与您简历匹配的新职位 — ResumeSpec`
      : `有 ${count} 个与您简历匹配的新职位 — ResumeSpec`
  });

  const heading = pick({
    pt: isSingular
      ? `${safeFirstName}, encontrámos 1 nova vaga para o seu CV!`
      : `${safeFirstName}, tem ${count} vagas compatíveis com o seu perfil!`,
    en: isSingular
      ? `${safeFirstName}, 1 new job matches your profile!`
      : `${safeFirstName}, ${count} jobs match your profile!`,
    es: isSingular
      ? `${safeFirstName}, ¡encontramos 1 vacante para tu CV!`
      : `${safeFirstName}, ¡tienes ${count} vacantes compatibles con tu perfil!`,
    fr: isSingular
      ? `${safeFirstName}, 1 offre correspond à votre CV !`
      : `${safeFirstName}, ${count} offres correspondent à votre profil !`,
    de: isSingular
      ? `${safeFirstName}, 1 passender Job für Ihren Lebenslauf!`
      : `${safeFirstName}, ${count} Jobs passen zu Ihrem Profil!`,
    it: isSingular
      ? `${safeFirstName}, 1 nuova offerta per il tuo CV!`
      : `${safeFirstName}, hai ${count} offerte compatibili con il tuo profilo!`,
    zh: isSingular
      ? `${safeFirstName}，我们为您的简历找到 1 个匹配职位！`
      : `${safeFirstName}，有 ${count} 个职位与您的档案高度匹配！`
  });

  const introText = cleanRole
    ? pick({
        pt: `A nossa análise cruzou o seu currículo guardado (${cleanRole}) com as oportunidades abertas hoje nos principais portais. Veja abaixo alguns dos melhores destaques selecionados para si.`,
        en: `We matched your saved resume (${cleanRole}) against open roles across major job boards today. Here are some of the top opportunities picked for you.`,
        es: `Comparamos tu currículum guardado (${cleanRole}) con las vacantes abiertas hoy en los principales portales. Aquí tienes algunas de las mejores opciones para ti.`,
        fr: `Nous avons comparé votre CV enregistré (${cleanRole}) aux offres ouvertes aujourd’hui sur les principaux portails. Voici quelques-unes des meilleures opportunités pour vous.`,
        de: `Wir haben Ihren gespeicherten Lebenslauf (${cleanRole}) mit aktuellen Stellenangeboten abgeglichen. Hier sind einige der besten Treffer für Sie.`,
        it: `Abbiamo confrontato il tuo CV salvato (${cleanRole}) con le offerte aperte oggi sui principali portali. Ecco alcune delle migliori opportunità per te.`,
        zh: `我们已将您保存的简历（${cleanRole}）与今日各大招聘平台开放的岗位进行了匹配，以下是为您精选的高匹配职位：`
      })
    : pick({
        pt: 'A nossa análise cruzou o seu currículo guardado com as oportunidades abertas hoje nos principais portais. Veja abaixo alguns dos melhores destaques selecionados para si.',
        en: 'We matched your saved resume against open roles across major job boards today. Here are some of the top opportunities picked for you.',
        es: 'Comparamos tu currículum guardado con las vacantes abiertas hoy en los principales portales. Aquí tienes algunas de las mejores opciones para ti.',
        fr: 'Nous avons comparé votre CV enregistré aux offres ouvertes aujourd’hui sur les principaux portails. Voici quelques-unes des meilleures opportunités pour vous.',
        de: 'Wir haben Ihren gespeicherten Lebenslauf mit aktuellen Stellenangeboten abgeglichen. Hier sind einige der besten Treffer für Sie.',
        it: 'Abbiamo confrontato il tuo CV salvato con le offerte aperte oggi sui principali portali. Ecco alcune delle migliori opportunità per te.',
        zh: '我们已将您保存的简历与今日各大招聘平台开放的岗位进行了智能匹配，以下是为您精选的高匹配机会：'
      });

  const statLabel = pick({
    pt: isSingular ? 'vaga compatível encontrada' : 'vagas compatíveis encontradas',
    en: isSingular ? 'compatible job found' : 'compatible jobs found',
    es: isSingular ? 'vacante compatible encontrada' : 'vacantes compatibles encontradas',
    fr: isSingular ? 'offre compatible trouvée' : 'offres compatibles trouvées',
    de: isSingular ? 'passender Job gefunden' : 'passende Jobs gefunden',
    it: isSingular ? 'offerta compatibile trovata' : 'offerte compatibili trovate',
    zh: '个匹配职位'
  });

  const matchLabel = pick({
    pt: 'match',
    en: 'match',
    es: 'afinidad',
    fr: 'match',
    de: 'Match',
    it: 'match',
    zh: '匹配度'
  });

  const remoteLabel = pick({
    pt: 'Remoto',
    en: 'Remote',
    es: 'Remoto',
    fr: 'Télétravail',
    de: 'Remote',
    it: 'Remoto',
    zh: '远程'
  });

  const hybridLabel = pick({
    pt: 'Híbrido',
    en: 'Hybrid',
    es: 'Híbrido',
    fr: 'Hybride',
    de: 'Hybrid',
    it: 'Ibrido',
    zh: '混合办公'
  });

  const onsiteLabel = pick({
    pt: 'Presencial',
    en: 'On-site',
    es: 'Presencial',
    fr: 'Présentiel',
    de: 'Vor Ort',
    it: 'In sede',
    zh: '现场办公'
  });

  const tipHeading = pick({
    pt: 'Dica rápida para se destacar:',
    en: 'Quick tip to stand out:',
    es: 'Consejo rápido para destacar:',
    fr: 'Astuce rapide pour vous démarquer :',
    de: 'Kurzer Tipp zum Abheben:',
    it: 'Consiglio rapido per distinguerti:',
    zh: '脱颖而出的小贴士：'
  });

  const tipBody = pick({
    pt: 'As vagas mais disputadas recebem dezenas de candidaturas nas primeiras 48 horas. Abra o painel de Vagas, filtre por país ou modalidade se preferir e adapte o seu CV (ATS) em poucos segundos antes de se candidatar.',
    en: 'Top roles attract the most applicants in the first 48 hours. Open the Jobs tab, filter by country or work mode anytime, and tailor your CV for ATS in seconds before applying.',
    es: 'Las mejores vacantes reciben más candidaturas en las primeras 48 horas. Abre la sección de Vacantes, filtra por país o modalidad cuando quieras y adapta tu CV (ATS) antes de postular.',
    fr: 'Les meilleures offres reçoivent le plus de candidatures dans les 48 premières heures. Ouvrez l’onglet Offres, filtrez par pays ou modalité et adaptez votre CV (ATS) avant de postuler.',
    de: 'Gefragte Stellen erhalten in den ersten 48 Stunden die meisten Bewerbungen. Öffnen Sie den Jobs-Bereich, filtern Sie nach Land oder Arbeitsmodell und passen Sie Ihren Lebenslauf (ATS) vor dem Bewerben an.',
    it: 'Le posizioni più richieste ricevono la maggior parte delle candidature nelle prime 48 ore. Apri la sezione Offerte, filtra per paese o modalità e adatta il tuo CV (ATS) prima di candidarti.',
    zh: '热门岗位在发布前 48 小时内竞争最激烈。打开职位面板，按国家或工作模式筛选，并在投递前几秒内完成 ATS 简历定制。'
  });

  const ctaLabel = pick({
    pt: isSingular ? 'Ver a Minha Vaga Agora' : `Ver Todas as ${count} Vagas`,
    en: isSingular ? 'View Your Job Match' : `View All ${count} Jobs`,
    es: isSingular ? 'Ver Mi Vacante Ahora' : `Ver las ${count} Vacantes`,
    fr: isSingular ? 'Voir Mon Offre' : `Voir les ${count} Offres`,
    de: isSingular ? 'Passenden Job ansehen' : `Alle ${count} Jobs ansehen`,
    it: isSingular ? 'Vedi la Mia Offerta' : `Vedi Tutte le ${count} Offerte`,
    zh: isSingular ? '立即查看匹配职位' : `查看全部 ${count} 个职位`
  });

  const moreCount = Math.max(0, count - input.topJobs.slice(0, 5).length);
  const moreLine =
    moreCount > 0
      ? pick({
          pt: `+ ${moreCount} outras oportunidades compatíveis à sua espera no painel de Vagas.`,
          en: `+ ${moreCount} more compatible opportunities waiting for you in the Jobs panel.`,
          es: `+ ${moreCount} oportunidades compatibles más te esperan en la sección de Vacantes.`,
          fr: `+ ${moreCount} autres opportunités compatibles vous attendent dans l’onglet Offres.`,
          de: `+ ${moreCount} weitere passende Stellen warten im Jobs-Bereich auf Sie.`,
          it: `+ ${moreCount} altre opportunità compatibili ti aspettano nella sezione Offerte.`,
          zh: `还有 ${moreCount} 个匹配机会在职位面板等您查看。`
        })
      : '';

  const previewItems = input.topJobs.slice(0, 5);
  const jobCardsHtml = previewItems
    .map((job) => {
      const wp =
        job.workplace === 'remote'
          ? remoteLabel
          : job.workplace === 'hybrid'
          ? hybridLabel
          : job.workplace === 'onsite'
          ? onsiteLabel
          : '';
      const metaParts = [job.company, wp, job.location].filter(Boolean).map((p) => String(p).trim());
      const score = Math.max(10, Math.min(99, Math.round(Number(job.matchScore) || 0)));
      const badgeBg = score >= 75 ? '#dcfce7' : '#fef3c7';
      const badgeColor = score >= 75 ? '#166534' : '#92400e';
      return `
        <tr>
          <td style="padding:0 0 10px 0;">
            <a href="${escapeEmailHtml(jobsUrl)}" style="display:block;text-decoration:none;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:top;padding-right:10px;">
                    <div style="font-size:14px;font-weight:700;color:#0f172a;line-height:1.35;">${escapeEmailHtml(job.title)}</div>
                    <div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.4;">${escapeEmailHtml(metaParts.join(' · '))}</div>
                  </td>
                  <td align="right" style="vertical-align:top;white-space:nowrap;">
                    <span style="display:inline-block;padding:4px 9px;border-radius:999px;background-color:${badgeBg};color:${badgeColor};font-size:11px;font-weight:800;">
                      ${score}% ${escapeEmailHtml(matchLabel)}
                    </span>
                  </td>
                </tr>
              </table>
            </a>
          </td>
        </tr>`;
    })
    .join('');

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#334155;">
      ${escapeEmailHtml(introText)}
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px 0;background-color:#0f172a;border-radius:14px;">
      <tr>
        <td style="padding:18px 20px;text-align:center;">
          <div style="font-size:34px;font-weight:800;color:#fbbf24;line-height:1;">${count}</div>
          <div style="font-size:13px;font-weight:600;color:#e2e8f0;margin-top:6px;">${escapeEmailHtml(statLabel)}</div>
        </td>
      </tr>
    </table>
    ${
      jobCardsHtml
        ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 6px 0;">
            ${jobCardsHtml}
          </table>`
        : ''
    }
    ${
      moreLine
        ? `<p style="margin:4px 0 16px 0;font-size:13px;font-weight:600;color:#334155;text-align:center;">
            ${escapeEmailHtml(moreLine)}
          </p>`
        : ''
    }
    <div style="margin:14px 0 6px 0;padding:14px 16px;background-color:#fffbeb;border-left:4px solid #f59e0b;border-radius:8px;">
      <p style="margin:0 0 4px 0;font-size:13px;font-weight:700;color:#92400e;">${escapeEmailHtml(tipHeading)}</p>
      <p style="margin:0;font-size:13px;line-height:1.55;color:#78350f;">${escapeEmailHtml(tipBody)}</p>
    </div>
  `;

  const footerReason = pick({
    pt: `Recebe este alerta às segundas e sextas porque tem um currículo guardado no ResumeSpec. Pode ajustar as suas preferências em ${prefsUrl}.`,
    en: `You receive this Monday & Friday alert because you have a saved resume on ResumeSpec. Manage preferences at ${prefsUrl}.`,
    es: `Recibes esta alerta los lunes y viernes porque tienes un currículum guardado en ResumeSpec. Ajusta tus preferencias en ${prefsUrl}.`,
    fr: `Vous recevez cette alerte le lundi et le vendredi car vous avez un CV enregistré sur ResumeSpec. Gérez vos préférences sur ${prefsUrl}.`,
    de: `Sie erhalten diesen Montags- und Freitags-Alert, weil Sie einen Lebenslauf bei ResumeSpec gespeichert haben. Einstellungen: ${prefsUrl}.`,
    it: `Ricevi questo avviso il lunedì e il venerdì perché hai un CV salvato su ResumeSpec. Gestisci le preferenze su ${prefsUrl}.`,
    zh: `您收到此周一及周五职位提醒是因为您在 ResumeSpec 保存了简历。可在 ${prefsUrl} 管理偏好。`
  });

  const replyHint = pick({
    pt: 'Precisa de ajuda? Responda para ',
    en: 'Need help? Reply to ',
    es: '¿Necesitas ayuda? Responde a ',
    fr: 'Besoin d’aide ? Répondez à ',
    de: 'Hilfe benötigt? Antworten Sie an ',
    it: 'Serve aiuto? Rispondi a ',
    zh: '需要帮助？请回复至 '
  });

  const html = renderEmailShell({
    lang,
    badge,
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    preheader: introText,
    heading,
    bodyHtml,
    ctaLabel,
    ctaUrl: jobsUrl,
    footerReason,
    replyHint,
    supportEmail: input.supportEmail,
    appUrl: baseUrl
  });

  const textLines = [
    heading,
    '',
    introText,
    '',
    ...previewItems.map((j) => {
      const score = Math.max(10, Math.min(99, Math.round(Number(j.matchScore) || 0)));
      const meta = [j.company, j.location].filter(Boolean).join(' · ');
      return `• ${j.title}${meta ? ` — ${meta}` : ''} (${score}% ${matchLabel})`;
    }),
    ...(moreLine ? ['', moreLine] : []),
    '',
    `${ctaLabel}: ${jobsUrl}`,
    '',
    `${tipHeading} ${tipBody}`,
    '',
    `${footerReason} ${replyHint}${input.supportEmail}`
  ];

  return {
    lang,
    subject,
    preheader: introText,
    html,
    text: textLines.join('\n')
  };
}


export interface AdminBroadcastEmailInput {
  lang: EmailLangCode;
  name: string;
  category: 'promo' | 'announcement' | 'feature' | 'maintenance';
  title: string;
  message: string;
  couponCode?: string;
  discountPercent?: number;
  expiresAt?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  appUrl: string;
  supportEmail: string;
}

export function buildAdminBroadcastEmailTemplate(input: AdminBroadcastEmailInput): WelcomeEmailOutput {
  const lang = resolveEmailLang(input.lang);
  const baseUrl = sanitizeEmailUrl(input.appUrl);
  const firstName =
    String(input.name || '')
      .trim()
      .split(/\s+/)[0] || '';
  const pt = lang === 'pt';
  const es = lang === 'es';
  const fr = lang === 'fr';
  const de = lang === 'de';
  const it = lang === 'it';
  const zh = lang === 'zh';
  const pick = <T,>(map: { pt: T; en: T; es: T; fr: T; de: T; it: T; zh: T }): T =>
    pt ? map.pt : es ? map.es : fr ? map.fr : de ? map.de : it ? map.it : zh ? map.zh : map.en;

  const badgeMap = {
    promo: pick({ pt: 'Promoção Especial', en: 'Special Offer', es: 'Oferta Especial', fr: 'Offre Spéciale', de: 'Sonderangebot', it: 'Offerta Speciale', zh: '限时优惠' }),
    feature: pick({ pt: 'Novidade', en: 'New Feature', es: 'Novedad', fr: 'Nouveauté', de: 'Neuheit', it: 'Novità', zh: '新功能上线' }),
    maintenance: pick({ pt: 'Aviso Técnico', en: 'Service Notice', es: 'Aviso Técnico', fr: 'Info Service', de: 'Systemhinweis', it: 'Avviso Tecnico', zh: '系统通知' }),
    announcement: pick({ pt: 'Comunicado', en: 'Announcement', es: 'Comunicado', fr: 'Annonce', de: 'Mitteilung', it: 'Comunicato', zh: '官方公告' })
  };

  const badge = badgeMap[input.category] || badgeMap.announcement;
  const badgeStyle =
    input.category === 'promo'
      ? { bg: '#fef3c7', text: '#92400e' }
      : input.category === 'feature'
      ? { bg: '#d1fae5', text: '#065f46' }
      : input.category === 'maintenance'
      ? { bg: '#fee2e2', text: '#991b1b' }
      : { bg: '#dbeafe', text: '#1e40af' };

  const greetingLine = firstName
    ? pick({
        pt: `Olá, ${firstName}!`,
        en: `Hi ${firstName},`,
        es: `¡Hola, ${firstName}!`,
        fr: `Bonjour ${firstName},`,
        de: `Hallo ${firstName},`,
        it: `Ciao ${firstName},`,
        zh: `您好，${firstName}：`
      })
    : '';

  const messageParagraphs = String(input.message || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const paragraphsHtml = [
    ...(greetingLine
      ? [`<p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#0f172a;">${escapeEmailHtml(greetingLine)}</p>`]
      : []),
    ...messageParagraphs.map(
      (p) => `<p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;">${escapeEmailHtml(p)}</p>`
    )
  ].join('');

  const cleanCoupon = String(input.couponCode || '').trim().toUpperCase();
  const discountPct = Number(input.discountPercent || 0);
  const expText = input.expiresAt ? String(input.expiresAt).slice(0, 10) : '';
  const couponHeadline = pick({
    pt: 'Use este código promocional no checkout:',
    en: 'Use this promo code at checkout:',
    es: 'Usa este código promocional en el checkout:',
    fr: 'Utilisez ce code promo lors du paiement :',
    de: 'Nutzen Sie diesen Gutscheincode im Checkout:',
    it: 'Usa questo codice promozionale al checkout:',
    zh: '请在结账时使用此优惠码：'
  });
  const couponMetaParts: string[] = [];
  if (discountPct > 0) couponMetaParts.push(`${discountPct}% OFF`);
  if (expText) {
    couponMetaParts.push(
      pick({
        pt: `Válido até ${expText}`,
        en: `Valid until ${expText}`,
        es: `Válido hasta ${expText}`,
        fr: `Valable jusqu’au ${expText}`,
        de: `Gültig bis ${expText}`,
        it: `Valido fino al ${expText}`,
        zh: `有效期至 ${expText}`
      })
    );
  }

  const couponBoxHtml = cleanCoupon
    ? `<div style="margin:18px 0 12px 0;padding:18px 20px;background-color:#fffbeb;border:2px dashed #f59e0b;border-radius:12px;text-align:center;">
        <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;color:#92400e;">${escapeEmailHtml(couponHeadline)}</p>
        <div style="display:inline-block;padding:8px 18px;background-color:#0f172a;color:#fbbf24;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:20px;font-weight:800;letter-spacing:0.12em;border-radius:8px;">
          ${escapeEmailHtml(cleanCoupon)}
        </div>
        ${couponMetaParts.length > 0 ? `<p style="margin:8px 0 0 0;font-size:12px;font-weight:700;color:#b45309;">${escapeEmailHtml(couponMetaParts.join(' · '))}</p>` : ''}
      </div>`
    : '';

  const ctaLabel =
    String(input.ctaLabel || '').trim() ||
    (input.category === 'promo'
      ? pick({ pt: 'Aproveitar Oferta', en: 'Claim Offer', es: 'Aprovechar Oferta', fr: 'Profiter de l’Offre', de: 'Angebot sichern', it: 'Approfitta dell’Offerta', zh: '立即领取优惠' })
      : pick({ pt: 'Abrir o ResumeSpec', en: 'Open ResumeSpec', es: 'Abrir ResumeSpec', fr: 'Ouvrir ResumeSpec', de: 'ResumeSpec öffnen', it: 'Apri ResumeSpec', zh: '打开 ResumeSpec' }));
  const ctaUrl = resolveActionUrl(input.ctaUrl || (input.category === 'promo' ? '#pricing' : '#editor'), baseUrl);

  const footerReason = pick({
    pt: 'Recebeu este comunicado oficial por ter uma conta registada no ResumeSpec.',
    en: 'You received this official update as a registered ResumeSpec user.',
    es: 'Recibiste este comunicado oficial por tener una cuenta registrada en ResumeSpec.',
    fr: 'Vous recevez cette annonce officielle en tant qu’utilisateur inscrit sur ResumeSpec.',
    de: 'Sie erhalten diese offizielle Mitteilung als registrierter ResumeSpec-Nutzer.',
    it: 'Hai ricevuto questa comunicazione ufficiale come utente registrato di ResumeSpec.',
    zh: '您收到此官方公告是因为您是 ResumeSpec 注册用户。'
  });
  const replyHint = pick({
    pt: 'Dúvidas? Fale diretamente connosco: ',
    en: 'Questions? Reply to ',
    es: '¿Dudas? Escríbenos a ',
    fr: 'Des questions ? Répondez à ',
    de: 'Fragen? Antworten Sie an ',
    it: 'Domande? Rispondi a ',
    zh: '有疑问？请回复至 '
  });

  const cleanTitle = String(input.title || 'ResumeSpec').trim().slice(0, 140);
  const subject = cleanCoupon ? `${cleanTitle} (${cleanCoupon}) — ResumeSpec` : `${cleanTitle} — ResumeSpec`;

  const html = renderEmailShell({
    lang,
    badge,
    badgeBg: badgeStyle.bg,
    badgeText: badgeStyle.text,
    preheader: messageParagraphs[0] || cleanTitle,
    heading: cleanTitle,
    bodyHtml: `${paragraphsHtml}${couponBoxHtml}`,
    ctaLabel,
    ctaUrl,
    footerReason,
    replyHint,
    supportEmail: input.supportEmail,
    appUrl: baseUrl
  });

  const text = [
    cleanTitle,
    '',
    ...(greetingLine ? [greetingLine, ''] : []),
    ...messageParagraphs,
    ...(cleanCoupon ? ['', `${couponHeadline} ${cleanCoupon}${couponMetaParts.length ? ` (${couponMetaParts.join(' · ')})` : ''}`] : []),
    '',
    `${ctaLabel}: ${ctaUrl}`,
    '',
    `${footerReason} ${replyHint}${input.supportEmail}`
  ].join('\n');

  return { lang, subject, preheader: messageParagraphs[0] || cleanTitle, html, text };
}
