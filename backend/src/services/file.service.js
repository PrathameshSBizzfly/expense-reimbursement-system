import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

/**
 * Turns a stored receipt file name into an absolute path inside the uploads
 * directory. path.basename() strips any "../" so the path can never escape it.
 */
export function resolveReceiptPath(storedName) {
  if (!storedName) return null;
  const fullPath = path.resolve(env.uploadDir, path.basename(storedName));
  if (!fullPath.startsWith(env.uploadDir + path.sep)) return null;
  return fullPath;
}

export async function deleteReceiptFile(storedName) {
  const fullPath = resolveReceiptPath(storedName);
  if (!fullPath) return;
  try {
    await fs.promises.unlink(fullPath);
  } catch {
    // File already gone - nothing to do.
  }
}
