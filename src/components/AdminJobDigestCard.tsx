import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Globe,
  Eye,
  Clock,
  Play,
  Users
} from 'lucide-react';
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

const DAY_LABELS: Record<number, string> = {
  0: 'Dom',
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb'
};

interface DigestHistoryEntry {
  id: string;
  runAt: string;
  dateKey: string;
  trigger: 'schedule' | 'admin' | 'cron';
  dryRun: boolean;
  eligibleUsers: number;
  matchedUsers: number;
  emailsSent: number;
  emailsFailed: number;
  inAppSent: number;
  skippedPrefs: number;
  skippedNoMatches: number;
  jobPoolSize: number;
  note?: string;
}

interface DigestStatus {
  enabled: boolean;
  daysOfWeek: number[];
  sendHourUtc: number;
  lastRunDateKey: string | null;
  lastRunAt: string | null;
  history: DigestHistoryEntry[];
  eligibleUsersWithSavedCv: number;
  jobPoolSize: number;
  supportEmail: string;
  fromEmail: string;
  emailProvider: 'smtp' | 'resend' | 'none';
  emailConfigured: boolean;
}

export const AdminJobDigestCard: React.FC<{ defaultRecipientEmail?: string }> = ({
  defaultRecipientEmail = ''
}) => {
  const [lang, setLang] = useState<EmailLang>('pt');
  const [testTo, setTestTo] = useState<string>(defaultRecipientEmail);
  const [status, setStatus] = useState<DigestStatus | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [previewSubject, setPreviewSubject] = useState<string>('');
  const [previewMatches, setPreviewMatches] = useState<number>(0);
  const [usedSavedCv, setUsedSavedCv] = useState<boolean>(false);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [sendingNow, setSendingNow] = useState<boolean>(false);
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
      const resp = await fetch('/api/admin/job-digest/status', {
        headers: authHeaders(),
        credentials: 'include'
      });
      if (resp.ok) {
        const data = (await resp.json()) as DigestStatus;
        setStatus(data);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const loadPreview = useCallback(async (targetLang: EmailLang) => {
    setLoadingPreview(true);
    try {
      const qs = new URLSearchParams({ lang: targetLang });
      const resp = await fetch(`/api/admin/job-digest/preview?${qs.toString()}`, {
        headers: authHeaders(),
        credentials: 'include'
      });
      if (resp.ok) {
        const data = await resp.json();
        setPreviewHtml(String(data.html || ''));
        setPreviewSubject(String(data.subject || ''));
        setPreviewMatches(Number(data.totalMatches || 0));
        setUsedSavedCv(Boolean(data.usedSavedCv));
      }
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível carregar a pré-visualização do digest.' });
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    void loadPreview(lang);
  }, [lang, loadPreview]);

  useEffect(() => {
    if (defaultRecipientEmail && !testTo) {
      setTestTo(defaultRecipientEmail);
    }
  }, [defaultRecipientEmail, testTo]);

  const handleToggleEnabled = async () => {
    if (!status) return;
    setSavingConfig(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/admin/job-digest/config', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ enabled: !status.enabled })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setStatus((prev) => (prev ? { ...prev, enabled: Boolean(data.config?.enabled) } : prev));
        setFeedback({
          type: 'ok',
          text: data.config?.enabled
            ? 'Envio automático (Segunda e Sexta) ativado.'
            : 'Envio automático pausado.'
        });
      } else {
        setFeedback({ type: 'err', text: data?.error || 'Não foi possível atualizar a configuração.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de rede ao guardar configuração.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleChangeHour = async (nextHour: number) => {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/admin/job-digest/config', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ sendHourUtc: nextHour })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setStatus((prev) => (prev ? { ...prev, sendHourUtc: Number(data.config?.sendHourUtc ?? nextHour) } : prev));
        setFeedback({ type: 'ok', text: `Horário atualizado para ${String(nextHour).padStart(2, '0')}:00 UTC.` });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de rede ao atualizar horário.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSendingTest(true);
    try {
      const resp = await fetch('/api/admin/job-digest/test', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          to: testTo.trim() || defaultRecipientEmail,
          lang
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setFeedback({
          type: 'ok',
          text: `Digest de teste (${lang.toUpperCase()}, ${data.totalMatches} vagas) enviado para ${data.to}.`
        });
      } else {
        setFeedback({
          type: 'err',
          text: data?.error || 'Falha ao enviar teste. Verifique SMTP/Resend no servidor.'
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de rede ao enviar teste.' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendNow = async (dryRun: boolean) => {
    setFeedback(null);
    setSendingNow(true);
    try {
      const resp = await fetch('/api/admin/job-digest/send-now', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ dryRun, force: true })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success && data?.summary) {
        const s = data.summary as DigestHistoryEntry;
        setFeedback({
          type: 'ok',
          text: dryRun
            ? `Simulação concluída: ${s.eligibleUsers} utilizadores elegíveis, ${s.matchedUsers} com vagas compatíveis (catálogo: ${s.jobPoolSize} vagas).`
            : `Envio concluído: ${s.emailsSent} e-mail(s) enviado(s), ${s.inAppSent} alerta(s) no sininho (${s.matchedUsers}/${s.eligibleUsers} utilizadores com vagas).`
        });
        await loadStatus();
      } else {
        setFeedback({ type: 'err', text: data?.error || 'Falha ao executar digest.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de rede ao executar digest.' });
    } finally {
      setSendingNow(false);
    }
  };

  const activeDaysText = (status?.daysOfWeek || [1, 5]).map((d) => DAY_LABELS[d] || String(d)).join(' e ');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden mt-4">
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
            <Briefcase className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">
              Alerta Semanal de Vagas (Segunda e Sexta)
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Remetente: <span className="font-mono font-semibold text-slate-700">{status?.supportEmail || SUPPORT_EMAIL}</span>
              {' · '}
              Agenda: {activeDaysText} às {String(status?.sendHourUtc ?? 9).padStart(2, '0')}:00 UTC
              {' · '}
              {status?.emailConfigured ? 'Envio ativo' : 'SMTP/Resend não configurado (sininho ativo)'}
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Users className="w-3.5 h-3.5" />
              <span>Utilizadores com CV guardado</span>
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {status ? status.eligibleUsersWithSavedCv : '—'}
            </div>
          </div>

          <div className="md:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Vagas no catálogo atual</span>
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {status ? status.jobPoolSize : '—'}
            </div>
          </div>

          <div className="md:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                <span>Hora UTC</span>
              </div>
              <select
                value={status?.sendHourUtc ?? 9}
                disabled={savingConfig || !status}
                onChange={(e) => void handleChangeHour(Number(e.target.value))}
                className="mt-0.5 text-xs font-bold text-slate-900 bg-white border border-slate-200 rounded-md px-2 py-1"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00 UTC
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleEnabled()}
              disabled={savingConfig || !status}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 ${
                status?.enabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
              }`}
            >
              {status?.enabled ? 'Automático ON' : 'Pausado'}
            </button>
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => void handleSendNow(false)}
              disabled={sendingNow}
              className="h-[34px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 text-amber-400" />
              <span>{sendingNow ? 'A processar...' : 'Enviar Digest Agora'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSendNow(true)}
              disabled={sendingNow}
              className="h-[28px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold disabled:opacity-50"
            >
              Simular sem enviar (dry-run)
            </button>
          </div>
        </div>

        <form onSubmit={handleSendTest} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-8">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Enviar pré-visualização real por e-mail para
            </label>
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              placeholder="seu@email.com"
            />
          </div>
          <div className="md:col-span-4 flex gap-2">
            <button
              type="button"
              onClick={() => void loadPreview(lang)}
              disabled={loadingPreview}
              className="h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loadingPreview ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
              <span>Atualizar</span>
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
          <div className="px-3.5 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="truncate">
              <strong className="text-slate-900">Assunto:</strong> {previewSubject || '—'}
            </span>
            <span className="font-mono text-[10px] text-slate-500 shrink-0">
              {previewMatches} vagas · {usedSavedCv ? 'Match real do seu CV' : 'Amostra do catálogo real'}
            </span>
          </div>
          <iframe
            title="Pré-visualização do Digest Semanal de Vagas"
            sandbox=""
            srcDoc={previewHtml}
            className="w-full h-[520px] border-0 bg-slate-100"
          />
        </div>

        {status?.history && status.history.length > 0 && (
          <div className="pt-2">
            <h4 className="text-xs font-bold text-slate-800 mb-2">Histórico de envios</h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Data</th>
                    <th className="py-2 px-3 font-semibold">Origem</th>
                    <th className="py-2 px-3 font-semibold">Elegíveis</th>
                    <th className="py-2 px-3 font-semibold">Compatíveis</th>
                    <th className="py-2 px-3 font-semibold">E-mails</th>
                    <th className="py-2 px-3 font-semibold">Sininho</th>
                    <th className="py-2 px-3 font-semibold">Catálogo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {status.history.slice(0, 8).map((row) => (
                    <tr key={row.id} className="text-slate-700">
                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        {new Date(row.runAt).toLocaleString('pt-PT')}
                        {row.dryRun ? ' (dry-run)' : ''}
                      </td>
                      <td className="py-2 px-3 capitalize">{row.trigger}</td>
                      <td className="py-2 px-3 tabular-nums">{row.eligibleUsers}</td>
                      <td className="py-2 px-3 tabular-nums">{row.matchedUsers}</td>
                      <td className="py-2 px-3 tabular-nums">
                        {row.emailsSent}
                        {row.emailsFailed > 0 ? ` (${row.emailsFailed} erro)` : ''}
                      </td>
                      <td className="py-2 px-3 tabular-nums">{row.inAppSent}</td>
                      <td className="py-2 px-3 tabular-nums">{row.jobPoolSize}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
