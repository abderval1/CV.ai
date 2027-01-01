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
  getStoredVisitorChatToken,
  getStoredVisitorProfile,
  markMySupportThreadRead,
  mergeSupportMessagesList,
  prepareSupportAttachmentFile,
  sendUserSupportMessage,
  setStoredVisitorProfile,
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
    visitorSubtitle: string;
    liveLabel: string;
    readyLabel: string;
    reconnectingLabel: string;
    statusOpen: string;
    statusResolved: string;
    emptyTitle: string;
    emptyDesc: string;
    visitorEmptyDesc: string;
    placeholder: string;
    visitorNamePlaceholder: string;
    visitorEmailPlaceholder: string;
    sendBtn: string;
    adminBadge: string;
    youBadge: string;
    visitorBadge: string;
    hint: string;
    attachmentHint: string;
    retryBtn: string;
    refreshLabel: string;
    scheduleNotice: string;
  }
> = {
  pt: {
    title: 'Suporte Direto & Moderação',
    subtitle: 'Fale com um Administrador ou Moderador do sistema',
    visitorSubtitle: 'Tire dúvidas agora · Enviado aos Admins & support@resumespec.com',
    liveLabel: 'Em direto',
    readyLabel: 'Online',
    reconnectingLabel: 'A ligar...',
    statusOpen: 'Atendimento Aberto',
    statusResolved: 'Resolvido',
    emptyTitle: 'Como podemos ajudar hoje?',
    emptyDesc:
      'Envie a sua dúvida sobre planos, pagamentos, templates ou conta. A nossa equipa responde diretamente neste chat.',
    visitorEmptyDesc:
      'Envie a sua dúvida mesmo sem conta. A mensagem chega diretamente aos Administradores e ao e-mail support@resumespec.com.',
    placeholder: 'Escreva a sua mensagem para o Admin ou Moderador...',
    visitorNamePlaceholder: 'Seu nome (opcional)',
    visitorEmailPlaceholder: 'Seu e-mail para resposta (opcional)',
    sendBtn: 'Enviar',
    adminBadge: 'Admin / Moderador',
    youBadge: 'Você',
    visitorBadge: 'Visitante',
    hint: 'Enter envia · Shift+Enter quebra linha',
    attachmentHint: 'Comprovativos: apenas PDF ou foto com menos de 2 MB',
    retryBtn: 'Tentar novamente',
    refreshLabel: 'Atualizar mensagens',
    scheduleNotice: 'Atendimento de segunda a sexta. Mensagens enviadas no fim de semana serão respondidas na segunda-feira.'
  },
  en: {
    title: 'Direct Support & Moderation',
    subtitle: 'Chat with a System Administrator or Moderator',
    visitorSubtitle: 'Ask a question · Alerts Admins & support@resumespec.com',
    liveLabel: 'Live',
    readyLabel: 'Online',
    reconnectingLabel: 'Connecting...',
    statusOpen: 'Open',
    statusResolved: 'Resolved',
    emptyTitle: 'How can we help today?',
    emptyDesc:
      'Send your question about plans, billing, templates or your account. Our team replies right here.',
    visitorEmptyDesc:
      'Send your question without signing in. Your message goes directly to Admins and support@resumespec.com.',
    placeholder: 'Write your message to Admin or Moderator...',
    visitorNamePlaceholder: 'Your name (optional)',
    visitorEmailPlaceholder: 'Your email for replies (optional)',
    sendBtn: 'Send',
    adminBadge: 'Admin / Moderator',
    youBadge: 'You',
    visitorBadge: 'Visitor',
    hint: 'Enter to send · Shift+Enter for new line',
    attachmentHint: 'Receipts: PDF or image under 2 MB only',
    retryBtn: 'Retry',
    refreshLabel: 'Refresh messages',
    scheduleNotice: 'Support is available Monday to Friday only. Weekend messages are answered on Monday.'
  },
  es: {
    title: 'Soporte Directo y Moderación',
    subtitle: 'Habla con un Administrador o Moderador del sistema',
    visitorSubtitle: 'Resuelve dudas ahora · Llega a Admins y support@resumespec.com',
    liveLabel: 'En vivo',
    readyLabel: 'En línea',
    reconnectingLabel: 'Conectando...',
    statusOpen: 'Abierto',
    statusResolved: 'Resuelto',
    emptyTitle: '¿Cómo podemos ayudarte hoy?',
    emptyDesc:
      'Envía tu consulta sobre planes, pagos, plantillas o cuenta. Nuestro equipo responde directamente aquí.',
    visitorEmptyDesc:
      'Envía tu duda sin iniciar sesión. Llega directamente a los Administradores y a support@resumespec.com.',
    placeholder: 'Escribe tu mensaje para el Admin o Moderador...',
    visitorNamePlaceholder: 'Tu nombre (opcional)',
    visitorEmailPlaceholder: 'Tu correo para responderte (opcional)',
    sendBtn: 'Enviar',
    adminBadge: 'Admin / Moderador',
    youBadge: 'Tú',
    visitorBadge: 'Visitante',
    hint: 'Enter envía · Shift+Enter nueva línea',
    attachmentHint: 'Comprobantes: solo PDF o foto menor de 2 MB',
    retryBtn: 'Reintentar',
    refreshLabel: 'Actualizar mensajes',
    scheduleNotice: 'Atención solo de lunes a viernes. Los mensajes del fin de semana se responden el lunes.'
  },
  fr: {
    title: 'Support Direct & Modération',
    subtitle: 'Discutez avec un Administrateur ou Modérateur',
    visitorSubtitle: 'Posez vos questions · Envoyé aux Admins & support@resumespec.com',
    liveLabel: 'En direct',
    readyLabel: 'En ligne',
    reconnectingLabel: 'Connexion...',
    statusOpen: 'Ouvert',
    statusResolved: 'Résolu',
    emptyTitle: 'Comment pouvons-nous vous aider ?',
    emptyDesc:
      'Posez votre question sur les forfaits, paiements, modèles ou votre compte. Notre équipe répond ici.',
    visitorEmptyDesc:
      'Posez votre question sans compte. Votre message est transmis aux Administrateurs et à support@resumespec.com.',
    placeholder: 'Écrivez votre message à l’Admin ou Modérateur...',
    visitorNamePlaceholder: 'Votre nom (optionnel)',
    visitorEmailPlaceholder: 'Votre e-mail pour la réponse (optionnel)',
    sendBtn: 'Envoyer',
    adminBadge: 'Admin / Modérateur',
    youBadge: 'Vous',
    visitorBadge: 'Visiteur',
    hint: 'Entrée envoie · Maj+Entrée nouvelle ligne',
    attachmentHint: 'Justificatifs : PDF ou image de moins de 2 Mo',
    retryBtn: 'Réessayer',
    refreshLabel: 'Actualiser les messages',
    scheduleNotice: 'Support disponible uniquement du lundi au vendredi. Les messages du week-end sont traités le lundi.'
  },
  de: {
    title: 'Direktsupport & Moderation',
    subtitle: 'Chatten Sie mit einem Systemadministrator oder Moderator',
    visitorSubtitle: 'Frage stellen · Geht direkt an Admins & support@resumespec.com',
    liveLabel: 'Live',
    readyLabel: 'Online',
    reconnectingLabel: 'Verbinde...',
    statusOpen: 'Offen',
    statusResolved: 'Gelöst',
    emptyTitle: 'Wie können wir helfen?',
    emptyDesc:
      'Senden Sie Ihre Frage zu Tarifen, Zahlungen, Vorlagen oder Ihrem Konto direkt an unser Team.',
    visitorEmptyDesc:
      'Stellen Sie Ihre Frage auch ohne Konto. Sie erreicht direkt unsere Admins und support@resumespec.com.',
    placeholder: 'Nachricht an Admin oder Moderator schreiben...',
    visitorNamePlaceholder: 'Ihr Name (optional)',
    visitorEmailPlaceholder: 'Ihre E-Mail für Rückantwort (optional)',
    sendBtn: 'Senden',
    adminBadge: 'Admin / Moderator',
    youBadge: 'Sie',
    visitorBadge: 'Besucher',
    hint: 'Enter sendet · Shift+Enter neue Zeile',
    attachmentHint: 'Belege: nur PDF oder Bild unter 2 MB',
    retryBtn: 'Erneut versuchen',
    refreshLabel: 'Nachrichten aktualisieren',
    scheduleNotice: 'Support nur von Montag bis Freitag. Nachrichten vom Wochenende werden am Montag beantwortet.'
  },
  it: {
    title: 'Supporto Diretto & Moderazione',
    subtitle: 'Chatta con un Amministratore o Moderatore del sistema',
    visitorSubtitle: 'Chiedi ora · Inviato agli Admin e support@resumespec.com',
    liveLabel: 'In diretta',
    readyLabel: 'Online',
    reconnectingLabel: 'Connessione...',
    statusOpen: 'Aperto',
    statusResolved: 'Risolto',
    emptyTitle: 'Come possiamo aiutarti oggi?',
    emptyDesc:
      'Invia la tua domanda su piani, pagamenti, modelli o account. Il nostro team risponde qui.',
    visitorEmptyDesc:
      'Invia la tua domanda anche senza account. Arriva direttamente agli Admin e a support@resumespec.com.',
    placeholder: 'Scrivi il tuo messaggio per Admin o Moderatore...',
    visitorNamePlaceholder: 'Il tuo nome (opzionale)',
    visitorEmailPlaceholder: 'La tua email per la risposta (opzionale)',
    sendBtn: 'Invia',
    adminBadge: 'Admin / Moderatore',
    youBadge: 'Tu',
    visitorBadge: 'Visitatore',
    hint: 'Invio per spedire · Shift+Invio a capo',
    attachmentHint: 'Ricevute: solo PDF o immagine sotto 2 MB',
    retryBtn: 'Riprova',
    refreshLabel: 'Aggiorna messaggi',
    scheduleNotice: 'Supporto attivo solo dal lunedì al venerdì. I messaggi del weekend ricevono risposta lunedì.'
  },
  zh: {
    title: '在线客服与人工支持',
    subtitle: '与系统管理员或客服团队直接沟通',
    visitorSubtitle: '访客可直接咨询 · 实时通知管理员与 support@resumespec.com',
    liveLabel: '实时在线',
    readyLabel: '在线',
    reconnectingLabel: '连接中...',
    statusOpen: '处理中',
    statusResolved: '已解决',
    emptyTitle: '今天有什么可以帮您？',
    emptyDesc: '如有套餐、付款、模板或账户问题，请在此直接留言，我们的团队将第一时间回复。',
    visitorEmptyDesc: '无需登录即可提问。您的消息将直接发送给管理员团队及 support@resumespec.com。',
    placeholder: '请输入您想咨询管理员或客服的问题...',
    visitorNamePlaceholder: '您的称呼（选填）',
    visitorEmailPlaceholder: '用于接收回复的邮箱（选填）',
    sendBtn: '发送',
    adminBadge: '管理员 / 客服',
    youBadge: '您',
    visitorBadge: '访客',
    hint: 'Enter 发送 · Shift+Enter 换行',
    attachmentHint: '凭证附件：仅支持 2 MB 以内的 PDF 或图片',
    retryBtn: '重试',
    refreshLabel: '刷新消息',
    scheduleNotice: '人工客服时间为周一至周五。周末留言将在周一统一优先处理。'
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
  const [visitorToken, setVisitorToken] = useState<string | null>(() => getStoredVisitorChatToken());
  const [visitorName, setVisitorName] = useState<string>(() => getStoredVisitorProfile().name);
  const [visitorEmail, setVisitorEmail] = useState<string>(() => getStoredVisitorProfile().email);

  const canSyncThread = !authLoading && ((isAuthenticated && Boolean(user?.id)) || Boolean(visitorToken));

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
    if (!canSyncThread) return;
    if (showSpinner) setIsRefreshing(true);
    let diagnosticErr: string | null = null;
    try {
      const th = await fetchMySupportThread({
        silentOnUnauth: !isOpenRef.current,
        onError: (msg) => {
          diagnosticErr = msg;
        }
      });
      if (!th || typeof th !== 'object') {
        if (isOpenRef.current) setErrorMsg(null);
        return;
      }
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

  // Load initial thread + unread count whenever authenticated user or visitor session changes
  useEffect(() => {
    if (authLoading) return;
    if (!canSyncThread) {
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
  }, [authLoading, canSyncThread, isAuthenticated, user?.id, firebaseUser?.uid, visitorToken, isOpen, onUnreadCountChange]);

  // Real-time WebSocket + optional Firestore subscriptions for user or visitor
  useEffect(() => {
    if (!canSyncThread) return;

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

    const unsubFsMsgs =
      isAuthenticated && firebaseUser
        ? subscribeMyFirestoreSupportMessages(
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
          )
        : () => {};

    const unsubFsThread =
      isAuthenticated && firebaseUser
        ? subscribeMyFirestoreSupportThread(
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
          )
        : () => {};

    return () => {
      unsubWs();
      unsubFsMsgs();
      unsubFsThread();
    };
  }, [canSyncThread, isAuthenticated, user?.id, firebaseUser, visitorToken, onUnreadCountChange]);

  // Fallback HTTP + Firestore polling whenever WebSocket is NOT connected (connecting, reconnecting, or disconnected)
  useEffect(() => {
    if (!canSyncThread || wsStatus === 'connected') return;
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
  }, [canSyncThread, isOpen, visitorToken, wsStatus, onUnreadCountChange]);

  // Auto-scroll to bottom when messages change while open
  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages.length]);

  if (!isOpen) return null;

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
    if (!isAuthenticated) return;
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
    const activeAttachment = isAuthenticated ? pendingAttachment : null;
    if ((!text && !activeAttachment) || isSending) return;
    setErrorMsg(null);
    setIsSending(true);
    try {
      if (!isAuthenticated) {
        setStoredVisitorProfile({ name: visitorName, email: visitorEmail });
      }
      const pageUrl =
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}`.slice(0, 260) : '';
      const res = await sendUserSupportMessage(
        text,
        isAuthenticated && user
          ? {
              id: user.id,
              name: user.name,
              email: user.email,
              plan: user.plan,
              avatarUrl: user.avatarUrl,
              pageUrl
            }
          : {
              name: visitorName.trim() || copy.visitorBadge,
              email: visitorEmail.trim(),
              pageUrl
            },
        activeAttachment
      );
      setVisitorToken(getStoredVisitorChatToken());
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
                    !canSyncThread || wsStatus === 'connected' || wsStatus === 'disconnected' || Boolean(firebaseUser)
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                  }`}
                >
                  {!canSyncThread || wsStatus === 'connected' || wsStatus === 'disconnected' || Boolean(firebaseUser) ? (
                    <Wifi className="w-2.5 h-2.5" />
                  ) : (
                    <WifiOff className="w-2.5 h-2.5" />
                  )}
                  {!canSyncThread
                    ? copy.readyLabel
                    : wsStatus === 'connected' || Boolean(firebaseUser)
                    ? copy.liveLabel
                    : wsStatus === 'disconnected'
                    ? 'HTTPS'
                    : copy.reconnectingLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {isAuthenticated ? copy.subtitle : copy.visitorSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canSyncThread && (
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
            )}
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
              {user?.email || thread.userEmail || visitorEmail || copy.visitorBadge}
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
                {isAuthenticated ? copy.emptyDesc : copy.visitorEmptyDesc}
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
          {!isAuthenticated && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <input
                type="text"
                maxLength={120}
                value={visitorName}
                onChange={(e) => {
                  const val = e.target.value;
                  setVisitorName(val);
                  setStoredVisitorProfile({ name: val });
                }}
                placeholder={copy.visitorNamePlaceholder}
                className="w-full px-2.5 py-1.5 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-amber-400"
              />
              <input
                type="email"
                maxLength={180}
                value={visitorEmail}
                onChange={(e) => {
                  const val = e.target.value;
                  setVisitorEmail(val);
                  setStoredVisitorProfile({ email: val });
                }}
                placeholder={copy.visitorEmailPlaceholder}
                className="w-full px-2.5 py-1.5 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-amber-400"
              />
            </div>
          )}

          {isAuthenticated && pendingAttachment && (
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

          {isAuthenticated && (
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          )}

          <div className="flex items-end gap-2">
            {isAuthenticated && (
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
            )}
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
              disabled={(!draft.trim() && !(isAuthenticated && pendingAttachment)) || isSending}
              className="min-w-[44px] h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors shrink-0"
              title={copy.sendBtn}
              aria-label={copy.sendBtn}
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[10px] text-slate-400 px-0.5">
            {isAuthenticated ? `${copy.hint} · ${copy.attachmentHint}` : copy.hint}
          </p>
        </form>
      </div>
    </div>
  );
};
