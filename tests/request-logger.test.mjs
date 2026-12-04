import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import express from 'express';
import { createLogger } from '../server/utils/logger.js';
import {
  resolveRequestId,
  createRequestLoggerMiddleware,
} from '../server/middleware/requestLogger.js';

function createCapturingLogger() {
  const chunks = [];
  const stream = new PassThrough();
  stream.on('data', (chunk) => chunks.push(chunk.toString('utf8')));
  const logger = createLogger({ level: 'debug' }, stream);
  const getEntries = () =>
    chunks
      .join('')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  return { logger, getEntries };
}

test('resolveRequestId mempertahankan header valid dan membuat UUID jika kosong/tidak valid', () => {
  assert.equal(resolveRequestId('req-abc_123.45'), 'req-abc_123.45');
  const generated = resolveRequestId('');
  assert.match(generated, /^[0-9a-f-]{36}$/i);
  const fromInvalid = resolveRequestId('bad header with spaces\r\n');
  assert.match(fromInvalid, /^[0-9a-f-]{36}$/i);
});

test('createLogger meredaksi field sensitif seperti password dan header authorization', () => {
  const { logger, getEntries } = createCapturingLogger();
  logger.info(
    {
      password: 'plain-password',
      headers: { authorization: 'Bearer secret-token', cookie: 'sid=123' },
    },
    'redaction check'
  );
  const entries = getEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].service, 'ims-api');
  assert.equal(entries[0].level, 'info');
  assert.equal(entries[0].password, '[REDACTED]');
  assert.equal(entries[0].headers.authorization, '[REDACTED]');
  assert.equal(entries[0].headers.cookie, '[REDACTED]');
});

test('requestLoggerMiddleware menambahkan X-Request-Id dan mencatat log terstruktur untuk 200, 404, 500', async () => {
  const { logger, getEntries } = createCapturingLogger();
  const app = express();
  app.use(createRequestLoggerMiddleware(logger));

  app.get('/ok', (req, res) => {
    res.json({ ok: true, requestId: req.id });
  });
  app.get('/missing', (req, res) => {
    res.status(404).json({ ok: false });
  });
  app.get('/boom', (req, res) => {
    res.status(500).json({ ok: false });
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const resOk = await fetch(`${baseUrl}/ok`, {
      headers: { 'X-Request-Id': 'trace-test-001' },
    });
    assert.equal(resOk.status, 200);
    assert.equal(resOk.headers.get('x-request-id'), 'trace-test-001');
    const bodyOk = await resOk.json();
    assert.equal(bodyOk.requestId, 'trace-test-001');

    const res404 = await fetch(`${baseUrl}/missing`);
    assert.equal(res404.status, 404);
    const id404 = res404.headers.get('x-request-id');
    assert.ok(id404 && id404.length >= 16);

    const res500 = await fetch(`${baseUrl}/boom`, {
      headers: { 'X-Request-Id': 'trace-err-500' },
    });
    assert.equal(res500.status, 500);

    await new Promise((r) => setTimeout(r, 30));
    const entries = getEntries();
    const okEntry = entries.find((e) => e.requestId === 'trace-test-001');
    const err404Entry = entries.find((e) => e.requestId === id404);
    const err500Entry = entries.find((e) => e.requestId === 'trace-err-500');

    assert.ok(okEntry);
    assert.equal(okEntry.level, 'info');
    assert.equal(okEntry.statusCode, 200);
    assert.equal(okEntry.method, 'GET');
    assert.equal(okEntry.path, '/ok');
    assert.equal(typeof okEntry.durationMs, 'number');

    assert.ok(err404Entry);
    assert.equal(err404Entry.level, 'warn');
    assert.equal(err404Entry.statusCode, 404);

    assert.ok(err500Entry);
    assert.equal(err500Entry.level, 'error');
    assert.equal(err500Entry.statusCode, 500);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
