import { SiteLanguageCode } from './siteTranslations';

export interface ConversionCopy {
  perDayPrefix: string;
  perDaySuffix: string;
  savePrefix: string;
  saveVsMonthly: string;
  valueAnchorLabel: string;
  valueAnchorText: string;
  cancelAnytimeTitle: string;
  cancelAnytimeDesc: string;
  instantAccessTitle: string;
  instantAccessDesc: string;
  directSupportTitle: string;
  directSupportDesc: string;
  checkoutCurrencyNote: (checkoutCurr: 'USD' | 'BRL', amountText: string) => string;
  recommendedProTag: string;
  trustFooterLine: string;
}

export const CONVERSION_COPY: Record<SiteLanguageCode, ConversionCopy> = {
  pt: {
    perDayPrefix: 'Cerca de ',
    perDaySuffix: ' / dia',
    savePrefix: 'Economize ',
    saveVsMonthly: ' vs. mensal',
    valueAnchorLabel: 'Comparação real',
    valueAnchorText:
      'Uma única revisão manual com consultor custa entre R$ 300 e R$ 600. Aqui você adapta seu currículo para todas as vagas que quiser em segundos.',
    cancelAnytimeTitle: 'Sem contrato nem surpresas',
    cancelAnytimeDesc: 'Cancele ou troque de plano quando quiser, sem multa.',
    instantAccessTitle: 'Liberação imediata',
    instantAccessDesc: 'Downloads sem marca e links oficiais de vagas desbloqueados na hora.',
    directSupportTitle: 'Suporte humano direto',
    directSupportDesc: 'Fale com nossa equipe pelo chat interno ou em support@resumespec.com, de segunda a sexta.',
    checkoutCurrencyNote: (curr, amt) =>
      `Valor estimado na sua moeda local. No cartão/checkout, cobrança processada em ${curr} (${amt}).`,
    recommendedProTag: 'Melhor custo-benefício',
    trustFooterLine: 'Pagamento criptografado · Ativação imediata · Cancele quando quiser'
  },
  en: {
    perDayPrefix: 'About ',
    perDaySuffix: ' / day',
    savePrefix: 'Save ',
    saveVsMonthly: ' vs. monthly',
    valueAnchorLabel: 'Real value benchmark',
    valueAnchorText:
      'A single manual review with a career coach typically costs $150–$300. Here you tailor your resume for every job posting in seconds.',
    cancelAnytimeTitle: 'No lock-in contract',
    cancelAnytimeDesc: 'Cancel or switch plans anytime in one click, with zero hidden fees.',
    instantAccessTitle: 'Instant unlock',
    instantAccessDesc: 'Watermark-free downloads and direct job links open right after payment.',
    directSupportTitle: 'Direct human support',
    directSupportDesc: 'Message our team in-app or email support@resumespec.com, Monday to Friday.',
    checkoutCurrencyNote: (curr, amt) =>
      `Shown in your local currency for reference. Checkout settles in ${curr} (${amt}).`,
    recommendedProTag: 'Best value',
    trustFooterLine: 'Encrypted checkout · Instant activation · Cancel anytime'
  },
  es: {
    perDayPrefix: 'Aprox. ',
    perDaySuffix: ' / día',
    savePrefix: 'Ahorra ',
    saveVsMonthly: ' frente al mensual',
    valueAnchorLabel: 'Referencia real de valor',
    valueAnchorText:
      'Una sola revisión manual con un consultor cuesta entre $100 y $250. Aquí adaptas tu currículum a cada oferta en segundos.',
    cancelAnytimeTitle: 'Sin permanencia',
    cancelAnytimeDesc: 'Cancela o cambia de plan cuando quieras, sin costes ocultos.',
    instantAccessTitle: 'Acceso inmediato',
    instantAccessDesc: 'Descargas sin marca y enlaces oficiales desbloqueados al instante.',
    directSupportTitle: 'Soporte humano directo',
    directSupportDesc: 'Habla con nuestro equipo por chat interno o en support@resumespec.com, de lunes a viernes.',
    checkoutCurrencyNote: (curr, amt) =>
      `Importe orientativo en tu moneda local. El cobro se procesa en ${curr} (${amt}).`,
    recommendedProTag: 'Mejor relación calidad-precio',
    trustFooterLine: 'Pago cifrado · Activación inmediata · Cancela cuando quieras'
  },
  fr: {
    perDayPrefix: 'Environ ',
    perDaySuffix: ' / jour',
    savePrefix: 'Économisez ',
    saveVsMonthly: ' vs mensuel',
    valueAnchorLabel: 'Repère de valeur réel',
    valueAnchorText:
      'Une seule relecture de CV par un coach coûte entre 120 € et 250 €. Ici, vous adaptez votre CV à chaque offre en quelques secondes.',
    cancelAnytimeTitle: 'Sans engagement',
    cancelAnytimeDesc: 'Annulez ou changez de formule à tout moment, sans frais cachés.',
    instantAccessTitle: 'Déblocage immédiat',
    instantAccessDesc: 'Téléchargements sans filigrane et liens officiels accessibles dès le paiement.',
    directSupportTitle: 'Support humain direct',
    directSupportDesc: 'Écrivez à notre équipe via le chat intégré ou à support@resumespec.com, du lundi au vendredi.',
    checkoutCurrencyNote: (curr, amt) =>
      `Affiché dans votre devise locale à titre indicatif. Paiement traité en ${curr} (${amt}).`,
    recommendedProTag: 'Meilleur rapport valeur/prix',
    trustFooterLine: 'Paiement sécurisé · Activation immédiate · Résiliation libre'
  },
  de: {
    perDayPrefix: 'Etwa ',
    perDaySuffix: ' / Tag',
    savePrefix: 'Sparen Sie ',
    saveVsMonthly: ' ggü. monatlich',
    valueAnchorLabel: 'Realer Wertvergleich',
    valueAnchorText:
      'Eine einzelne manuelle Lebenslauf-Prüfung durch einen Coach kostet 120 €–250 €. Hier passen Sie Ihren Lebenslauf in Sekunden an jede Stelle an.',
    cancelAnytimeTitle: 'Ohne Bindung',
    cancelAnytimeDesc: 'Jederzeit kündigen oder wechseln, ohne versteckte Gebühren.',
    instantAccessTitle: 'Sofortige Freischaltung',
    instantAccessDesc: 'Exporte ohne Wasserzeichen und direkte Stellenlinks sofort verfügbar.',
    directSupportTitle: 'Direkter Support',
    directSupportDesc: 'Erreichen Sie unser Team im Chat oder unter support@resumespec.com, Montag bis Freitag.',
    checkoutCurrencyNote: (curr, amt) =>
      `Anzeige in Ihrer Landeswährung zur Orientierung. Abrechnung erfolgt in ${curr} (${amt}).`,
    recommendedProTag: 'Bestes Preis-Leistungs-Verhältnis',
    trustFooterLine: 'Verschlüsselte Zahlung · Sofort aktiv · Jederzeit kündbar'
  },
  it: {
    perDayPrefix: 'Circa ',
    perDaySuffix: ' / giorno',
    savePrefix: 'Risparmia ',
    saveVsMonthly: ' rispetto al mensile',
    valueAnchorLabel: 'Confronto reale di valore',
    valueAnchorText:
      'Una sola revisione manuale con un coach costa tra 120 € e 250 €. Qui adatti il tuo curriculum a ogni annuncio in pochi secondi.',
    cancelAnytimeTitle: 'Nessun vincolo',
    cancelAnytimeDesc: 'Disdici o cambia piano quando vuoi, senza costi nascosti.',
    instantAccessTitle: 'Sblocco immediato',
    instantAccessDesc: 'Download senza filigrana e link ufficiali disponibili subito.',
    directSupportTitle: 'Supporto umano diretto',
    directSupportDesc: 'Scrivi al nostro team in chat o a support@resumespec.com, dal lunedì al venerdì.',
    checkoutCurrencyNote: (curr, amt) =>
      `Importo stimato nella tua valuta locale. L’addebito avviene in ${curr} (${amt}).`,
    recommendedProTag: 'Miglior valore',
    trustFooterLine: 'Pagamento sicuro · Attivazione immediata · Disdici quando vuoi'
  },
  zh: {
    perDayPrefix: '低至 ',
    perDaySuffix: ' / 天',
    savePrefix: '立省 ',
    saveVsMonthly: ' 对比按月订阅',
    valueAnchorLabel: '真实性价比对比',
    valueAnchorText:
      '人工聘请简历顾问单次修改通常需要 $150–$300；在这里，您只需几秒就能为每个投递岗位精准定制简历。',
    cancelAnytimeTitle: '无捆绑合约',
    cancelAnytimeDesc: '随时一键取消或切换方案，没有任何隐形违约金。',
    instantAccessTitle: '支付后即时解锁',
    instantAccessDesc: '无水印 Word / PDF 下载及官方职位直投链接立即可用。',
    directSupportTitle: '人工直接支持',
    directSupportDesc: '周一至周五随时通过站内客服聊天或 support@resumespec.com 联系我们的团队。',
    checkoutCurrencyNote: (curr, amt) =>
      `以上按当地货币参考显示，结算时将以 ${curr}（${amt}）安全扣款。`,
    recommendedProTag: '高性价比推荐',
    trustFooterLine: '加密安全支付 · 付款即刻生效 · 随时取消订阅'
  }
};

export function getPerDayPriceUSD(cyclePriceUSD: number, durationDays: number): number {
  const safePrice = Number.isFinite(cyclePriceUSD) ? Math.max(0, cyclePriceUSD) : 0;
  const safeDays = Math.max(1, Number(durationDays) || 30);
  return safePrice / safeDays;
}

export function getCycleSavingsUSD(
  monthlyPriceUSD: number,
  cyclePriceUSD: number,
  months: number
): number {
  if (!Number.isFinite(monthlyPriceUSD) || !Number.isFinite(cyclePriceUSD) || months <= 1) {
    return 0;
  }
  const full = monthlyPriceUSD * months;
  return Math.max(0, Math.round((full - cyclePriceUSD) * 100) / 100);
}
