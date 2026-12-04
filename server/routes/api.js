import { Router } from 'express';
import sseHub from '../sse/sseHub.js';
import * as authCtrl from '../controllers/authController.js';
import * as gateCtrl from '../controllers/gateController.js';
import * as unlCtrl from '../controllers/unloadingController.js';
import * as mediaCtrl from '../controllers/mediaController.js';
import * as docPreviewCtrl from '../controllers/documentPreviewController.js';
import * as baCtrl from '../controllers/baController.js';
import * as schedCtrl from '../controllers/scheduleController.js';
import * as asnCtrl from '../controllers/asnController.js';
import * as poCtrl from '../controllers/poController.js';
import * as skuCtrl from '../controllers/skuController.js';
import * as fuCtrl from '../controllers/fuController.js';
import * as queueCtrl from '../controllers/queueController.js';
import * as notifCtrl from '../controllers/notifController.js';
import * as schemaCtrl from '../controllers/schemaController.js';
import * as syncCtrl from '../controllers/syncController.js';
import * as holidayCtrl from '../controllers/holidayController.js';
import { findAndCleanTestData } from '../../scripts/scan-and-clean-test-data.mjs';
import { loginRateLimiter } from '../middleware/securityMiddleware.js';
import { requirePermissionForRoute, listRbacRouteMappings } from '../middleware/rbacMiddleware.js';
import { getAuditLogs } from '../services/auditLogger.js';

const router = Router();
router.use(requirePermissionForRoute);
router.get('/rbac/routes', listRbacRouteMappings);
router.get('/audit-logs', getAuditLogs);

// ==========================================
// 1. REALTIME SSE & META COORDINATOR
// ==========================================
router.get('/meta/stream', (req, res) => sseHub.addClient(req, res));
router.get('/meta', (req, res) => res.json({ success: true, data: sseHub.getMeta() }));

// ==========================================
// 2. AUTH, USERS & ROLES
// ==========================================
router.post('/auth/login', loginRateLimiter, authCtrl.login);
router.post('/auth/refresh', authCtrl.refreshSession);
router.post('/auth/logout', authCtrl.logout);
router.post('/auth/revoke', authCtrl.revokeUserTokens);
router.get('/auth/session', authCtrl.getCurrentSession);
router.get('/users', authCtrl.getUsers);
router.post('/users', authCtrl.saveUser);
router.delete('/users/:username', authCtrl.deleteUser);
router.get('/roles', authCtrl.getRoles);
router.post('/roles', authCtrl.saveRole);

// ==========================================
// 3. INBOUND GATE & DAILY SEQUENCE
// ==========================================
router.get('/gate/sequence/today', gateCtrl.getTodaySequence);
router.delete('/gate/sequence/:date', gateCtrl.deleteSequenceDate);
router.get('/gate', gateCtrl.getAllGate);
router.get('/gate/:id', gateCtrl.getSingleGate);
router.post('/gate', gateCtrl.saveGate);
router.delete('/gate/:id', gateCtrl.deleteGate);

// ==========================================
// 4. INBOUND UNLOADING PROGRESS
// ==========================================
router.get('/unloading', unlCtrl.getAllUnloading);
router.get('/unloading/:id', unlCtrl.getSingleUnloading);
router.post('/unloading', unlCtrl.saveUnloading);
router.delete('/unloading/:id', unlCtrl.deleteUnloading);

// ==========================================
// 5. PHOTOS & MEDIA STORAGE (OBJECT STORAGE + PRESIGNED URL)
// ==========================================
router.post('/media/presign-put', mediaCtrl.presignPutMedia);
router.post('/media/commit', mediaCtrl.commitMediaObject);
router.get('/media/presign-get', mediaCtrl.presignGetMedia);
router.put('/media/object', mediaCtrl.handleLocalObjectPut);
router.get('/media/object', mediaCtrl.handleLocalObjectGet);
router.get('/photos/gate/:id', mediaCtrl.getGatePhotos);
router.post('/photos/gate/:id', mediaCtrl.saveGatePhotos);
router.delete('/photos/gate/:id', mediaCtrl.deleteGatePhotos);
router.get('/photos/unloading/:id', mediaCtrl.getUnloadingPhotos);
router.post('/photos/unloading/:id', mediaCtrl.saveUnloadingPhotos);
router.delete('/photos/unloading/:id', mediaCtrl.deleteUnloadingPhotos);

// ==========================================
// 6. PDF DOCUMENTS SJ / PO / DO & PRATINJAU TAUTAN SEMENTARA
// ==========================================
router.get('/documents/surat-jalan', docPreviewCtrl.listSuratJalanDocuments);
router.get('/documents/surat-jalan/:id/preview', docPreviewCtrl.getSuratJalanPreviewLink);
router.get('/documents/surat-jalan/:id/download', docPreviewCtrl.downloadSuratJalanDocument);
router.get('/documents/:id/preview', docPreviewCtrl.getSuratJalanPreviewLink);
router.get('/documents/:id/download', docPreviewCtrl.downloadSuratJalanDocument);
router.get('/documents/pdf/:id', mediaCtrl.getPdfDocument);
router.post('/documents/pdf/:id', mediaCtrl.savePdfDocument);
router.delete('/documents/pdf/:id', mediaCtrl.deletePdfDocument);

// ==========================================
// 7. BERITA ACARA (BA) INBOUND
// ==========================================
router.get('/ba-documents', baCtrl.getAllBa);
router.get('/ba-documents/:id', baCtrl.getSingleBa);
router.post('/ba-documents', baCtrl.saveBa);
router.delete('/ba-documents/:id', baCtrl.deleteBa);

// ==========================================
// 8. SCHEDULE INBOUND SELLER & ASN
// ==========================================
router.get('/schedules', schedCtrl.getAllSchedules);
router.get('/schedules/asn-status', asnCtrl.getSchedulesAsnStatus);
router.get('/schedules/:id', schedCtrl.getSingleSchedule);
router.get('/schedules/:scheduleId/asn', asnCtrl.getScheduleAsn);
router.get('/schedules/:scheduleId/asn/preview', asnCtrl.getScheduleAsnPreview);
router.post('/schedules/:scheduleId/asn/upload', asnCtrl.uploadScheduleAsnFile);
router.put('/schedules/:scheduleId/asn/file', asnCtrl.replaceScheduleAsnFile);
router.post('/schedules/:scheduleId/asn', asnCtrl.createScheduleAsn);
router.put('/schedules/:scheduleId/asn', asnCtrl.updateScheduleAsn);
router.patch('/schedules/:scheduleId/asn', asnCtrl.updateScheduleAsn);
router.get('/asn/:asnId/preview', asnCtrl.getAsnPreviewById);
router.get('/asn/:asnId', asnCtrl.getAsnById);
router.put('/asn/:asnId', asnCtrl.updateAsnById);
router.patch('/asn/:asnId', asnCtrl.updateAsnById);
router.post('/schedules', schedCtrl.saveSchedule);
router.delete('/schedules/:id', schedCtrl.deleteSchedule);

// ==========================================
// 8B. SURAT JALAN / TEMPLATE PO (DB 12)
// ==========================================
router.get('/po-templates', poCtrl.getAllPoTemplates);
router.get('/po-templates/:id/pdf', poCtrl.renderPoPdf);
router.get('/po-templates/:id/pdf/verify', poCtrl.verifyPoPdf);
router.get('/po-templates/:id', poCtrl.getSinglePoTemplate);
router.post('/po-templates', poCtrl.savePoTemplate);
router.put('/po-templates/:id', poCtrl.savePoTemplate);
router.delete('/po-templates/:id', poCtrl.deletePoTemplate);

// ==========================================
// 9. MASTER SKU GUDANG
// ==========================================
router.get('/master-sku', skuCtrl.getAllSku);
router.get('/master-sku/:id', skuCtrl.getSingleSku);
router.post('/master-sku', skuCtrl.saveSku);
router.post('/master-sku/batch', skuCtrl.batchSaveSku);
router.delete('/master-sku/:id', skuCtrl.deleteSku);

// ==========================================
// 10. FOLLOW-UP KENDALA SELLER, ANTRIAN TIKET & FEEDBACK INBOUND
// ==========================================
router.get('/queue', queueCtrl.getQueueTicketList);
router.get('/queue/tickets', queueCtrl.getQueueTicketList);
router.get('/queue/tickets/:ticketId', queueCtrl.getQueueTicketDetail);
router.get('/queue/tickets/:ticketId/discussion', queueCtrl.getQueueTicketDetail);
router.get('/tickets/:ticketId/discussion', queueCtrl.getQueueTicketDetail);
router.get('/tickets/:ticketId/status', fuCtrl.getFuTicketStatus);
router.get('/tickets/:ticketId/history', fuCtrl.getFuTicketHistory);
router.get('/tickets/:ticketId/attachments', fuCtrl.getFuTicketAttachments);
router.post('/tickets/:ticketId/messages', fuCtrl.postTicketMessage);
router.post('/tickets/:ticketId/close', fuCtrl.closeFuTicket);
router.patch('/tickets/:ticketId/status', fuCtrl.updateFuTicketStatus);
router.get('/followups', fuCtrl.getAllFollowups);
router.get('/followups/:id', fuCtrl.getSingleFollowup);
router.post('/followups', fuCtrl.saveFollowup);
router.delete('/followups/:id', fuCtrl.deleteFollowup);
router.get('/followups/:id/tickets', fuCtrl.getFuTickets);
router.get('/followups/:id/tickets/:ticketId/status', fuCtrl.getFuTicketStatus);
router.get('/followups/:id/tickets/:ticketId/history', fuCtrl.getFuTicketHistory);
router.get('/followups/:id/tickets/:ticketId/attachments', fuCtrl.getFuTicketAttachments);
router.post('/followups/:id/tickets/:ticketId/close', fuCtrl.closeFuTicket);
router.patch('/followups/:id/tickets/:ticketId/status', fuCtrl.updateFuTicketStatus);
router.post('/followups/:id/tickets', fuCtrl.saveFuTicket);
router.put('/followups/:id/tickets/:ticketId', fuCtrl.saveFuTicket);
router.get('/followups/:id/messages', fuCtrl.getFuMessages);
router.post('/followups/:id/messages', fuCtrl.saveFuMessage);
router.put('/followups/:id/messages/:ticketId/:msgId', fuCtrl.saveFuMessage);
router.get('/followups/:id/photos', fuCtrl.getFuPhotos);
router.post('/followups/:id/photos', fuCtrl.saveFuPhotos);

// ==========================================
// 11. LOG NOTIFIKASI AKTIVITAS
// ==========================================
router.get('/notifications', notifCtrl.getAllNotifications);
router.post('/notifications', notifCtrl.saveNotification);
router.delete('/notifications/:id', notifCtrl.deleteNotification);
router.delete('/notifications', notifCtrl.clearNotifications);

// ==========================================
// 12. CLEANUP DATA PENGUJIAN / QA TEST
// ==========================================
router.post('/test/cleanup', async (req, res) => {
  try {
    const summary = await findAndCleanTestData({ dryRun: false });
    res.json({ success: true, message: 'Seluruh data pengujian berhasil dibersihkan', summary });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 13. MYSQL DATABASE SCHEMA & ERD EXPLORER
// ==========================================
router.get('/database/schema', schemaCtrl.getDatabaseSchema);
router.get('/database/tables/:tableName/preview', schemaCtrl.getTableDataPreview);

// ==========================================
// 14. SINKRONISASI FIREBASE RTDB -> MYSQL
// ==========================================
router.post('/sync/firebase-to-mysql', syncCtrl.handleSyncFirebaseToMysql);

// ==========================================
// 15. HARI LIBUR NASIONAL INDONESIA
// ==========================================
router.get('/holidays', holidayCtrl.getHolidays);

export default router;
