import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

/**
 * Receipt storage.
 *  - Local disk (development): files stay in the uploads folder.
 *  - Supabase Storage (production): when SUPABASE_URL and SUPABASE_SERVICE_KEY are set,
 *    files are moved to a PRIVATE bucket. Only this backend holds the key, so receipts
 *    are still served exclusively through the access-checked /receipt endpoint.
 * Multer always writes the upload to the local folder first; storeReceiptFile() then
 * moves it to the bucket. The stored name (a random UUID + extension) is the same in both.
 */

let storageClient = null;
let testStorage = null;

export function isCloudStorage() {
  return Boolean(testStorage || (env.supabase.url && env.supabase.serviceKey));
}

function bucket() {
  if (testStorage) return testStorage;
  if (!storageClient) {
    storageClient = createClient(env.supabase.url, env.supabase.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return storageClient.storage.from(env.supabase.bucket);
}

/** Tests swap the Supabase bucket for an in-memory fake (null restores normal behaviour). */
export function setStorageForTesting(fake) {
  testStorage = fake;
}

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

async function removeLocal(storedName) {
  const fullPath = resolveReceiptPath(storedName);
  if (!fullPath) return;
  try {
    await fs.promises.unlink(fullPath);
  } catch {
    // File already gone - nothing to do.
  }
}

/** Called once an upload has passed validation. Moves it to the bucket in cloud mode. */
export async function storeReceiptFile(file) {
  if (!isCloudStorage()) return;
  const key = path.basename(file.filename);
  try {
    const body = await fs.promises.readFile(resolveReceiptPath(key));
    const { error } = await bucket().upload(key, body, { contentType: file.mimetype, upsert: false });
    if (error) throw new Error(`Receipt upload to storage failed: ${error.message}`);
  } finally {
    await removeLocal(key); // the local copy is only a temporary file in cloud mode
  }
}

/**
 * Loads a receipt for download.
 * Returns { path } for a local file, { buffer } for a cloud file, or null when missing.
 */
export async function readReceipt(storedName) {
  if (!storedName) return null;
  const key = path.basename(storedName);
  if (isCloudStorage()) {
    const { data, error } = await bucket().download(key);
    if (error || !data) return null;
    return { buffer: Buffer.from(await data.arrayBuffer()) };
  }
  const fullPath = resolveReceiptPath(key);
  return fullPath && fs.existsSync(fullPath) ? { path: fullPath } : null;
}

export async function deleteReceiptFile(storedName) {
  if (!storedName) return;
  const key = path.basename(storedName);
  await removeLocal(key);
  if (isCloudStorage()) {
    try {
      await bucket().remove([key]);
    } catch {
      // Best effort: a leftover file is harmless, a failed claim update is not.
    }
  }
}
