import { env } from './config/bootEnv.js';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './routes/api.js';
import compatRouter from './routes/compat.js';
import { createHealthRouter } from './routes/health.js';
import { testConnection, checkHealth } from './config/database.js';
import { securityHeadersMiddleware, attachAuthContext } from './middleware/securityMiddleware.js';
import { requestLoggerMiddleware } from './middleware/requestLogger.js';
import { logger } from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = env.PORT;

// Security Headers Middleware (SEC-04)
app.use(securityHeadersMiddleware);

// Structured Request Logging + X-Request-Id (B0)
app.use(requestLoggerMiddleware);

// Middleware CORS (mendukung cookie httpOnly via credentials: true)
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-IMS-Token', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id']
}));

// Body parser dengan batas 60MB untuk mendukung transfer base64 foto & dokumen PDF
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ extended: true, limit: '60mb' }));
app.use(express.raw({ type: ['image/*', 'application/octet-stream'], limit: '25mb' }));

// Attach & validate session token context if Bearer token is provided (SEC-02)
app.use('/api', attachAuthContext);
app.use('/oxygen_bekasi', attachAuthContext);

// Health & Readiness Probes (/health, /ready, /api/health)
app.use(createHealthRouter({ checkDbHealth: checkHealth, dbName: env.DB_NAME }));

// Daftarkan Router REST API Modern
app.use('/api', apiRouter);

// Daftarkan Router Kompatibilitas Multi-DB Firebase RTDB (100% diproses oleh MySQL)
app.use('/oxygen_bekasi', compatRouter);

// Sajikan Static Assets di Mode Produksi jika folder dist ada (selalu revalidasi ETag agar update instan di mobile)
const staticOpts = {
  etag: true,
  maxAge: 0,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  }
};
app.use(express.static(path.join(rootDir, 'dist'), staticOpts));
app.use(express.static(path.join(rootDir, 'public'), staticOpts));

// SPA Fallback jika route bukan API / endpoint data
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/oxygen_bekasi')) {
    return next();
  }
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  const indexPath = path.join(rootDir, 'dist', 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.sendFile(path.join(rootDir, 'index.html'));
    }
  });
});

// Centralized Error Handler
app.use((err, req, res, next) => {
  const reqLogger = req.log || logger;
  reqLogger.error(
    { err, requestId: req.id, method: req.method, path: req.originalUrl },
    'Unhandled API error'
  );
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    requestId: req.id
  });
});

// Mulai Server
app.listen(PORT, async () => {
  logger.info(
    {
      port: PORT,
      env: env.NODE_ENV,
      healthUrl: `http://localhost:${PORT}/health`,
      readyUrl: `http://localhost:${PORT}/ready`,
      legacyHealthUrl: `http://localhost:${PORT}/api/health`,
      sseUrl: `http://localhost:${PORT}/api/meta/stream`
    },
    'IMS Backend API Server running'
  );
  await testConnection();
});

export default app;
