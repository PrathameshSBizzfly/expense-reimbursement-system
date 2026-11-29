import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), quiet: true });

/**
 * Tests run against a SEPARATE database so they never touch development data.
 * Uses TEST_DATABASE_URL if set, otherwise "<your database name>_test".
 */
export function testDatabaseUrl() {
  const url = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
  const dbName = url.pathname.replace(/^\//, '');
  if (!process.env.TEST_DATABASE_URL) url.pathname = `/${dbName}_test`;
  if (!url.pathname.endsWith('_test')) {
    throw new Error(`Refusing to run tests: database name must end with "_test" (got "${url.pathname.slice(1)}")`);
  }
  return url.toString();
}

export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl(),
  UPLOAD_DIR: 'tests/.uploads',
  BCRYPT_ROUNDS: '4',
  // Never call real cloud services from tests, even if .env has the keys.
  SUPABASE_URL: '',
  SUPABASE_SERVICE_KEY: '',
  BREVO_API_KEY: '',
  AUTH_RATE_LIMIT_MAX: '1000',
  INVITE_RATE_LIMIT_MAX: '1000',
  JWT_SECRET: process.env.JWT_SECRET || 'test-secret-that-is-at-least-32-characters-long',
};
