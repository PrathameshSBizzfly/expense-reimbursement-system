import { notificationStyle, timeAgo } from '../utils/notifications.js';

/** One notification row (used by the bell dropdown and the Notifications page). */
export default function NotificationItem({ notification, onOpen, compact = false, actions }) {
  const { icon: Icon, tint } = notificationStyle(notification.type);
  const unread = !notification.isRead;

  return (
    <div className={`group relative flex gap-3 ${compact ? 'px-4 py-3' : 'px-4 py-4 sm:px-5'} ${unread ? 'bg-indigo-50/40' : 'bg-white'}`}>
      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tint}`}>
        <Icon className="h-4 w-4" />
      </span>
      <button
        type="button"
        onClick={() => onOpen(notification)}
        className="min-w-0 flex-1 text-left focus:outline-none"
        aria-label={`${notification.title}${unread ? ' (unread)' : ''}`}
      >
        {/* Stretch the click target over the whole row except the action buttons. */}
        <span className="absolute inset-0" aria-hidden="true" />
        <span className="flex items-start justify-between gap-2">
          <span className={`text-sm ${unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>{notification.title}</span>
          <span className="shrink-0 pt-0.5 text-xs text-slate-400">{timeAgo(notification.createdAt)}</span>
        </span>
        <span className={`mt-0.5 block text-sm text-slate-600 ${compact ? 'line-clamp-2' : ''}`}>{notification.message}</span>
      </button>
      {unread && <span className="absolute top-1/2 left-1.5 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-indigo-600" aria-hidden="true" />}
      {actions && <div className="relative z-10 flex shrink-0 items-start gap-1">{actions}</div>}
    </div>
  );
}
