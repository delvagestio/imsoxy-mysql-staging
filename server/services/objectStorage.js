import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), process.env.MEDIA_STORAGE_DIR || 'storage/objects');

function getSigningSecret() {
  return process.env.MEDIA_SIGNING_SECRET || process.env.AUTH_SECRET || process.env.JWT_SECRET || 'ims-oxygen-media-presign-dev-secret';
}

export function getS3Config() {
  const endpoint = (process.env.S3_ENDPOINT || '').trim().replace(/\/+$/, '');
  const bucket = (process.env.S3_BUCKET || '').trim();
  const accessKey = (process.env.S3_ACCESS_KEY || '').trim();
  const secretKey = (process.env.S3_SECRET_KEY || '').trim();
  const region = (process.env.S3_REGION || 'us-east-1').trim();
  const enabled = Boolean(endpoint && bucket && accessKey && secretKey);
  return { enabled, endpoint, bucket, accessKey, secretKey, region };
}

export function getActiveStorageDriver() {
  return getS3Config().enabled ? 's3' : 'local';
}

export function sanitizeStorageKey(rawKey) {
  const cleaned = String(rawKey || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.\.+/g, '');
  if (!cleaned || cleaned.includes('\0') || cleaned.startsWith('.')) {
    throw new Error('Storage key tidak valid');
  }
  return cleaned;
}

export function mimeToExtension(mime) {
  const m = String(mime || '').toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('pdf')) return 'pdf';
  return 'jpg';
}

export function buildStorageKey(refType, refId, slot, mime = 'image/jpeg') {
  const safeType = String(refType || 'media').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeId = String(refId || 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_');
  const safeSlot = String(slot || 'file').replace(/[^a-zA-Z0-9_-]/g, '_');
  const ext = mimeToExtension(mime);
  return `inbound/${safeType}/${safeId}/${safeSlot}.${ext}`;
}

export function parseDataUrl(input, defaultMime = 'image/jpeg') {
  const str = String(input || '').trim();
  if (!str) return null;

  let mime = defaultMime;
  let base64Body = str;
  const match = str.match(/^data:([^;]+);base64,(.*)$/s);
  if (match) {
    mime = match[1].trim() || defaultMime;
    base64Body = match[2];
  } else if (/^https?:\/\//i.test(str) || str.startsWith('/api/media/object')) {
    return null;
  }

  const buffer = Buffer.from(base64Body, 'base64');
  const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    buffer,
    mime,
    bytes: buffer.length,
    checksumSha256
  };
}

// ==========================================
// AWS SigV4 Presigned URL Helper (S3/MinIO)
// ==========================================
function hmacSha256(key, data, encoding) {
  return crypto.createHmac('sha256', key).update(data).digest(encoding);
}

function createS3PresignedUrl({ method, storageKey, expiresInSeconds = 900 }) {
  const cfg = getS3Config();
  const safeKey = sanitizeStorageKey(storageKey);
  const urlObj = new URL(`${cfg.endpoint}/${cfg.bucket}/${safeKey}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

  urlObj.searchParams.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
  urlObj.searchParams.set('X-Amz-Credential', `${cfg.accessKey}/${credentialScope}`);
  urlObj.searchParams.set('X-Amz-Date', amzDate);
  urlObj.searchParams.set('X-Amz-Expires', String(expiresInSeconds));
  urlObj.searchParams.set('X-Amz-SignedHeaders', 'host');

  const sortedParams = [...urlObj.searchParams.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    method.toUpperCase(),
    urlObj.pathname,
    sortedParams,
    `host:${urlObj.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD'
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex')
  ].join('\n');

  const kDate = hmacSha256(`AWS4${cfg.secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, cfg.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = hmacSha256(kSigning, stringToSign, 'hex');

  urlObj.searchParams.set('X-Amz-Signature', signature);
  return urlObj.toString();
}

// ==========================================
// Local HMAC Signed URL Helper
// ==========================================
function signLocalPayload(storageKey, op, expiresEpochSec, mime = '') {
  const msg = `${storageKey}|${op}|${expiresEpochSec}|${mime}`;
  return hmacSha256(getSigningSecret(), msg, 'hex');
}

export function verifySignedUrlParams({ key, op, expires, sig, mime = '' }) {
  try {
    const safeKey = sanitizeStorageKey(key);
    const exp = parseInt(expires, 10);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, reason: 'URL kedaluwarsa' };
    }
    if (!['put', 'get'].includes(op)) {
      return { valid: false, reason: 'Operasi tidak valid' };
    }
    const expected = signLocalPayload(safeKey, op, exp, mime);
    const actualBuf = Buffer.from(String(sig || ''), 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return { valid: false, reason: 'Signature tidak valid' };
    }
    return { valid: true, storageKey: safeKey };
  } catch (err) {
    return { valid: false, reason: err.message };
  }
}

export function createPresignedPutUrl({ storageKey, mime = 'image/jpeg', expiresInSeconds = 900 }) {
  const safeKey = sanitizeStorageKey(storageKey);
  const expiresAtSec = Math.floor(Date.now() / 1000) + expiresInSeconds;

  if (getS3Config().enabled) {
    const uploadUrl = createS3PresignedUrl({ method: 'PUT', storageKey: safeKey, expiresInSeconds });
    return {
      driver: 's3',
      storageKey: safeKey,
      uploadUrl,
      method: 'PUT',
      headers: { 'Content-Type': mime },
      expiresAt: new Date(expiresAtSec * 1000).toISOString()
    };
  }

  const sig = signLocalPayload(safeKey, 'put', expiresAtSec, mime);
  const qs = new URLSearchParams({
    key: safeKey,
    op: 'put',
    expires: String(expiresAtSec),
    mime,
    sig
  });
  return {
    driver: 'local',
    storageKey: safeKey,
    uploadUrl: `/api/media/object?${qs.toString()}`,
    method: 'PUT',
    headers: { 'Content-Type': mime },
    expiresAt: new Date(expiresAtSec * 1000).toISOString()
  };
}

export function createPresignedGetUrl({ storageKey, expiresInSeconds = 3600 }) {
  const safeKey = sanitizeStorageKey(storageKey);
  const expiresAtSec = Math.floor(Date.now() / 1000) + expiresInSeconds;

  if (getS3Config().enabled) {
    return {
      driver: 's3',
      storageKey: safeKey,
      url: createS3PresignedUrl({ method: 'GET', storageKey: safeKey, expiresInSeconds }),
      expiresAt: new Date(expiresAtSec * 1000).toISOString()
    };
  }

  const sig = signLocalPayload(safeKey, 'get', expiresAtSec, '');
  const qs = new URLSearchParams({
    key: safeKey,
    op: 'get',
    expires: String(expiresAtSec),
    sig
  });
  return {
    driver: 'local',
    storageKey: safeKey,
    url: `/api/media/object?${qs.toString()}`,
    expiresAt: new Date(expiresAtSec * 1000).toISOString()
  };
}

// ==========================================
// Server-side Put / Get / Delete
// ==========================================
function resolveLocalObjectPath(storageKey) {
  const safeKey = sanitizeStorageKey(storageKey);
  const fullPath = path.resolve(LOCAL_STORAGE_ROOT, safeKey);
  if (!fullPath.startsWith(LOCAL_STORAGE_ROOT + path.sep) && fullPath !== LOCAL_STORAGE_ROOT) {
    throw new Error('Path traversal terdeteksi');
  }
  return fullPath;
}

export async function putObject(storageKey, buffer, mime = 'image/jpeg') {
  const safeKey = sanitizeStorageKey(storageKey);
  const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  if (getS3Config().enabled) {
    const uploadUrl = createS3PresignedUrl({ method: 'PUT', storageKey: safeKey, expiresInSeconds: 300 });
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': mime },
      body: buffer
    });
    if (!res.ok) {
      throw new Error(`S3 PUT gagal (${res.status}): ${await res.text()}`);
    }
    return { driver: 's3', storageKey: safeKey, bytes: buffer.length, checksumSha256 };
  }

  const filePath = resolveLocalObjectPath(safeKey);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);
  return { driver: 'local', storageKey: safeKey, bytes: buffer.length, checksumSha256 };
}

export async function getObject(storageKey) {
  const safeKey = sanitizeStorageKey(storageKey);

  if (getS3Config().enabled) {
    const getUrl = createS3PresignedUrl({ method: 'GET', storageKey: safeKey, expiresInSeconds: 300 });
    const res = await fetch(getUrl);
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`S3 GET gagal (${res.status})`);
    }
    const arrBuf = await res.arrayBuffer();
    return Buffer.from(arrBuf);
  }

  const filePath = resolveLocalObjectPath(safeKey);
  try {
    return await fs.readFile(filePath);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export async function deleteObject(storageKey) {
  const safeKey = sanitizeStorageKey(storageKey);

  if (getS3Config().enabled) {
    const delUrl = createS3PresignedUrl({ method: 'DELETE', storageKey: safeKey, expiresInSeconds: 300 });
    await fetch(delUrl, { method: 'DELETE' }).catch(() => null);
    return true;
  }

  const filePath = resolveLocalObjectPath(safeKey);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return true;
}
