/**
 * MODUL 1: CORE CONFIGURATION, GLOBAL STATE & UTILITIES (v1.5.7 MySQL Relational Edition)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

const APP_VERSION = "1.5.7";
const APP_RELEASE_VERSION = "1.5.7";
const DEFAULT_CLOUD_DB_URL = "https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app/";
const DEFAULT_MULTI_DB_URLS = {
  db1: "https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db2: "https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db3: "https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db4: "https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db5: "https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db6: "https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db7: "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db8: "https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db9: "https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db10: "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db11: "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app/",
  db12: "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app"
};

const DB_NAME = 'OxygenInboundLocalDB';
const DB_VERSION = 2;
const STORE_QUEUES = 'inbound_queues';
const STORE_APP_CACHE = 'app_cache';
const USERS_STORAGE_KEY = 'oxy_local_users_v10';
const ROLES_STORAGE_KEY = 'oxy_local_roles_v1495';
const SESSION_STORAGE_KEY = 'oxy_active_session_v10';
const CLOUD_URL_STORAGE_KEY = 'oxy_cloud_firebase_url';
const MULTI_DB_CONFIG_STORAGE_KEY = 'oxy_multi_db_urls_v149';
const EXPORT_PRESETS_STORAGE_KEY = 'oxy_custom_export_presets_v1493';
const DAILY_MAX_SEQ_STORAGE_PREFIX = 'oxy_daily_locked_seq_';
const BA_INBOUND_STORAGE_KEY = 'oxy_local_ba_inbound_v150';
const MASTER_SKU_STORAGE_KEY = 'oxy_local_master_sku_v154';
const SCHEDULE_INBOUND_STORAGE_KEY = 'oxy_local_schedule_inbound_v154';
const SUPERUSER_OVERRIDE_STORAGE_KEY = 'oxy_superuser_override_v150';
const FU_SELLER_STORAGE_KEY = 'oxy_local_fu_seller_v155';
const CREATE_PO_STORAGE_KEY = 'oxy_local_create_po_v156';

// KONFIGURASI MULTI-SLA (v1.5.1)
const SLA_ANTRIAN_LIMIT_SECONDS   = 2 * 3600;
const SLA_ANTRIAN_WARN_SECONDS    = 90 * 60;
const SLA_BONGKAR_LIMIT_SECONDS   = 4 * 3600;
const SLA_BONGKAR_WARN_SECONDS    = 3 * 3600;
const SLA_RECEIVE_LIMIT_SECONDS   = 4 * 3600;
const SLA_ARMADA_LIMIT_SECONDS    = 16 * 3600;
const SLA_ARMADA_WARN_SECONDS     = 14 * 3600;
const SLA_LIMIT_SECONDS           = SLA_ARMADA_LIMIT_SECONDS;
const SLA_WARN_SECONDS            = SLA_ARMADA_WARN_SECONDS;
const SLA_FU_SELLER_LIMIT_SECONDS = 2 * 3600;

// Global Application State
let dbInstance = null;
let currentUser = null;
let allRecords = (typeof window !== 'undefined' && Array.isArray(window.allRecords)) ? window.allRecords : [];
let masterSkuRecords = [];
let scheduleInboundRecords = [];
let createPoRecords = [];
if (typeof window !== 'undefined') {
  window.allRecords = allRecords;
  window.masterSkuRecords = masterSkuRecords;
  window.scheduleInboundRecords = scheduleInboundRecords;
  window.createPoRecords = createPoRecords;
  window.SLA_ANTRIAN_LIMIT_SECONDS = SLA_ANTRIAN_LIMIT_SECONDS;
  window.SLA_ANTRIAN_WARN_SECONDS = SLA_ANTRIAN_WARN_SECONDS;
  window.SLA_BONGKAR_LIMIT_SECONDS = SLA_BONGKAR_LIMIT_SECONDS;
  window.SLA_BONGKAR_WARN_SECONDS = SLA_BONGKAR_WARN_SECONDS;
  window.SLA_RECEIVE_LIMIT_SECONDS = SLA_RECEIVE_LIMIT_SECONDS;
  window.SLA_ARMADA_LIMIT_SECONDS = SLA_ARMADA_LIMIT_SECONDS;
  window.SLA_ARMADA_WARN_SECONDS = SLA_ARMADA_WARN_SECONDS;
  window.SLA_FU_SELLER_LIMIT_SECONDS = SLA_FU_SELLER_LIMIT_SECONDS;
  window.DEFAULT_MULTI_DB_URLS = DEFAULT_MULTI_DB_URLS;
}
let baInboundRecords = [];
let baInboundDocuments = [];
let baInboundLegacyRecords = [];
let baInboundEditTargetId = '';
let baInboundLegacyMode = false;
let activeRecordsCache = [];
let recordByIdMap = new Map();
let supplierSequenceCache = new Map();
let capturedPhotoBase64 = "";
let capturedPhotoTimestamp = "";
let cloudEventSource = null;
let cloudPollTimer = null;
let cloudDebounceTimer = null;
let isSyncingCloud = false;
// Penanda waktu sinkronisasi cloud (dipakai untuk mendeteksi idle panjang & lock basi)
let cloudSyncStartedAt = 0;
let lastCloudSyncAt = 0;
let lastFullPullAt = 0;
let cloudStreamRetryDelay = 5000;
let selectedPendingVehicleId = "";
let selectedActiveCardId = "";
let activeTabName = "home";
let lastCheckedTodayDateStr = "";
let clockTickerInterval = null;

// State Pilihan Multi-Checkbox pada Modal Kelola & Hapus Data
let selectedDeleteRecordIds = new Set();
// State Pilihan Multi-Checkbox pada Tab "Data BA Inbound" (DB 6)
let selectedDeleteBaRecordIds = new Set();

// State Fitur Proses Bongkar
let selectedUnloadingRecordId = "";
let isUnloadingFormOpen = false;
let unloadingPhotosState = {
  foto1: "", time1: "",
  foto2: "", time2: "",
  foto3: "",
  foto4: "",
  pdf5: "", pdf5FileName: "", pdf5FileSize: 0, time5: ""
};
let currentFuPhotoData = [];

// State Expandable pada Kelola Akun & Role Management
let expandedUserEditRows = {};
let expandedRoleDetailRows = {};

// State Chart Interaktif, Filter Irisan Pie Chart & Tab KPI Smartphone
let slaCompositionChartInstance = null;
let inboundAnalyticsChartInstance = null;
let currentChartDimension = "HOUR";
let activePieSliceFilter = "ALL";
let activeBarChartFilter = null;
let chartsInitializedOnce = false;
let activeMobileMonitorTab = "table";

// Konfigurasi Role Default (v1.5.7)
const INITIAL_ROLES = [
  {
    roleName: 'Superuser',
    isSystem: true,
    canVerifyBaInbound: true,
    canReceiveGateInSpeakerAlert: false,
    canInputInbound: true,
    canViewPending: true,
    canEditActiveVehicle: true,
    canEditActiveVehiclePhoto: true,
    canDeleteActiveVehicle: true,
    canViewUnloading: true,
    canInputQcPhotos: true,
    canProcessUnloading: true,
    canInputQcBrandPalet: true,
    canInputAdminPcsKoli: true,
    canInputSjDo: true,
    canUploadPdfSjDo: true,
    canActionFuSeller: true,
    canInputSlaReason: true,
    canExportPdf: true,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: true,
    canManageBaInbound: true,
    canManageBaTolakan: true,
    canManageUsers: true,
    canManageRoles: true,
    canManageCloudDb: true,
    canForceDb2Ways: true,
    canManageMasterSku: true,
    canInputScheduleInbound: true,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: true,
    canDeleteScheduleInbound: true,
    canRescheduleInbound: true,
    canExtendedEditScheduleInbound: true,
    canSuperuserEditDeleteSchedule: true,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: true
  },
  {
    roleName: 'Koordinator',
    isSystem: false,
    canVerifyBaInbound: true,
    canReceiveGateInSpeakerAlert: false,
    canInputInbound: false,
    canViewPending: true,
    canEditActiveVehicle: true,
    canEditActiveVehiclePhoto: true,
    canDeleteActiveVehicle: true,
    canViewUnloading: true,
    canInputQcPhotos: true,
    canProcessUnloading: true,
    canInputQcBrandPalet: true,
    canInputAdminPcsKoli: true,
    canInputSjDo: true,
    canUploadPdfSjDo: true,
    canActionFuSeller: true,
    canInputSlaReason: true,
    canExportPdf: true,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: false,
    canManageBaInbound: true,
    canManageBaTolakan: true,
    canManageUsers: true,
    canManageRoles: true,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: false,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: true
  },
  {
    roleName: 'Leader Inbound',
    isSystem: false,
    canVerifyBaInbound: true,
    canReceiveGateInSpeakerAlert: false,
    canInputInbound: false,
    canViewPending: true,
    canEditActiveVehicle: true,
    canEditActiveVehiclePhoto: true,
    canDeleteActiveVehicle: false,
    canViewUnloading: true,
    canInputQcPhotos: true,
    canProcessUnloading: true,
    canInputQcBrandPalet: true,
    canInputAdminPcsKoli: true,
    canInputSjDo: true,
    canUploadPdfSjDo: true,
    canActionFuSeller: true,
    canInputSlaReason: true,
    canExportPdf: true,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: false,
    canManageBaInbound: true,
    canManageBaTolakan: true,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: false,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: false
  },
  {
    roleName: 'BD Partnership',
    isSystem: false,
    canVerifyBaInbound: false,
    canReceiveGateInSpeakerAlert: false,
    canInputInbound: false,
    canViewPending: false,
    canEditActiveVehicle: false,
    canEditActiveVehiclePhoto: false,
    canDeleteActiveVehicle: false,
    canViewUnloading: false,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: false,
    canInputSlaReason: false,
    canExportPdf: true,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: false,
    canManageBaInbound: false,
    canManageBaTolakan: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: true,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: true,
    canDeleteScheduleInbound: true,
    canRescheduleInbound: true,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: false
  },
  {
    roleName: 'Komandan Security',
    isSystem: false,
    canInputInbound: true,
    canViewPending: true,
    canEditActiveVehicle: true,
    canEditActiveVehiclePhoto: true,
    canDeleteActiveVehicle: true,
    canViewUnloading: false,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: false,
    canInputSlaReason: false,
    canExportPdf: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: false,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: false,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: false,
    canDeleteInboundData: false,
    canManageBaInbound: false,
    canManageBaTolakan: false,
    canVerifyBaInbound: false,
    canReceiveGateInSpeakerAlert: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: false,
    canInputScheduleInbound: false,
    canViewScheduleInbound: false,
    canViewScheduleCalendar: false,
    canViewScheduleTable: false,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: false,
    canCreatePoManual: false,
    canBulkUploadPo: false,
    canEditDeletePo: false,
    canDownloadPdfPo: false,
    canViewFeedbackInbound: false,
    canCreateFuTicket: false,
    canReplyFeedbackChat: false,
    canCloseFuTicket: false,
    canDeleteFuTicket: false
  },
  {
    roleName: 'Security',
    isSystem: false,
    canInputInbound: true,
    canViewPending: true,
    canEditActiveVehicle: true,
    canEditActiveVehiclePhoto: true,
    canDeleteActiveVehicle: false,
    canViewUnloading: false,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: false,
    canInputSlaReason: false,
    canExportPdf: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: false,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: false,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: false,
    canDeleteInboundData: false,
    canManageBaInbound: false,
    canManageBaTolakan: false,
    canVerifyBaInbound: false,
    canReceiveGateInSpeakerAlert: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: false,
    canInputScheduleInbound: false,
    canViewScheduleInbound: false,
    canViewScheduleCalendar: false,
    canViewScheduleTable: false,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: false,
    canCreatePoManual: false,
    canBulkUploadPo: false,
    canEditDeletePo: false,
    canDownloadPdfPo: false,
    canViewFeedbackInbound: false,
    canCreateFuTicket: false,
    canReplyFeedbackChat: false,
    canCloseFuTicket: false,
    canDeleteFuTicket: false
  },
  {
    roleName: 'QC Inbound',
    isSystem: false,
    canInputInbound: false,
    canViewPending: true,
    canEditActiveVehicle: false,
    canEditActiveVehiclePhoto: false,
    canDeleteActiveVehicle: false,
    canViewUnloading: true,
    canInputQcPhotos: true,
    canProcessUnloading: true,
    canInputQcBrandPalet: true,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: true,
    canInputSlaReason: false,
    canExportPdf: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: false,
    canManageBaInbound: true,
    canManageBaTolakan: true,
    canVerifyBaInbound: false,
    canReceiveGateInSpeakerAlert: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: false,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: false,
    canBulkUploadPo: false,
    canEditDeletePo: false,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: false,
    canDeleteFuTicket: false
  },
  {
    roleName: 'Admin Inbound',
    isSystem: false,
    canInputInbound: false,
    canViewPending: false,
    canEditActiveVehicle: false,
    canEditActiveVehiclePhoto: false,
    canDeleteActiveVehicle: false,
    canViewUnloading: true,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: true,
    canInputSjDo: true,
    canUploadPdfSjDo: true,
    canActionFuSeller: true,
    canInputSlaReason: true,
    canExportPdf: true,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: true,
    canDeleteInboundData: false,
    canManageBaInbound: true,
    canManageBaTolakan: true,
    canVerifyBaInbound: true,
    canReceiveGateInSpeakerAlert: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: false,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: true
  },
  {
    roleName: 'Seller',
    isSystem: false,
    canInputInbound: false,
    canViewPending: false,
    canEditActiveVehicle: false,
    canEditActiveVehiclePhoto: false,
    canDeleteActiveVehicle: false,
    canViewUnloading: false,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: false,
    canInputSlaReason: false,
    canExportPdf: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: false,
    canDeleteInboundData: false,
    canManageBaInbound: false,
    canManageBaTolakan: false,
    canVerifyBaInbound: false,
    canReceiveGateInSpeakerAlert: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false,
    canManageMasterSku: true,
    canInputScheduleInbound: true,
    canViewScheduleInbound: true,
    canViewScheduleCalendar: true,
    canViewScheduleTable: true,
    canEditScheduleInbound: true,
    canDeleteScheduleInbound: true,
    canRescheduleInbound: true,
    canExtendedEditScheduleInbound: false,
    canSuperuserEditDeleteSchedule: false,
    canViewCreatePo: true,
    canCreatePoManual: true,
    canBulkUploadPo: true,
    canEditDeletePo: true,
    canDownloadPdfPo: true,
    canViewFeedbackInbound: true,
    canCreateFuTicket: true,
    canReplyFeedbackChat: true,
    canCloseFuTicket: true,
    canDeleteFuTicket: false
  }
];
// Daftar Akun Pengguna Bawaan Sistem & Staf Gudang Operasional Oxygen Commerce
const INITIAL_USERS = [
  { username: 'superuser', password: '123456', fullName: 'Delva Gestio (Superuser)', role: 'Superuser', email: 'delva@oxygencommerce.com', phone: '081200000001', birthDate: '1996-08-08', gender: 'Laki-laki', department: 'Operations Management' },
  { username: 'delvajah', password: 'Ganteng12', fullName: 'Delva Gestio', role: 'Superuser', email: 'delva.gestio@ocommerce.id', phone: '082240119836', birthDate: '1996-08-08', gender: 'Laki-laki', department: 'Supervisor Inbound' },
  { username: 'delva', password: '123456', fullName: 'Delva Gestio', role: 'Superuser', email: 'delva.gestio@oxygencommerce.com', phone: '081200000002', birthDate: '1996-08-08', gender: 'Laki-laki', department: 'Operations Management' },
  { username: 'koordinator', password: '123456', fullName: 'Koordinator Inbound Bekasi', role: 'Koordinator', email: 'koordinator@oxygencommerce.com', phone: '081200000003', birthDate: '1995-05-12', gender: 'Laki-laki', department: 'Inbound Operations' },
  { username: 'koordinator1', password: 'Ganteng12', fullName: 'Robby Rahayu', role: 'Koordinator', email: 'koordinator1@oxygencommerce.com', phone: '081200000003', birthDate: '1995-05-12', gender: 'Laki-laki', department: 'Inbound Operations' },
  { username: 'koordinator2', password: 'Ganteng12', fullName: 'Dwi Adi Saputra', role: 'Koordinator', email: 'koordinator2@oxygencommerce.com', phone: '081200000004', birthDate: '1994-08-20', gender: 'Laki-laki', department: 'Inbound Operations' },
  { username: 'dansec', password: '123456', fullName: 'Komandan Security Gudang', role: 'Komandan Security', email: 'dansec@oxygencommerce.com', phone: '081200000009', birthDate: '1992-06-15', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'sec1', password: '123456', fullName: 'Iqbal Ardiyansah', role: 'Security', email: 'sec1@oxygencommerce.com', phone: '081200000004', birthDate: '1994-03-10', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'sec2', password: '123456', fullName: 'Muslimin', role: 'Security', email: 'sec2@oxygencommerce.com', phone: '081200000005', birthDate: '1995-07-21', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'sec3', password: '123456', fullName: 'Ahmad Sarjani', role: 'Security', email: 'sec3@oxygencommerce.com', phone: '081200000010', birthDate: '1993-09-14', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-MAULANA', password: '123456', fullName: 'Muhammad Maulana', role: 'Security', email: 'mmaul1870@gmail.com', phone: '081228938033', birthDate: '2001-12-31', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-IQBAL', password: '123456', fullName: 'Ikbal Ardiansyah', role: 'Security', email: 'iqbal.sec@oxygencommerce.com', phone: '081228938034', birthDate: '1995-02-14', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-JAHAL', password: '123456', fullName: 'Charlesius Jahal', role: 'Security', email: 'jahal.sec@oxygencommerce.com', phone: '081228938035', birthDate: '1994-06-22', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-MUSLIM', password: '123456', fullName: 'Muslimin', role: 'Security', email: 'muslimin.sec@oxygencommerce.com', phone: '081228938036', birthDate: '1993-04-18', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-FARHAD', password: '123456', fullName: 'Farhad', role: 'Security', email: 'farhad.sec@oxygencommerce.com', phone: '081228938037', birthDate: '1996-10-10', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-SADEWO', password: '123456', fullName: 'Anggi Sadewo', role: 'Security', email: 'sadewo.sec@oxygencommerce.com', phone: '081228938038', birthDate: '1997-01-25', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-YUSUP', password: '123456', fullName: 'Muhamad Yusup', role: 'Security', email: 'yusup.sec@oxygencommerce.com', phone: '081228938039', birthDate: '1998-05-30', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-FARHAN', password: '123456', fullName: 'Muhamad Farhan', role: 'Security', email: 'farhan.sec@oxygencommerce.com', phone: '081228938040', birthDate: '1999-09-09', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-RAHMAT', password: '123456', fullName: 'Rahmat Anggi Mawardi', role: 'Security', email: 'rahmat.sec@oxygencommerce.com', phone: '081228938041', birthDate: '1995-11-11', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'SECURITY-BKI-SANTOSO', password: '123456', fullName: 'Edi Santoso', role: 'Security', email: 'santoso.sec@oxygencommerce.com', phone: '081228938042', birthDate: '1992-03-03', gender: 'Laki-laki', department: 'Security Gudang' },
  { username: 'admin', password: '123456', fullName: 'Admin Inbound Bekasi', role: 'Admin Inbound', email: 'admin.inbound@oxygencommerce.com', phone: '081200000006', birthDate: '1998-11-15', gender: 'Perempuan', department: 'Admin Inbound' },
  { username: 'qc', password: '123456', fullName: 'Tim QC Inbound', role: 'QC Inbound', email: 'qc.inbound@oxygencommerce.com', phone: '081200000007', birthDate: '1997-04-02', gender: 'Laki-laki', department: 'Quality Control Inbound' },
  { username: 'qc1', password: 'Ganteng12', fullName: 'Dimas Arya Laksmana', role: 'QC Inbound', email: 'qc1@oxygencommerce.com', phone: '081200000011', birthDate: '1996-12-05', gender: 'Laki-laki', department: 'Leader Inbound' },
  { username: 'qc2', password: 'Ganteng12', fullName: 'Chairul Hitami', role: 'QC Inbound', email: 'qc2@oxygencommerce.com', phone: '081200000012', birthDate: '1997-07-18', gender: 'Laki-laki', department: 'Quality Control Inbound' },
  { username: 'seller', password: '123456', fullName: 'TnT Beauty Shop', role: 'Seller', email: 'seller@partner.com', phone: '081200000008', birthDate: '1993-01-20', gender: 'Perempuan', department: 'Seller TnT Beauty Shop' }
];
window.INITIAL_ROLES = INITIAL_ROLES;
window.INITIAL_USERS = INITIAL_USERS;

// Escape untuk data buatan user yang dirender lewat innerHTML. Dimuat paling awal agar tersedia di semua modul.
function oxyEscapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Aman dipakai di dalam onclick="fn('...')" maupun teks HTML.
function oxyEscapeJsAttr(value) {
  return oxyEscapeHtml(String(value == null ? '' : value).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}
window.oxyEscapeHtml = oxyEscapeHtml;
window.oxyEscapeJsAttr = oxyEscapeJsAttr;

function getEl(id) {
  return document.getElementById(id);
}

// Penulisan localStorage yang tidak pernah melempar exception.
// Kalau storage penuh (QuotaExceededError) atau storage diblokir browser,
// fungsi ini membuang cache besar yang bisa dipulihkan lalu mencoba sekali lagi.
function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    const isQuota = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
    if (!isQuota) {
      console.warn('Gagal menulis localStorage:', key, e);
      return false;
    }
    // Buang cache besar yang bisa dibangun ulang dari database
    const reclaimable = [
      BA_INBOUND_STORAGE_KEY,
      MASTER_SKU_STORAGE_KEY,
      'oxy_activity_notifications_v153_db7',
      'oxy_fallback_queues',
      EXPORT_PRESETS_STORAGE_KEY
    ];
    reclaimable.forEach(k => { if (k !== key) { try { localStorage.removeItem(k); } catch (e2) {} } });

    // Jika value memuat string base64 gambar yang besar, bersihkan untuk cache lokal
    let payloadToSave = value;
    if (typeof payloadToSave === 'string' && payloadToSave.includes('data:image/')) {
      try {
        payloadToSave = payloadToSave.replace(/data:image\/[^;]+;base64,[^"'\s,}]+/g, '');
      } catch (eClean) {}
    }

    try {
      localStorage.setItem(key, payloadToSave);
      return true;
    } catch (e3) {
      // Jika kapasitas penyimpanan browser tetap penuh, catat log informatif tanpa error
      console.info(`[Storage Telemetry] Kuota localStorage browser penuh untuk ${key}. Data aktif disimpan di MySQL & memory.`);
      return false;
    }
  }
}

// Simpan sesi login tanpa risiko gagal diam-diam (akar "tiba-tiba ke Portal Login")
function persistSession(user) {
  if (!user) return false;
  return safeSetItem(SESSION_STORAGE_KEY, JSON.stringify(user));
}

function readSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return (parsed && parsed.username) ? parsed : null;
  } catch (e) {
    return null;
  }
}

// Menyaring daftar nama (mis. PIC Inbound) agar tidak duplikat walau beda huruf besar/kecil.
// Menjaga urutan kemunculan pertama dan merapikan spasi.
function dedupeNameList(values) {
  const seen = new Map();
  (Array.isArray(values) ? values : [values]).forEach(value => {
    String(value || '').split(',').forEach(part => {
      const clean = part.trim().replace(/\s+/g, ' ').toUpperCase();
      if (!clean) return;
      const key = clean.toLocaleLowerCase('id-ID');
      if (!seen.has(key)) seen.set(key, clean);
    });
  });
  return Array.from(seen.values());
}

function getTodayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatIndonesianDateDisplay(dateInput) {
  if (!dateInput) return '-';
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (!trimmed) return '-';
    // Format YYYY-MM-DD (dengan atau tanpa jam)
    const matchIso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchIso) {
      const y = parseInt(matchIso[1], 10);
      const m = parseInt(matchIso[2], 10) - 1;
      const d = parseInt(matchIso[3], 10);
      return `${d} ${months[m] || ''} ${y}`;
    }
    // Format DD-MM-YYYY atau DD/MM/YYYY
    const matchDmy = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (matchDmy) {
      const d = parseInt(matchDmy[1], 10);
      const m = parseInt(matchDmy[2], 10) - 1;
      const y = parseInt(matchDmy[3], 10);
      return `${d} ${months[m] || ''} ${y}`;
    }
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput || '-');
  return `${d.getDate()} ${months[d.getMonth()] || ''} ${d.getFullYear()}`;
}

window.formatIndonesianDateDisplay = formatIndonesianDateDisplay;

function formatIndonesianFullDayDateDisplay(dateInput) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  let dObj = null;
  if (typeof dateInput === 'string') {
    const matchIso = dateInput.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchIso) {
      dObj = new Date(parseInt(matchIso[1], 10), parseInt(matchIso[2], 10) - 1, parseInt(matchIso[3], 10));
    }
  }
  if (!dObj || isNaN(dObj.getTime())) {
    dObj = dateInput instanceof Date ? dateInput : new Date();
  }
  return `${days[dObj.getDay()]}, ${dObj.getDate()} ${months[dObj.getMonth()]} ${dObj.getFullYear()}`;
}
window.formatIndonesianFullDayDateDisplay = formatIndonesianFullDayDateDisplay;
window.isArmadaRejected = isArmadaRejected;

function formatDateTimeFull(d) {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) {
    d = d ? new Date(d) : new Date();
  }
  if (isNaN(d.getTime())) {
    d = new Date();
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function parseTimestamp(str) {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
  const clean = String(str).trim().replace(' ', 'T');
  let d = new Date(clean);
  if (!isNaN(d.getTime())) return d;
  const parts = String(str).trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (parts) {
    d = new Date(
      Number(parts[1]),
      Number(parts[2]) - 1,
      Number(parts[3]),
      Number(parts[4] || 0),
      Number(parts[5] || 0),
      Number(parts[6] || 0)
    );
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

function formatDurationHMS(totalSec) {
  if (totalSec < 0 || isNaN(totalSec)) totalSec = 0;
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isArmadaRejected(r) {
  if (!r) return false;
  const st = String(r.status || '').trim().toLowerCase();
  const unl = String(r.unloadingStatus || '').trim().toLowerCase();
  const gateSt = String(r.statusGate || '').trim().toLowerCase();
  return (
    st === 'tolak' ||
    st === 'ditolak' ||
    st.includes('tolak') ||
    unl === 'armada ditolak' ||
    unl.includes('tolak') ||
    gateSt === 'tolak' ||
    gateSt === 'ditolak' ||
    gateSt.includes('tolak')
  );
}

function hasRecordUnloadingActivity(r) {
  if (!r || isArmadaRejected(r)) return false;
  return Boolean(
    r.waktuStartUnloading ||
    r.waktuFinishUnloading ||
    r.hasFotoStart ||
    r.hasFotoFinish ||
    r.hasFotoBarang ||
    r.hasFotoDokumen ||
    (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) ||
    (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')) ||
    (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')) ||
    (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')) ||
    (r.unloadingStatus && r.unloadingStatus !== 'Menunggu Bongkar' && r.unloadingStatus !== 'Armada Ditolak')
  );
}

function hasRecordUnloadingProgress(r) {
  if (!r || isArmadaRejected(r)) return false;
  return Boolean(
    r.waktuStartUnloading ||
    r.waktuFinishUnloading ||
    r.hasFotoStart ||
    r.hasFotoFinish ||
    r.hasFotoBarang ||
    r.hasFotoDokumen ||
    (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) ||
    (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')) ||
    (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')) ||
    (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')) ||
    (r.unloadingStatus && r.unloadingStatus !== 'Menunggu Bongkar' && r.unloadingStatus !== 'Armada Ditolak')
  );
}

function getSavedDailyMaxSeqForDate(dateStr) {
  if (typeof window !== 'undefined' && typeof window.getSavedDailyMaxSeqForDate === 'function' && window.getSavedDailyMaxSeqForDate !== getSavedDailyMaxSeqForDate) {
    return window.getSavedDailyMaxSeqForDate(dateStr);
  }
  if (!dateStr) return 0;
  const val = parseInt(localStorage.getItem(DAILY_MAX_SEQ_STORAGE_PREFIX + dateStr) || '0', 10);
  return isNaN(val) ? 0 : val;
}

function setSavedDailyMaxSeqForDate(dateStr, seqNum) {
  if (typeof window !== 'undefined' && typeof window.setSavedDailyMaxSeqForDate === 'function' && window.setSavedDailyMaxSeqForDate !== setSavedDailyMaxSeqForDate) {
    return window.setSavedDailyMaxSeqForDate(dateStr, seqNum);
  }
  if (!dateStr) return;
  const cleanNum = Math.max(0, parseInt(seqNum || 0, 10) || 0);
  localStorage.setItem(DAILY_MAX_SEQ_STORAGE_PREFIX + dateStr, String(cleanNum));
}

function recalculateDailyMaxSeqForDate(dateStr, remainingRecordsList = allRecords) {
  if (typeof window !== 'undefined' && typeof window.recalculateDailyMaxSeqForDate === 'function' && window.recalculateDailyMaxSeqForDate !== recalculateDailyMaxSeqForDate) {
    return window.recalculateDailyMaxSeqForDate(dateStr, remainingRecordsList);
  }
  if (!dateStr) return 0;
  let maxRemaining = 0;
  const list = Array.isArray(remainingRecordsList) ? remainingRecordsList : allRecords;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (r && r.tanggal === dateStr) {
      const num = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10) || 0;
      if (num > maxRemaining) maxRemaining = num;
    }
  }
  setSavedDailyMaxSeqForDate(dateStr, maxRemaining);
  return maxRemaining;
}

function lockDailySeqBeforeDelete(record) {
  if (typeof window !== 'undefined' && typeof window.lockDailySeqBeforeDelete === 'function' && window.lockDailySeqBeforeDelete !== lockDailySeqBeforeDelete) {
    return window.lockDailySeqBeforeDelete(record);
  }
  if (!record || !record.tanggal) return;
  const seq = parseInt(String(record.noAntrian).replace(/\D/g, ''), 10) || 0;
  const currentMax = getSavedDailyMaxSeqForDate(record.tanggal);
  if (seq > currentMax) {
    setSavedDailyMaxSeqForDate(record.tanggal, seq);
  }
}

function getNextDailyQueueNumber() {
  if (typeof window !== 'undefined' && typeof window.getNextDailyQueueNumber === 'function' && window.getNextDailyQueueNumber !== getNextDailyQueueNumber) {
    return window.getNextDailyQueueNumber();
  }
  const today = getTodayDateStr();
  let savedMax = getSavedDailyMaxSeqForDate(today);
  const records = (Array.isArray(allRecords) && allRecords.length > 0)
    ? allRecords
    : ((typeof window !== 'undefined' && Array.isArray(window.allRecords)) ? window.allRecords : []);
  const usedNumbers = new Set();
  let maxRecSeq = 0;
  let todayRecordsCount = 0;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r && r.tanggal === today) {
      todayRecordsCount++;
      const num = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10);
      if (!isNaN(num) && num > 0) {
        usedNumbers.add(num);
        if (num > maxRecSeq) maxRecSeq = num;
      }
    }
  }

  // Rekonsiliasi Otomatis (Self-Healing Sequence)
  if (todayRecordsCount > 0 && savedMax > maxRecSeq) {
    savedMax = maxRecSeq;
    setSavedDailyMaxSeqForDate(today, savedMax);
  } else if (todayRecordsCount === 0 && savedMax === 0 && records.length > 0) {
    setSavedDailyMaxSeqForDate(today, 0);
  }

  let nextSeq = Math.max(savedMax, maxRecSeq) + 1;
  while (usedNumbers.has(nextSeq)) {
    nextSeq++;
  }
  return String(nextSeq).padStart(3, '0');
}

function rebuildRecordsIndexAndCache() {
  recordByIdMap.clear();
  supplierSequenceCache.clear();
  activeRecordsCache = [];
  const supplierDayGroups = new Map();

  for (let i = 0; i < allRecords.length; i++) {
    const r = allRecords[i];
    if (!r) continue;
    if (r.id) recordByIdMap.set(String(r.id).trim(), r);
    if (r.status === 'Masuk') activeRecordsCache.push(r);

    if (r.status !== 'Tolak' && r.namaSupplier && r.tanggal) {
      const cleanSupp = String(r.namaSupplier).trim().toUpperCase();
      const groupKey = `${r.tanggal}__${cleanSupp}`;
      if (!supplierDayGroups.has(groupKey)) {
        supplierDayGroups.set(groupKey, []);
      }
      supplierDayGroups.get(groupKey).push(r);
    }
  }

  supplierDayGroups.forEach((groupList) => {
    if (groupList.length > 1) {
      groupList.sort((a, b) => {
        const seqA = parseInt(String(a.noAntrian).replace(/\D/g, ''), 10) || 0;
        const seqB = parseInt(String(b.noAntrian).replace(/\D/g, ''), 10) || 0;
        return seqA !== seqB ? seqA - seqB : (a.createdAtMs || 0) - (b.createdAtMs || 0);
      });
      groupList.forEach((rec, idx) => {
        supplierSequenceCache.set(String(rec.id), `${rec.namaSupplier} (Armada ke-${idx + 1})`);
      });
    }
  });
}

function findRecordByIdRobust(recordId) {
  if (!recordId) return null;
  const target = String(recordId).trim();
  if (recordByIdMap && typeof recordByIdMap.has === 'function' && recordByIdMap.has(target)) {
    return recordByIdMap.get(target);
  }
  const list = Array.isArray(allRecords) ? allRecords : [];
  return list.find(x => x && String(x.id || '').trim() === target) ||
         list.find(x => x && (String(x.noPolisi || '').trim() === target || String(x.noAntrian || '').trim() === target)) ||
         null;
}

function getSupplierDisplayWithSequence(record) {
  if (!record || !record.namaSupplier) return '-';
  const cached = supplierSequenceCache.get(String(record.id));
  return cached || record.namaSupplier;
}

// ============================================================================
// KOMPONEN BERSAMA: BAR PENCARIAN + FILTER BEKU (STICKY)
// - Desktop: panel menempel (sticky) di atas konten saat halaman di-scroll.
// - Smartphone: panel otomatis disembunyikan & hanya muncul lewat tombol
//   toggle agar tidak menutupi isi tabel/daftar.
// ============================================================================
const COMPACT_FILTER_STORAGE_KEY = 'oxy_compact_filter_state_v151';
const COMPACT_FILTER_SCOPES = ['monitor', 'unloading', 'ba', 'export', 'pdf', 'delete', 'mastersku', 'schedule'];

function getCompactFilterState() {
  let state = {};
  try {
    const raw = localStorage.getItem(COMPACT_FILTER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object') state = parsed;
  } catch (e) {
    state = {};
  }
  // Default smartphone: panel ditutup agar konten utama tidak tertutup.
  COMPACT_FILTER_SCOPES.forEach(scope => {
    if (!Object.prototype.hasOwnProperty.call(state, scope)) {
      state[scope] = { collapsed: true };
    }
  });
  return state;
}

function saveCompactFilterState(scope, collapsed) {
  try {
    const state = getCompactFilterState();
    state[scope] = { collapsed: !!collapsed };
    localStorage.setItem(COMPACT_FILTER_STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    /* storage penuh / diblokir: abaikan, state hanya komponen visual */
  }
}

function applyCompactFilterState(scope) {
  const panel = getEl(`${scope}SearchFilter`);
  const toggle = getEl(`mobile${scope.charAt(0).toUpperCase() + scope.slice(1)}FilterToggle`);
  if (!panel) return;

  const isMobile = () => window.matchMedia('(max-width: 640px)').matches;

  if (isMobile()) {
    // Di smartphone: tombol toggle selalu tampil, panel mengikuti state tersimpan.
    if (toggle) {
      toggle.classList.remove('hidden');
      toggle.classList.add('flex');
    }
    const collapsed = !!((getCompactFilterState()[scope] || {}).collapsed);
    panel.setAttribute('data-collapsed', collapsed ? 'true' : 'false');
    if (toggle) toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  } else {
    // Di desktop: panel selalu terlihat & menempel, tombol disembunyikan.
    panel.setAttribute('data-collapsed', 'false');
    if (toggle) {
      toggle.classList.add('hidden');
      toggle.classList.remove('flex');
      toggle.setAttribute('aria-expanded', 'true');
    }
  }
}

function toggleCompactFilter(scope) {
  const panel = getEl(`${scope}SearchFilter`);
  const toggle = getEl(`mobile${scope.charAt(0).toUpperCase() + scope.slice(1)}FilterToggle`);
  if (!panel) return;
  const collapsed = panel.getAttribute('data-collapsed') === 'true';
  const nextCollapsed = !collapsed;
  panel.setAttribute('data-collapsed', nextCollapsed ? 'true' : 'false');
  if (toggle) toggle.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
  saveCompactFilterState(scope, nextCollapsed);
}

function syncAllCompactFilters() {
  COMPACT_FILTER_SCOPES.forEach(scope => applyCompactFilterState(scope));
}

window.addEventListener('resize', () => {
  syncAllCompactFilters();
});

// Terapkan state awal setelah DOM siap.
document.addEventListener('DOMContentLoaded', () => {
  syncSidebarTopOffset();
  syncAllCompactFilters();
  initSidebarTouchSwipeGesture();
  initDesktopSidebarDragController();
  // Sesuai instruksi: default sidebar tertutup saat masuk aplikasi / refresh browser
  if (typeof updateDesktopSidebarLayout === 'function') {
    updateDesktopSidebarLayout(false);
  }
});

function syncSidebarTopOffset() {
  const headerEl = document.querySelector('header.oxygen-ribbon');
  const sidebar = getEl('appSidebar');
  const backdrop = getEl('sidebarBackdrop');
  if (!headerEl) return;
  const fallbackHeight = (typeof window !== 'undefined' && window.innerWidth < 1024) ? 56 : 64;
  const headerHeight = headerEl.offsetHeight || fallbackHeight;
  if (sidebar) sidebar.style.top = `${headerHeight}px`;
  if (backdrop) backdrop.style.top = `${headerHeight}px`;
  document.documentElement.style.setProperty('--oxy-sticky-top', `${headerHeight}px`);
}

window.addEventListener('resize', () => {
  syncSidebarTopOffset();
  const sidebar = getEl('appSidebar');
  const isOpen = Boolean(sidebar && !sidebar.classList.contains('-translate-x-full'));
  updateDesktopSidebarLayout(isOpen);
});

function updateDesktopSidebarLayout(isOpen) {
  const sidebar = getEl('appSidebar');
  const headerEl = document.querySelector('header.oxygen-ribbon');
  const mainEl = getEl('mainAppContent');
  const footerEl = getEl('appMainFooter');
  const backdrop = getEl('sidebarBackdrop');
  const edgeBtn = getEl('sidebarEdgeToggleBtn');
  const edgeIcon = getEl('sidebarEdgeToggleIcon');
  const headerToggleBtn = getEl('btnHeaderSidebarToggle');
  const headerToggleIcon = getEl('btnHeaderSidebarToggleIcon');
  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
  const expandedEls = document.querySelectorAll('.sidebar-expanded-only');
  const collapsedEls = document.querySelectorAll('.sidebar-collapsed-only');

  // Pastikan headerEl tidak pernah bergeser agar logo di header tetap di tempat yang sama
  if (headerEl) {
    headerEl.classList.remove('lg:ml-72', 'lg:pl-72');
  }

  // Document body tidak memakai lg:pl-72 agar posisi header tetap solid
  if (document.body) {
    document.body.classList.toggle('oxy-sidebar-open', Boolean(isOpen && currentUser));
    document.body.classList.remove('lg:pl-72', 'lg:pl-20');
  }

  // Konten utama & footer menyesuaikan animasi padding dengan jarak proporsional (18rem sidebar + 2rem ruang napas)
  if (mainEl) {
    mainEl.classList.remove('lg:pl-72');
    if (isDesktop && isOpen && currentUser) {
      mainEl.style.paddingLeft = 'calc(18rem + 2rem)';
      mainEl.style.paddingRight = '2rem';
    } else {
      mainEl.style.paddingLeft = '';
      mainEl.style.paddingRight = '';
    }
  }
  if (footerEl) {
    footerEl.classList.remove('lg:pl-72');
    if (isDesktop && isOpen && currentUser) {
      footerEl.style.paddingLeft = 'calc(18rem + 2rem)';
      footerEl.style.paddingRight = '2rem';
    } else {
      footerEl.style.paddingLeft = '';
      footerEl.style.paddingRight = '';
    }
  }

  if (sidebar) {
    sidebar.classList.remove('w-20');
    sidebar.classList.add('w-72');
    expandedEls.forEach(el => el.classList.remove('hidden'));
    collapsedEls.forEach(el => {
      el.classList.add('hidden');
      el.classList.remove('flex');
    });

    if (isOpen && currentUser) {
      sidebar.classList.remove('-translate-x-full');
      sidebar.classList.add('translate-x-0');
    } else {
      sidebar.classList.add('-translate-x-full');
      sidebar.classList.remove('translate-x-0');
    }
  }

  if (headerToggleBtn) {
    headerToggleBtn.setAttribute('data-open', isOpen ? 'true' : 'false');
    headerToggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    headerToggleBtn.title = isOpen ? 'Tutup Sidebar Menu (Hide)' : 'Buka Sidebar Menu';
  }

  // Icon toggle interaktif:
  // - Belum muncul sidebar (ditutup/hide) -> strip 3 ('menu')
  // - Sudah muncul sidebar (terbuka) -> arah ke kiri ('menu_open')
  if (headerToggleIcon) {
    headerToggleIcon.textContent = isOpen ? 'menu_open' : 'menu';
  }

  const gripLine = getEl('sidebarEdgeGripLine');
  if (edgeBtn) {
    edgeBtn.setAttribute('data-open', isOpen ? 'true' : 'false');
    edgeBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    edgeBtn.title = isOpen ? 'Tutup Sidebar (Klik atau Geser ke Kiri)' : 'Buka Sidebar (Klik atau Geser ke Kanan)';
    if (currentUser && isDesktop) {
      edgeBtn.classList.remove('hidden');
      edgeBtn.classList.add('flex');
      edgeBtn.style.left = isOpen ? '288px' : '0px';
    } else {
      edgeBtn.classList.add('hidden');
      edgeBtn.classList.remove('flex');
      edgeBtn.style.left = '0px';
    }
  }
  if (edgeIcon) {
    if (isOpen) {
      edgeIcon.className = 'fa-solid fa-chevron-left text-[9px] text-white opacity-90 group-hover:opacity-100 transition-all duration-200';
      if (gripLine) gripLine.classList.add('hidden');
    } else {
      edgeIcon.className = 'fa-solid fa-chevron-right text-[9px] text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200';
      if (gripLine) gripLine.classList.remove('hidden');
    }
  }

  if (backdrop) {
    if (isDesktop || !isOpen || !currentUser) {
      backdrop.classList.add('hidden');
    } else {
      backdrop.classList.remove('hidden');
    }
  }

  // Pada mobile drawer, tutup dropdown notifikasi bila terbuka agar tidak bertumpuk di atas sidebar
  if (!isDesktop && isOpen && currentUser) {
    const notifDrop = getEl('headerNotificationDropdown');
    if (notifDrop) notifDrop.classList.add('hidden');
  }
}

function handleHeaderLogoClick(event) {
  if (event) event.stopPropagation();
  if (!currentUser) return;
  if (typeof switchTab === 'function') {
    switchTab('home');
  }
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    closeSidebarExplicit();
  }
}

function toggleSidebar(forceOpen) {
  if (!currentUser) return;
  const sidebar = getEl('appSidebar');
  if (!sidebar) return;
  syncSidebarTopOffset();
  const isCurrentlyClosed = sidebar.classList.contains('-translate-x-full');
  const willOpen = typeof forceOpen === 'boolean' ? forceOpen : isCurrentlyClosed;
  if (willOpen) {
    updateDesktopSidebarLayout(true);
  } else {
    closeSidebarExplicit();
  }
}

function closeSidebarExplicit() {
  updateDesktopSidebarLayout(false);
}

function handleSidebarOutsideClick(event) {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) return;
  const sidebar = getEl('appSidebar');
  const logoBtn = getEl('btnHeaderLogo');
  const toggleBtn = getEl('btnMenuToggle');
  const headerToggleBtn = getEl('btnHeaderSidebarToggle');
  const edgeToggleBtn = getEl('sidebarEdgeToggleBtn');
  if (!sidebar || sidebar.classList.contains('-translate-x-full')) return;

  // Jika klik berada di dalam sidebar atau tombol pembuka, jangan tutup
  if (
    sidebar.contains(event.target) ||
    (logoBtn && logoBtn.contains(event.target)) ||
    (toggleBtn && toggleBtn.contains(event.target)) ||
    (headerToggleBtn && headerToggleBtn.contains(event.target)) ||
    (edgeToggleBtn && edgeToggleBtn.contains(event.target))
  ) {
    return;
  }

  closeSidebarExplicit();
}

document.addEventListener('click', handleSidebarOutsideClick, true);

// Fitur Slide / Swipe Gesture pada View Mobile untuk Membuka & Menutup Sidebar
function initSidebarTouchSwipeGesture() {
  if (typeof document === 'undefined') return;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchCurrentX = 0;
  let isEdgeSwipeCandidate = false;
  let isCloseSwipeCandidate = false;

  document.addEventListener('touchstart', (e) => {
    if (!currentUser) return;
    if (!e.touches || e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchCurrentX = touchStartX;

    const sidebar = getEl('appSidebar');
    if (!sidebar) return;
    const isClosed = sidebar.classList.contains('-translate-x-full');

    // Buka dengan slide dari tepi kiri layar (<= 34px dari tepi kiri)
    isEdgeSwipeCandidate = isClosed && touchStartX <= 34;
    // Tutup dengan slide ke kiri ketika sidebar sedang terbuka
    isCloseSwipeCandidate = !isClosed && touchStartX <= 320;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!isEdgeSwipeCandidate && !isCloseSwipeCandidate) return;
    if (!e.touches || e.touches.length !== 1) return;
    touchCurrentX = e.touches[0].clientX;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!isEdgeSwipeCandidate && !isCloseSwipeCandidate) return;
    const changed = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
    const endX = changed ? changed.clientX : touchCurrentX;
    const endY = changed ? changed.clientY : touchStartY;
    const deltaX = endX - touchStartX;
    const deltaY = endY - touchStartY;

    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
      if (isEdgeSwipeCandidate && deltaX > 48) {
        toggleSidebar(true);
      } else if (isCloseSwipeCandidate && deltaX < -52) {
        closeSidebarExplicit();
      }
    }

    isEdgeSwipeCandidate = false;
    isCloseSwipeCandidate = false;
  }, { passive: true });
}

// Fitur Interaktif Buka/Tutup Sidebar Desktop (Opsi 4): Klik langsung atau Slide / Drag halus real-time
function initDesktopSidebarDragController() {
  if (typeof document === 'undefined') return;
  const edgeBtn = getEl('sidebarEdgeToggleBtn');
  const sidebar = getEl('appSidebar');
  if (!edgeBtn || !sidebar) return;

  let isPointerDown = false;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let isInitiallyOpen = false;
  let currentDeltaX = 0;
  let wasHandledByPointer = false;
  const SIDEBAR_WIDTH = 288; // 18rem = 288px

  edgeBtn.addEventListener('pointerdown', (e) => {
    if (!currentUser) return;
    if (window.innerWidth < 1024) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    isPointerDown = true;
    isDragging = false;
    startX = e.clientX;
    startY = e.clientY;
    currentDeltaX = 0;
    isInitiallyOpen = !sidebar.classList.contains('-translate-x-full');

    try {
      edgeBtn.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  edgeBtn.addEventListener('pointermove', (e) => {
    if (!isPointerDown) return;
    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;

    if (!isDragging) {
      if (Math.abs(deltaX) >= 5 && Math.abs(deltaX) > Math.abs(deltaY)) {
        isDragging = true;
        // Nonaktifkan transisi CSS sementara agar dragging halus tanpa lag
        sidebar.style.transition = 'none';
        edgeBtn.style.transition = 'none';
        sidebar.classList.remove('-translate-x-full');
        sidebar.classList.remove('w-20');
        sidebar.classList.add('w-72');
      } else {
        return;
      }
    }

    currentDeltaX = deltaX;

    let targetX = 0;
    if (isInitiallyOpen) {
      targetX = Math.max(0, Math.min(SIDEBAR_WIDTH, SIDEBAR_WIDTH + deltaX));
    } else {
      targetX = Math.max(0, Math.min(SIDEBAR_WIDTH, deltaX));
    }

    // Posisi sidebar dan tombol mengikuti gerakan kursor secara real-time
    sidebar.style.transform = `translateX(${targetX - SIDEBAR_WIDTH}px)`;
    edgeBtn.style.left = `${targetX}px`;
  });

  const handlePointerEnd = (e) => {
    if (!isPointerDown) return;
    isPointerDown = false;

    try {
      if (edgeBtn.hasPointerCapture(e.pointerId)) {
        edgeBtn.releasePointerCapture(e.pointerId);
      }
    } catch (_) {}

    // Bersihkan style inline saat dilepas agar transisi normal berjalan kembali
    sidebar.style.transition = '';
    sidebar.style.transform = '';
    edgeBtn.style.transition = '';

    if (!isDragging) {
      // Klik biasa: toggle status sidebar
      wasHandledByPointer = true;
      toggleSidebar();
      setTimeout(() => { wasHandledByPointer = false; }, 150);
      return;
    }

    isDragging = false;
    wasHandledByPointer = true;
    setTimeout(() => { wasHandledByPointer = false; }, 150);

    // Evaluasi ambang batas pergeseran (threshold 35px)
    const threshold = 35;
    if (isInitiallyOpen) {
      if (currentDeltaX < -threshold) {
        updateDesktopSidebarLayout(false);
      } else {
        updateDesktopSidebarLayout(true);
      }
    } else {
      if (currentDeltaX > threshold) {
        updateDesktopSidebarLayout(true);
      } else {
        updateDesktopSidebarLayout(false);
      }
    }
  };

  edgeBtn.addEventListener('pointerup', handlePointerEnd);
  edgeBtn.addEventListener('pointercancel', handlePointerEnd);

  // Cegah benturan event click ganda dan tangani trigger keyboard (Enter / Space)
  edgeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wasHandledByPointer) return;
    if (!currentUser || window.innerWidth < 1024) return;
    toggleSidebar();
  });
}
if (typeof window !== 'undefined') {
  window.initDesktopSidebarDragController = initDesktopSidebarDragController;
}

function showAuthAlert(msg, isSuccess) {
  const cls = `mb-4 p-3 rounded-xl text-xs font-bold ${isSuccess ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`;
  ['authAlert', 'authAlertMobile'].forEach((id) => {
    const el = getEl(id);
    if (!el) return;
    el.textContent = msg;
    el.className = cls;
    el.classList.remove('hidden');
  });
}

function hideAuthAlerts() {
  ['authAlert', 'authAlertMobile'].forEach((id) => {
    const el = getEl(id);
    if (el) el.classList.add('hidden');
  });
}
if (typeof window !== 'undefined') {
  window.hideAuthAlerts = hideAuthAlerts;
}

function showFormAlert(msg, isSuccess) {
  const el = getEl('formAlert');
  if (!el) return;
  el.textContent = msg;
  el.className = `p-3.5 rounded-xl text-xs font-bold ${isSuccess ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 6000);
}

// ============================================================================
// CUSTOM IFRAME-SAFE MODAL CONFIRM, PROMPT & TOAST NOTIFICATION
// ============================================================================
function ensureCustomDialogContainers() {
  if (!document.body) return;
  if (!getEl('oxyCustomToastContainer')) {
    const toastWrap = document.createElement('div');
    toastWrap.id = 'oxyCustomToastContainer';
    toastWrap.className = 'fixed top-4 right-4 z-[110] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0';
    document.body.appendChild(toastWrap);
  }

  if (!getEl('oxyCustomConfirmModal')) {
    const modalWrap = document.createElement('div');
    modalWrap.id = 'oxyCustomConfirmModal';
    modalWrap.className = 'fixed inset-0 bg-slate-900/65 backdrop-blur-xs hidden items-center justify-center z-[105] p-4';
    modalWrap.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
        <div class="flex items-start gap-3.5">
          <div id="oxyConfirmIconBox" class="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-lg shrink-0">
            <i id="oxyConfirmIcon" class="fa-solid fa-trash-can"></i>
          </div>
          <div class="min-w-0 flex-1">
            <h3 id="oxyConfirmTitle" class="font-extrabold text-base text-slate-800 leading-snug">Konfirmasi Tindakan</h3>
            <p id="oxyConfirmMessage" class="text-xs text-slate-600 mt-1.5 whitespace-pre-line leading-relaxed"></p>
          </div>
        </div>
        <div id="oxyPromptInputWrap" class="hidden pt-1">
          <input type="text" id="oxyPromptInput"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold uppercase focus:ring-2 focus:ring-[#0077d8] outline-none">
        </div>
        <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button type="button" id="oxyConfirmCancelBtn"
            class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer">
            Batal
          </button>
          <button type="button" id="oxyConfirmOkBtn"
            class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-check"></i>
            <span id="oxyConfirmOkText">Ya, Lanjutkan</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modalWrap);
  }
}

function showCustomToast(message, isSuccess = true) {
  if (!document.body) return;
  ensureCustomDialogContainers();
  const container = getEl('oxyCustomToastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl shadow-xl border text-xs font-bold transition-all duration-300 ${
    isSuccess
      ? 'bg-emerald-950/95 text-white border-emerald-500/40'
      : 'bg-rose-950/95 text-white border-rose-500/40'
  }`;
  toast.innerHTML = `
    <i class="fa-solid ${isSuccess ? 'fa-circle-check text-emerald-400' : 'fa-circle-exclamation text-rose-400'} text-base mt-0.5 shrink-0"></i>
    <div class="flex-1 whitespace-pre-line leading-relaxed">${oxyEscapeHtml(message || '')}</div>
    <button type="button" class="text-white/60 hover:text-white text-sm leading-none font-extrabold ml-1 cursor-pointer">&times;</button>
  `;
  const closeBtn = toast.querySelector('button');
  if (closeBtn) {
    closeBtn.onclick = () => toast.remove();
  }
  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.remove();
  }, 4500);
}

window.alert = function (msg) {
  const str = String(msg || '');
  const isErr = /gagal|ditolak|salah|tidak|kosong|wajib/i.test(str) && !/berhasil|selesai/i.test(str);
  showCustomToast(str, !isErr);
};

function showCustomConfirm({
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan?',
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  isDanger = true,
  icon = null,
  iconBoxClass = null,
  okBtnClass = null
} = {}) {
  ensureCustomDialogContainers();
  return new Promise((resolve) => {
    const modal = getEl('oxyCustomConfirmModal');
    const titleEl = getEl('oxyConfirmTitle');
    const msgEl = getEl('oxyConfirmMessage');
    const iconBox = getEl('oxyConfirmIconBox');
    const iconEl = getEl('oxyConfirmIcon');
    const promptWrap = getEl('oxyPromptInputWrap');
    const okBtn = getEl('oxyConfirmOkBtn');
    const okText = getEl('oxyConfirmOkText');
    const cancelBtn = getEl('oxyConfirmCancelBtn');

    if (!modal || !okBtn || !cancelBtn) {
      resolve(true);
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (promptWrap) promptWrap.classList.add('hidden');
    if (okText) okText.textContent = confirmText;
    cancelBtn.textContent = cancelText;

    if (iconBoxClass) {
      if (iconBox) iconBox.className = iconBoxClass;
    } else if (isDanger) {
      if (iconBox) iconBox.className = 'w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-lg shrink-0';
    } else {
      if (iconBox) iconBox.className = 'w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-lg shrink-0';
    }

    if (icon) {
      if (iconEl) iconEl.className = icon;
    } else if (isDanger) {
      if (iconEl) iconEl.className = 'fa-solid fa-trash-can';
    } else {
      if (iconEl) iconEl.className = 'fa-solid fa-rotate-left';
    }

    if (okBtnClass) {
      okBtn.className = okBtnClass;
    } else if (isDanger) {
      okBtn.className = 'px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer';
    } else {
      okBtn.className = 'px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer';
    }

    const cleanup = (result) => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  });
}

function showCustomPrompt({
  title = 'Input Konfirmasi',
  message = 'Masukkan catatan:',
  defaultValue = '',
  confirmText = 'Simpan',
  cancelText = 'Batal'
} = {}) {
  ensureCustomDialogContainers();
  return new Promise((resolve) => {
    const modal = getEl('oxyCustomConfirmModal');
    const titleEl = getEl('oxyConfirmTitle');
    const msgEl = getEl('oxyConfirmMessage');
    const iconBox = getEl('oxyConfirmIconBox');
    const iconEl = getEl('oxyConfirmIcon');
    const promptWrap = getEl('oxyPromptInputWrap');
    const promptInput = getEl('oxyPromptInput');
    const okBtn = getEl('oxyConfirmOkBtn');
    const okText = getEl('oxyConfirmOkText');
    const cancelBtn = getEl('oxyConfirmCancelBtn');

    if (!modal || !okBtn || !cancelBtn || !promptInput) {
      resolve(defaultValue);
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (promptWrap) promptWrap.classList.remove('hidden');
    promptInput.value = defaultValue;
    if (okText) okText.textContent = confirmText;
    cancelBtn.textContent = cancelText;

    if (iconBox) iconBox.className = 'w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg shrink-0';
    if (iconEl) iconEl.className = 'fa-solid fa-check-double';
    okBtn.className = 'px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer';

    const cleanup = (result) => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      if (promptWrap) promptWrap.classList.add('hidden');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => cleanup(promptInput.value);
    cancelBtn.onclick = () => cleanup(null);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => promptInput.focus(), 50);
  });
}

function getVehicleTypeBadgeInfo(tipeKendaraan) {
  const t = String(tipeKendaraan || '').toUpperCase().trim();
  if (t.includes('MOTOR') || t.includes('KURIR')) {
    return {
      icon: 'fa-motorcycle',
      colorClass: 'bg-purple-50 text-purple-800 border-purple-200',
      iconColor: 'text-purple-600',
      label: tipeKendaraan || 'MOTOR / KURIR'
    };
  }
  if (t.includes('MOBIL PRIBADI') || t.includes('MPV') || t.includes('SEDAN')) {
    return {
      icon: 'fa-car-side',
      colorClass: 'bg-teal-50 text-teal-800 border-teal-200',
      iconColor: 'text-teal-600',
      label: tipeKendaraan || 'MOBIL PRIBADI'
    };
  }
  if (t.includes('BLINDVAN') || t.includes('VAN')) {
    return {
      icon: 'fa-van-shuttle',
      colorClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
      iconColor: 'text-cyan-600',
      label: tipeKendaraan || 'BLINDVAN'
    };
  }
  if (t.includes('PICKUP') || t.includes('BOX KECIL')) {
    return {
      icon: 'fa-truck-pickup',
      colorClass: 'bg-sky-50 text-sky-800 border-sky-200',
      iconColor: 'text-sky-600',
      label: tipeKendaraan || 'PICKUP'
    };
  }
  if (t.includes('CDE') || t.includes('ENGKEL')) {
    return {
      icon: 'fa-truck',
      colorClass: 'bg-blue-50 text-blue-800 border-blue-200',
      iconColor: 'text-blue-600',
      label: tipeKendaraan || 'CDE (ENGKEL)'
    };
  }
  if (t.includes('CDD') || t.includes('DOUBLE')) {
    return {
      icon: 'fa-truck-moving',
      colorClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      iconColor: 'text-indigo-600',
      label: tipeKendaraan || 'CDD (DOUBLE)'
    };
  }
  if (t.includes('FUSO')) {
    return {
      icon: 'fa-truck-front',
      colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
      iconColor: 'text-amber-600',
      label: tipeKendaraan || 'FUSO'
    };
  }
  if (t.includes('WINGBOX') || t.includes('TRONTON')) {
    return {
      icon: 'fa-truck-ramp-box',
      colorClass: 'bg-orange-50 text-orange-800 border-orange-200',
      iconColor: 'text-orange-600',
      label: tipeKendaraan || 'WINGBOX'
    };
  }
  if (t.includes('CONTAINER') || t.includes('TRAILER')) {
    return {
      icon: 'fa-trailer',
      colorClass: 'bg-rose-50 text-rose-800 border-rose-200',
      iconColor: 'text-rose-600',
      label: tipeKendaraan || 'CONTAINER'
    };
  }
  return {
    icon: 'fa-truck-field',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
    iconColor: 'text-[#0077d8]',
    label: tipeKendaraan || 'ARMADA'
  };
}

function showInteractiveActionNotification({
  title = 'Berhasil Disimpan!',
  subtitle = 'Data telah berhasil diperbarui di sistem.',
  badgeText,
  theme, // 'emerald' | 'sky' | 'amber' | 'rose' | 'indigo'
  type, // 'success' | 'danger' | 'warning' | 'info' | 'error'
  icon,
  message,
  metaItems,
  details = [],
  autoCloseMs = 4500
} = {}) {
  if (!document.body) return;
  let existing = getEl('oxyInteractiveActionNotifModal');
  if (existing) existing.remove();

  if (!theme) {
    if (type === 'danger' || type === 'error') theme = 'rose';
    else if (type === 'warning') theme = 'amber';
    else if (type === 'info') theme = 'sky';
    else theme = 'emerald';
  }
  if (!badgeText) {
    if (type === 'danger' || type === 'error') badgeText = 'DIHAPUS / DITOLAK';
    else if (type === 'warning') badgeText = 'PERINGATAN';
    else if (type === 'info') badgeText = 'INFORMASI';
    else badgeText = 'SUKSES';
  }
  if (!icon) {
    if (type === 'danger' || type === 'error') icon = 'fa-ban';
    else if (type === 'warning') icon = 'fa-triangle-exclamation';
    else if (type === 'info') icon = 'fa-circle-info';
    else icon = 'fa-circle-check';
  }

  const resolvedDetails = (Array.isArray(details) && details.length > 0)
    ? details
    : (Array.isArray(metaItems) && metaItems.length > 0 ? metaItems : []);

  const resolvedSubtitle = message || subtitle;

  const themeMap = {
    emerald: {
      headerBg: 'from-emerald-600 to-teal-700',
      iconBg: 'bg-emerald-500/20 text-emerald-100 border-emerald-300/40',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20',
      barClass: 'bg-emerald-500'
    },
    sky: {
      headerBg: 'from-[#1d236e] to-[#0077d8]',
      iconBg: 'bg-sky-400/20 text-sky-100 border-sky-300/40',
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
      btnClass: 'bg-[#0077d8] hover:bg-sky-700 text-white shadow-sky-600/20',
      barClass: 'bg-[#0077d8]'
    },
    amber: {
      headerBg: 'from-amber-600 to-orange-600',
      iconBg: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20',
      barClass: 'bg-amber-500'
    },
    rose: {
      headerBg: 'from-rose-600 to-red-700',
      iconBg: 'bg-rose-400/20 text-rose-100 border-rose-300/40',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
      btnClass: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20',
      barClass: 'bg-rose-500'
    },
    indigo: {
      headerBg: 'from-[#1d236e] to-indigo-700',
      iconBg: 'bg-indigo-400/20 text-indigo-100 border-indigo-300/40',
      badgeClass: 'bg-indigo-100 text-[#1d236e] border-indigo-300',
      btnClass: 'bg-[#1d236e] hover:bg-[#151a54] text-white shadow-indigo-900/20',
      barClass: 'bg-[#1d236e]'
    }
  };
  const t = themeMap[theme] || themeMap.emerald;

  const detailsHtml = resolvedDetails.length > 0
    ? `<div class="bg-slate-50 rounded-xl border border-slate-200 p-3 grid grid-cols-2 gap-2 text-xs">
        ${resolvedDetails.map(d => `
          <div class="${d.fullWidth ? 'col-span-2' : ''}">
            <span class="text-[10px] font-bold uppercase text-slate-400 block">${d.icon ? `<i class="fa-solid ${d.icon} mr-1"></i>` : ''}${d.label || '-'}</span>
            <strong class="text-slate-800 font-extrabold break-words">${d.value || '-'}</strong>
          </div>
        `).join('')}
      </div>`
    : '';

  const wrap = document.createElement('div');
  wrap.id = 'oxyInteractiveActionNotifModal';
  wrap.className = 'fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center z-[115] p-4 animate-fadeIn';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all scale-100">
      <div class="bg-gradient-to-r ${t.headerBg} px-5 py-4 text-white flex items-center gap-3.5 relative">
        <div class="w-12 h-12 rounded-2xl border ${t.iconBg} flex items-center justify-center text-2xl shrink-0 shadow-inner">
          <i class="fa-solid ${icon}"></i>
        </div>
        <div class="min-w-0 flex-1">
          <span class="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-white/20 text-white mb-1">${badgeText}</span>
          <h3 class="font-extrabold text-sm sm:text-base leading-tight text-white">${title}</h3>
          <p class="text-[11px] text-white/85 mt-0.5 leading-snug">${resolvedSubtitle}</p>
        </div>
        <button type="button" id="oxyInteractiveNotifCloseX" class="text-white/70 hover:text-white text-xl font-bold leading-none self-start cursor-pointer">&times;</button>
      </div>
      <div class="p-4 sm:p-5 space-y-3.5">
        ${detailsHtml}
        <div class="flex items-center justify-between gap-2 pt-1">
          <span class="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
            <i class="fa-solid fa-cloud-check text-emerald-500"></i> Tersinkronisasi Otomatis
          </span>
          <button type="button" id="oxyInteractiveNotifOkBtn" class="${t.btnClass} font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-check"></i> OK, Mengerti
          </button>
        </div>
      </div>
      <div class="h-1 w-full bg-slate-100 overflow-hidden">
        <div id="oxyInteractiveNotifProgress" class="h-full ${t.barClass} transition-all ease-linear" style="width: 100%; transition-duration: ${autoCloseMs}ms;"></div>
      </div>
    </div>
  `;

  document.body.appendChild(wrap);
  const closeFn = () => {
    if (wrap && wrap.parentNode) wrap.remove();
  };
  const btnOk = getEl('oxyInteractiveNotifOkBtn');
  const btnX = getEl('oxyInteractiveNotifCloseX');
  if (btnOk) btnOk.onclick = closeFn;
  if (btnX) btnX.onclick = closeFn;
  wrap.onclick = (e) => {
    if (e.target === wrap) closeFn();
  };

  setTimeout(() => {
    const prog = getEl('oxyInteractiveNotifProgress');
    if (prog) prog.style.width = '0%';
  }, 40);

  if (autoCloseMs > 0) {
    setTimeout(closeFn, autoCloseMs);
  }
}

// Konfigurasi & Normalisasi Kategori BA Inbound Global (v1.5.1)
const BA_KONDISI_BARANG = ['Barang Tidak Ada', 'Good', 'Damage'];
const BA_KATEGORI_BY_KONDISI = {
  'Barang Tidak Ada': ['Kurang Kirim', 'Barang Tidak Dikirim'],
  'Good': ['Salah Barang', 'Barang Lebih'],
  'Damage': ['Barang Damage', 'Near Expired Date <18 Bulan', 'Expired']
};
const BA_KATEGORI_LEGACY_ALIAS = {
  'Barang Kurang Kirim': 'Kurang Kirim',
  'Serah Terima Barang': 'Barang Lebih',
  'Near Expired Date': 'Near Expired Date <18 Bulan'
};

function normalizeBaKategori(kategori) {
  const raw = String(kategori || '').trim();
  if (!raw) return '';
  if (BA_KATEGORI_LEGACY_ALIAS[raw]) return BA_KATEGORI_LEGACY_ALIAS[raw];
  const found = Object.keys(BA_KATEGORI_BY_KONDISI).some(k => BA_KATEGORI_BY_KONDISI[k].includes(raw));
  return found ? raw : raw;
}

function updateUIState(refreshChart = false) {
  if (typeof window !== 'undefined') {
    window.allRecords = allRecords;
  }
  rebuildRecordsIndexAndCache();
  const nextQ = getNextDailyQueueNumber();
  const today = getTodayDateStr();
  const todayIndoDisplay = formatIndonesianDateDisplay(today);
  const badgeNext = getEl('badgeNextQueue');
  const sideDate = getEl('sideTodayDate');
  const sidebarDate = getEl('sidebarDateText');
  if (badgeNext) badgeNext.textContent = nextQ;
  if (sideDate) sideDate.textContent = 'Tanggal: ' + todayIndoDisplay;
  if (sidebarDate) {
    sidebarDate.textContent = typeof formatIndonesianFullDayDateDisplay === 'function'
      ? formatIndonesianFullDayDateDisplay(today)
      : todayIndoDisplay;
  }

  const statusEl = getEl('inputStatus');
  const noAntrianEl = getEl('inputNoAntrian');
  if (statusEl && statusEl.value === 'Masuk' && noAntrianEl) {
    noAntrianEl.value = nextQ;
  }

  if (typeof populatePendingDropdown === 'function') populatePendingDropdown();
  if (typeof renderSidePendingList === 'function') renderSidePendingList();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  if (typeof renderMonitoringDashboard === 'function') renderMonitoringDashboard(refreshChart);
  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  if (typeof renderMasterSkuSection === 'function') renderMasterSkuSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
  if (typeof updateLoginPortalTelemetry === 'function') updateLoginPortalTelemetry();

  if (typeof renderExportPdfReportTable === 'function') {
    const pdfView = getEl('viewExportPdf') || getEl('exportPdfReportModal');
    if (pdfView && !pdfView.classList.contains('hidden')) renderExportPdfReportTable();
  }
  if (typeof renderDeleteInboundDataTable === 'function') {
    const delView = getEl('viewDeleteData') || getEl('deleteInboundDataModal');
    if (delView && !delView.classList.contains('hidden')) renderDeleteInboundDataTable();
  }
}

// ============================================================================
// MODUL NOTIFIKASI AKTIVITAS OPERASIONAL INBOUND (v1.5.3 - Firebase DB 7 Realtime)
// Input antrian masuk, keluar, tolak, start unloading, finish unloading, update sj/po/do, hapus data.
// ============================================================================
const NOTIFICATIONS_STORAGE_KEY = 'oxy_activity_notifications_v153_db7';
try {
  // Hapus eksisting notifikasi lama/seed agar riwayat bersih dan yang baru langsung masuk ke DB 7
  localStorage.removeItem('oxy_activity_notifications_v152');
  localStorage.removeItem('oxy_activity_notifications_v153');
} catch (e) {}

function getSystemNotifications() {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveSystemNotifications(items) {
  try {
    safeSetItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify((items || []).slice(0, 100)));
  } catch (e) {}
}

function formatNotificationTime(isoString) {
  if (!isoString) return 'Baru saja';
  try {
    const d = new Date(isoString);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 45) return 'Baru saja';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
    if (diffSec < 86400) {
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `Hari ini ${hh}:${mm}`;
    }
    const day = d.getDate();
    const mName = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][d.getMonth()];
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${mName} ${hh}:${mm}`;
  } catch (e) {
    return 'Baru saja';
  }
}

async function pushSystemNotification({ type, title, message, icon, badgeClass, recordId, actor }) {
  const currentActor = actor || (currentUser ? (currentUser.fullName || currentUser.username) : 'Sistem');
  const newNotif = {
    id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    type: type || 'ACTIVITY',
    title: title || 'Aktivitas Operasional',
    message: message || '',
    time: new Date().toISOString(),
    icon: icon || 'fa-bell',
    badgeClass: badgeClass || 'bg-sky-100 text-sky-800',
    actor: currentActor,
    recordId: recordId || ''
  };

  const notifs = getSystemNotifications();
  notifs.unshift(newNotif);
  saveSystemNotifications(notifs);
  renderNotificationUI();

  // Animasi getar lonceng saat notifikasi baru masuk
  const btn = getEl('headerNotificationBtn');
  if (btn) {
    btn.classList.add('animate-bounce');
    setTimeout(() => {
      btn.classList.remove('animate-bounce');
    }, 1200);
  }

  // Simpan record spesifik asinkron ke DB 7 Firebase RTDB
  try {
    const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
    const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : null;
    const db7Url = cleanFirebaseUrl((urls && urls.db7) || def.db7 || "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app");
    if (db7Url) {
      fetchNoCache(`${db7Url}/oxygen_bekasi/notifications/${encodeURIComponent(newNotif.id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNotif)
      }).catch(err => console.warn('DB7 save notification error:', err));
    }
  } catch (err) {
    console.warn('Gagal push notifikasi ke DB7:', err);
  }
}

async function loadNotificationsFromDB7(silent = false) {
  try {
    const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
    const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : null;
    const db7Url = cleanFirebaseUrl((urls && urls.db7) || def.db7 || "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app");
    if (!db7Url) return;

    const res = await fetchNoCache(`${db7Url}/oxygen_bekasi/notifications.json`);
    if (!res || !res.ok) return;
    const data = await res.json();
    if (!data || typeof data !== 'object') return;

    const list = Array.isArray(data) ? data.filter(Boolean) : Object.values(data).filter(Boolean);
    list.sort((a, b) => {
      const ta = new Date(a.time || 0).getTime();
      const tb = new Date(b.time || 0).getTime();
      return tb - ta;
    });

    if (list.length > 0) {
      saveSystemNotifications(list);
      renderNotificationUI();
    }
  } catch (e) {
    if (!silent) console.warn('Gagal memuat notifikasi dari DB7:', e);
  }
}

function toggleNotificationDropdown(e) {
  if (e) e.stopPropagation();
  const drop = getEl('headerNotificationDropdown');
  if (!drop) return;
  const isOpening = drop.classList.contains('hidden');
  drop.classList.toggle('hidden');
  if (isOpening) {
    renderNotificationUI();
    loadNotificationsFromDB7(true);
    // Tutup dropdown user jika terbuka
    const userDrop = getEl('headerLogoutDropdown');
    if (userDrop) userDrop.classList.add('hidden');
  }
}

function markAllNotificationsAsRead(e) {
  if (e) e.stopPropagation();
  renderNotificationUI();
}

function clearAllNotifications(e) {
  if (e) e.stopPropagation();
  saveSystemNotifications([]);
  renderNotificationUI();
}

// Helper pemetaan badge icon & warna sesuai tema Oxygen Commerce
function getNotificationThemeMeta(n) {
  if (!n) {
    return {
      badgeClass: 'bg-[#eff4ff] text-[#003194] border border-[#003194]/20',
      iconClass: 'fa-solid fa-bell'
    };
  }
  const type = String(n.type || '').toUpperCase();
  const title = String(n.title || '').toLowerCase();
  const rawIcon = String(n.icon || '').trim();
  const icon = rawIcon ? (rawIcon.startsWith('fa-') ? `fa-solid ${rawIcon}` : rawIcon) : '';

  // 1. Delete / Hapus Data
  if (type.includes('DELETE') || title.includes('hapus')) {
    return {
      badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
      iconClass: icon || 'fa-solid fa-trash-can'
    };
  }
  // 2. Schedule Inbound (Input, Edit, Reschedule)
  if (type.includes('SCHEDULE') || title.includes('jadwal') || title.includes('schedule')) {
    if (title.includes('edit') || title.includes('ubah')) {
      return {
        badgeClass: 'bg-purple-50 text-purple-700 border border-purple-200/80',
        iconClass: icon || 'fa-solid fa-pen-to-square'
      };
    }
    return {
      badgeClass: 'bg-[#eff4ff] text-[#003194] border border-[#003194]/20',
      iconClass: icon || 'fa-solid fa-calendar-plus'
    };
  }
  // 3. Gate-In / Armada Masuk
  if (type.includes('GATE_IN') || title.includes('gate-in') || title.includes('masuk')) {
    return {
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
      iconClass: icon || 'fa-solid fa-truck'
    };
  }
  // 4. Gate-Out / Selesai Keluar / Tolak
  if (type.includes('GATE_OUT') || title.includes('gate-out') || title.includes('keluar') || title.includes('tolak')) {
    return {
      badgeClass: 'bg-slate-100 text-slate-700 border border-slate-300/80',
      iconClass: icon || 'fa-solid fa-right-from-bracket'
    };
  }
  // 5. Unloading / QC / Bongkar
  if (type.includes('UNLOADING') || title.includes('bongkar') || title.includes('qc')) {
    return {
      badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200/80',
      iconClass: icon || 'fa-solid fa-people-carry-box'
    };
  }
  // 6. SJ / PO / DO & File PDF
  if (type.includes('PDF') || type.includes('SJ') || title.includes('pdf') || title.includes('sj') || title.includes('surat jalan')) {
    return {
      badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200/80',
      iconClass: icon || 'fa-solid fa-file-pdf'
    };
  }
  // 7. Berita Acara (BA)
  if (type.includes('BA') || title.includes('berita acara') || title.includes('ba inbound')) {
    return {
      badgeClass: 'bg-cyan-50 text-cyan-700 border border-cyan-200/80',
      iconClass: icon || 'fa-solid fa-clipboard-check'
    };
  }
  // 8. Master SKU
  if (type.includes('SKU') || title.includes('sku')) {
    return {
      badgeClass: 'bg-[#eff4ff] text-[#003194] border border-[#003194]/20',
      iconClass: icon || 'fa-solid fa-boxes-stacked'
    };
  }
  // 9. Follow Up (FU)
  if (type.includes('FU') || title.includes('fu seller') || title.includes('feedback')) {
    return {
      badgeClass: 'bg-indigo-50 text-[#003194] border border-indigo-200/80',
      iconClass: icon || 'fa-solid fa-comments'
    };
  }

  // Fallback berdasarkan warna badgeClass eksisting jika ada
  const existingBadge = String(n.badgeClass || '');
  if (existingBadge.includes('purple')) {
    return { badgeClass: 'bg-purple-50 text-purple-700 border border-purple-200/80', iconClass: icon || 'fa-solid fa-pen-to-square' };
  }
  if (existingBadge.includes('emerald') || existingBadge.includes('teal')) {
    return { badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', iconClass: icon || 'fa-solid fa-check-circle' };
  }
  if (existingBadge.includes('rose') || existingBadge.includes('red')) {
    return { badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80', iconClass: icon || 'fa-solid fa-circle-exclamation' };
  }
  if (existingBadge.includes('amber')) {
    return { badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200/80', iconClass: icon || 'fa-solid fa-triangle-exclamation' };
  }
  if (existingBadge.includes('sky') || existingBadge.includes('blue')) {
    return { badgeClass: 'bg-[#eff4ff] text-[#003194] border border-[#003194]/20', iconClass: icon || 'fa-solid fa-circle-info' };
  }

  // Default Oxygen Theme
  return {
    badgeClass: 'bg-[#eff4ff] text-[#003194] border border-[#003194]/20',
    iconClass: icon || 'fa-solid fa-bell'
  };
}

function renderNotificationUI() {
  // Sesuai request: Tidak perlu badge angka di lonceng notifikasi
  const badge = getEl('notificationBadge');
  if (badge) {
    badge.classList.add('hidden');
    badge.textContent = '';
  }

  const totalLabel = getEl('notifTotalCountLabel');
  const container = getEl('notificationListContainer');

  let notifs = getSystemNotifications();

  if (totalLabel) {
    totalLabel.textContent = `Total: ${notifs.length} aktivitas`;
  }

  if (container) {
    if (notifs.length === 0) {
      container.innerHTML = `
        <div class="p-8 text-center text-[#747686] space-y-2">
          <div class="w-12 h-12 rounded-2xl bg-[#eff4ff] text-[#003194] flex items-center justify-center mx-auto text-xl border border-[#003194]/15 shadow-2xs">
            <span class="material-symbols-outlined text-[24px]">notifications_off</span>
          </div>
          <div class="font-bold text-xs text-[#0b1c30]">Belum ada log aktivitas baru</div>
          <div class="text-[11px] text-[#747686] max-w-xs mx-auto">Setiap pergerakan armada (masuk/keluar/tolak), proses bongkar, dokumen SJ/PO/DO, &amp; hapus data akan tercatat secara realtime pada log aktivitas sistem.</div>
        </div>
      `;
      return;
    }

    container.innerHTML = notifs.map(n => {
      const relTime = formatNotificationTime(n.time);
      const safeId = oxyEscapeJsAttr(n.id || '');
      const meta = getNotificationThemeMeta(n);
      return `
        <div onclick="openLogActivityDetailModal('${safeId}')"
             class="p-3 transition-all duration-150 flex items-start gap-3 hover:bg-[#eff4ff]/70 active:bg-[#dce9ff]/60 bg-white cursor-pointer group select-none border-b border-[#c3c5d7]/30 last:border-b-0"
             title="Klik untuk melihat rincian detail log aktivitas ini">
          <div class="w-8 h-8 rounded-xl ${meta.badgeClass} flex items-center justify-center shrink-0 shadow-2xs text-xs mt-0.5 group-hover:scale-105 transition-transform">
            <i class="${meta.iconClass} text-[12px]"></i>
          </div>
          <div class="min-w-0 flex-grow">
            <div class="flex items-center justify-between gap-1.5">
              <span class="font-bold text-[12px] text-[#0b1c30] truncate group-hover:text-[#003194] transition-colors">${oxyEscapeHtml(n.title)}</span>
              <span class="text-[9.5px] text-[#747686] shrink-0 font-medium whitespace-nowrap bg-[#f8fafc] px-1.5 py-0.5 rounded border border-slate-200/60">${relTime}</span>
            </div>
            <p class="text-[11px] text-[#434654] mt-1 leading-snug line-clamp-2 break-words">${oxyEscapeHtml(n.message)}</p>
            <div class="text-[9.5px] text-[#747686] mt-1.5 flex items-center justify-between gap-1.5">
              ${n.actor ? `
                <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200/70 text-[#434654] truncate">
                  <span class="w-1.5 h-1.5 rounded-full bg-[#003194]"></span>
                  <span class="truncate font-semibold text-[9.5px]">${oxyEscapeHtml(n.actor)}</span>
                </span>
              ` : '<span></span>'}
              <span class="text-[10px] text-[#003194] font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 shrink-0">
                <span>Detail</span>
                <span class="material-symbols-outlined text-[13px]">chevron_right</span>
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function markSingleNotificationRead(notifId) {
  // Tanpa aksi
}

// Log Activity Detail Modal (Text-Only, Informative & Attractive)
function openLogActivityDetailModal(notifId) {
  const notifs = getSystemNotifications();
  const found = notifs.find(x => String(x.id) === String(notifId));
  if (!found) return;

  const modal = getEl('logActivityDetailModal');
  if (!modal) return;

  const meta = getNotificationThemeMeta(found);

  // Header & Icon
  const iconWrap = getEl('logDetailIconWrap');
  if (iconWrap) {
    iconWrap.className = `w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${meta.badgeClass} flex items-center justify-center shrink-0 text-base sm:text-lg shadow-2xs`;
    iconWrap.innerHTML = `<i class="${meta.iconClass}"></i>`;
  }

  const titleEl = getEl('logDetailTitle');
  if (titleEl) titleEl.textContent = found.title || 'Log Aktivitas';

  const typeEl = getEl('logDetailTypeBadge');
  if (typeEl) typeEl.textContent = found.type || 'LOG_ACTIVITY';

  // Waktu Lengkap (WIB)
  let fullTimeStr = '-';
  let relTimeStr = '-';
  if (found.time) {
    try {
      const d = new Date(found.time);
      if (!isNaN(d.getTime())) {
        fullTimeStr = d.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }) + ' • ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0') + ' WIB';
      }
    } catch (e) {}
    relTimeStr = formatNotificationTime(found.time);
  }
  const fullTimeEl = getEl('logDetailFullTime');
  if (fullTimeEl) fullTimeEl.textContent = fullTimeStr;
  const relTimeEl = getEl('logDetailRelTime');
  if (relTimeEl) relTimeEl.textContent = relTimeStr;

  // Pelaksana / Actor
  const actorEl = getEl('logDetailActor');
  if (actorEl) actorEl.textContent = found.actor || 'Sistem / Anonim';

  // Ringkasan Pesan Aktivitas
  const msgEl = getEl('logDetailMessage');
  if (msgEl) msgEl.textContent = found.message || '-';

  // Hubungkan dengan Data Armada (jika ada recordId)
  const armadaSection = getEl('logDetailArmadaSection');
  const recordId = found.recordId;
  let matchedRecord = null;
  if (recordId && Array.isArray(window.allRecords)) {
    matchedRecord = window.allRecords.find(r => String(r.id) === String(recordId));
  }

  if (matchedRecord) {
    if (armadaSection) armadaSection.classList.remove('hidden');
    const noAntrianEl = getEl('logDetailNoAntrian');
    if (noAntrianEl) noAntrianEl.textContent = '#' + (matchedRecord.noAntrian || '-');
    const platEl = getEl('logDetailNoPolisi');
    if (platEl) platEl.textContent = matchedRecord.noPolisi || '-';
    const suppEl = getEl('logDetailSupplier');
    if (suppEl) suppEl.textContent = matchedRecord.namaSupplier || '-';
    const driverEl = getEl('logDetailDriver');
    if (driverEl) driverEl.textContent = (matchedRecord.namaDriver || '-') + (matchedRecord.noHpDriver ? ' • ' + matchedRecord.noHpDriver : '');
    const kendEl = getEl('logDetailKendaraan');
    if (kendEl) kendEl.textContent = matchedRecord.tipeKendaraan || '-';
    const stGateEl = getEl('logDetailStatusGate');
    if (stGateEl) stGateEl.textContent = matchedRecord.status || '-';
    const stUnlEl = getEl('logDetailStatusUnloading');
    if (stUnlEl) stUnlEl.textContent = matchedRecord.unloadingStatus || '-';
  } else {
    if (armadaSection) armadaSection.classList.add('hidden');
  }

  // Metadata Teknis Log
  const notifIdEl = getEl('logDetailNotifId');
  if (notifIdEl) notifIdEl.textContent = found.id || '-';
  const recIdEl = getEl('logDetailRecordId');
  if (recIdEl) recIdEl.textContent = found.recordId || '-';

  // Simpan data log aktif untuk fitur copy
  modal.setAttribute('data-active-log', JSON.stringify({
    title: found.title,
    type: found.type,
    time: fullTimeStr,
    actor: found.actor,
    message: String(found.message || '').replace(/<[^>]*>/g, ''),
    recordId: found.recordId || '-',
    id: found.id
  }));

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeLogActivityDetailModal() {
  const modal = getEl('logActivityDetailModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function copyLogDetailToClipboard() {
  const modal = getEl('logActivityDetailModal');
  if (!modal) return;
  const raw = modal.getAttribute('data-active-log');
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    const text = [
      `[LOG AKTIVITAS IMS OXYGEN]`,
      `Aktivitas: ${data.title} (${data.type})`,
      `Waktu: ${data.time}`,
      `Pelaksana: ${data.actor || '-'}`,
      `Pesan: ${data.message}`,
      `Record ID: ${data.recordId}`,
      `Log ID: ${data.id}`
    ].join('\n');
    navigator.clipboard.writeText(text).then(() => {
      const btn = getEl('btnCopyLogDetail');
      if (btn) {
        const origHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fa-solid fa-check text-emerald-400"></i> Tersalin!`;
        setTimeout(() => { btn.innerHTML = origHtml; }, 1800);
      }
    }).catch(() => {
      alert('Info log berhasil disiapkan:\n\n' + text);
    });
  } catch (e) {}
}

window.pushSystemNotification = pushSystemNotification;
window.loadNotificationsFromDB7 = loadNotificationsFromDB7;
window.toggleNotificationDropdown = toggleNotificationDropdown;
window.markAllNotificationsAsRead = markAllNotificationsAsRead;
window.clearAllNotifications = clearAllNotifications;
window.renderNotificationUI = renderNotificationUI;
window.markSingleNotificationRead = markSingleNotificationRead;
window.openLogActivityDetailModal = openLogActivityDetailModal;
window.closeLogActivityDetailModal = closeLogActivityDetailModal;
window.copyLogDetailToClipboard = copyLogDetailToClipboard;

// Inisialisasi UI Notifikasi saat DOM siap
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { renderNotificationUI(); });
  } else {
    setTimeout(renderNotificationUI, 200);
  }
}

// Modul Release Notes Modal (v1.5.1)
function openReleaseNotesModal() {
  const modal = getEl('releaseNotesModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeReleaseNotesModal() {
  const modal = getEl('releaseNotesModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleReleaseNotesBackdropClick(e) {
  if (e.target && e.target.id === 'releaseNotesModal') {
    closeReleaseNotesModal();
  }
}

window.openReleaseNotesModal = openReleaseNotesModal;
window.closeReleaseNotesModal = closeReleaseNotesModal;
window.handleReleaseNotesBackdropClick = handleReleaseNotesBackdropClick;

// Listener Global Keyboard: Menutup modal Cloud & DB, Role Management, dan Release Notes saat menekan tombol Escape
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Esc') {
    const notifDrop = getEl('headerNotificationDropdown');
    if (notifDrop && !notifDrop.classList.contains('hidden')) {
      notifDrop.classList.add('hidden');
      return;
    }
    const rnModal = getEl('releaseNotesModal');
    if (rnModal && !rnModal.classList.contains('hidden')) {
      closeReleaseNotesModal();
      return;
    }
    const rejectModal = getEl('createPoSkuRejectModal');
    if (rejectModal && !rejectModal.classList.contains('hidden')) {
      if (typeof closeCreatePoSkuRejectModal === 'function') closeCreatePoSkuRejectModal();
      return;
    }
    const poPdfModal = getEl('createPoPdfPreviewModal');
    if (poPdfModal && !poPdfModal.classList.contains('hidden')) {
      if (typeof closeCreatePoPdfPreviewModal === 'function') closeCreatePoPdfPreviewModal();
      return;
    }
    const baPdfModal = getEl('baInboundPdfPreviewModal');
    if (baPdfModal && !baPdfModal.classList.contains('hidden')) {
      if (typeof closeBaInboundPdfPreviewModal === 'function') closeBaInboundPdfPreviewModal();
      return;
    }
    const poModal = getEl('createPoFormModal');
    if (poModal && !poModal.classList.contains('hidden')) {
      if (typeof closeCreatePoModal === 'function') closeCreatePoModal();
      return;
    }
    const feedbackChatModal = getEl('feedbackInboundChatModal');
    if (feedbackChatModal && !feedbackChatModal.classList.contains('hidden')) {
      if (typeof closeFeedbackInboundChatModal === 'function') closeFeedbackInboundChatModal();
      return;
    }
    const dbModal = getEl('dbModal');
    if (dbModal && !dbModal.classList.contains('hidden')) {
      if (typeof closeDbModal === 'function') closeDbModal();
    }
    const roleModal = getEl('roleManagementModal');
    if (roleModal && !roleModal.classList.contains('hidden')) {
      if (typeof closeRoleManagementModal === 'function') closeRoleManagementModal();
    }
    const skuModal = getEl('masterSkuFormModal');
    if (skuModal && !skuModal.classList.contains('hidden')) {
      if (typeof closeMasterSkuFormModal === 'function') closeMasterSkuFormModal();
    }
    const schedModal = getEl('scheduleDetailModal');
    if (schedModal && !schedModal.classList.contains('hidden')) {
      if (typeof closeScheduleDetailModal === 'function') closeScheduleDetailModal();
      return;
    }
    const schedInputModal = getEl('scheduleInputModal');
    if (schedInputModal && !schedInputModal.classList.contains('hidden')) {
      if (typeof closeScheduleInputModal === 'function') closeScheduleInputModal();
      return;
    }
  }
});

// ============================================================================
// HELPER NORMALISASI RIWAYAT FU SELLER / BD (MULTI-SUBMISSIONS & SERIALIZATION)
// ============================================================================
function normalizeFuTicketMessages(rawMessages, fallbackSub = null) {
  let msgList = [];
  if (Array.isArray(rawMessages)) {
    msgList = rawMessages.filter(Boolean);
  } else if (rawMessages && typeof rawMessages === 'object') {
    msgList = Object.values(rawMessages).filter(Boolean);
  }
  const normalized = msgList.map((m, mIdx) => {
    let mPhotos = [];
    if (Array.isArray(m.photos)) mPhotos = m.photos.filter(Boolean);
    else if (m.photos && typeof m.photos === 'object') mPhotos = Object.values(m.photos).filter(Boolean);
    const msgId = String(m.messageId || m.id || ('MSG-' + (mIdx + 1)));
    const msgText = String(m.messageText || m.text || m.catatan || '');
    return {
      id: msgId,
      messageId: msgId,
      ticketId: String(m.ticketId || (fallbackSub ? (fallbackSub.ticketId || fallbackSub.id || '') : '')),
      recordId: String(m.recordId || ''),
      senderName: String(m.senderName || m.pengirim || 'Petugas'),
      senderUsername: String(m.senderUsername || ''),
      senderRole: String(m.senderRole || 'QC Inbound'),
      text: msgText,
      messageText: msgText,
      hasPhotos: Boolean(m.hasPhotos || mPhotos.length > 0),
      photoCount: mPhotos.length || Number(m.photoCount) || 0,
      photos: mPhotos,
      createdAt: String(m.createdAt || m.waktu || ''),
      createdAtMs: Number(m.createdAtMs) || 0,
      isSystemEvent: Boolean(m.isSystemEvent),
      eventType: String(m.eventType || '')
    };
  });
  normalized.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return normalized;
}
window.normalizeFuTicketMessages = normalizeFuTicketMessages;

function normalizeFuSubmissions(fuCase, fallbackRecord = null) {
  if (!fuCase && !fallbackRecord) return [];
  let list = [];
  const rawSubs = fuCase && typeof fuCase === 'object' ? (fuCase.submissions || fuCase.tickets) : null;
  if (Array.isArray(rawSubs)) {
    list = rawSubs.filter(Boolean);
  } else if (rawSubs && typeof rawSubs === 'object') {
    list = Object.values(rawSubs).filter(Boolean);
  }

  // Jika fuCase secara eksplisit ada dan submissions berupa array kosong (kasus baru saja dihapus/dikosongkan)
  if (fuCase && typeof fuCase === 'object' && Array.isArray(fuCase.submissions) && fuCase.submissions.length === 0) {
    return [];
  }

  // Jika submissions kosong tapi ada waktuFuSeller legacy pada record (hanya untuk migrasi data lama)
  if (list.length === 0 && fallbackRecord && fallbackRecord.waktuFuSeller && fallbackRecord.fuSellerCase !== null) {
    const isDone = Boolean(fallbackRecord.waktuDoneFeedback || fallbackRecord.statusFuSeller === 'Done Feedback');
    list = [{
      id: 'FU-LEGACY-01',
      ticketId: 'TKT-LEGACY-01',
      ticketNumber: 1,
      waktu: fallbackRecord.waktuFuSeller,
      pengirim: fallbackRecord.petugasFuSeller || '-',
      createdByRole: 'QC Inbound',
      kolom: fallbackRecord.kolomFuSeller || '-',
      catatan: fallbackRecord.catatanFuSeller || '-',
      foto: [],
      isDone: isDone,
      status: isDone ? 'DONE' : 'OPEN',
      waktuDoneFeedback: fallbackRecord.waktuDoneFeedback || '',
      petugasDoneFeedback: fallbackRecord.petugasDoneFeedback || '-',
      catatanDoneFeedback: fallbackRecord.catatanDoneFeedback || '-'
    }];
  }

  // Cek apakah overall record sudah Done Feedback
  const overallDone = Boolean(
    (fallbackRecord && (fallbackRecord.waktuDoneFeedback || fallbackRecord.statusFuSeller === 'Done Feedback')) ||
    (fuCase && fuCase.status === 'DONE')
  );

  return list.map((s, idx) => {
    const subDone = overallDone || Boolean(s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt);
    let fotos = [];
    if (Array.isArray(s.foto)) {
      fotos = s.foto.filter(Boolean);
    } else if (s.foto && typeof s.foto === 'object') {
      fotos = Object.values(s.foto).filter(Boolean);
    }
    const tId = String(s.ticketId || s.id || ('FU-' + (idx + 1)));
    const waktuStr = s.waktu || s.createdAt || (fallbackRecord ? fallbackRecord.waktuFuSeller : '') || '';
    const pengirimStr = s.pengirim || s.createdBy || (fallbackRecord ? fallbackRecord.petugasFuSeller : '') || 'Petugas';
    const roleStr = s.createdByRole || s.senderRole || 'QC Inbound';
    const kolomStr = s.kolom || s.kategoriKendala || (fallbackRecord ? fallbackRecord.kolomFuSeller : '') || '-';
    const catatanStr = s.catatan || s.catatanAwal || (fallbackRecord ? fallbackRecord.catatanFuSeller : '') || '-';
    const doneTimeStr = s.waktuDoneFeedback || s.closedAt || (overallDone && fallbackRecord ? (fallbackRecord.waktuDoneFeedback || fuCase?.doneAt || '') : '');
    const doneByStr = s.petugasDoneFeedback || s.closedBy || (overallDone && fallbackRecord ? (fallbackRecord.petugasDoneFeedback || fuCase?.doneBy || '-') : '-');
    const doneNoteStr = s.catatanDoneFeedback || s.closedNote || (overallDone && fallbackRecord ? (fallbackRecord.catatanDoneFeedback || fuCase?.doneNote || '-') : '-');

    let msgs = normalizeFuTicketMessages(s.messages, { ticketId: tId, id: tId });
    if (msgs.length === 0 && (waktuStr || catatanStr !== '-')) {
      const initMsgId = `${tId}-INIT`;
      msgs = [{
        id: initMsgId,
        messageId: initMsgId,
        ticketId: tId,
        recordId: String(s.recordId || (fallbackRecord ? fallbackRecord.id : '') || ''),
        senderName: pengirimStr,
        senderUsername: String(s.createdByUsername || ''),
        senderRole: roleStr,
        text: catatanStr,
        messageText: catatanStr,
        hasPhotos: Boolean(s.hasFoto || s.hasPhotos || fotos.length > 0),
        photoCount: fotos.length || Number(s.fotoCount || s.photoCount) || 0,
        photos: fotos,
        createdAt: waktuStr,
        createdAtMs: Number(s.createdAtMs) || 1,
        isSystemEvent: false,
        eventType: 'CREATE_TICKET'
      }];
      if (subDone && doneTimeStr) {
        const doneMsgId = `${tId}-DONE`;
        const doneText = doneNoteStr && doneNoteStr !== '-' ? doneNoteStr : 'DONE FEEDBACK / TICKET CLOSED';
        msgs.push({
          id: doneMsgId,
          messageId: doneMsgId,
          ticketId: tId,
          recordId: String(s.recordId || (fallbackRecord ? fallbackRecord.id : '') || ''),
          senderName: doneByStr !== '-' ? doneByStr : 'Admin/Seller',
          senderUsername: '',
          senderRole: String(s.closedByRole || 'Admin Inbound'),
          text: doneText,
          messageText: doneText,
          hasPhotos: false,
          photoCount: 0,
          photos: [],
          createdAt: doneTimeStr,
          createdAtMs: (Number(s.closedAtMs) || 2),
          isSystemEvent: true,
          eventType: 'CLOSE_TICKET'
        });
      }
    }

    const tNum = Number(s.ticketNumber) || (idx + 1);
    return {
      id: s.id || tId,
      ticketId: tId,
      ticketNumber: tNum,
      ticketCode: s.ticketCode || ('#TKT-' + String(tNum).padStart(3, '0')),
      skuKode: String(s.skuKode || ''),
      skuDeskripsi: String(s.skuDeskripsi || ''),
      waktu: waktuStr,
      createdAt: waktuStr,
      createdAtMs: Number(s.createdAtMs) || 0,
      pengirim: pengirimStr,
      createdBy: pengirimStr,
      createdByUsername: String(s.createdByUsername || ''),
      createdByRole: roleStr,
      kolom: kolomStr,
      kategoriKendala: kolomStr,
      catatan: catatanStr,
      catatanAwal: catatanStr,
      foto: fotos,
      fotoCount: fotos.length || Number(s.fotoCount || s.photoCount) || 0,
      photoCount: fotos.length || Number(s.fotoCount || s.photoCount) || 0,
      hasFoto: Boolean(s.hasFoto || s.hasPhotos || fotos.length > 0),
      hasPhotos: Boolean(s.hasFoto || s.hasPhotos || fotos.length > 0),
      isDone: subDone,
      status: subDone ? 'DONE' : 'OPEN',
      waktuDoneFeedback: doneTimeStr,
      closedAt: doneTimeStr,
      closedAtMs: Number(s.closedAtMs) || 0,
      petugasDoneFeedback: doneByStr,
      closedBy: doneByStr,
      closedByRole: String(s.closedByRole || ''),
      catatanDoneFeedback: doneNoteStr,
      closedNote: doneNoteStr,
      messages: msgs,
      updatedAtMs: Number(s.updatedAtMs) || 0
    };
  });
}
window.normalizeFuSubmissions = normalizeFuSubmissions;

// ============================================================================
// HARI LIBUR NASIONAL & ENGINE HARI KERJA BERIKUTNYA (v1.5.5)
// Digunakan untuk perhitungan penundaan SLA Inbound "Tidak Ada di Jadwal"
// ============================================================================
const FALLBACK_INDONESIAN_HOLIDAYS_CORE = {
  '2025-01-01': 'Tahun Baru 2025 Masehi',
  '2025-01-27': 'Isra Mikraj Nabi Muhammad SAW',
  '2025-01-29': 'Tahun Baru Imlek 2576 Kongzili',
  '2025-03-29': 'Hari Suci Nyepi (Tahun Baru Saka 1947)',
  '2025-03-31': 'Hari Raya Idul Fitri 1446 H',
  '2025-04-01': 'Hari Raya Idul Fitri 1446 H',
  '2025-04-18': 'Wafat Yesus Kristus',
  '2025-04-20': 'Kebangkitan Yesus Kristus (Paskah)',
  '2025-05-01': 'Hari Buruh Internasional',
  '2025-05-12': 'Hari Raya Waisak 2569 BE',
  '2025-05-29': 'Kenaikan Yesus Kristus',
  '2025-06-01': 'Hari Lahir Pancasila',
  '2025-06-07': 'Hari Raya Idul Adha 1446 H',
  '2025-06-27': 'Tahun Baru Islam 1447 H',
  '2025-08-17': 'Proklamasi Kemerdekaan RI',
  '2025-09-05': 'Maulid Nabi Muhammad SAW',
  '2025-12-25': 'Kelahiran Yesus Kristus (Hari Raya Natal)',

  '2026-01-01': 'Tahun Baru 2026 Masehi',
  '2026-01-16': 'Isra Mikraj Nabi Muhammad SAW',
  '2026-02-17': 'Tahun Baru Imlek 2577 Kongzili',
  '2026-03-20': 'Hari Raya Idul Fitri 1447 H',
  '2026-03-21': 'Hari Raya Idul Fitri 1447 H',
  '2026-03-22': 'Hari Suci Nyepi (Tahun Baru Saka 1948)',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-04-05': 'Hari Kebangkitan Yesus Kristus (Paskah)',
  '2026-05-01': 'Hari Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Hari Raya Idul Adha 1447 H',
  '2026-05-31': 'Hari Raya Waisak 2570 BE',
  '2026-06-01': 'Hari Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam 1448 H',
  '2026-08-17': 'Hari Kemerdekaan RI Ke-81',
  '2026-08-25': 'Maulid Nabi Muhammad SAW',
  '2026-12-25': 'Hari Raya Natal',

  '2027-01-01': 'Tahun Baru 2027 Masehi',
  '2027-02-06': 'Tahun Baru Imlek 2578 Kongzili',
  '2027-03-10': 'Hari Raya Idul Fitri 1448 H',
  '2027-03-11': 'Hari Raya Idul Fitri 1448 H',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-05-01': 'Hari Buruh Internasional',
  '2027-05-17': 'Hari Raya Idul Adha 1448 H',
  '2027-06-01': 'Hari Lahir Pancasila',
  '2027-08-17': 'Hari Kemerdekaan RI Ke-82',
  '2027-12-25': 'Hari Raya Natal'
};

function isSundayDate(dateStr) {
  if (!dateStr) return false;
  const parts = String(dateStr).trim().split(/[-/]/);
  if (parts.length !== 3) return false;
  const yr = parseInt(parts[0], 10);
  const mo = parseInt(parts[1], 10) - 1;
  const da = parseInt(parts[2], 10);
  if (isNaN(yr) || isNaN(mo) || isNaN(da)) return false;
  const d = new Date(yr, mo, da);
  return d.getDay() === 0;
}

function isNationalHoliday(dateStr) {
  if (!dateStr) return false;
  const clean = String(dateStr).trim().split(' ')[0].split('T')[0];
  if (typeof indonesianHolidaysMap !== 'undefined' && indonesianHolidaysMap instanceof Map && indonesianHolidaysMap.has(clean)) {
    return true;
  }
  if (typeof window !== 'undefined' && window.indonesianHolidaysMap instanceof Map && window.indonesianHolidaysMap.has(clean)) {
    return true;
  }
  if (typeof getIndonesianHolidayInfo === 'function') {
    const info = getIndonesianHolidayInfo(clean);
    if (info && info.keterangan) return true;
  }
  return Boolean(FALLBACK_INDONESIAN_HOLIDAYS_CORE[clean]);
}

function getNextWorkingDayDateStr(startDateStr) {
  let yr, mo, da;
  if (startDateStr) {
    const cleanStr = String(startDateStr).trim().split(' ')[0].split('T')[0];
    const parts = cleanStr.split(/[-/]/);
    if (parts.length === 3) {
      yr = parseInt(parts[0], 10);
      mo = parseInt(parts[1], 10) - 1;
      da = parseInt(parts[2], 10);
    }
  }
  if (isNaN(yr) || isNaN(mo) || isNaN(da)) {
    const now = new Date();
    yr = now.getFullYear();
    mo = now.getMonth();
    da = now.getDate();
  }

  let cur = new Date(yr, mo, da);
  let count = 0;
  while (count < 60) {
    cur.setDate(cur.getDate() + 1);
    count++;
    const nextY = cur.getFullYear();
    const nextM = String(cur.getMonth() + 1).padStart(2, '0');
    const nextD = String(cur.getDate()).padStart(2, '0');
    const nextStr = `${nextY}-${nextM}-${nextD}`;

    const isSun = cur.getDay() === 0;
    const isHol = isNationalHoliday(nextStr);
    if (!isSun && !isHol) {
      return nextStr;
    }
  }
  const nextY = cur.getFullYear();
  const nextM = String(cur.getMonth() + 1).padStart(2, '0');
  const nextD = String(cur.getDate()).padStart(2, '0');
  return `${nextY}-${nextM}-${nextD}`;
}

function getNextWorkingDay0600(baseDate) {
  let dateStr = '';
  if (typeof baseDate === 'string') {
    dateStr = baseDate.trim().split(' ')[0].split('T')[0];
  } else if (baseDate instanceof Date && !isNaN(baseDate.getTime())) {
    dateStr = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;
  }
  const nextWorkingDateStr = getNextWorkingDayDateStr(dateStr);
  const parts = nextWorkingDateStr.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return new Date(y, m, d, 6, 0, 0, 0);
}

function isUnscheduledInbound(record) {
  if (!record || typeof record !== 'object') return false;
  if (record.isOutOfSchedule === true) return true;
  if (record.isOutOfSchedule === false) return false;

  const schedStatus = String(record.scheduleStatus || record.statusJadwal || record.keteranganJadwal || '').toLowerCase().trim();
  if (schedStatus === 'tidak ada di jadwal' || schedStatus === 'diluar jadwal' || schedStatus.includes('tidak ada di jadwal') || schedStatus.includes('diluar jadwal')) {
    return true;
  }
  if (schedStatus === 'ada di jadwal' || schedStatus === 'terjadwal') {
    return false;
  }

  const schedId = String(record.scheduleId || '').trim();
  if (schedId === '__OUT_OF_SCHEDULE__' || schedId.startsWith('UNSCHED_')) {
    return true;
  }

  if (typeof isRecordInSchedule === 'function') {
    return !isRecordInSchedule(record);
  }
  if (typeof window !== 'undefined' && typeof window.isRecordInSchedule === 'function') {
    return !window.isRecordInSchedule(record);
  }

  if (schedId && schedId.startsWith('SCH-')) {
    return false;
  }

  return true;
}

if (typeof window !== 'undefined') {
  window.FALLBACK_INDONESIAN_HOLIDAYS_CORE = FALLBACK_INDONESIAN_HOLIDAYS_CORE;
  window.isSundayDate = isSundayDate;
  window.isNationalHoliday = isNationalHoliday;
  window.getNextWorkingDayDateStr = getNextWorkingDayDateStr;
  window.getNextWorkingDay0600 = getNextWorkingDay0600;
  window.isUnscheduledInbound = isUnscheduledInbound;
}
if (typeof globalThis !== 'undefined') {
  globalThis.isSundayDate = isSundayDate;
  globalThis.isNationalHoliday = isNationalHoliday;
  globalThis.getNextWorkingDayDateStr = getNextWorkingDayDateStr;
  globalThis.getNextWorkingDay0600 = getNextWorkingDay0600;
  globalThis.isUnscheduledInbound = isUnscheduledInbound;
}
