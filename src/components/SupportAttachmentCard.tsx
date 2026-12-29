import React, { useEffect, useState } from 'react';
import { Download, Eye, EyeOff, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import {
  downloadSupportAttachment,
  fetchSupportAttachmentBlobUrl
} from '../services/supportChatService';

interface SupportAttachmentCardProps {
  attachmentUrl: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  darkBubble?: boolean;
  threadId?: string;
  altThreadId?: string;
  messageId?: string;
}

function formatBytesLabel(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SupportAttachmentCard: React.FC<SupportAttachmentCardProps> = ({
  attachmentUrl,
  attachmentName,
  attachmentMimeType,
  attachmentSize,
  darkBubble = false,
  threadId,
  altThreadId,
  messageId
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>(attachmentMimeType || '');
  const [showPdfPreview, setShowPdfPreview] = useState<boolean>(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPdf =
    (resolvedMime || attachmentMimeType || '').toLowerCase() === 'application/pdf' ||
    String(attachmentName || '').toLowerCase().endsWith('.pdf');
  const isImage =
    (resolvedMime || attachmentMimeType || '').toLowerCase().startsWith('image/') ||
    /\.(png|jpe?g|webp)$/i.test(String(attachmentName || ''));

  useEffect(() => {
    let cancelled = false;
    let activeBlob: string | null = null;

    if (!attachmentUrl || (!isImage && !(isPdf && showPdfPreview))) {
      return;
    }

    setIsLoadingPreview(true);
    setErrorMsg(null);
    fetchSupportAttachmentBlobUrl(attachmentUrl, { threadId, altThreadId, messageId })
      .then(({ blobUrl, mimeType }) => {
        if (cancelled) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        activeBlob = blobUrl;
        setResolvedMime(mimeType);
        setPreviewUrl(blobUrl);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Erro ao carregar pré-visualização.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPreview(false);
      });

    return () => {
      cancelled = true;
      if (activeBlob) {
        URL.revokeObjectURL(activeBlob);
      }
    };
  }, [attachmentUrl, isImage, isPdf, showPdfPreview, threadId, altThreadId, messageId]);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setErrorMsg(null);
    try {
      if (previewUrl) {
        const mime = (resolvedMime || attachmentMimeType || '').toLowerCase();
        const ext =
          mime === 'application/pdf'
            ? 'pdf'
            : mime === 'image/png'
            ? 'png'
            : mime === 'image/webp'
            ? 'webp'
            : mime.includes('jpeg') || mime.includes('jpg')
            ? 'jpg'
            : '';
        let resolvedName =
          (attachmentName || 'comprovativo').trim().replace(/[^\w.\-() ]+/g, '_') || 'comprovativo';
        if (ext && !resolvedName.toLowerCase().endsWith(`.${ext}`)) {
          resolvedName = `${resolvedName}.${ext}`;
        }
        const anchor = document.createElement('a');
        anchor.href = previewUrl;
        anchor.download = resolvedName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      } else {
        await downloadSupportAttachment(attachmentUrl, attachmentName || 'comprovativo', {
          threadId,
          altThreadId,
          messageId
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível baixar o comprovativo.');
    } finally {
      setIsDownloading(false);
    }
  };

  const sizeLabel = formatBytesLabel(attachmentSize);

  return (
    <div
      className={`mt-2 rounded-xl border p-2.5 space-y-2 text-[11px] ${
        darkBubble
          ? 'bg-white/10 border-white/20 text-white dark:bg-slate-950/15 dark:border-slate-950/20 dark:text-slate-950'
          : 'bg-slate-50 border-slate-200 text-slate-800'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              isPdf
                ? darkBubble
                  ? 'bg-rose-500/20 text-rose-200 dark:bg-rose-600/20 dark:text-rose-800'
                  : 'bg-rose-100 text-rose-700'
                : darkBubble
                ? 'bg-teal-500/20 text-teal-200 dark:bg-teal-700/20 dark:text-teal-900'
                : 'bg-teal-100 text-teal-700'
            }`}
          >
            {isPdf ? <FileText className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
          </div>
          <div className="min-w-0">
            <p className="font-bold truncate max-w-[190px]" title={attachmentName || 'comprovativo'}>
              {attachmentName || 'Comprovativo anexado'}
            </p>
            <p
              className={`text-[10px] font-mono ${
                darkBubble ? 'opacity-80' : 'text-slate-500'
              }`}
            >
              {isPdf ? 'PDF' : 'Foto'}
              {sizeLabel ? ` · ${sizeLabel}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isPdf && (
            <button
              type="button"
              onClick={() => setShowPdfPreview((prev) => !prev)}
              className={`px-2 py-1 rounded-lg font-bold text-[10.5px] inline-flex items-center gap-1 transition-colors ${
                darkBubble
                  ? 'bg-white/15 hover:bg-white/25 text-white dark:bg-slate-950/15 dark:text-slate-950'
                  : 'bg-white hover:bg-slate-100 border border-slate-200 text-slate-700'
              }`}
              title={showPdfPreview ? 'Ocultar PDF' : 'Visualizar PDF'}
            >
              {showPdfPreview ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{showPdfPreview ? 'Ocultar' : 'Ver'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className={`px-2.5 py-1 rounded-lg font-bold text-[10.5px] inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
              darkBubble
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 dark:bg-slate-900 dark:text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {isDownloading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Download className="w-3 h-3" />
            )}
            <span>Baixar</span>
          </button>
        </div>
      </div>

      {isLoadingPreview && (
        <div className="flex items-center gap-1.5 text-[10.5px] opacity-75">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>A carregar pré-visualização...</span>
        </div>
      )}

      {previewUrl && isImage && (
        <img
          src={previewUrl}
          alt={attachmentName || 'Comprovativo'}
          className="w-full max-h-48 object-contain rounded-lg border border-black/10 bg-white"
        />
      )}

      {previewUrl && isPdf && showPdfPreview && (
        <iframe
          src={previewUrl}
          title={attachmentName || 'Comprovativo PDF'}
          sandbox=""
          referrerPolicy="no-referrer"
          className="w-full h-56 rounded-lg border border-slate-200 bg-white"
        />
      )}

      {errorMsg && <p className="text-[10.5px] text-rose-500 font-semibold">{errorMsg}</p>}
    </div>
  );
};
