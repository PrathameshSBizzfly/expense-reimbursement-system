import * as notifications from '../services/notification.service.js';
import { sendSuccess } from '../utils/response.js';

// Every handler uses req.user.id (from the verified session), so users only ever see
// and change their own notifications.

export async function list(req, res) {
  sendSuccess(res, await notifications.listNotifications(req.user.id, req.validated.query));
}

export async function unreadCount(req, res) {
  sendSuccess(res, { count: await notifications.unreadCount(req.user.id) });
}

export async function markRead(req, res) {
  sendSuccess(res, await notifications.markRead(req.user.id, req.validated.params.id));
}

export async function markAllRead(req, res) {
  sendSuccess(res, await notifications.markAllRead(req.user.id), { message: 'All notifications marked as read' });
}

export async function remove(req, res) {
  await notifications.deleteNotification(req.user.id, req.validated.params.id);
  sendSuccess(res, null, { message: 'Notification deleted' });
}
