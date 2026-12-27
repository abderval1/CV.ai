export type ConversionEventName =
  | 'visit'
  | 'cv_uploaded'
  | 'score_viewed'
  | 'pricing_viewed'
  | 'subscribe_clicked'
  | 'payment_completed';

export interface ConversionEventPayload {
  [key: string]: string | number | boolean | null | undefined;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
  }
}

const PT_EVENT_ALIAS: Record<ConversionEventName, string> = {
  visit: 'visita',
  cv_uploaded: 'curriculo_enviado',
  score_viewed: 'nota_vista',
  pricing_viewed: 'precos_vistos',
  subscribe_clicked: 'clique_assinar',
  payment_completed: 'pagamento_concluido'
};

function sendBeaconSafe(payload: Record<string, unknown>): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/telemetry/event', blob);
      if (sent) return;
    }
    void fetch('/api/telemetry/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // Non-blocking analytics
  }
}

export function trackConversionEvent(
  eventName: ConversionEventName,
  params: ConversionEventPayload = {}
): void {
  if (typeof window === 'undefined') return;

  const cleanParams: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      cleanParams[k] = typeof v === 'string' ? v.slice(0, 120) : v;
    }
  }

  const timestamp = new Date().toISOString();
  const ptAlias = PT_EVENT_ALIAS[eventName];

  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      event_pt: ptAlias,
      page_path: window.location.pathname,
      timestamp,
      ...cleanParams
    });
  } catch {
    // Ignore GTM errors
  }

  if (eventName === 'visit') {
    sendBeaconSafe({
      type: 'page_view',
      page: 'home_conversion',
      language: typeof params.language === 'string' ? params.language : undefined
    });
    return;
  }

  sendBeaconSafe({
    type: 'click',
    page: 'home',
    category: 'conversao_funil',
    target: eventName,
    label: `${ptAlias}${cleanParams.plan ? ` (${cleanParams.plan})` : ''}${typeof cleanParams.score === 'number' ? ` · ${cleanParams.score}/100` : ''}`
  });
}
