import pino from 'pino';

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-ims-token"]',
  'headers.authorization',
  'headers.cookie',
  'headers["x-ims-token"]',
  'password',
  '*.password',
  '*.token',
  '*.secret',
  '*.DB_PASSWORD',
  '*.AUTH_TOKEN_SECRET',
];

export function createLogger(options = {}, destination) {
  const level = options.level || process.env.LOG_LEVEL || 'info';
  const nodeEnv = options.env || process.env.NODE_ENV || 'development';
  const config = {
    level,
    base: {
      service: 'ims-api',
      env: nodeEnv,
      ...(options.base || {}),
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    ...options,
  };
  return destination ? pino(config, destination) : pino(config);
}

export const logger = createLogger();

export function createRequestLogger(requestId, extra = {}, baseLogger = logger) {
  return baseLogger.child({ requestId, ...extra });
}

export default logger;
