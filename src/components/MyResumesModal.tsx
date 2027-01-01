import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { CVData } from '../types/cv';
import { X, FileText, Trash2, ArrowUpRight, Plus, Check, Pencil } from 'lucide-react';
import { GENERIC_DEFAULT_CV, BLANK_CV } from '../data/initialCV';
import { getStoredQuotasSync } from '../services/adminModulesService';

interface MyResumesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCV: CVData;
  onLoadResume: (cv: CVData) => void;
  onOpenPricingModal?: (prompt?: string) => void;
  onOpenAuthModal?: (prompt?: string) => void;
}

export const MyResumesModal: React.FC<MyResumesModalProps> = ({
  isOpen,
  onClose,
  currentCV,
  onLoadResume,
  onOpenPricingModal,
  onOpenAuthModal
}) => {
  const {
    savedResumes,
    saveCurrentResume,
    renameResume,
    deleteResume,
    setActiveResumeId,
    user,
    hasActivePlan
  } = useAuth();
  const { showSuccess, showInfo, showError } = useToast();
  const { studioText, siteLanguage } = useLanguage();
  const m = studioText.myResumes;

  const openLabels: Record<
    'pt' | 'en' | 'es' | 'fr' | 'de' | 'it' | 'zh',
    {
      emptyTitle: string;
      emptyDesc: string;
      open: string;
      del: string;
      updated: string;
      rename: string;
      renamePlaceholder: string;
      saveName: string;
      cancel: string;
      renamedTitle: string;
      renamedErr: string;
    }
  > = {
    pt: {
      emptyTitle: 'Nenhum currículo guardado ainda',
      emptyDesc: 'Dê o nome que quiser no campo acima e clique em Guardar Versão.',
      open: 'Abrir',
      del: 'Eliminar versão',
      updated: 'Modificado em',
      rename: 'Alterar nome',
      renamePlaceholder: 'Novo nome do currículo...',
      saveName: 'Guardar nome',
      cancel: 'Cancelar',
      renamedTitle: 'Nome atualizado!',
      renamedErr: 'Não foi possível alterar o nome do currículo.'
    },
    en: {
      emptyTitle: 'No saved resumes yet',
      emptyDesc: 'Enter any name you want above and click Save Version.',
      open: 'Open',
      del: 'Delete version',
      updated: 'Updated',
      rename: 'Rename',
      renamePlaceholder: 'New resume name...',
      saveName: 'Save name',
      cancel: 'Cancel',
      renamedTitle: 'Name updated!',
      renamedErr: 'Could not rename the resume.'
    },
    es: {
      emptyTitle: 'Aún no hay currículums guardados',
      emptyDesc: 'Escribe el nombre que quieras arriba y haz clic en Guardar Versión.',
      open: 'Abrir',
      del: 'Eliminar versión',
      updated: 'Modificado el',
      rename: 'Cambiar nombre',
      renamePlaceholder: 'Nuevo nombre del currículum...',
      saveName: 'Guardar nombre',
      cancel: 'Cancelar',
      renamedTitle: '¡Nombre actualizado!',
      renamedErr: 'No se pudo cambiar el nombre del currículum.'
    },
    fr: {
      emptyTitle: 'Aucun CV enregistré pour le moment',
      emptyDesc: 'Donnez le nom de votre choix ci-dessus et cliquez sur Enregistrer.',
      open: 'Ouvrir',
      del: 'Supprimer cette version',
      updated: 'Modifié le',
      rename: 'Renommer',
      renamePlaceholder: 'Nouveau nom du CV...',
      saveName: 'Enregistrer le nom',
      cancel: 'Annuler',
      renamedTitle: 'Nom mis à jour !',
      renamedErr: 'Impossible de renommer le CV.'
    },
    de: {
      emptyTitle: 'Noch keine Lebensläufe gespeichert',
      emptyDesc: 'Geben Sie oben einen beliebigen Namen ein und klicken Sie auf Speichern.',
      open: 'Öffnen',
      del: 'Version löschen',
      updated: 'Geändert am',
      rename: 'Umbenennen',
      renamePlaceholder: 'Neuer Lebenslauf-Name...',
      saveName: 'Namen speichern',
      cancel: 'Abbrechen',
      renamedTitle: 'Name aktualisiert!',
      renamedErr: 'Der Lebenslauf konnte nicht umbenannt werden.'
    },
    it: {
      emptyTitle: 'Nessun curriculum salvato',
      emptyDesc: 'Inserisci il nome che preferisci sopra e clicca su Salva Versione.',
      open: 'Apri',
      del: 'Elimina versione',
      updated: 'Aggiornato il',
      rename: 'Rinomina',
      renamePlaceholder: 'Nuovo nome del curriculum...',
      saveName: 'Salva nome',
      cancel: 'Annulla',
      renamedTitle: 'Nome aggiornato!',
      renamedErr: 'Impossibile rinominare il curriculum.'
    },
    zh: {
      emptyTitle: '暂无已保存的简历',
      emptyDesc: '在上方输入标题并点击“保存版本”即可存至云端。',
      open: '打开',
      del: '删除版本',
      updated: '更新于',
      rename: '重命名',
      renamePlaceholder: '输入新简历名称...',
      saveName: '保存名称',
      cancel: '取消',
      renamedTitle: '名称已更新！',
      renamedErr: '暂时无法重命名该简历。'
    }
  };
  const extra = openLabels[siteLanguage] || openLabels.en;

  const [newTitle, setNewTitle] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [isRenamingId, setIsRenamingId] = useState<string | null>(null);
  const [planQuotas, setPlanQuotas] = useState(() => getStoredQuotasSync());

  useEffect(() => {
    const syncHandler = () => setPlanQuotas(getStoredQuotasSync());
    window.addEventListener('admin-config-updated', syncHandler);
    return () => window.removeEventListener('admin-config-updated', syncHandler);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null);
      setEditingTitle('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isPt = siteLanguage === 'pt';
  const isAdminUser = user?.role === 'admin';
  const activeQuota = planQuotas.find((q) => q.planId === (user?.plan || 'free'));
  const maxResumesLimit =
    !isAdminUser && activeQuota && activeQuota.maxResumes < 9000 ? activeQuota.maxResumes : null;

  const handleSaveCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (!user) {
      if (onOpenAuthModal) {
        onOpenAuthModal(m.subtitleVisitor);
      } else {
        onOpenPricingModal?.(m.subtitleVisitor);
      }
      return;
    }

    const savedTitle = newTitle.trim();
    const isUpdatingExisting = savedResumes.some(
      (r) => r.title.trim().toLowerCase() === savedTitle.toLowerCase()
    );
    if (
      !isAdminUser &&
      !isUpdatingExisting &&
      maxResumesLimit !== null &&
      savedResumes.length >= maxResumesLimit
    ) {
      showError(
        'Limite do Plano Atingido',
        `O seu plano permite até ${maxResumesLimit} currículo(s) guardado(s). Atualize ou substitua uma versão existente.`
      );
      onOpenPricingModal?.(
        `Atingiu o limite de ${maxResumesLimit} currículo(s) do seu plano. Faça upgrade para guardar versões ilimitadas.`
      );
      return;
    }

    setIsSaving(true);
    try {
      await saveCurrentResume(currentCV, savedTitle, currentCV.personalDetails.title);
      setNewTitle('');
      setSaveSuccess(true);
      showSuccess(
        isPt ? 'Currículo Salvo!' : 'Resume Saved!',
        isPt
          ? `"${savedTitle}" foi guardado com sucesso na sua conta.`
          : `"${savedTitle}" has been saved to your account.`
      );
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err: any) {
      console.error('Erro ao guardar nova versão do currículo:', err);
      const rawMsg = String(err?.message || '');
      const friendlyDetail = rawMsg.includes('permission')
        ? isPt
          ? 'Sem permissão na nuvem para guardar esta versão. Verifique a sua sessão e tente novamente.'
          : 'Cloud permission denied while saving this version. Please verify your session and try again.'
        : rawMsg ||
          (isPt
            ? 'Não foi possível guardar a nova versão do currículo. Tente novamente.'
            : 'Could not save this resume version. Please try again.');
      showError(isPt ? 'Erro ao Salvar' : 'Save Error', friendlyDetail);
    } finally {
      setIsSaving(false);
    }
  };

  const startEditingName = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditingTitle(currentTitle);
  };

  const cancelEditingName = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const commitEditingName = async (id: string) => {
    const cleanTitle = editingTitle.trim();
    if (!cleanTitle || isRenamingId === id) {
      if (!cleanTitle) cancelEditingName();
      return;
    }
    setIsRenamingId(id);
    try {
      await renameResume(id, cleanTitle);
      setEditingId(null);
      setEditingTitle('');
      showSuccess(extra.renamedTitle, cleanTitle);
    } catch (err: any) {
      console.error('Erro ao alterar o nome do currículo:', err);
      showError(extra.renamedErr, String(err?.message || ''));
    } finally {
      setIsRenamingId(null);
    }
  };

  const handleSelectResume = (cv: CVData, title?: string, id?: string) => {
    if (id) setActiveResumeId(id);
    onLoadResume(cv);
    showSuccess(
      isPt ? 'Currículo Carregado!' : 'Resume Loaded!',
      isPt
        ? `"${title || 'Currículo'}" está pronto para edição.`
        : `"${title || 'Resume'}" is ready to edit.`
    );
    onClose();
  };

  const handleCreateNewBlank = () => {
    if (!hasActivePlan && !isAdminUser && savedResumes.length >= (maxResumesLimit ?? 1)) {
      onOpenPricingModal?.(
        isPt
          ? 'A criação de múltiplas versões de currículos a partir do zero é exclusiva para assinantes Pro e Executivo VIP.'
          : 'Creating multiple resume versions from scratch requires an active Pro or Executive plan.'
      );
      return;
    }
    setActiveResumeId(null);
    onLoadResume(BLANK_CV);
    onClose();
  };

  const handleLoadGenericTemplate = () => {
    if (!hasActivePlan && !isAdminUser && savedResumes.length >= (maxResumesLimit ?? 1)) {
      onOpenPricingModal?.(
        'A criação de múltiplas versões a partir de modelos é exclusiva para assinantes Pro e Executivo VIP.'
      );
      return;
    }
    setActiveResumeId(null);
    onLoadResume(GENERIC_DEFAULT_CV);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] sm:max-h-[85vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{m.title}</h2>
              {user ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  {m.cloudActive}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  {m.localOnly}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {user ? m.subtitleAuth : m.subtitleVisitor}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save Current Resume Row */}
        <div className="p-4 bg-slate-50 border-b border-slate-200/80">
          <form onSubmit={handleSaveCurrent} className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              maxLength={150}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={m.placeholder}
              className="flex-1 text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || isSaving}
              className="min-h-[38px] px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-colors whitespace-nowrap shadow-xs flex items-center gap-1.5"
            >
              {saveSuccess ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? m.savingBtn : saveSuccess ? m.savedBtn : m.saveBtn}</span>
            </button>
          </form>
        </div>

        {/* List of Saved Resumes */}
        <div className="p-5 flex-1 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
            <span className="font-semibold uppercase tracking-wider text-[11px] tabular-nums">
              {m.savedCountLabel} ({savedResumes.length}{maxResumesLimit !== null ? `/${maxResumesLimit}` : ''})
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCreateNewBlank}
                className="text-[11px] text-slate-700 hover:text-slate-950 font-semibold hover:underline"
              >
                {m.newBlankBtn}
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={handleLoadGenericTemplate}
                className="text-[11px] text-slate-700 hover:text-slate-950 font-semibold hover:underline"
              >
                {m.loadDefaultBtn}
              </button>
            </div>
          </div>

          {savedResumes.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-2">
              <FileText className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs font-bold text-slate-800">{extra.emptyTitle}</p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">{extra.emptyDesc}</p>
            </div>
          ) : (
            savedResumes.map((resume) => {
              const isEditing = editingId === resume.id;
              const isRenaming = isRenamingId === resume.id;

              return (
                <div
                  key={resume.id}
                  className="p-3.5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-all shadow-2xs flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-slate-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void commitEditingName(resume.id);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={editingTitle}
                            maxLength={150}
                            autoFocus
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelEditingName();
                              }
                            }}
                            placeholder={extra.renamePlaceholder}
                            className="flex-1 min-w-0 text-xs font-semibold text-slate-900 px-2.5 py-1 bg-white border border-blue-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                          <button
                            type="submit"
                            disabled={!editingTitle.trim() || isRenaming}
                            aria-label={extra.saveName}
                            title={extra.saveName}
                            className="p-1.5 text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingName}
                            aria-label={extra.cancel}
                            title={extra.cancel}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h4
                            onDoubleClick={() => startEditingName(resume.id, resume.title)}
                            title={extra.rename}
                            className="text-xs font-bold text-slate-900 truncate cursor-pointer hover:text-blue-700 transition-colors"
                          >
                            {resume.title}
                          </h4>
                          <button
                            type="button"
                            onClick={() => startEditingName(resume.id, resume.title)}
                            aria-label={`${extra.rename}: ${resume.title}`}
                            title={extra.rename}
                            className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors shrink-0"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 truncate tabular-nums mt-0.5">
                        {resume.targetJob} · {extra.updated} {resume.updatedAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectResume(resume.data, resume.title, resume.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <span>{extra.open}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteResume(resume.id);
                        showInfo(extra.del, resume.title);
                      }}
                      aria-label={extra.del}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      title={extra.del}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
