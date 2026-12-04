import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const booleanFlagSchema = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((val) => val === 'true' || val === '1');

const optionalNonEmptyString = z
  .string()
  .optional()
  .transform((val) => (val === undefined ? undefined : val.trim()))
  .transform((val) => (val === '' ? undefined : val));

const portSchema = (defaultPort) =>
  z.preprocess(
    (val) => (val === undefined || val === '' ? defaultPort : val),
    z.coerce
      .number({ message: 'Harus berupa angka port yang valid' })
      .int('Port harus berupa bilangan bulat')
      .min(1, 'Port minimal 1')
      .max(65535, 'Port maksimal 65535')
  );

export const envSchema = z
  .object({
    NODE_ENV: z.preprocess(
      (val) => (val === undefined || val === '' ? 'development' : val),
      z.enum(['development', 'production', 'test'])
    ),
    PORT: portSchema(5001),
    LOG_LEVEL: z.preprocess(
      (val) => (val === undefined || val === '' ? 'info' : val),
      z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    ),

    // Database (wajib diisi agar aplikasi gagal lebih awal saat konfigurasi belum lengkap)
    DB_HOST: z
      .string({ message: 'DB_HOST wajib diisi' })
      .trim()
      .min(1, 'DB_HOST tidak boleh kosong'),
    DB_PORT: portSchema(3306),
    DB_USER: z
      .string({ message: 'DB_USER wajib diisi' })
      .trim()
      .min(1, 'DB_USER tidak boleh kosong'),
    DB_PASSWORD: z.string().optional().default(''),
    DB_NAME: z
      .string({ message: 'DB_NAME wajib diisi' })
      .trim()
      .min(1, 'DB_NAME tidak boleh kosong'),
    DB_CONNECTION_LIMIT: z.preprocess(
      (val) => (val === undefined || val === '' ? 20 : val),
      z.coerce
        .number({ message: 'DB_CONNECTION_LIMIT harus berupa angka' })
        .int('DB_CONNECTION_LIMIT harus bilangan bulat')
        .min(1, 'DB_CONNECTION_LIMIT minimal 1')
        .max(200, 'DB_CONNECTION_LIMIT maksimal 200')
    ),

    // Keamanan & Auth
    AUTH_TOKEN_SECRET: optionalNonEmptyString,
    AUTH_SECRET: optionalNonEmptyString,
    JWT_SECRET: optionalNonEmptyString,
    IMS_WDK_B64: optionalNonEmptyString,
    COOKIE_SECURE: booleanFlagSchema,
    STRICT_RBAC: booleanFlagSchema,

    // Penyimpanan Media / S3-compatible (MinIO)
    MEDIA_STORAGE_DIR: z.preprocess(
      (val) => (val === undefined || val === '' ? 'storage/objects' : val),
      z.string().trim().min(1)
    ),
    MEDIA_SIGNING_SECRET: optionalNonEmptyString,
    S3_ENDPOINT: optionalNonEmptyString,
    S3_BUCKET: optionalNonEmptyString,
    S3_ACCESS_KEY: optionalNonEmptyString,
    S3_SECRET_KEY: optionalNonEmptyString,
    S3_REGION: z.preprocess(
      (val) => (val === undefined || val === '' ? 'us-east-1' : val),
      z.string().trim().min(1)
    ),
  })
  .superRefine((data, ctx) => {
    if (data.S3_ENDPOINT) {
      let validUrl = false;
      try {
        const parsed = new URL(data.S3_ENDPOINT);
        validUrl = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        validUrl = false;
      }
      if (!validUrl) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_ENDPOINT'],
          message: 'S3_ENDPOINT harus berupa URL http:// atau https:// yang valid',
        });
      }
      if (!data.S3_BUCKET) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_BUCKET'],
          message: 'S3_BUCKET wajib diisi jika S3_ENDPOINT dikonfigurasi',
        });
      }
      if (!data.S3_ACCESS_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_ACCESS_KEY'],
          message: 'S3_ACCESS_KEY wajib diisi jika S3_ENDPOINT dikonfigurasi',
        });
      }
      if (!data.S3_SECRET_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_SECRET_KEY'],
          message: 'S3_SECRET_KEY wajib diisi jika S3_ENDPOINT dikonfigurasi',
        });
      }
    }

    if (data.NODE_ENV === 'production') {
      if (!data.DB_PASSWORD || data.DB_PASSWORD.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['DB_PASSWORD'],
          message: 'DB_PASSWORD wajib diisi pada mode production',
        });
      }
      const signingSecret = data.AUTH_TOKEN_SECRET || data.AUTH_SECRET || data.JWT_SECRET;
      if (!signingSecret || signingSecret.length < 16) {
        ctx.addIssue({
          code: 'custom',
          path: ['AUTH_TOKEN_SECRET'],
          message: 'AUTH_TOKEN_SECRET (minimal 16 karakter) wajib diisi pada mode production',
        });
      }
    }
  });

export function formatEnvIssues(issues) {
  return issues
    .map((issue) => {
      const key = issue.path && issue.path.length > 0 ? issue.path.join('.') : 'ENV';
      return `  - ${key}: ${issue.message}`;
    })
    .join('\n');
}

export function validateEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path,
      message: issue.message,
    }));
    return {
      ok: false,
      issues,
      message: `Validasi konfigurasi environment gagal:\n${formatEnvIssues(issues)}`,
    };
  }
  return {
    ok: true,
    data: Object.freeze(result.data),
  };
}

let cachedEnv = null;

export function getEnv(rawEnv = process.env) {
  if (rawEnv === process.env && cachedEnv) {
    return cachedEnv;
  }
  const result = validateEnv(rawEnv);
  if (!result.ok) {
    const err = new Error(result.message);
    err.code = 'INVALID_ENV';
    err.issues = result.issues;
    throw err;
  }
  if (rawEnv === process.env) {
    cachedEnv = result.data;
  }
  return result.data;
}

export function resetEnvCache() {
  cachedEnv = null;
}

export function bootEnv(rawEnv = process.env) {
  const result = validateEnv(rawEnv);
  if (!result.ok) {
    console.error('======================================================================');
    console.error('[BOOT ERROR] Konfigurasi environment tidak valid. Server dihentikan.');
    console.error(formatEnvIssues(result.issues));
    console.error('Periksa file .env atau variabel lingkungan sebelum menjalankan server.');
    console.error('======================================================================');
    process.exit(1);
  }
  if (rawEnv === process.env) {
    cachedEnv = result.data;
  }
  return result.data;
}
