import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  MessageCircle,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  Clock,
  Wifi,
  WifiOff,
  AlertCircle,
  RefreshCw,
  Paperclip,
  FileText,
  Image as ImageIcon,
  Mail
} from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../config/contact';
import { useAuth } from '../context/AuthContext';
import { useLanguage, SiteLanguageCode } from '../context/LanguageContext';
import { SupportChatMessage, SupportChatThread } from '../types/cv';
import {
  fetchMySupportThread,
  markMySupportThreadRead,
  mergeSupportMessagesList,
  prepareSupportAttachmentFile,
  sendUserSupportMessage,
  subscribeMyFirestoreSupportMessages,
  subscribeMyFirestoreSupportThread,
  subscribeSupportChatWebSocket,
  SupportChatAttachmentPayload,
  SupportWsStatus
} from '../services/supportChatService';
import { SupportAttachmentCard } from './SupportAttachmentCard';

interface SupportChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadCountChange?: (unread: number) => void;
  prefillDraft?: string | null;
  onConsumedPrefill?: () => void;
}

const CHAT_COPY: Record<
  SiteLanguageCode,
  {
    title: string;
    subtitle: string;
    liveLabel: string;
    reconnectingLabel: string;
    statusOpen: string;
    statusResolved: string;
    emptyTitle: string;
    emptyDesc: string;
    placeholder: string;
    sendBtn: string;
    adminBadge: string;
    youBadge: string;
    hint: string;
    retryBtn: string;
    refreshLabel: string;
    scheduleNotice: string;
  }
> = {
  pt: {
    title: 'Suporte Direto & Moderação',
    subtitle: 'Fale com um Administrador ou Moderador do sistema',
    liveLabel: 'Em direto',
    reconnectingLabel: 'A ligar...',
    statusOpen: 'Atendimento Aberto',
    statusResolved: 'Resolvido',
    emptyTitle: 'Como podemos ajudar hoje?',
    emptyDesc:
      'Envie a sua dúvida sobre planos, pagamentos, templates ou conta. A nossa equipa responde diretamente neste chat.',
    placeholder: 'Escreva a sua mensagem para o Admin ou Moderador...',
    sendBtn: 'Enviar',
    adminBadge: 'Admin / Moderador',
    youBadge: 'Você',
    hint: 'Enter envia · Shift+Enter quebra linha',
    retryBtn: 'Tentar novamente',
    refreshLabel: 'Atualizar mensagens',
    scheduleNotice: 'Atendimento de segunda a sexta. Mensagens enviadas no fim de semana serão respondidas na segunda-feira.'
  },
  en: {
    title: 'Direct Support & Moderation',
    subtitle: 'Chat with a System Administrator or Moderator',
    liveLabel: 'Live',
    reconnectingLabel: 'Connecting...',
    statusOpen: 'Open',
    statusResolved: 'Resolved',
    emptyTitle: 'How can we help today?',
    emptyDesc:
      'Send your question about plans, billing, templates or your account. Our team replies right here.',
    placeholder: 'Write your message to Admin or Moderator...',
    sendBtn: 'Send',
    adminBadge: 'Admin / Moderator',
    youBadge: 'You',
    hint: 'Enter to send · Shift+Enter for new line',
    retryBtn: 'Retry',
    refreshLabel: 'Refresh messages',
    scheduleNotice: 'Support is available Monday to Friday only. Weekend messages are answered on Monday.'
  },
  es: {
    title: 'Soporte Directo y Moderación',
    subtitle: 'Habla con un Administrador o Moderador del sistema',
    liveLabel: 'En vivo',
    reconnectingLabel: 'Conectando...',
    statusOpen: 'Abierto',
    statusResolved: 'Resuelto',
    emptyTitle: '¿Cómo podemos ayudarte hoy?',
    emptyDesc:
      'Envía tu consulta sobre planes, pagos, plantillas o cuenta. Nuestro equipo responde directamente aquí.',
    placeholder: 'Escribe tu mensaje para el Admin o Moderador...',
    sendBtn: 'Enviar',
    adminBadge: 'Admin / Moderador',
    youBadge: 'Tú',
    hint: 'Enter envía · Shift+Enter nueva línea',
    retryBtn: 'Reintentar',
    refreshLabel: 'Actualizar mensajes',
    scheduleNotice: 'Atención solo de lunes a viernes. Los mensajes del fin de semana se responden el lunes.'
  },
  fr: {
    title: 'Support Direct & Modération',
    subtitle: 'Discutez avec un Administrateur ou Modérateur',
    liveLabel: 'En direct',
    reconnectingLabel: 'Connexion...',
    statusOpen: 'Ouvert',
    statusResolved: 'Résolu',
    emptyTitle: 'Comment pouvons-nous vous aider ?',
    emptyDesc:
      'Posez votre question sur les forfaits, paiements, modèles ou votre compte. Notre équipe répond ici.',
    placeholder: 'Écrivez votre message à l’Admin ou Modérateur...',
    sendBtn: 'Envoyer',
    adminBadge: 'Admin / Modérateur',
    youBadge: 'Vous',
    hint: 'Entrée envoie · Maj+Entrée nouvelle ligne',
    retryBtn: 'Réessayer',
    refreshLabel: 'Actualiser les messages',
    scheduleNotice: 'Support disponible uniquement du lundi au vendredi. Les messages du week-end sont traités le lundi.'
  },
  de: {
    title: 'Direktsupport & Moderation',
    subtitle: 'Chatten Sie mit einem Systemadministrator oder Moderator',
    liveLabel: 'Live',
    reconnectingLabel: 'Verbinde...',
    statusOpen: 'Offen',
    statusResolved: 'Gelöst',
    emptyTitle: 'Wie können wir helfen?',
    emptyDesc:
      'Senden Sie Ihre Frage zu Tarifen, Zahlungen, Vorlagen oder Ihrem Konto direkt an unser Team.',
    placeholder: 'Nachricht an Admin oder Moderator schreiben...',
    sendBtn: 'Senden',
    adminBadge: 'Admin / Moderator',
    youBadge: 'Sie',
    hint: 'Enter sendet · Shift+Enter neue Zeile',
    retryBtn: 'Erneut versuchen',
    refreshLabel: 'Nachrichten aktualisieren',
    scheduleNotice: 'Support nur von Montag bis Freitag. Nachrichten vom Wochenende werden am Montag beantwortet.'
  },
  it: {
    title: 'Supporto Diretto & Moderazione',
    subtitle: 'Chatta con un Amministratore o Moderatore del sistema',
    liveLabel: 'In diretta',
    reconnectingLabel: 'Connessione...',
    statusOpen: 'Aperto',
    statusResolved: 'Risolto',
    emptyTitle: 'Come possiamo aiutarti oggi?',
    emptyDesc:
      'Invia la tua domanda su piani, pagamenti, modelli o account. Il nostro team risponde qui.',
    placeholder: 'Scrivi il tuo messaggio per Admin o Moderatore...',
    sendBtn: 'Invia',
    adminBadge: 'Admin / Moderatore',
    youBadge: 'Tu',
    hint: 'Invio per spedire · Shift+Invio a capo',
    retryBtn: 'Riprova',
    refreshLabel: 'Aggiorna messaggi',
    scheduleNotice: 'Supporto attivo solo dal lunedì al venerdì. I messaggi del weekend ricevono risposta lunedì.'
  }
};

function mergeMessages(
  base: SupportChatMessage[] = [],
  incoming: SupportChatMessage[] = []
): SupportChatMessage[] {
  return mergeSupportMessagesList(base, incoming);
}

export const SupportChatModal: React.FC<SupportChatModalProps> = ({
  isOpen,
  onClose,
  onUnreadCountChange,
  prefillDraft,
  onConsumedPrefill
}) => {
  const { user, firebaseUser, isAuthenticated, authLoading } = useAuth();
  const { siteLanguage } = useLanguage();
  const copy = CHAT_COPY[siteLanguage] || CHAT_COPY.en;

  const [thread, setThread] = useState<SupportChatThread | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [draft, setDraft] = useState<string>('');
  const [pendingAttachment, setPendingAttachment] = useState<SupportChatAttachmentPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<SupportWsStatus>('connecting');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isOpenRef = useRef<boolean>(isOpen);
  isOpenRef.current = isOpen;

  useEffect(() => {
    if (isOpen && prefillDraft && prefillDraft.trim()) {
      setDraft(prefillDraft.trim());
      onConsumedPrefill?.();
    }
  }, [isOpen, prefillDraft, onConsumedPrefill]);

  const refreshThread = async (showSpinner = true) => {
    if (authLoading || !isAuthenticated || !user?.id) return;
    if (showSpinner) setIsRefreshing(true);
    let diagnosticErr: string | null = null;
    try {
      const th = await fetchMySupportThread({
        silentOnUnauth: !isOpenRef.current,
        onError: (msg) => {
          diagnosticErr = msg;
        }
      });
      if (!th || typeof th !== 'object') return;
      const safeMsgs = Array.isArray(th.messages) ? th.messages : [];
      setMessages((prev) => mergeMessages(prev, safeMsgs));
      if (isOpenRef.current) {
        setErrorMsg(diagnosticErr);
        setThread({ ...th, unreadByUser: 0 });
        onUnreadCountChange?.(0);
        if ((th.unreadByUser || 0) > 0) {
          void markMySupportThreadRead();
        }
      } else {
        setThread(th);
        onUnreadCountChange?.(th.unreadByUser || 0);
      }
    } catch (err: any) {
      if (err?.status === 401 && !isOpenRef.current) return;
      const msg = err?.message || diagnosticErr || 'Não foi possível carregar o chat.';
      console.error('[SupportChatModal] refreshThread failed:', err);
      if (isOpenRef.current) {
        setErrorMsg(msg);
      }
    } finally {
      if (showSpinner) setIsRefreshing(false);
    }
  };

  // Load initial thread + unread count whenever authenticated user changes or modal opens
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !user?.id) {
      setThread(null);
      setMessages([]);
      setErrorMsg(null);
      onUnreadCountChange?.(0);
      return;
    }

    let cancelled = false;
    let diagnosticErr: string | null = null;
    if (isOpen) {
      setIsLoading(true);
      setErrorMsg(null);
    }

    fetchMySupportThread({
      silentOnUnauth: !isOpen,
      onError: (msg) => {
        diagnosticErr = msg;
        if (!cancelled && isOpenRef.current) {
          setErrorMsg(msg);
        }
      }
    })
      .then((th) => {
        if (cancelled || !th || typeof th !== 'object') return;
        const safeMsgs = Array.isArray(th.messages) ? th.messages : [];
        setErrorMsg(diagnosticErr);
        setMessages((prev) => mergeMessages(prev, safeMsgs));
        if (isOpenRef.current) {
          setThread({ ...th, unreadByUser: 0 });
          onUnreadCountChange?.(0);
          if ((th.unreadByUser || 0) > 0) {
            void markMySupportThreadRead();
          }
        } else {
          setThread(th);
          onUnreadCountChange?.(th.unreadByUser || 0);
        }
      })
      .catch((err: any) => {
        if (err?.status === 401 && !isOpenRef.current) return;
        console.error('[SupportChatModal] Initial load failed:', err);
        if (!cancelled && isOpenRef.current) {
          setErrorMsg(err?.message || diagnosticErr || 'Não foi possível carregar o chat.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, user?.id, firebaseUser?.uid, isOpen, onUnreadCountChange]);

  // Real-time WebSocket + Firestore subscriptions for authenticated user (stays active for unread badge even when modal is closed)
  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return;

    const unsubWs = subscribeSupportChatWebSocket(
      (evt) => {
        if (evt?.type === 'support_chat_update' && evt.thread) {
          const updatedThread = evt.thread;
          setErrorMsg(null);
          if (Array.isArray(updatedThread.messages)) {
            setMessages((prev) => mergeMessages(prev, updatedThread.messages || []));
          } else if (evt.message) {
            setMessages((prev) => mergeMessages(prev, [evt.message!]));
          }

          if (isOpenRef.current) {
            setThread({ ...updatedThread, unreadByUser: 0 });
            onUnreadCountChange?.(0);
            if ((updatedThread.unreadByUser || 0) > 0) {
              void markMySupportThreadRead();
            }
          } else {
            setThread(updatedThread);
            onUnreadCountChange?.(updatedThread.unreadByUser || 0);
          }
        }
      },
      setWsStatus,
      (wsErr) => {
        console.warn('[SupportChatModal] WebSocket diagnostic:', wsErr);
      }
    );

    const unsubFsMsgs = subscribeMyFirestoreSupportMessages(
      (fsMsgs) => {
        if (Array.isArray(fsMsgs)) {
          setErrorMsg(null);
          setMessages((prev) => mergeMessages(prev, fsMsgs));
        }
      },
      (fsErr) => {
        console.error('[SupportChatModal] Firestore messages listener error:', fsErr);
        if (isOpenRef.current) setErrorMsg(fsErr);
      }
    );

    const unsubFsThread = subscribeMyFirestoreSupportThread(
      (fsThread) => {
        if (!fsThread || typeof fsThread !== 'object') return;
        setErrorMsg(null);
        setThread((prev) => ({
          ...(prev || {}),
          ...fsThread,
          messages: prev?.messages
        }));
        if (isOpenRef.current) {
          onUnreadCountChange?.(0);
          if ((fsThread.unreadByUser || 0) > 0) {
            void markMySupportThreadRead();
          }
        } else {
          onUnreadCountChange?.(Number(fsThread.unreadByUser) || 0);
        }
      },
      (fsErr) => {
        console.error('[SupportChatModal] Firestore thread listener error:', fsErr);
        if (isOpenRef.current) setErrorMsg(fsErr);
      }
    );

    return () => {
      unsubWs();
      unsubFsMsgs();
      unsubFsThread();
    };
  }, [authLoading, isAuthenticated, user?.id, firebaseUser?.uid, onUnreadCountChange]);

  // Fallback HTTP + Firestore polling whenever WebSocket is NOT connected (connecting, reconnecting, or disconnected)
  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id || wsStatus === 'connected') return;
    const pollMs = isOpen ? 5000 : 15000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      let pollErr: string | null = null;
      fetchMySupportThread({
        silentOnUnauth: !isOpenRef.current,
        onError: (msg) => {
          pollErr = msg;
        }
      })
        .then((th) => {
          if (!th || typeof th !== 'object') return;
          const safeMsgs = Array.isArray(th.messages) ? th.messages : [];
          setMessages((prev) => mergeMessages(prev, safeMsgs));
          if (isOpenRef.current) {
            setErrorMsg(pollErr);
            setThread({ ...th, unreadByUser: 0 });
            onUnreadCountChange?.(0);
            if ((th.unreadByUser || 0) > 0) {
              void markMySupportThreadRead();
            }
          } else {
            setThread(th);
            onUnreadCountChange?.(th.unreadByUser || 0);
          }
        })
        .catch((err: any) => {
          if (err?.status === 401 && !isOpenRef.current) return;
          console.error('[SupportChatModal] Fallback polling failed:', err);
          if (isOpenRef.current) {
            setErrorMsg(err?.message || pollErr || 'Falha ao sincronizar mensagens.');
          }
        });
    }, pollMs);
    return () => clearInterval(timer);
  }, [authLoading, isOpen, isAuthenticated, user?.id, firebaseUser?.uid, wsStatus, onUnreadCountChange]);

  // Auto-scroll to bottom when messages change while open
  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages.length]);

  if (!isOpen || !isAuthenticated || !user) return null;

  const handleSelectAttachment = async (file: File) => {
    setErrorMsg(null);
    try {
      const prepared = await prepareSupportAttachmentFile(file);
      setPendingAttachment(prepared);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Formato inválido. Apenas PDF ou foto com menos de 2 MB.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void handleSelectAttachment(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          void handleSelectAttachment(
            new File([blob], `comprovativo-${Date.now()}.png`, { type: blob.type || 'image/png' })
          );
          break;
        }
      }
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if ((!text && !pendingAttachment) || isSending) return;
    setErrorMsg(null);
    setIsSending(true);
    try {
      const res = await sendUserSupportMessage(
        text,
        {
          id: user.id,
          name: user.name,
          email: user.email,
          plan: user.plan,
          avatarUrl: user.avatarUrl
        },
        pendingAttachment
      );
      setDraft('');
      setPendingAttachment(null);
      if (res?.thread) {
        setThread(res.thread);
      }
      const incomingMsgs = Array.isArray(res?.thread?.messages)
        ? res.thread.messages
        : res?.message
        ? [res.message]
        : [];
      setMessages((prev) => mergeMessages(prev, incomingMsgs));
      onUnreadCountChange?.(0);
      if (res?.cloudWarning) {
        setErrorMsg(`Mensagem enviada ao servidor, mas falhou na nuvem: ${res.cloudWarning}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao enviar mensagem.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-70 flex items-end sm:items-center justify-end sm:p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
        className="w-full sm:w-[420px] h-[88dvh] sm:h-[600px] max-h-[92dvh] bg-white dark:bg-slate-900 sm:rounded-2xl rounded-t-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold truncate">{copy.title}</h2>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                    wsStatus === 'connected' || wsStatus === 'disconnected' || Boolean(firebaseUser)
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                  }`}
                >
                  {wsStatus === 'connected' || wsStatus === 'disconnected' || Boolean(firebaseUser) ? (
                    <Wifi className="w-2.5 h-2.5" />
                  ) : (
                    <WifiOff className="w-2.5 h-2.5" />
                  )}
                  {wsStatus === 'connected' || Boolean(firebaseUser)
                    ? copy.liveLabel
                    : wsStatus === 'disconnected'
                    ? 'HTTPS'
                    : copy.reconnectingLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">{copy.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void refreshThread(true)}
              disabled={isRefreshing}
              aria-label={copy.refreshLabel}
              title={copy.refreshLabel}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Support hours notice (Monday–Friday only) */}
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/70 dark:border-amber-900/60 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 shrink-0">
          <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="leading-snug space-y-0.5">
            <p>{copy.scheduleNotice}</p>
            <a
              href={SUPPORT_MAILTO}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:text-amber-950 dark:hover:text-amber-100"
            >
              <Mail className="w-3 h-3 shrink-0" />
              <span>{SUPPORT_EMAIL}</span>
            </a>
          </div>
        </div>

        {/* Thread status strip */}
        {thread && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] shrink-0">
            <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
              {user.email}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                thread.status === 'resolved'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {thread.status === 'resolved' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {thread.status === 'resolved' ? copy.statusResolved : copy.statusOpen}
            </span>
          </div>
        )}

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/60">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-5 h-5 animate-spin text-slate-700 dark:text-slate-300" />
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{copy.emptyTitle}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs">
                {copy.emptyDesc}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAdminMsg = msg.senderRole === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAdminMsg ? 'items-start' : 'items-end'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {isAdminMsg && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                        <ShieldCheck className="w-3 h-3" />
                        {msg.senderName || copy.adminBadge}
                      </span>
                    )}
                    {!isAdminMsg && (
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {copy.youBadge}
                      </span>
                    )}
                    <span className="text-[10px] font-mono tabular-nums text-slate-400">
                      {new Date(msg.createdAt).toLocaleTimeString(siteLanguage, {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap wrap-break-word shadow-2xs ${
                      isAdminMsg
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-xs'
                        : 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 rounded-tr-xs font-medium'
                    }`}
                  >
                    {msg.text}
                    {msg.attachmentUrl && (
                      <SupportAttachmentCard
                        attachmentUrl={msg.attachmentUrl}
                        attachmentName={msg.attachmentName}
                        attachmentMimeType={msg.attachmentMimeType}
                        attachmentSize={msg.attachmentSize}
                        darkBubble={!isAdminMsg}
                        threadId={firebaseUser?.uid || thread?.firebaseUid || msg.threadId || thread?.id}
                        altThreadId={
                          msg.threadId && msg.threadId !== (firebaseUser?.uid || thread?.firebaseUid)
                            ? msg.threadId
                            : undefined
                        }
                        messageId={msg.id}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error strip */}
        {errorMsg && (
          <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => void refreshThread(true)}
              className="text-[10px] font-bold underline shrink-0 hover:text-rose-900 dark:hover:text-rose-100"
            >
              {copy.retryBtn}
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          onPaste={handlePaste}
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-2"
        >
          {pendingAttachment && (
            <div className="px-2.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                {pendingAttachment.mimeType === 'application/pdf' ? (
                  <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-teal-600 shrink-0" />
                )}
                <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                  {pendingAttachment.name}
                </span>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                  ({Math.max(1, Math.round(pendingAttachment.size / 1024))} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white/60 shrink-0"
                aria-label="Remover anexo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSending}
              title="Anexar comprovativo (PDF ou foto com menos de 2 MB)"
              aria-label="Anexar comprovativo (PDF ou foto com menos de 2 MB)"
              className="min-w-[42px] h-[44px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <textarea
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={copy.placeholder}
              className="flex-1 resize-none px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={(!draft.trim() && !pendingAttachment) || isSending}
              className="min-w-[44px] h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors shrink-0"
              title={copy.sendBtn}
              aria-label={copy.sendBtn}
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[10px] text-slate-400 px-0.5">
            {copy.hint} · Comprovativos: apenas PDF ou foto com menos de 2 MB
          </p>
        </form>
      </div>
    </div>
  );
};
