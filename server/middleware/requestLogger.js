import crypto from 'node:crypto';
import logger from '../utils/logger.js';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

export function resolveRequestId(headerValue) {
  if (typeof headerValue === 'string') {
    const trimmed = headerValue.trim();
    if (REQUEST_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return crypto.randomUUID();
}

export function createRequestLoggerMiddleware(baseLogger = logger) {
  return function requestLoggerMiddleware(req, res, next) {
    const incomingId = req.headers?.['x-request-id'];
    const requestId = resolveRequestId(Array.isArray(incomingId) ? incomingId[0] : incomingId);

    req.id = requestId;
    req.requestId = requestId;
    req.log = baseLogger.child({ requestId });
    res.setHeader('X-Request-Id', requestId);

    const startNs = process.hrtime.bigint();
    let logged = false;

    const writeLog = (aborted = false) => {
      if (logged) return;
      logged = true;

      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      const statusCode = res.statusCode;
      const payload = {
        requestId,
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
        ip: req.ip || req.socket?.remoteAddress || undefined,
        userAgent: req.headers?.['user-agent'] || undefined,
        aborted: aborted || undefined,
      };

      if (statusCode >= 500) {
        req.log.error(payload, 'HTTP request failed');
      } else if (statusCode >= 400 || aborted) {
        req.log.warn(payload, aborted ? 'HTTP request aborted' : 'HTTP client error');
      } else {
        req.log.info(payload, 'HTTP request completed');
      }
    };

    res.on('finish', () => writeLog(false));
    res.on('close', () => {
      if (!res.writableEnded) {
        writeLog(true);
      }
    });

    next();
  };
}

export const requestLoggerMiddleware = createRequestLoggerMiddleware(logger);
export default requestLoggerMiddleware;
