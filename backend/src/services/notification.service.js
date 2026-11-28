/**
 * Central notification service: in-app notifications (PostgreSQL) + email (outbox).
 *
 * Call notify() only AFTER the business change has been committed. Every event has an
 * eventKey; (recipientId, eventKey) is unique, so processing the same event twice never
 * creates a second notification or a second email.
 */
import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, getPaging } from '../utils/pagination.js';
import { enqueueEmail, kickOutbox } from './email/outbox.service.js';

/**
 * Creates one notification (and optionally an email) for one recipient.
 * Returns the notification, or null if this event was already delivered to them.
 * Never throws: a notification problem must not break the main operation.
 */
export async function notify({ recipientId, type, title, message, relatedEntityId = null, link = null, eventKey, email = null }) {
  try {
    let notification;
    try {
      notification = await prisma.notification.create({
        data: { recipientId, type, title, message, relatedEntityId, link, eventKey },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null; // duplicate event
      throw error;
    }

    if (email) {
      const recipient = await prisma.user.findUnique({ where: { id: recipientId }, select: { email: true } });
      if (recipient) {
        await enqueueEmail({
          dedupeKey: `${eventKey}:user-${recipientId}`,
          to: recipient.email,
          category: type,
          ...email, // { subject, html, text }
        });
        kickOutbox();
      }
    }
    return notification;
  } catch (error) {
    if (!env.isTest) console.error(`[notify] ${type} for user ${recipientId} failed:`, error.message);
    return null;
  }
}

/**
 * Sends a notification to every ACTIVE admin. `build(admin)` returns notify() options,
 * or null to skip that admin.
 */
export async function notifyAdmins(build) {
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true, name: true } });
  const results = [];
  for (const admin of admins) {
    const options = build(admin);
    if (options) results.push(await notify({ recipientId: admin.id, ...options }));
  }
  return results;
}

/* ---------------- API operations (always scoped to the current user) ---------------- */

export async function listNotifications(userId, { page, pageSize, status }) {
  const where = {
    recipientId: userId,
    ...(status === 'unread' && { isRead: false }),
    ...(status === 'read' && { isRead: true }),
  };
  const [items, total, unread] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...getPaging({ page, pageSize }),
      select: { id: true, type: true, title: true, message: true, relatedEntityId: true, link: true, isRead: true, createdAt: true, readAt: true },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
  ]);
  return { items, unreadCount: unread, pagination: buildPagination({ page, pageSize, total }) };
}

export function unreadCount(userId) {
  return prisma.notification.count({ where: { recipientId: userId, isRead: false } });
}

export async function markRead(userId, id) {
  // recipientId in the WHERE clause = ownership check. Another user's id behaves like "not found".
  const { count } = await prisma.notification.updateMany({
    where: { id, recipientId: userId },
    data: { isRead: true, readAt: new Date() },
  });
  if (count === 0) throw ApiError.notFound('Notification not found');
  return prisma.notification.findUnique({ where: { id } });
}

export async function markAllRead(userId) {
  const { count } = await prisma.notification.updateMany({
    where: { recipientId: userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { updated: count };
}

export async function deleteNotification(userId, id) {
  const { count } = await prisma.notification.deleteMany({ where: { id, recipientId: userId } });
  if (count === 0) throw ApiError.notFound('Notification not found');
}
