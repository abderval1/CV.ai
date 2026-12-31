import React, { useState, useEffect, useRef, useCallback } from 'react';
import { CVData } from '../types/cv';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage, LanguageCode } from '../context/LanguageContext';
import {
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  Mail,
  Loader2,
  Globe,
  ChevronDown,
  X
} from 'lucide-react';
import { COVER_CHROME_LABELS } from '../utils/cvDocumentLabels';
import { getStoredPlatformSettingsSync } from '../services/adminModulesService';

interface CoverLetterDocumentViewProps {
  cv: CVData;
  letterBody: string;
  onExportWord?: () => void;
  isExportingWord?: boolean;
  onOpenPricingModal?: (promptMessage?: string) => void;
  onOpenAuthModal?: (promptMessage?: string) => void;
  onSelectLanguage?: (lang: LanguageCode) => void;
  isTranslatingContent?: boolean;
  translatingTargetLang?: LanguageCode | null;
  contentLanguage?: LanguageCode;
}

export const CoverLetterDocumentView: React.FC<CoverLetterDocumentViewProps> = ({
  cv,
  letterBody,
  onExportWord,
  isExportingWord = false,
  onOpenPricingModal,
  onOpenAuthModal,
  onSelectLanguage,
  isTranslatingContent = false,
  translatingTargetLang = null,
  contentLanguage = 'pt'
}) => {
  const { isAuthenticated, hasActivePlan } = useAuth();
  const { showSuccess, showWarning } = useToast();
  const { studioText, siteLanguage } = useLanguage();
  const isPt = siteLanguage === 'pt';
  void onExportWord;
  void isExportingWord;
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [copied, setCopied] = useState<boolean>(false);
  const [langMenuOpen, setLangMenuOpen] = useState<boolean>(false);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const langBtnRef = useRef<HTMLButtonElement>(null);
  const langPopoverRef = useRef<HTMLDivElement>(null);
  const [langPos, setLangPos] = useState<{ top: number; left: number; width: number; maxHeight: number; isMobile: boolean }>({
    top: 64,
    left: 12,
    width: 224,
    maxHeight: 360,
    isMobile: false
  });
  const [platformSettings, setPlatformSettings] = useState(() => getStoredPlatformSettingsSync());

  const updateLangPos = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;
    const margin = 12;
    const width = Math.min(224, vw - margin * 2);
    if (!langBtnRef.current) {
      setLangPos({ top: 64, left: margin, width, maxHeight: Math.max(180, vh - 96), isMobile });
      return;
    }
    const rect = langBtnRef.current.getBoundingClientRect();
    const preferredLeft = rect.right - width;
    const left = Math.max(margin, Math.min(preferredLeft, vw - width - margin));
    const top = Math.max(margin, Math.min(rect.bottom + 6, vh - 180));
    const maxHeight = Math.max(180, vh - top - margin);
    setLangPos({ top, left, width, maxHeight, isMobile });
  }, []);

  useEffect(() => {
    const syncHandler = () => setPlatformSettings(getStoredPlatformSettingsSync());
    window.addEventListener('admin-config-updated', syncHandler);
    return () => window.removeEventListener('admin-config-updated', syncHandler);
  }, []);

  useEffect(() => {
    if (!langMenuOpen) return;
    updateLangPos();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        langMenuRef.current?.contains(target) ||
        langPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setLangMenuOpen(false);
    };
    const handleReposition = () => updateLangPos();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('keydown', handleEsc);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('keydown', handleEsc);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [langMenuOpen, updateLangPos]);

  const exportRequiresPaidPlan = platformSettings.requirePaidPlanForExport !== false;
  const canExportClean = exportRequiresPaidPlan ? isAuthenticated && hasActivePlan : true;

  const effectiveContentLang: LanguageCode = contentLanguage || 'en';
  const chrome = COVER_CHROME_LABELS[effectiveContentLang] || COVER_CHROME_LABELS.en;

  const handleCopy = () => {
    if (exportRequiresPaidPlan && !isAuthenticated) {
      showWarning(
        isPt ? 'Registo Obrigatório' : 'Sign In Required',
        isPt
          ? 'Faça login para copiar o texto da carta.'
          : 'Please sign in to copy your cover letter.'
      );
      onOpenAuthModal?.(
        isPt
          ? 'O registo é obrigatório para copiar a sua carta de apresentação.'
          : 'An account is required to copy your cover letter.'
      );
      return;
    }
    if (!canExportClean) {
      showWarning(
        isPt ? 'Plano Requerido' : 'Plan Required',
        isPt
          ? 'A cópia do texto da carta requer um plano Pro ou Executive ativo.'
          : 'Copying cover letter text requires an active Pro or Executive plan.'
      );
      onOpenPricingModal?.(
        isPt
          ? 'A cópia do texto completo da carta de apresentação é exclusiva para assinantes Pro e Executivo VIP.'
          : 'Copying the full cover letter text is exclusive to Pro and Executive subscribers.'
      );
      return;
    }
    navigator.clipboard.writeText(letterBody);
    setCopied(true);
    showSuccess(
      isPt ? 'Copiado!' : 'Copied!',
      isPt
        ? 'O texto da carta foi copiado para a área de transferência.'
        : 'Cover letter text copied to your clipboard.'
    );
    setTimeout(() => setCopied(false), 2000);
  };

  const candidateName = cv.personalDetails.name || (isPt ? 'Seu Nome Completo' : 'Your Full Name');
  const candidateTitle = cv.personalDetails.title || (isPt ? 'Título Profissional Executivo' : 'Professional Title');
  const candidateContacts = [
    cv.personalDetails.location,
    cv.personalDetails.phone,
    cv.personalDetails.email,
    cv.personalDetails.linkedin
  ].filter(Boolean);

  return (
    <div className="flex flex-col h-full bg-slate-200/70 overflow-hidden">
      {/* Top Document Controls Toolbar */}
      <div className="no-print bg-white border-b border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
              {chrome.toolbarTitle}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {chrome.toolbarSub}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Compact Language Dropdown (PT / EN / ES / FR / DE) */}
          <div ref={langMenuRef} className="relative shrink-0">
            <button
              ref={langBtnRef}
              type="button"
              disabled={isTranslatingContent}
              onClick={() => {
                if (!langMenuOpen) updateLangPos();
                setLangMenuOpen((v) => !v);
              }}
              className={`min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-60 touch-manipulation ${
                langMenuOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title={studioText.docToolbar.coverContentLangTooltip}
              aria-expanded={langMenuOpen}
            >
              {isTranslatingContent ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Globe className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{effectiveContentLang.toUpperCase()}</span>
              <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {langMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-50 bg-slate-950/30 sm:bg-transparent backdrop-blur-[1px] sm:backdrop-blur-0"
                  onClick={() => setLangMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  ref={langPopoverRef}
                  style={
                    langPos.isMobile
                      ? undefined
                      : {
                          top: langPos.top,
                          left: langPos.left,
                          width: langPos.width,
                          maxHeight: langPos.maxHeight
                        }
                  }
                  className={
                    langPos.isMobile
                      ? 'fixed inset-x-3 bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] max-h-[70dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-60 animate-in fade-in slide-in-from-bottom-2 duration-150 space-y-1'
                      : 'fixed overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-200 p-1.5 z-60 animate-in fade-in slide-in-from-top-1 duration-150 space-y-0.5'
                  }
                >
                  <div className="px-2 py-1 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {studioText.docToolbar.coverContentLangTooltip}
                    </span>
                    {langPos.isMobile && (
                      <button
                        type="button"
                        onClick={() => setLangMenuOpen(false)}
                        aria-label="Close"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 touch-manipulation"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {(
                    [
                      { code: 'pt', label: 'Português (PT)' },
                      { code: 'en', label: 'English (EN)' },
                      { code: 'es', label: 'Español (ES)' },
                      { code: 'fr', label: 'Français (FR)' },
                      { code: 'de', label: 'Deutsch (DE)' }
                    ] as const
                  ).map((item) => {
                    const isActive = effectiveContentLang === item.code;
                    const isTargetLoading = isTranslatingContent && translatingTargetLang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        disabled={isTranslatingContent}
                        onClick={() => {
                          setLangMenuOpen(false);
                          if (!isAuthenticated) {
                            onOpenAuthModal?.('Inicie sessão ou crie uma conta para traduzir a sua carta de apresentação.');
                            return;
                          }
                          if (!hasActivePlan) {
                            onOpenPricingModal?.(
                              'A tradução completa da carta de apresentação para outros idiomas é exclusiva para assinantes Pro ($8/mês) ou Executivo VIP ($12/mês).'
                            );
                            return;
                          }
                          onSelectLanguage?.(item.code);
                        }}
                        className={`w-full min-h-[44px] sm:min-h-[36px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors touch-manipulation ${
                          isActive
                            ? 'bg-slate-900 text-white font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {isTargetLoading && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                          <span>{item.label}</span>
                        </span>
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-0.5 border border-slate-200 rounded-lg bg-white p-0.5 shadow-2xs min-h-[38px]">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(60, z - 10))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
              title={studioText.docToolbar.zoomOut}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(100)}
              className="text-[11px] font-mono tabular-nums text-slate-700 px-1 font-semibold"
              title="100%"
            >
              {zoomLevel}%
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(140, z + 10))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
              title={studioText.docToolbar.zoomIn}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Copy Plain Text */}
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-2xs touch-manipulation"
            title={studioText.docToolbar.copy}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            <span>{copied ? studioText.docToolbar.copied : studioText.docToolbar.copy}</span>
          </button>
        </div>
      </div>

      {/* Main Document Canvas Sheet Viewport */}
      <div className="cover-preview-container flex-1 min-h-0 overflow-auto p-3 sm:p-6 md:p-8 flex justify-center items-start">
        <div
          className="cv-scale-wrapper transition-transform duration-150 origin-top flex justify-center w-full"
          style={{ transform: `scale(${zoomLevel / 100})` }}
        >
          {/* Printable A4 Paper Sheet */}
          <article
            className="cover-a4-sheet w-full max-w-[210mm] md:w-[210mm] min-h-[520px] sm:min-h-[297mm] bg-white text-slate-900 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.18),0_2px_8px_rgba(15,23,42,0.06)] p-5 sm:p-12 md:p-[22mm] md:px-[25mm] rounded-xs border border-slate-300/70 relative flex flex-col justify-between"
            style={{ boxSizing: 'border-box' }}
          >
            <div>
              {/* Executive Formal Letterhead */}
              <header className="border-b-2 border-slate-900 pb-5 mb-8">
                <h1 className="text-xl sm:text-3xl font-serif font-black tracking-tight text-slate-950 uppercase break-words">
                  {candidateName}
                </h1>
                <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1 uppercase tracking-wider">
                  {candidateTitle}
                </p>
                {candidateContacts.length > 0 && (
                  <p className="text-[11px] text-slate-500 font-mono mt-2.5 flex flex-wrap items-center gap-2 break-all sm:break-normal">
                    {candidateContacts.map((contact, i) => (
                      <span key={i} className="flex items-center gap-2">
                        <span>{contact}</span>
                        {i < candidateContacts.length - 1 && <span className="text-slate-300">|</span>}
                      </span>
                    ))}
                  </p>
                )}
              </header>

              {/* Letter Body Text formatted as paragraphs */}
              <div className="font-serif text-[13.5px] sm:text-[14px] leading-relaxed text-slate-800 space-y-4 whitespace-pre-line sm:text-justify">
                {letterBody || 'O conteúdo da carta será exibido aqui...'}
              </div>
            </div>

            {/* Formal Footer Sign-Off */}
            <footer className="pt-8 border-t border-slate-200 mt-10 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 font-mono">
              <span>{candidateName} · {chrome.footerLabel}</span>
              <span>{chrome.standardLabel}</span>
            </footer>

            {/* Watermark for unpaid users on print/preview */}
            {!hasActivePlan && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none flex items-center justify-center select-none overflow-hidden"
              >
                <div className="rotate-[-35deg] text-center opacity-10">
                  <p className="text-5xl sm:text-6xl font-black text-slate-950 uppercase tracking-widest whitespace-nowrap">
                    CURRÍCULO ESTRATÉGICO
                  </p>
                  <p className="text-base sm:text-xl font-bold text-slate-900 uppercase tracking-wider mt-2">
                    EXEMPLAR DE AVALIAÇÃO · ATIVE SEU PLANO PARA REMOVER
                  </p>
                </div>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
};
