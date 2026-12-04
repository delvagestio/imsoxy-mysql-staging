import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateEnv, getEnv, resetEnvCache } from '../server/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

test('validateEnv menerima konfigurasi development minimal yang valid', () => {
  const result = validateEnv({
    DB_HOST: '127.0.0.1',
    DB_USER: 'root',
    DB_NAME: 'database_imsoxycom',
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.NODE_ENV, 'development');
  assert.equal(result.data.PORT, 5001);
  assert.equal(result.data.DB_PORT, 3306);
  assert.equal(result.data.DB_CONNECTION_LIMIT, 20);
  assert.equal(result.data.LOG_LEVEL, 'info');
  assert.equal(result.data.COOKIE_SECURE, false);
  assert.equal(result.data.STRICT_RBAC, false);
});

test('validateEnv menolak jika variabel DB wajib tidak ada', () => {
  const result = validateEnv({});
  assert.equal(result.ok, false);
  const paths = result.issues.map((i) => i.path.join('.'));
  assert.ok(paths.includes('DB_HOST'));
  assert.ok(paths.includes('DB_USER'));
  assert.ok(paths.includes('DB_NAME'));
});

test('validateEnv menolak PORT dan DB_PORT yang tidak valid', () => {
  const result = validateEnv({
    DB_HOST: '127.0.0.1',
    DB_USER: 'root',
    DB_NAME: 'ims',
    PORT: '99999',
    DB_PORT: 'bukan-angka',
  });
  assert.equal(result.ok, false);
  const paths = result.issues.map((i) => i.path.join('.'));
  assert.ok(paths.includes('PORT'));
  assert.ok(paths.includes('DB_PORT'));
});

test('validateEnv memvalidasi konfigurasi S3 lintas field', () => {
  const partial = validateEnv({
    DB_HOST: '127.0.0.1',
    DB_USER: 'root',
    DB_NAME: 'ims',
    S3_ENDPOINT: 'not-a-url',
  });
  assert.equal(partial.ok, false);
  const paths = partial.issues.map((i) => i.path.join('.'));
  assert.ok(paths.includes('S3_ENDPOINT'));
  assert.ok(paths.includes('S3_BUCKET'));
  assert.ok(paths.includes('S3_ACCESS_KEY'));
  assert.ok(paths.includes('S3_SECRET_KEY'));

  const complete = validateEnv({
    DB_HOST: '127.0.0.1',
    DB_USER: 'root',
    DB_NAME: 'ims',
    S3_ENDPOINT: 'http://127.0.0.1:9000',
    S3_BUCKET: 'ims-media',
    S3_ACCESS_KEY: 'minioadmin',
    S3_SECRET_KEY: 'minioadmin',
  });
  assert.equal(complete.ok, true);
});

test('validateEnv mewajibkan DB_PASSWORD dan AUTH_TOKEN_SECRET di mode production', () => {
  const invalidProd = validateEnv({
    NODE_ENV: 'production',
    DB_HOST: 'db.internal',
    DB_USER: 'ims_user',
    DB_NAME: 'ims_prod',
    DB_PASSWORD: '',
    AUTH_TOKEN_SECRET: 'pendek',
  });
  assert.equal(invalidProd.ok, false);
  const paths = invalidProd.issues.map((i) => i.path.join('.'));
  assert.ok(paths.includes('DB_PASSWORD'));
  assert.ok(paths.includes('AUTH_TOKEN_SECRET'));

  const validProd = validateEnv({
    NODE_ENV: 'production',
    DB_HOST: 'db.internal',
    DB_USER: 'ims_user',
    DB_NAME: 'ims_prod',
    DB_PASSWORD: 'strong-db-password',
    AUTH_TOKEN_SECRET: 'super-secret-token-key-123456',
  });
  assert.equal(validProd.ok, true);
});

test('getEnv melempar error dengan code INVALID_ENV jika konfigurasi gagal', () => {
  resetEnvCache();
  assert.throws(
    () => getEnv({ DB_HOST: '' }),
    (err) => err && err.code === 'INVALID_ENV' && Array.isArray(err.issues)
  );
});

test('environment workspace saat ini lolos validasi', () => {
  const result = validateEnv(process.env);
  assert.equal(result.ok, true, result.ok ? '' : result.message);
});

test('bootEnv menghentikan proses dengan exit code 1 saat environment tidak valid', () => {
  const res = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import './server/config/bootEnv.js';"],
    {
      cwd: rootDir,
      env: {
        PATH: process.env.PATH,
        PORT: 'not-a-port',
        DB_HOST: '',
      },
      encoding: 'utf8',
    }
  );
  assert.equal(res.status, 1);
  assert.match(res.stderr, /\[BOOT ERROR\]/);
  assert.match(res.stderr, /PORT/);
});
