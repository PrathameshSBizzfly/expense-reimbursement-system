import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '../..');

// Values already present in process.env (e.g. set by the test runner) take precedence.
dotenv.config({ path: path.join(SERVER_ROOT, '.env'), quiet: true });

for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}. Copy backend/.env.example to backend/.env.`);
  }
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.');
}

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  uploadDir: path.resolve(SERVER_ROOT, process.env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 5) * 1024 * 1024,
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  inviteRateLimitMax: Number(process.env.INVITE_RATE_LIMIT_MAX) || 20,

  // ---- Email (Gmail SMTP via Nodemailer). Never sent to the frontend. ----
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 465,
    secure: (process.env.SMTP_SECURE ?? 'true').toLowerCase() === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || '',
  },
  appName: process.env.APP_NAME || 'ExpenseFlow',
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  supportEmail: process.env.SUPPORT_EMAIL || '',
  invitationTtlHours: Number(process.env.INVITATION_TTL_HOURS) || 24,
  // Time zone used for dates shown inside emails.
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  emailWorkerIntervalMs: Number(process.env.EMAIL_WORKER_INTERVAL_MS) || 30_000,
  emailMaxAttempts: Number(process.env.EMAIL_MAX_ATTEMPTS) || 5,
};
