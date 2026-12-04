import { verifySessionToken } from '../utils/authSecurity.js';

const LOGIN_WINDOW_MS = 60 * 1000;
const LOGIN_MAX_FAILED_ATTEMPTS = 30;
const failedLoginBuckets = new Map();

/**
 * Standard HTTP security headers middleware (SEC-04).
 */
export function securityHeadersMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  next();
}

function parseCookieValue(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return '';
}

/**
 * Parses Authorization: Bearer <token>, x-ims-token, or httpOnly oxy_access_token cookie (SEC-02).
 * Rejects explicitly provided invalid/tampered tokens with HTTP 401 on protected routes.
 */
export function attachAuthContext(req, res, next) {
  const authHeader = req.headers?.authorization || '';
  const customToken = req.headers?.['x-ims-token'] || '';
  const cookieToken = parseCookieValue(req.headers?.cookie, 'oxy_access_token');
  let rawToken = '';
  let fromHeader = false;

  if (typeof authHeader === 'string' && authHeader.trim()) {
    const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
    rawToken = match ? match[1].trim() : authHeader.trim();
    fromHeader = true;
  } else if (typeof customToken === 'string' && customToken.trim()) {
    rawToken = customToken.trim();
    fromHeader = true;
  } else if (cookieToken) {
    rawToken = cookieToken;
  }

  if (!rawToken) {
    req.authUser = null;
    return next();
  }

  const verified = verifySessionToken(rawToken);
  if (!verified) {
    const reqPath = req.path || '';
    const isAuthBypass = reqPath === '/health' || reqPath === '/auth/login' || reqPath === '/auth/refresh' || reqPath === '/auth/logout';
    if (fromHeader && !isAuthBypass) {
      return res.status(401).json({
        success: false,
        message: 'Token otentikasi tidak valid atau telah kedaluwarsa'
      });
    }
    req.authUser = null;
    return next();
  }

  req.authUser = verified;
  next();
}

/**
 * Lightweight in-memory rate limiter for POST /api/auth/login (SEC-02).
 */
export function loginRateLimiter(req, res, next) {
  const now = Date.now();
  const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
  const existing = failedLoginBuckets.get(ip);

  if (existing && now - existing.windowStart < LOGIN_WINDOW_MS) {
    if (existing.count >= LOGIN_MAX_FAILED_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Terlalu banyak percobaan login gagal. Silakan coba lagi dalam 1 menit.'
      });
    }
  } else if (existing) {
    failedLoginBuckets.delete(ip);
  }

  req.recordLoginFailure = () => {
    const ts = Date.now();
    const bucket = failedLoginBuckets.get(ip);
    if (!bucket || ts - bucket.windowStart >= LOGIN_WINDOW_MS) {
      failedLoginBuckets.set(ip, { count: 1, windowStart: ts });
    } else {
      bucket.count += 1;
    }
  };

  req.clearLoginFailures = () => {
    failedLoginBuckets.delete(ip);
  };

  next();
}
