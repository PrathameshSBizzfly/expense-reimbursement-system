/**
 * Transactional email outbox.
 *
 * 1. Business code calls enqueueEmail() AFTER its database work succeeded.
 *    The email is stored as a row (status PENDING) - it is never lost if SMTP is down.
 * 2. processOutbox() sends due rows. Each row is "claimed" with a conditional update
 *    (PENDING -> SENDING) so two workers can never send the same email twice.
 * 3. Failures are retried with back-off; after EMAIL_MAX_ATTEMPTS the row becomes FAILED.
 *
 * dedupeKey is UNIQUE, so enqueueing the same business event twice creates only one email.
 */
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { describeEmailError, sendMail } from './transport.js';

// Minutes to wait before attempt 2, 3, 4, 5...
const BACKOFF_MINUTES = [1, 5, 15, 60];
const STUCK_SENDING_MINUTES = 10;

const listeners = { sent: [], failed: [] };

/** Lets other services react to delivery results (e.g. update an Invitation row). */
export function onEmailResult(event, handler) {
  listeners[event].push(handler);
}

async function emit(event, row, info) {
  for (const handler of listeners[event]) {
    try {
      await handler(row, info);
    } catch (error) {
      if (!env.isTest) console.error('[email] listener error:', error.message);
    }
  }
}

/**
 * Stores an email for delivery. Returns the outbox row, or the existing row when the
 * same dedupeKey was already queued (duplicate business event).
 */
export async function enqueueEmail({ dedupeKey, to, subject, html, text, category, refId = null }) {
  try {
    return await prisma.emailOutbox.create({
      // nextAttemptAt uses the app clock (not the DB default) because processOutbox()
      // compares it with the app clock - mixing the two clocks could delay a fresh email.
      data: { dedupeKey, toEmail: to, subject, html, text, category, refId, nextAttemptAt: new Date() },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return prisma.emailOutbox.findUnique({ where: { dedupeKey } });
    }
    throw error;
  }
}

/** Sends a single outbox row now (if it is still pending). Returns { status, error? }. */
export async function deliver(id) {
  // Claim the row: only one caller can move it from PENDING to SENDING.
  const claimed = await prisma.emailOutbox.updateMany({
    where: { id, status: 'PENDING' },
    data: { status: 'SENDING', attempts: { increment: 1 } },
  });
  const row = await prisma.emailOutbox.findUnique({ where: { id } });
  if (!row) return { status: 'MISSING' };
  if (claimed.count === 0) return { status: row.status, error: row.lastError };

  try {
    await sendMail({ to: row.toEmail, subject: row.subject, html: row.html, text: row.text });
    const sent = await prisma.emailOutbox.update({
      where: { id },
      data: { status: 'SENT', sentAt: new Date(), lastError: null },
    });
    await emit('sent', sent);
    return { status: 'SENT' };
  } catch (error) {
    const reason = describeEmailError(error);
    const finalAttempt = row.attempts >= env.emailMaxAttempts;
    const delay = BACKOFF_MINUTES[Math.min(row.attempts - 1, BACKOFF_MINUTES.length - 1)];
    const updated = await prisma.emailOutbox.update({
      where: { id },
      data: {
        status: finalAttempt ? 'FAILED' : 'PENDING',
        lastError: reason,
        nextAttemptAt: new Date(Date.now() + delay * 60_000),
      },
    });
    // Log for operators only; the raw error never goes to the client.
    if (!env.isTest) console.error(`[email] #${id} to ${row.toEmail} failed (attempt ${row.attempts}): ${error.message}`);
    await emit('failed', updated, { reason, final: finalAttempt, firstAttempt: row.attempts === 1 });
    return { status: updated.status, error: reason };
  }
}

/** Sends every email that is due. Safe to call concurrently. */
export async function processOutbox({ limit = 25 } = {}) {
  // Rows left in SENDING by a crashed process go back to the queue.
  await prisma.emailOutbox.updateMany({
    where: { status: 'SENDING', updatedAt: { lt: new Date(Date.now() - STUCK_SENDING_MINUTES * 60_000) } },
    data: { status: 'PENDING' },
  });

  const due = await prisma.emailOutbox.findMany({
    where: { status: 'PENDING', nextAttemptAt: { lte: new Date() } },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { id: true },
  });
  const results = [];
  for (const { id } of due) results.push(await deliver(id));
  return results;
}

/** Fire-and-forget delivery right after enqueueing, so users don't wait for SMTP. */
export function kickOutbox() {
  if (env.isTest) return; // tests call processOutbox() explicitly
  setImmediate(() => processOutbox().catch((error) => console.error('[email] worker error:', error.message)));
}

let timer = null;

/** Background worker: retries pending emails periodically. Started by server.js. */
export function startOutboxWorker() {
  if (timer) return;
  timer = setInterval(() => {
    processOutbox().catch((error) => console.error('[email] worker error:', error.message));
  }, env.emailWorkerIntervalMs);
  timer.unref();
}

export function stopOutboxWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}
