import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import { notificationService } from '../services/index.js';
import { homePathForRole } from '../utils/format.js';
import NotificationItem from './NotificationItem.jsx';
import { Spinner } from './ui.jsx';

const LATEST = 6;

/** Bell icon with unread badge and a dropdown of the latest notifications. */
export default function NotificationBell() {
  const { user } = useAuth();
  const { unreadCount, changed, version } = useNotifications();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const wrapper = useRef(null);
  const allPath = `${homePathForRole(user.role)}/notifications`;

  const load = useCallback(async () => {
    try {
      setError('');
      const data = await notificationService.list({ page: 1, pageSize: LATEST });
      setItems(data.items);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load notifications'));
    }
  }, []);

  // Load when opened, and reload if something changed while open.
  useEffect(() => {
    if (open) load();
  }, [open, load, version]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => wrapper.current && !wrapper.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function openNotification(n) {
    setOpen(false);
    if (!n.isRead) {
      try {
        await notificationService.markRead(n.id);
        changed();
      } catch {
        // Navigation still works even if marking as read failed.
      }
    }
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    try {
      await notificationService.markAllRead();
      setItems((list) => list?.map((n) => ({ ...n, isRead: true })));
      changed();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not mark notifications as read'));
    }
  }

  const badge = unreadCount > 99 ? '99+' : unreadCount;

  return (
    <div className="relative" ref={wrapper}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        aria-label={unreadCount ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-red-600 px-1 text-[10px] leading-none font-bold text-white shadow shadow-red-500/40 ring-2 ring-white">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-x-2 top-16 z-40 animate-fade-up overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-2xl shadow-slate-900/15 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">{unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}</p>
            </div>
            {unreadCount > 0 && (
              <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50">
                <CheckCheck className="h-4 w-4" />
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-[min(26rem,calc(100vh-10rem))] divide-y divide-slate-100 overflow-y-auto">
            {error ? (
              <p className="px-4 py-6 text-center text-sm text-red-600">{error}</p>
            ) : items === null ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-10 text-center">
                <BellOff className="h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">No notifications yet</p>
                <p className="mt-0.5 text-xs text-slate-500">Updates about your claims and team will appear here.</p>
              </div>
            ) : (
              items.map((n) => <NotificationItem key={n.id} notification={n} onOpen={openNotification} compact />)
            )}
          </div>

          <Link
            to={allPath}
            onClick={() => setOpen(false)}
            className="block border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-sm font-medium text-indigo-600 hover:bg-slate-100"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
