import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { testEnv } from './testEnv.js';

const serverRoot = path.resolve(import.meta.dirname, '..');

/**
 * Applies all migrations to the TEST database once before the run (non-destructive;
 * the database is created automatically if it does not exist). Each test file then
 * clears its own rows with resetDatabase() in tests/helpers.js.
 */
export default function setup() {
  // testEnv.DATABASE_URL is guaranteed to point at a database whose name ends in "_test".
  execSync('npx prisma migrate deploy', {
    cwd: serverRoot,
    env: { ...process.env, ...testEnv },
    stdio: 'pipe',
  });

  return () => {
    fs.rmSync(path.join(serverRoot, 'tests', '.uploads'), { recursive: true, force: true });
  };
}
