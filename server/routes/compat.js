/**
 * COMPATIBILITY ROUTER: /oxygen_bekasi/*.json -> MySQL database_imsoxycom
 * Menjembatani request bertipe Firebase RTDB (.json) langsung ke tabel-tabel MySQL database_imsoxycom
 * dengan performa tinggi dan integritas ACID.
 */

import { Router } from 'express';
import sseHub from '../sse/sseHub.js';
import * as authCtrl from '../controllers/authController.js';
import * as gateCtrl from '../controllers/gateController.js';
import * as unlCtrl from '../controllers/unloadingController.js';
import * as mediaCtrl from '../controllers/mediaController.js';
import * as baCtrl from '../controllers/baController.js';
import * as schedCtrl from '../controllers/scheduleController.js';
import * as poCtrl from '../controllers/poController.js';
import * as skuCtrl from '../controllers/skuController.js';
import * as fuCtrl from '../controllers/fuController.js';
import * as notifCtrl from '../controllers/notifController.js';
import { query, execute, withTransaction } from '../config/database.js';

const router = Router();

// -------------------------------------------------------------
// 1. META SYNCHRONIZER & SSE STREAM
// -------------------------------------------------------------
router.get('/meta.json', (req, res) => {
  if (req.headers.accept && req.headers.accept.includes('text/event-stream')) {
    return sseHub.addClient(req, res);
  }
  res.json(sseHub.getMeta());
});

router.patch('/meta.json', async (req, res) => {
  try {
    const patch = req.body || {};
    const updated = await sseHub.updateMeta(patch);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/meta_db8.json', (req, res) => {
  res.json({ masterSkuUpdatedAt: sseHub.getMeta().masterSkuUpdatedAt || Date.now() });
});

router.patch('/meta_db8.json', async (req, res) => {
  const ts = req.body?.masterSkuUpdatedAt || Date.now();
  await sseHub.updateMeta({ masterSkuUpdatedAt: ts });
  res.json({ masterSkuUpdatedAt: ts });
});

router.get('/meta_db9.json', (req, res) => {
  res.json({ scheduleUpdatedAt: sseHub.getMeta().scheduleUpdatedAt || Date.now() });
});

router.patch('/meta_db9.json', async (req, res) => {
  const ts = req.body?.scheduleUpdatedAt || Date.now();
  await sseHub.updateMeta({ scheduleUpdatedAt: ts });
  res.json({ scheduleUpdatedAt: ts });
});

router.get('/meta_db11.json', (req, res) => {
  res.json({ fuSellerUpdatedAt: sseHub.getMeta().fuSellerUpdatedAt || Date.now() });
});

router.patch('/meta_db11.json', async (req, res) => {
  const ts = req.body?.fuSellerUpdatedAt || Date.now();
  await sseHub.updateMeta({ fuSellerUpdatedAt: ts });
  res.json({ ...(req.body || {}), fuSellerUpdatedAt: ts });
});

router.put('/meta_db11.json', async (req, res) => {
  const ts = req.body?.fuSellerUpdatedAt || Date.now();
  await sseHub.updateMeta({ fuSellerUpdatedAt: ts });
  res.json({ ...(req.body || {}), fuSellerUpdatedAt: ts });
});

router.get('/meta_db12.json', (req, res) => {
  res.json({ createPoUpdatedAt: sseHub.getMeta().createPoUpdatedAt || Date.now() });
});

router.patch('/meta_db12.json', async (req, res) => {
  const ts = req.body?.createPoUpdatedAt || Date.now();
  await sseHub.updateMeta({ createPoUpdatedAt: ts });
  res.json({ ...(req.body || {}), createPoUpdatedAt: ts });
});

router.put('/meta_db12.json', async (req, res) => {
  const ts = req.body?.createPoUpdatedAt || Date.now();
  await sseHub.updateMeta({ createPoUpdatedAt: ts });
  res.json({ ...(req.body || {}), createPoUpdatedAt: ts });
});

// -------------------------------------------------------------
// 2. ROLES (DB 2)
// -------------------------------------------------------------
router.get('/roles.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await authCtrl.getRoles(req, fakeRes);
});

router.put('/roles.json', async (req, res) => {
  try {
    const roles = Array.isArray(req.body) ? req.body : (typeof req.body === 'object' && req.body ? Object.values(req.body) : []);
    for (const r of roles) {
      const roleName = r.roleName || r.name;
      if (!roleName) continue;
      r.roleName = roleName;
      const fakeReq = { body: r };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await authCtrl.saveRole(fakeReq, fakeRes);
    }
    await sseHub.updateMeta({ rolesUpdatedAt: Date.now() });
    res.json(roles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 3. USERS (DB 2)
// -------------------------------------------------------------
router.get('/users.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await authCtrl.getUsers(req, fakeRes);
});

router.put('/users.json', async (req, res) => {
  try {
    const users = Array.isArray(req.body) ? req.body : (typeof req.body === 'object' && req.body ? Object.values(req.body) : []);
    for (const u of users) {
      if (!u.username) continue;
      const fakeReq = { body: u };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await authCtrl.saveUser(fakeReq, fakeRes);
    }
    await sseHub.updateMeta({ usersUpdatedAt: Date.now() });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/users/:username.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await authCtrl.deleteUser(req, fakeRes);
});

router.delete('/roles/:name.json', async (req, res) => {
  try {
    const { name } = req.params;
    await execute('DELETE FROM roles WHERE role_name = ? AND is_system = 0', [name]);
    await sseHub.updateMeta({ rolesUpdatedAt: Date.now() });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 4. QUEUES GATE (DB 1)
// -------------------------------------------------------------
router.get('/queues_gate.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => {
      const map = {};
      (payload.data || []).forEach(r => { map[r.id] = r; });
      res.json(map);
    },
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await gateCtrl.getAllGate(req, fakeRes);
});

router.get('/queues_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await gateCtrl.getSingleGate(req, fakeRes);
});

router.put('/queues_gate/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await gateCtrl.saveGate(fakeReq, fakeRes);
});

router.patch('/queues_gate.json', async (req, res) => {
  try {
    const map = req.body || {};
    for (const k of Object.keys(map)) {
      const r = map[k];
      if (!r || !r.id) continue;
      const fakeReq = { body: r };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await gateCtrl.saveGate(fakeReq, fakeRes);
    }
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/queues_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await gateCtrl.deleteGate(req, fakeRes);
});

router.put('/queues_gate.json', async (req, res) => {
  try {
    const map = req.body || {};
    for (const k of Object.keys(map)) {
      const r = map[k];
      if (!r || !r.id) continue;
      const fakeReq = { body: r };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await gateCtrl.saveGate(fakeReq, fakeRes);
    }
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/queues/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await gateCtrl.deleteGate(req, fakeRes);
});

router.delete('/queues.json', (req, res) => {
  res.json({ success: true });
});

// -------------------------------------------------------------
// 5. QUEUES UNLOADING (DB 3)
// -------------------------------------------------------------
router.get('/queues_unloading.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => {
      const map = {};
      (payload.data || []).forEach(u => { map[u.id] = u; });
      res.json(map);
    },
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await unlCtrl.getAllUnloading(req, fakeRes);
});

router.get('/queues_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await unlCtrl.getSingleUnloading(req, fakeRes);
});

router.put('/queues_unloading/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await unlCtrl.saveUnloading(fakeReq, fakeRes);
});

router.patch('/queues_unloading.json', async (req, res) => {
  try {
    const map = req.body || {};
    for (const k of Object.keys(map)) {
      const u = map[k];
      if (!u || !u.id) continue;
      const fakeReq = { body: u };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await unlCtrl.saveUnloading(fakeReq, fakeRes);
    }
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/queues_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await unlCtrl.deleteUnloading(req, fakeRes);
});

router.put('/queues_unloading.json', async (req, res) => {
  try {
    const map = req.body || {};
    for (const k of Object.keys(map)) {
      const u = map[k];
      if (!u || !u.id) continue;
      const fakeReq = { body: u };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await unlCtrl.saveUnloading(fakeReq, fakeRes);
    }
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 6. PHOTOS GATE & UNLOADING (DB 4 & DB 5)
// -------------------------------------------------------------
router.get('/photos_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await mediaCtrl.getGatePhotos(req, fakeRes);
});

router.patch('/photos_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.saveGatePhotos(req, fakeRes);
});

router.put('/photos_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.saveGatePhotos(req, fakeRes);
});

router.delete('/photos_gate/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.deleteGatePhotos(req, fakeRes);
});

router.get('/photos_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await mediaCtrl.getUnloadingPhotos(req, fakeRes);
});

router.patch('/photos_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.saveUnloadingPhotos(req, fakeRes);
});

router.put('/photos_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.saveUnloadingPhotos(req, fakeRes);
});

router.delete('/photos_unloading/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.deleteUnloadingPhotos(req, fakeRes);
});

router.get('/fu_photos/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || {}),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.getFuPhotos(req, fakeRes);
});

router.put('/fu_photos/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json(req.body || { success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.saveFuPhotos(req, fakeRes);
});

router.patch('/fu_photos/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json(req.body || { success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.saveFuPhotos(req, fakeRes);
});

router.delete('/fu_photos/:id.json', async (req, res) => {
  try {
    await execute('UPDATE inbound_followup_submissions SET fotos = NULL, has_foto = 0, foto_count = 0 WHERE fu_header_id = ?', [req.params.id]);
    await sseHub.broadcast({ fuSellerUpdatedAt: Date.now(), lastRecordId: req.params.id, lastAction: 'FU_PHOTOS_DELETE' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 7. PDF SJ / DO (DB 10)
// -------------------------------------------------------------
router.get('/pdf_sj_do/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await mediaCtrl.getPdfDocument(req, fakeRes);
});

router.put('/pdf_sj_do/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.savePdfDocument(req, fakeRes);
});

router.delete('/pdf_sj_do/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await mediaCtrl.deletePdfDocument(req, fakeRes);
});

// -------------------------------------------------------------
// 8. BERITA ACARA (BA) INBOUND (DB 6)
// -------------------------------------------------------------
router.get('/meta_db6.json', (req, res) => {
  res.json({ detailsUpdatedAt: Date.now() });
});

router.patch('/meta_db6.json', (req, res) => {
  res.json({ detailsUpdatedAt: Date.now() });
});

router.get('/ba_documents.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.getAllBa(req, fakeRes);
});

router.put('/ba_documents/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.saveBa(fakeReq, fakeRes);
});

router.delete('/ba_documents/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.deleteBa(req, fakeRes);
});

router.get('/ba_inbound.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.getAllBa(req, fakeRes);
});

router.put('/ba_inbound/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.saveBa(fakeReq, fakeRes);
});

router.delete('/ba_inbound/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await baCtrl.deleteBa(req, fakeRes);
});

// -------------------------------------------------------------
// 9. SCHEDULE INBOUND SELLER (DB 9)
// -------------------------------------------------------------
router.get('/schedule_inbound.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await schedCtrl.getAllSchedules(req, fakeRes);
});

router.put('/schedule_inbound/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await schedCtrl.saveSchedule(fakeReq, fakeRes);
});

router.delete('/schedule_inbound/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await schedCtrl.deleteSchedule(req, fakeRes);
});

// -------------------------------------------------------------
// 10. MASTER SKU GUDANG (DB 8)
// -------------------------------------------------------------
router.get('/master_sku.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await skuCtrl.getAllSku(req, fakeRes);
});

router.put('/master_sku.json', async (req, res) => {
  const list = Array.isArray(req.body) ? req.body : [];
  const fakeReq = { body: { items: list } };
  const fakeRes = {
    json: () => res.json(list),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await skuCtrl.batchSaveSku(fakeReq, fakeRes);
});

router.put('/master_sku/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id || body.kodeSku;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await skuCtrl.saveSku(fakeReq, fakeRes);
});

router.delete('/master_sku/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await skuCtrl.deleteSku(req, fakeRes);
});

// -------------------------------------------------------------
// 11. FOLLOW-UP SELLER (DB 11)
// -------------------------------------------------------------
router.get('/fu_seller.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || {}),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.getAllFollowups(req, fakeRes);
});

router.get('/fu_seller/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await fuCtrl.getSingleFollowup(req, fakeRes);
});

router.put('/fu_seller/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.saveFollowup(fakeReq, fakeRes);
});

router.delete('/fu_seller/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.deleteFollowup(req, fakeRes);
});

router.get('/fu_seller_photos/:id.json', async (req, res) => {
  try {
    const id = req.params.id;
    const fakeReq = { params: { id } };
    let photosMap = {};
    const fakeRes = {
      json: (p) => {
        if (p.data && p.data.submissions) {
          p.data.submissions.forEach(s => {
            if (s.fotos && Array.isArray(s.fotos) && s.fotos.length > 0) {
              photosMap[s.id || s.submissionId] = s.fotos;
            }
          });
        }
        res.json(photosMap);
      },
      status: () => ({ json: () => res.json({}) })
    };
    await fuCtrl.getSingleFollowup(fakeReq, fakeRes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Multi-ticket & Group Chat compat endpoints (DB 11 v1.5.7)
router.get('/fu_tickets/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || {}),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.getFuTickets(req, fakeRes);
});

router.put('/fu_tickets/:id.json', async (req, res) => {
  try {
    const map = req.body || {};
    for (const [tktId, tktObj] of Object.entries(map)) {
      if (!tktObj || typeof tktObj !== 'object') continue;
      const fakeReq = { params: { id: req.params.id, ticketId: tktId }, body: { ...tktObj, ticketId: tktObj.ticketId || tktId, recordId: req.params.id } };
      const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
      await fuCtrl.saveFuTicket(fakeReq, fakeRes);
    }
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/fu_tickets/:id/:ticketId.json', async (req, res) => {
  const body = req.body || {};
  const fakeReq = {
    params: { id: req.params.id, ticketId: req.params.ticketId },
    body: { ...body, ticketId: req.params.ticketId || body.ticketId, recordId: req.params.id }
  };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.saveFuTicket(fakeReq, fakeRes);
});

router.delete('/fu_tickets/:id.json', async (req, res) => {
  try {
    await execute('DELETE FROM inbound_followup_submissions WHERE fu_header_id = ?', [req.params.id]);
    await sseHub.broadcast({ fuSellerUpdatedAt: Date.now(), lastRecordId: req.params.id, lastAction: 'FU_TICKETS_DELETE' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/fu_messages/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || {}),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.getFuMessages(req, fakeRes);
});

router.put('/fu_messages/:id.json', async (req, res) => {
  try {
    const byTicket = req.body || {};
    for (const [tktId, msgMap] of Object.entries(byTicket)) {
      if (!msgMap || typeof msgMap !== 'object') continue;
      for (const [mId, mObj] of Object.entries(msgMap)) {
        if (!mObj || typeof mObj !== 'object') continue;
        const fakeReq = {
          params: { id: req.params.id, ticketId: tktId, msgId: mId },
          body: { ...mObj, messageId: mObj.messageId || mId, ticketId: tktId, recordId: req.params.id }
        };
        const fakeRes = { json: () => {}, status: () => ({ json: () => {} }) };
        await fuCtrl.saveFuMessage(fakeReq, fakeRes);
      }
    }
    res.json(byTicket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/fu_messages/:id/:ticketId/:msgId.json', async (req, res) => {
  const body = req.body || {};
  const fakeReq = {
    params: { id: req.params.id, ticketId: req.params.ticketId, msgId: req.params.msgId },
    body: {
      ...body,
      messageId: req.params.msgId || body.messageId,
      ticketId: req.params.ticketId || body.ticketId,
      recordId: req.params.id
    }
  };
  const fakeRes = {
    json: (payload) => res.json(payload.data || body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await fuCtrl.saveFuMessage(fakeReq, fakeRes);
});

router.delete('/fu_messages/:id.json', async (req, res) => {
  try {
    await execute('UPDATE inbound_followup_submissions SET messages_json = NULL WHERE fu_header_id = ?', [req.params.id]);
    await sseHub.broadcast({ fuSellerUpdatedAt: Date.now(), lastRecordId: req.params.id, lastAction: 'FU_MESSAGES_DELETE' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 11B. SURAT JALAN / TEMPLATE PO (DB 12)
// -------------------------------------------------------------
router.get('/po_templates.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => {
      const map = {};
      (payload.data || []).forEach(p => { if (p && p.id) map[p.id] = p; });
      res.json(map);
    },
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await poCtrl.getAllPoTemplates(req, fakeRes);
});

router.get('/po_templates/:id.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || null),
    status: () => ({ json: () => res.json(null) })
  };
  await poCtrl.getSinglePoTemplate(req, fakeRes);
});

router.put('/po_templates/:id.json', async (req, res) => {
  const body = { ...(req.body || {}) };
  body.id = req.params.id || body.id;
  const fakeReq = { params: { id: req.params.id }, body };
  const fakeRes = {
    json: (payload) => res.json(payload.data || body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await poCtrl.savePoTemplate(fakeReq, fakeRes);
});

router.delete('/po_templates/:id.json', async (req, res) => {
  const fakeRes = {
    json: () => res.json({ success: true }),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await poCtrl.deletePoTemplate(req, fakeRes);
});

router.delete('/po_templates.json', async (req, res) => {
  try {
    await withTransaction(async (conn) => {
      await conn.execute('DELETE FROM inbound_po_template_items');
      await conn.execute('DELETE FROM inbound_po_templates');
    });
    await sseHub.broadcast({ createPoUpdatedAt: Date.now(), lastRecordId: '', lastAction: 'CLEAR_DB12' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 12. LOG NOTIFIKASI AKTIVITAS (DB 7)
// -------------------------------------------------------------
router.get('/notifications.json', async (req, res) => {
  const fakeRes = {
    json: (payload) => res.json(payload.data || []),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await notifCtrl.getAllNotifications(req, fakeRes);
});

router.put('/notifications/:id.json', async (req, res) => {
  const body = req.body || {};
  body.id = req.params.id || body.id;
  const fakeReq = { body };
  const fakeRes = {
    json: () => res.json(body),
    status: (code) => ({ json: (p) => res.status(code).json(p) })
  };
  await notifCtrl.saveNotification(fakeReq, fakeRes);
});

// -------------------------------------------------------------
// 13. HARI LIBUR NASIONAL
// -------------------------------------------------------------
router.get('/holidays.json', (req, res) => {
  import('../controllers/holidayController.js').then(ctrl => ctrl.getHolidays(req, res)).catch(err => res.status(500).json({ error: err.message }));
});

export default router;
