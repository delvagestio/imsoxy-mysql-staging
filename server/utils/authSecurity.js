import crypto from 'crypto';
import argon2 from 'argon2';

const ARGON2ID_PREFIX = '$argon2id$';
const SCRYPT_PREFIX = 'scrypt$';
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getTokenSecret() {
  return process.env.AUTH_TOKEN_SECRET || process.env.IMS_WDK_B64 || 'oxy-ims-sql-hmac-v157';
}

/**
 * Hash a plaintext password using Argon2id.
 */
export async function hashPasswordArgon2id(plain) {
  const str = String(plain ?? '');
  if (str.startsWith(ARGON2ID_PREFIX)) {
    return str;
  }
  return argon2.hash(str, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}

/**
 * Verify a candidate plaintext password against a stored Argon2id hash (or scrypt$ for upgrade).
 * Plaintext legacy path is completely removed.
 * Returns { valid: boolean, needsUpgrade: boolean }
 */
export async function verifyPasswordArgon2id(plain, stored) {
  if (plain === undefined || plain === null || stored === undefined || stored === null) {
    return { valid: false, needsUpgrade: false };
  }
  const plainStr = String(plain);
  const storedStr = String(stored);
  if (!plainStr || !storedStr) {
    return { valid: false, needsUpgrade: false };
  }

  if (storedStr.startsWith(ARGON2ID_PREFIX)) {
    try {
      const valid = await argon2.verify(storedStr, plainStr);
      return { valid, needsUpgrade: false };
    } catch {
      return { valid: false, needsUpgrade: false };
    }
  }

  // Dukungan transisi hanya untuk hash scrypt$ (bukan plaintext) -> upgrade ke argon2id
  if (storedStr.startsWith(SCRYPT_PREFIX)) {
    const parts = storedStr.split('$');
    if (parts.length !== 3 || !parts[1] || !parts[2]) {
      return { valid: false, needsUpgrade: false };
    }
    const [, saltHex, hashHex] = parts;
    try {
      const expectedBuf = Buffer.from(hashHex, 'hex');
      const actualBuf = crypto.scryptSync(plainStr, saltHex, expectedBuf.length);
      if (expectedBuf.length !== actualBuf.length) {
        return { valid: false, needsUpgrade: false };
      }
      const valid = crypto.timingSafeEqual(expectedBuf, actualBuf);
      return { valid, needsUpgrade: valid };
    } catch {
      return { valid: false, needsUpgrade: false };
    }
  }

  // Tolak plaintext legacy secara eksplisit
  return { valid: false, needsUpgrade: false };
}

/**
 * Create a stateless HMAC-SHA256 signed session token.
 */
export function signSessionToken({ username, role }, ttlMs = DEFAULT_TOKEN_TTL_MS) {
  const payload = {
    u: String(username || ''),
    r: String(role || ''),
    iat: Date.now(),
    exp: Date.now() + ttlMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getTokenSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

/**
 * Verify a stateless HMAC-SHA256 session token.
 * Returns { username, role, iat, exp } if valid, or null if invalid/expired.
 */
export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== trimmed.lastIndexOf('.')) return null;

  const payloadB64 = trimmed.slice(0, dotIdx);
  const sigB64 = trimmed.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getTokenSecret())
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!decoded || !decoded.u || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return {
      username: decoded.u,
      role: decoded.r || '',
      iat: decoded.iat,
      exp: decoded.exp
    };
  } catch {
    return null;
  }
}
