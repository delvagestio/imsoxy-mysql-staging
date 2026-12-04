import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createHealthRouter } from '../server/routes/health.js';

async function withServer(router, fn) {
  const app = express();
  app.use(router);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /health selalu mengembalikan 200 ok tanpa memanggil database', async () => {
  let dbCalled = false;
  const router = createHealthRouter({
    checkDbHealth: async () => {
      dbCalled = true;
      return { ok: false, error: 'offline' };
    },
    dbName: 'ims_test',
    getUptimeSec: () => 42.5,
  });

  await withServer(router, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'ims-api');
    assert.equal(body.uptimeSec, 42.5);
    assert.equal(dbCalled, false);
  });
});

test('GET /ready dan /api/health mengembalikan 200 saat database sehat', async () => {
  const router = createHealthRouter({
    checkDbHealth: async () => ({ ok: true }),
    dbName: 'ims_test',
  });

  await withServer(router, async (baseUrl) => {
    const resReady = await fetch(`${baseUrl}/ready`);
    assert.equal(resReady.status, 200);
    const bodyReady = await resReady.json();
    assert.equal(bodyReady.status, 'ready');
    assert.equal(bodyReady.checks.database.ok, true);
    assert.equal(bodyReady.checks.database.name, 'ims_test');
    assert.equal(typeof bodyReady.checks.database.latencyMs, 'number');

    const resLegacy = await fetch(`${baseUrl}/api/health`);
    assert.equal(resLegacy.status, 200);
    const bodyLegacy = await resLegacy.json();
    assert.equal(bodyLegacy.status, 'ONLINE');
  });
});

test('GET /ready dan /api/health mengembalikan 503 saat database tidak tersedia', async () => {
  const router = createHealthRouter({
    checkDbHealth: async () => ({ ok: false, error: 'ECONNREFUSED' }),
    dbName: 'ims_test',
  });

  await withServer(router, async (baseUrl) => {
    const resReady = await fetch(`${baseUrl}/ready`);
    assert.equal(resReady.status, 503);
    const bodyReady = await resReady.json();
    assert.equal(bodyReady.status, 'not_ready');
    assert.equal(bodyReady.checks.database.ok, false);
    assert.equal(bodyReady.checks.database.error, 'ECONNREFUSED');

    const resLegacy = await fetch(`${baseUrl}/api/health`);
    assert.equal(resLegacy.status, 503);
    const bodyLegacy = await resLegacy.json();
    assert.equal(bodyLegacy.status, 'DEGRADED');
    assert.equal(bodyLegacy.error, 'ECONNREFUSED');
  });
});
