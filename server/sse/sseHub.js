import { query, execute } from '../config/database.js';

// Helper tanggal WIB (Asia/Jakarta, UTC+7)
export function getWibDateStr(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

class SseHub {
  constructor() {
    this.clients = new Set();
    const today = getWibDateStr();
    this.currentMeta = {
      gateUpdatedAt: Date.now(),
      unloadingUpdatedAt: Date.now(),
      queuesUpdatedAt: Date.now(),
      fuSellerUpdatedAt: Date.now(),
      createPoUpdatedAt: Date.now(),
      maxDailySeqDate: today,
      maxDailySeqVal: 0,
      lastRecordId: '',
      lastAction: 'SYSTEM_BOOT'
    };

    // Load state awal dari MySQL system_meta_sync & daily_queue_sequence
    this.initMetaFromDb().catch(e => console.warn('[SSE] Init Meta warning:', e.message));

    // Keep-alive heartbeat setiap 25 detik
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, 25000);
    this.heartbeatTimer.unref?.();
  }

  async initMetaFromDb() {
    try {
      const metaRows = await query('SELECT updated_at_ms, last_record_id, last_action FROM system_meta_sync WHERE module = ? LIMIT 1', ['GATE_COORDINATOR']);
      if (metaRows.length > 0) {
        this.currentMeta.gateUpdatedAt = Number(metaRows[0].updated_at_ms) || Date.now();
        this.currentMeta.unloadingUpdatedAt = this.currentMeta.gateUpdatedAt;
        this.currentMeta.queuesUpdatedAt = this.currentMeta.gateUpdatedAt;
        this.currentMeta.lastRecordId = metaRows[0].last_record_id || '';
        this.currentMeta.lastAction = metaRows[0].last_action || 'LOAD_DB';
      }

      const poMetaRows = await query('SELECT updated_at_ms FROM system_meta_sync WHERE module = ? LIMIT 1', ['CREATE_PO']);
      if (poMetaRows.length > 0 && poMetaRows[0].updated_at_ms) {
        this.currentMeta.createPoUpdatedAt = Number(poMetaRows[0].updated_at_ms) || this.currentMeta.createPoUpdatedAt;
      }

      const fuMetaRows = await query('SELECT updated_at_ms FROM system_meta_sync WHERE module = ? LIMIT 1', ['FU_SELLER']);
      if (fuMetaRows.length > 0 && fuMetaRows[0].updated_at_ms) {
        this.currentMeta.fuSellerUpdatedAt = Number(fuMetaRows[0].updated_at_ms) || this.currentMeta.fuSellerUpdatedAt;
      }

      const today = getWibDateStr();
      const seqRows = await query('SELECT last_sequence FROM daily_queue_sequence WHERE tanggal = ? LIMIT 1', [today]);
      const gateRows = await query('SELECT MAX(CAST(no_antrian AS UNSIGNED)) as max_seq FROM inbound_gate WHERE tanggal = ?', [today]);
      const actualMax = (gateRows.length > 0 && gateRows[0].max_seq != null) ? Number(gateRows[0].max_seq) : 0;
      const dbSeq = (seqRows.length > 0 && seqRows[0].last_sequence != null) ? Number(seqRows[0].last_sequence) : 0;

      this.currentMeta.maxDailySeqDate = today;
      this.currentMeta.maxDailySeqVal = Math.max(dbSeq, actualMax);
    } catch (err) {
      console.warn('[SSE] Init from DB skipped:', err.message);
    }
  }

  addClient(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Nginx / reverse proxy support
    res.flushHeaders?.();

    // Kirim event pertama saat terkoneksi
    const initialPayload = `data: ${JSON.stringify(this.currentMeta)}\n\n`;
    res.write(initialPayload);

    this.clients.add(res);

    req.on('close', () => {
      this.clients.delete(res);
    });
  }

  sendHeartbeat() {
    for (const res of this.clients) {
      try {
        res.write(': keepalive\n\n');
      } catch (e) {
        this.clients.delete(res);
      }
    }
  }

  async broadcast(patch = {}) {
    const now = Date.now();
    this.currentMeta = {
      ...this.currentMeta,
      ...patch,
      queuesUpdatedAt: now,
      updatedAt: now
    };

    if (patch.gateUpdatedAt === undefined && (patch.lastAction?.includes('GATE') || patch.lastAction?.includes('QUEUE'))) {
      this.currentMeta.gateUpdatedAt = now;
    }
    if (patch.unloadingUpdatedAt === undefined && (patch.lastAction?.includes('UNLOAD') || patch.lastAction?.includes('QC') || patch.lastAction?.includes('SJ'))) {
      this.currentMeta.unloadingUpdatedAt = now;
    }
    if (patch.fuSellerUpdatedAt === undefined && patch.lastAction?.includes('FU')) {
      this.currentMeta.fuSellerUpdatedAt = now;
    }
    const isPoAction = Boolean(patch.lastAction && (patch.lastAction.includes('PO') || patch.lastAction.includes('SURAT_JALAN')));
    if (patch.createPoUpdatedAt === undefined && isPoAction) {
      this.currentMeta.createPoUpdatedAt = now;
    }

    const payload = `data: ${JSON.stringify(this.currentMeta)}\n\n`;
    for (const res of this.clients) {
      try {
        res.write(payload);
      } catch (e) {
        this.clients.delete(res);
      }
    }

    // Persist meta ke MySQL
    try {
      await execute(
        `INSERT INTO system_meta_sync (module, updated_at_ms, last_record_id, last_action)
         VALUES ('GATE_COORDINATOR', ?, ?, ?)
         ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms), last_record_id = VALUES(last_record_id), last_action = VALUES(last_action)`,
        [now, this.currentMeta.lastRecordId || null, this.currentMeta.lastAction || 'UPDATE']
      );
      if (patch.createPoUpdatedAt !== undefined || isPoAction) {
        await execute(
          `INSERT INTO system_meta_sync (module, updated_at_ms, last_record_id, last_action)
           VALUES ('CREATE_PO', ?, ?, ?)
           ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms), last_record_id = VALUES(last_record_id), last_action = VALUES(last_action)`,
          [this.currentMeta.createPoUpdatedAt || now, this.currentMeta.lastRecordId || null, this.currentMeta.lastAction || 'PO_UPDATE']
        );
      }
    } catch (e) {
      console.warn('[SSE] Failed to persist meta to DB:', e.message);
    }
  }

  async updateMeta(patch = {}) {
    await this.broadcast(patch);
    return this.getMeta();
  }

  getMeta() {
    const today = getWibDateStr();
    if (this.currentMeta.maxDailySeqDate !== today) {
      this.currentMeta.maxDailySeqDate = today;
      this.currentMeta.maxDailySeqVal = 0;
      this.initMetaFromDb().catch(() => {});
    }
    return { ...this.currentMeta };
  }
}

export const sseHub = new SseHub();
export default sseHub;
