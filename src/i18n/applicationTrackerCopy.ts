import type { SiteLanguageCode } from './siteTranslations';
import type { ApplicationStatus, ApplicationWorkplace } from '../types/applicationTracker';

export interface ApplicationTrackerCopy {
  heading: string;
  subheading: string;
  addBtn: string;
  exportCsvBtn: string;
  boardViewBtn: string;
  listViewBtn: string;
  searchPlaceholder: string;
  allStatuses: string;
  sortNewest: string;
  sortFollowUp: string;
  sortMatch: string;
  sortCompany: string;
  statTotal: string;
  statApplied: string;
  statInterviews: string;
  statOffers: string;
  statResponseRate: string;
  statFollowUps: string;
  statuses: Record<ApplicationStatus, string>;
  workplaces: Record<ApplicationWorkplace, string>;
  emptyTitle: string;
  emptyDesc: string;
  emptyDiscoverBtn: string;
  saveToTrackerBtn: string;
  savedInTrackerBtn: string;
  savedToastTitle: string;
  savedToastDesc: string;
  updatedToastTitle: string;
  deletedToastTitle: string;
  exportedToastTitle: string;
  exportedToastDesc: string;
  syncCloudLabel: string;
  syncLocalLabel: string;
  overdueLabel: string;
  dueTodayLabel: string;
  followUpPrefix: string;
  appliedPrefix: string;
  resumePrefix: string;
  openJobBtn: string;
  tailorBtn: string;
  editBtn: string;
  deleteBtn: string;
  confirmDelete: string;
  modalAddTitle: string;
  modalEditTitle: string;
  fieldCompany: string;
  fieldTitle: string;
  fieldStatus: string;
  fieldWorkplace: string;
  fieldLocation: string;
  fieldSalary: string;
  fieldUrl: string;
  fieldSource: string;
  fieldAppliedDate: string;
  fieldFollowUpDate: string;
  fieldResumeVersion: string;
  fieldMatchScore: string;
  fieldContactName: string;
  fieldContactEmail: string;
  fieldNotes: string;
  fieldNotesPlaceholder: string;
  fieldJobDescription: string;
  resumeCurrentOption: string;
  cancelBtn: string;
  saveBtn: string;
  columnEmpty: string;
  colCompanyRole: string;
  colStatus: string;
  colDates: string;
  colMatch: string;
  colActions: string;
  noResultsTitle: string;
  clearFiltersBtn: string;
  validationRequired: string;
}

const EN_COPY: ApplicationTrackerCopy = {
  heading: 'Job Application Tracker',
  subheading: 'Organize every application from wishlist to offer, track follow-ups, and link the resume version you sent.',
  addBtn: 'Add Application',
  exportCsvBtn: 'Export CSV',
  boardViewBtn: 'Board',
  listViewBtn: 'List',
  searchPlaceholder: 'Search company, role, location, or notes...',
  allStatuses: 'All stages',
  sortNewest: 'Recently updated',
  sortFollowUp: 'Follow-up due',
  sortMatch: 'Highest match',
  sortCompany: 'Company A–Z',
  statTotal: 'Tracked',
  statApplied: 'Applied',
  statInterviews: 'Interviews',
  statOffers: 'Offers',
  statResponseRate: 'Response rate',
  statFollowUps: 'Follow-ups due',
  statuses: {
    saved: 'Saved',
    applied: 'Applied',
    interview: 'Interview',
    offer: 'Offer',
    rejected: 'Rejected'
  },
  workplaces: {
    remote: 'Remote',
    hybrid: 'Hybrid',
    onsite: 'On-site',
    unknown: 'Unspecified'
  },
  emptyTitle: 'Start tracking your job search',
  emptyDesc: 'Save roles directly from Discover Jobs or add an external opportunity manually to manage stages, follow-up dates, and tailored resume versions.',
  emptyDiscoverBtn: 'Discover Jobs',
  saveToTrackerBtn: 'Save to Tracker',
  savedInTrackerBtn: 'Tracked',
  savedToastTitle: 'Saved to Tracker',
  savedToastDesc: 'You can update the stage, follow-up date, and notes inside Application Tracker.',
  updatedToastTitle: 'Application updated',
  deletedToastTitle: 'Application removed',
  exportedToastTitle: 'CSV exported',
  exportedToastDesc: 'Your application pipeline has been downloaded.',
  syncCloudLabel: 'Synced to cloud',
  syncLocalLabel: 'Saved locally — sign in to sync',
  overdueLabel: 'Overdue',
  dueTodayLabel: 'Due today',
  followUpPrefix: 'Follow-up',
  appliedPrefix: 'Applied',
  resumePrefix: 'Resume',
  openJobBtn: 'Open job',
  tailorBtn: 'Tailor CV',
  editBtn: 'Edit',
  deleteBtn: 'Remove',
  confirmDelete: 'Remove this application?',
  modalAddTitle: 'Add Job Application',
  modalEditTitle: 'Edit Job Application',
  fieldCompany: 'Company *',
  fieldTitle: 'Job Title / Role *',
  fieldStatus: 'Stage',
  fieldWorkplace: 'Workplace',
  fieldLocation: 'Location',
  fieldSalary: 'Salary Range',
  fieldUrl: 'Job Posting URL',
  fieldSource: 'Source / Portal',
  fieldAppliedDate: 'Applied Date',
  fieldFollowUpDate: 'Follow-up Reminder',
  fieldResumeVersion: 'Resume Version Sent',
  fieldMatchScore: 'Match Score (%)',
  fieldContactName: 'Recruiter / Contact Name',
  fieldContactEmail: 'Contact Email',
  fieldNotes: 'Notes & Next Steps',
  fieldNotesPlaceholder: 'Hiring manager details, interview feedback, salary notes, or follow-up talking points...',
  fieldJobDescription: 'Job Description (for ATS tailoring)',
  resumeCurrentOption: 'Current active resume',
  cancelBtn: 'Cancel',
  saveBtn: 'Save Application',
  columnEmpty: 'No roles in this stage',
  colCompanyRole: 'Role & Company',
  colStatus: 'Stage',
  colDates: 'Dates',
  colMatch: 'Match',
  colActions: 'Actions',
  noResultsTitle: 'No applications match your filters',
  clearFiltersBtn: 'Clear filters',
  validationRequired: 'Please enter both company and job title.'
};

export const APPLICATION_TRACKER_COPY: Record<SiteLanguageCode, ApplicationTrackerCopy> = {
  en: EN_COPY,
  pt: {
    ...EN_COPY,
    heading: 'Gestor de Candidaturas',
    subheading: 'Acompanhe cada candidatura desde guardada até à proposta, com lembretes de follow-up e versão do CV.',
    addBtn: 'Adicionar Candidatura',
    exportCsvBtn: 'Exportar CSV',
    boardViewBtn: 'Quadro',
    listViewBtn: 'Lista',
    searchPlaceholder: 'Pesquisar empresa, cargo, local ou notas...',
    allStatuses: 'Todas as etapas',
    sortNewest: 'Mais recentes',
    sortFollowUp: 'Follow-up próximo',
    sortMatch: 'Maior compatibilidade',
    sortCompany: 'Empresa A–Z',
    statTotal: 'Registadas',
    statApplied: 'Candidatado',
    statInterviews: 'Entrevistas',
    statOffers: 'Propostas',
    statResponseRate: 'Taxa de resposta',
    statFollowUps: 'Follow-ups pendentes',
    statuses: {
      saved: 'Guardada',
      applied: 'Candidatado',
      interview: 'Entrevista',
      offer: 'Proposta',
      rejected: 'Recusada'
    },
    workplaces: {
      remote: 'Remoto',
      hybrid: 'Híbrido',
      onsite: 'Presencial',
      unknown: 'Não especificado'
    },
    emptyTitle: 'Comece a organizar as suas candidaturas',
    emptyDesc: 'Guarde vagas diretamente do painel Vagas ou adicione uma oportunidade externa para controlar etapas, datas de follow-up e versão do currículo.',
    emptyDiscoverBtn: 'Explorar Vagas',
    saveToTrackerBtn: 'Guardar no Gestor',
    savedInTrackerBtn: 'Guardada',
    savedToastTitle: 'Guardada no Gestor',
    savedToastDesc: 'Pode atualizar a etapa, follow-up e notas no Gestor de Candidaturas.',
    updatedToastTitle: 'Candidatura atualizada',
    deletedToastTitle: 'Candidatura removida',
    exportedToastTitle: 'CSV exportado',
    exportedToastDesc: 'O ficheiro das suas candidaturas foi descarregado.',
    syncCloudLabel: 'Sincronizado na nuvem',
    syncLocalLabel: 'Guardado localmente — entre para sincronizar',
    overdueLabel: 'Em atraso',
    dueTodayLabel: 'Hoje',
    followUpPrefix: 'Follow-up',
    appliedPrefix: 'Enviada',
    resumePrefix: 'CV',
    openJobBtn: 'Abrir vaga',
    tailorBtn: 'Adaptar CV',
    editBtn: 'Editar',
    deleteBtn: 'Remover',
    confirmDelete: 'Remover esta candidatura?',
    modalAddTitle: 'Adicionar Candidatura',
    modalEditTitle: 'Editar Candidatura',
    fieldCompany: 'Empresa *',
    fieldTitle: 'Cargo / Função *',
    fieldStatus: 'Etapa',
    fieldWorkplace: 'Modalidade',
    fieldLocation: 'Localização',
    fieldSalary: 'Faixa Salarial',
    fieldUrl: 'Link da Vaga',
    fieldSource: 'Portal / Origem',
    fieldAppliedDate: 'Data de Candidatura',
    fieldFollowUpDate: 'Lembrete de Follow-up',
    fieldResumeVersion: 'Versão do CV Enviada',
    fieldMatchScore: 'Compatibilidade (%)',
    fieldContactName: 'Recrutador / Contacto',
    fieldContactEmail: 'E-mail de Contacto',
    fieldNotes: 'Notas e Próximos Passos',
    fieldNotesPlaceholder: 'Contacto do recrutador, feedback de entrevista, detalhes salariais ou próximos passos...',
    fieldJobDescription: 'Descrição da Vaga (para adaptar ATS)',
    resumeCurrentOption: 'Currículo atual ativo',
    cancelBtn: 'Cancelar',
    saveBtn: 'Guardar Candidatura',
    columnEmpty: 'Nenhuma vaga nesta etapa',
    colCompanyRole: 'Cargo e Empresa',
    colStatus: 'Etapa',
    colDates: 'Datas',
    colMatch: 'Match',
    colActions: 'Ações',
    noResultsTitle: 'Nenhuma candidatura corresponde aos filtros',
    clearFiltersBtn: 'Limpar filtros',
    validationRequired: 'Preencha a empresa e o cargo.'
  },
  es: {
    ...EN_COPY,
    heading: 'Seguimiento de Postulaciones',
    subheading: 'Organiza cada postulación desde guardada hasta oferta, controla seguimientos y vincula tu CV.',
    addBtn: 'Añadir Postulación',
    exportCsvBtn: 'Exportar CSV',
    boardViewBtn: 'Tablero',
    listViewBtn: 'Lista',
    searchPlaceholder: 'Buscar empresa, puesto, ubicación o notas...',
    allStatuses: 'Todas las etapas',
    sortNewest: 'Actualizadas recientemente',
    sortFollowUp: 'Seguimiento próximo',
    sortMatch: 'Mayor coincidencia',
    sortCompany: 'Empresa A–Z',
    statTotal: 'Registradas',
    statApplied: 'Postulado',
    statInterviews: 'Entrevistas',
    statOffers: 'Ofertas',
    statResponseRate: 'Tasa de respuesta',
    statFollowUps: 'Seguimientos',
    statuses: {
      saved: 'Guardada',
      applied: 'Postulado',
      interview: 'Entrevista',
      offer: 'Oferta',
      rejected: 'Rechazada'
    },
    workplaces: {
      remote: 'Remoto',
      hybrid: 'Híbrido',
      onsite: 'Presencial',
      unknown: 'Sin especificar'
    },
    saveToTrackerBtn: 'Guardar',
    savedInTrackerBtn: 'Guardada',
    openJobBtn: 'Abrir oferta',
    tailorBtn: 'Adaptar CV',
    editBtn: 'Editar',
    deleteBtn: 'Eliminar',
    cancelBtn: 'Cancelar',
    saveBtn: 'Guardar Postulación',
    syncCloudLabel: 'Sincronizado en la nube',
    syncLocalLabel: 'Guardado localmente — inicia sesión para sincronizar',
    validationRequired: 'Introduce empresa y puesto.'
  },
  fr: {
    ...EN_COPY,
    heading: 'Suivi des Candidatures',
    subheading: 'Suivez chaque candidature de la sauvegarde à l’offre, avec rappels de relance et version du CV.',
    addBtn: 'Ajouter',
    exportCsvBtn: 'Exporter CSV',
    boardViewBtn: 'Tableau',
    listViewBtn: 'Liste',
    searchPlaceholder: 'Rechercher entreprise, poste, lieu ou notes...',
    allStatuses: 'Toutes les étapes',
    statuses: {
      saved: 'Enregistrée',
      applied: 'Postulé',
      interview: 'Entretien',
      offer: 'Offre',
      rejected: 'Refusée'
    },
    workplaces: {
      remote: 'Télétravail',
      hybrid: 'Hybride',
      onsite: 'Présentiel',
      unknown: 'Non précisé'
    },
    saveToTrackerBtn: 'Suivre',
    savedInTrackerBtn: 'Suivie',
    openJobBtn: 'Voir l’offre',
    tailorBtn: 'Adapter CV',
    editBtn: 'Modifier',
    deleteBtn: 'Supprimer',
    cancelBtn: 'Annuler',
    saveBtn: 'Enregistrer',
    syncCloudLabel: 'Synchronisé dans le cloud',
    syncLocalLabel: 'Enregistré localement — connectez-vous pour synchroniser'
  },
  de: {
    ...EN_COPY,
    heading: 'Bewerbungs-Tracker',
    subheading: 'Verwalten Sie jede Bewerbung vom Speichern bis zum Angebot inklusive Follow-ups und Lebenslauf-Version.',
    addBtn: 'Hinzufügen',
    exportCsvBtn: 'CSV exportieren',
    boardViewBtn: 'Board',
    listViewBtn: 'Liste',
    searchPlaceholder: 'Unternehmen, Rolle, Ort oder Notizen suchen...',
    allStatuses: 'Alle Phasen',
    statuses: {
      saved: 'Gespeichert',
      applied: 'Beworben',
      interview: 'Interview',
      offer: 'Angebot',
      rejected: 'Abgesagt'
    },
    workplaces: {
      remote: 'Remote',
      hybrid: 'Hybrid',
      onsite: 'Vor Ort',
      unknown: 'Nicht angegeben'
    },
    saveToTrackerBtn: 'Speichern',
    savedInTrackerBtn: 'Gespeichert',
    openJobBtn: 'Stelle öffnen',
    tailorBtn: 'CV anpassen',
    editBtn: 'Bearbeiten',
    deleteBtn: 'Entfernen',
    cancelBtn: 'Abbrechen',
    saveBtn: 'Speichern',
    syncCloudLabel: 'In der Cloud synchronisiert',
    syncLocalLabel: 'Lokal gespeichert — zum Synchronisieren anmelden'
  },
  it: {
    ...EN_COPY,
    heading: 'Tracker Candidature',
    subheading: 'Gestisci ogni candidatura dalla lista desideri all’offerta con promemoria di follow-up e versione CV.',
    addBtn: 'Aggiungi',
    exportCsvBtn: 'Esporta CSV',
    boardViewBtn: 'Bacheca',
    listViewBtn: 'Lista',
    searchPlaceholder: 'Cerca azienda, ruolo, sede o note...',
    allStatuses: 'Tutte le fasi',
    statuses: {
      saved: 'Salvata',
      applied: 'Candidato',
      interview: 'Colloquio',
      offer: 'Offerta',
      rejected: 'Rifiutata'
    },
    workplaces: {
      remote: 'Remoto',
      hybrid: 'Ibrido',
      onsite: 'In sede',
      unknown: 'Non specificato'
    },
    saveToTrackerBtn: 'Salva',
    savedInTrackerBtn: 'Salvata',
    openJobBtn: 'Apri annuncio',
    tailorBtn: 'Adatta CV',
    editBtn: 'Modifica',
    deleteBtn: 'Rimuovi',
    cancelBtn: 'Annulla',
    saveBtn: 'Salva',
    syncCloudLabel: 'Sincronizzato nel cloud',
    syncLocalLabel: 'Salvato in locale — accedi per sincronizzare'
  }
};
