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
  },
  zh: {
    ...EN_COPY,
    heading: '求职投递追踪看板',
    subheading: '系统化管理从收藏、投递、面试到 Offer 的全过程，记录跟进提醒并关联对应简历版本。',
    addBtn: '新增投递记录',
    exportCsvBtn: '导出 CSV',
    boardViewBtn: '看板视图',
    listViewBtn: '列表视图',
    searchPlaceholder: '搜索公司、职位、地点或备注...',
    allStatuses: '全部阶段',
    sortNewest: '最近更新',
    sortFollowUp: '临近跟进',
    sortMatch: '匹配度最高',
    sortCompany: '公司名称 A–Z',
    statTotal: '已追踪',
    statApplied: '已投递',
    statInterviews: '面试中',
    statOffers: '已获 Offer',
    statResponseRate: '回复率',
    statFollowUps: '待跟进',
    statuses: {
      saved: '已收藏',
      applied: '已投递',
      interview: '面试中',
      offer: '已获 Offer',
      rejected: '已婉拒/淘汰'
    },
    workplaces: {
      remote: '远程办公',
      hybrid: '混合办公',
      onsite: '现场办公',
      unknown: '未注明'
    },
    emptyTitle: '开始有序追踪每一次求职投递',
    emptyDesc: '可在职位推荐页一键收藏岗位，或手动添加外部招聘机会，统一跟踪投递进度、跟进日期与所用简历版本。',
    emptyDiscoverBtn: '浏览推荐职位',
    saveToTrackerBtn: '加入追踪看板',
    savedInTrackerBtn: '已加入追踪',
    savedToastTitle: '已保存至追踪看板',
    savedToastDesc: '您可以在投递追踪看板中随时更新阶段、跟进提醒和面试笔记。',
    updatedToastTitle: '投递记录已更新',
    deletedToastTitle: '投递记录已删除',
    exportedToastTitle: 'CSV 导出成功',
    exportedToastDesc: '您的求职投递明细文件已开始下载。',
    syncCloudLabel: '已同步至云端',
    syncLocalLabel: '仅保存在本地 — 登录后跨设备同步',
    overdueLabel: '已逾期',
    dueTodayLabel: '今日跟进',
    followUpPrefix: '跟进',
    appliedPrefix: '投递于',
    resumePrefix: '简历版本',
    openJobBtn: '查看职位',
    tailorBtn: '定制简历',
    editBtn: '编辑',
    deleteBtn: '删除',
    confirmDelete: '确定删除这条投递记录吗？',
    modalAddTitle: '新增求职投递',
    modalEditTitle: '编辑求职投递',
    fieldCompany: '公司名称 *',
    fieldTitle: '职位名称 *',
    fieldStatus: '当前阶段',
    fieldWorkplace: '办公模式',
    fieldLocation: '工作地点',
    fieldSalary: '薪资范围',
    fieldUrl: '招聘链接',
    fieldSource: '招聘渠道',
    fieldAppliedDate: '投递日期',
    fieldFollowUpDate: '跟进提醒日期',
    fieldResumeVersion: '投递所用简历版本',
    fieldMatchScore: '匹配度 (%)',
    fieldContactName: 'HR / 联系人姓名',
    fieldContactEmail: '联系人邮箱',
    fieldNotes: '沟通笔记与下一步安排',
    fieldNotesPlaceholder: '记录面试官信息、一面反馈、薪资沟通要点或下次跟进话术...',
    fieldJobDescription: '职位描述（供 ATS 匹配）',
    resumeCurrentOption: '当前编辑中的简历',
    cancelBtn: '取消',
    saveBtn: '保存记录',
    columnEmpty: '该阶段暂无记录',
    colCompanyRole: '职位与公司',
    colStatus: '阶段',
    colDates: '日期',
    colMatch: '匹配度',
    colActions: '操作',
    noResultsTitle: '没有符合筛选条件的记录',
    clearFiltersBtn: '清除筛选',
    validationRequired: '请同时填写公司名称和职位名称。'
  }
};
