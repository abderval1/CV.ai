import React, { useState, useEffect, useCallback } from 'react';
import { Mail, Send, RefreshCw, CheckCircle2, AlertCircle, Globe, Eye } from 'lucide-react';
import { getClientAuthToken } from '../utils/authHeaders';
import { SUPPORT_EMAIL } from '../config/contact';

type EmailLang = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it';

const LANG_OPTIONS: Array<{ code: EmailLang; label: string }> = [
  { code: 'pt', label: 'PT' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'fr', label: 'FR' },
  { code: 'de', label: 'DE' },
  { code: 'it', label: 'IT' }
];

interface AdminEmailStatus {
  supportEmail: string;
  fromEmail: string;
  provider: 'smtp' | 'resend' | 'none';
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  configured: boolean;
  lastDelivery?: {
    ok: boolean;
    status: 'sent' | 'not_configured' | 'failed';
    provider?: 'smtp' | 'resend';
    context?: string;
    error?: string;
    at: string;
  } | null;
}

export const AdminWelcomeEmailCard: React.FC<{ defaultRecipientEmail?: string }> = ({
  defaultRecipientEmail = ''
}) => {
  const [lang, setLang] = useState<EmailLang>('pt');
  const [sampleName, setSampleName] = useState<string>('Maria Silva');
  const [sampleRole, setSampleRole] = useState<string>('Product Manager');
  const [testTo, setTestTo] = useState<string>(defaultRecipientEmail);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [previewSubject, setPreviewSubject] = useState<string>('');
  const [status, setStatus] = useState<AdminEmailStatus | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const authHeaders = () => {
    const token = getClientAuthToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/email/status', {
        headers: authHeaders(),
        credentials: 'include'
      });
      if (resp.ok) {
        const data = (await resp.json()) as AdminEmailStatus;
        setStatus(data);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const loadPreview = useCallback(
    async (targetLang: EmailLang, nameVal: string, roleVal: string) => {
      setLoadingPreview(true);
      try {
        const qs = new URLSearchParams({
          lang: targetLang,
          name: nameVal.trim() || 'Maria Silva',
          role: roleVal.trim()
        });
        const resp = await fetch(`/api/admin/email/welcome-preview?${qs.toString()}`, {
          headers: authHeaders(),
          credentials: 'include'
        });
        if (resp.ok) {
          const data = await resp.json();
          setPreviewHtml(String(data.html || ''));
          setPreviewSubject(String(data.subject || ''));
        }
      } catch {
        setFeedback({ type: 'err', text: 'Não foi possível carregar a pré-visualização.' });
      } finally {
        setLoadingPreview(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    void loadPreview(lang, sampleName, sampleRole);
  }, [lang, loadPreview]);

  useEffect(() => {
    if (defaultRecipientEmail && !testTo) {
      setTestTo(defaultRecipientEmail);
    }
  }, [defaultRecipientEmail, testTo]);

  const handleSendTestWelcome = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSendingTest(true);
    try {
      const resp = await fetch('/api/admin/email/test-welcome', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          to: testTo.trim() || defaultRecipientEmail,
          lang,
          name: sampleName.trim() || 'Maria Silva',
          role: sampleRole.trim()
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setFeedback({
          type: 'ok',
          text: `E-mail de boas-vindas (${lang.toUpperCase()}) enviado para ${data.to} via ${data.provider === 'smtp' ? 'Hostinger SMTP' : 'Resend'}.`
        });
      } else {
        setFeedback({
          type: 'err',
          text: data?.error || 'Falha ao enviar e-mail de teste. Verifique SMTP_PASS na Hostinger.'
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de rede ao testar envio.' });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden mt-4">
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
            <Mail className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">
              Modelo de E-mail de Boas-Vindas (Multilíngue)
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Remetente oficial: <span className="font-mono font-semibold text-slate-700">{status?.supportEmail || SUPPORT_EMAIL}</span>
              {' · '}
              {status?.configured
                ? status.provider === 'smtp'
                  ? `Hostinger SMTP (${status.smtpHost || 'smtp.hostinger.com'})`
                  : 'Resend ativo'
                : 'Aguardando SMTP_PASS no painel de Secrets'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLang(opt.code)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                lang === opt.code
                  ? 'bg-slate-900 text-amber-400'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {status && !status.configured && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Envio de e-mails desativado neste ambiente</p>
              <p className="text-[11px] text-amber-900">
                Configure a variável secreta <span className="font-mono font-bold">SMTP_PASS</span> (para <span className="font-mono">{status.supportEmail || SUPPORT_EMAIL}</span> na Hostinger) ou <span className="font-mono font-bold">RESEND_API_KEY</span> nos Secrets do servidor para ativar e-mails de boas-vindas, comprovativos e alertas.
              </p>
            </div>
          </div>
        )}
        {status?.configured && status.lastDelivery && !status.lastDelivery.ok && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Última tentativa de envio falhou ({status.lastDelivery.context || 'email'})
              </p>
              <p className="text-[11px] font-mono break-all">
                {status.lastDelivery.error || 'Erro desconhecido no provedor de e-mail.'}
              </p>
            </div>
          </div>
        )}
        <form onSubmit={handleSendTestWelcome} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Nome de exemplo</label>
            <input
              type="text"
              value={sampleName}
              onChange={(e) => setSampleName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              placeholder="Maria Silva"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Cargo-alvo (opcional)</label>
            <input
              type="text"
              value={sampleRole}
              onChange={(e) => setSampleRole(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              placeholder="Product Manager"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Enviar teste para</label>
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              placeholder="seu@email.com"
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              type="button"
              onClick={() => void loadPreview(lang, sampleName, sampleRole)}
              disabled={loadingPreview}
              className="h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              title="Atualizar pré-visualização"
            >
              {loadingPreview ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
              <span>Ver</span>
            </button>
            <button
              type="submit"
              disabled={sendingTest || !testTo.trim()}
              className="flex-1 h-[36px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-amber-400" />
              <span>{sendingTest ? 'A enviar...' : 'Testar envio'}</span>
            </button>
          </div>
        </form>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-lg text-xs flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
          <div className="px-3.5 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="truncate">
              <strong className="text-slate-900">Assunto:</strong> {previewSubject || '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-400 shrink-0">
              De: {status?.fromEmail || `ResumeSpec <${SUPPORT_EMAIL}>`}
            </span>
          </div>
          <iframe
            title="Pré-visualização do E-mail de Boas-Vindas"
            sandbox=""
            srcDoc={previewHtml}
            className="w-full h-[540px] border-0 bg-slate-100"
          />
        </div>
      </div>
    </div>
  );
};
