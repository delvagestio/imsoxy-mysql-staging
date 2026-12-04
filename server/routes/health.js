import express from 'express';

export function createHealthRouter({
  checkDbHealth,
  dbName = 'database_imsoxycom',
  serviceName = 'ims-api',
  timeoutMs = 2500,
  getUptimeSec = () => Math.round(process.uptime() * 100) / 100,
} = {}) {
  const router = express.Router();

  // Liveness probe: proses aplikasi hidup dan siap menerima HTTP
  router.get('/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: serviceName,
      uptimeSec: getUptimeSec(),
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe: memverifikasi dependensi kritis (MariaDB/MySQL) siap melayani trafik
  router.get('/ready', async (req, res) => {
    const startNs = process.hrtime.bigint();
    let dbResult;
    try {
      dbResult = await checkDbHealth(timeoutMs);
    } catch (err) {
      dbResult = { ok: false, error: err?.message || 'Database check failed' };
    }
    const latencyMs = Math.round((Number(process.hrtime.bigint() - startNs) / 1e6) * 100) / 100;

    if (!dbResult?.ok) {
      return res.status(503).json({
        status: 'not_ready',
        service: serviceName,
        checks: {
          database: {
            ok: false,
            name: dbName,
            latencyMs,
            error: dbResult?.error || 'Database unreachable',
          },
        },
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      status: 'ready',
      service: serviceName,
      checks: {
        database: {
          ok: true,
          name: dbName,
          latencyMs,
        },
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Legacy health endpoint (tetap dipertahankan untuk kompatibilitas mundur)
  router.get('/api/health', async (req, res) => {
    let health;
    try {
      health = await checkDbHealth(timeoutMs);
    } catch (err) {
      health = { ok: false, error: err?.message || 'Database check failed' };
    }
    if (!health?.ok) {
      return res.status(503).json({
        status: 'DEGRADED',
        system: 'Inbound Management System (IMS) - Oxygen Commerce Warehouse Bekasi',
        database: `MySQL ${dbName} (Offline / Disconnected)`,
        error: health?.error || 'Database unreachable',
        timestamp: new Date().toISOString(),
      });
    }
    return res.status(200).json({
      status: 'ONLINE',
      system: 'Inbound Management System (IMS) - Oxygen Commerce Warehouse Bekasi',
      database: `MySQL ${dbName}`,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}

export default createHealthRouter;
