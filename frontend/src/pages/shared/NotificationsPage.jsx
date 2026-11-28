import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, Check, CheckCheck, Trash2 } from 'lucide-react';
import NotificationItem from '../../components/NotificationItem.jsx';
import { Button, Card, EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { notificationService } from '../../services/index.js';

const PAGE_SIZE = 15;
const TABS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
];

/** Notification center: history with filters, Load more, mark read and delete. */
export default function NotificationsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { unreadCount, changed } = useNotifications();
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadPage = useCallback(
    async (page) => {
      const data = await notificationService.list({ page, pageSize: PAGE_SIZE, status: tab });
      setPagination(data.pagination);
      setItems((prev) => (page === 1 ? data.items : [...prev, ...data.items.filter((n) => !prev.some((p) => p.id === n.id))]));
    },
    [tab],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadPage(1)
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [loadPage]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      await loadPage(pagination.page + 1);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }

  // Keep the list consistent with the current tab after an item changes.
  const removeFromView = (id) => setItems((list) => list.filter((n) => n.id !== id));

  async function markRead(n) {
    setBusyId(n.id);
    try {
      await notificationService.markRead(n.id);
      if (tab === 'unread') removeFromView(n.id);
      else setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      changed();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(n) {
    setBusyId(n.id);
    try {
      await notificationService.remove(n.id);
      removeFromView(n.id);
      setPagination((p) => p && { ...p, total: Math.max(0, p.total - 1) });
      changed();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function markAll() {
    try {
      await notificationService.markAllRead();
      if (tab === 'unread') setItems([]);
      else setItems((list) => list.map((n) => ({ ...n, isRead: true })));
      changed();
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function open(n) {
    if (!n.isRead) await markRead(n);
    if (n.link) navigate(n.link);
  }

  const hasMore = pagination && items.length < pagination.total;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unreadCount ? `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.` : 'You’re all caught up.'}
        action={
          unreadCount > 0 && (
            <Button variant="secondary" icon={CheckCheck} onClick={markAll}>
              Mark all as read
            </Button>
          )
        }
      />

      <Card>
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 pt-2 sm:px-4" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`relative px-3 py-2.5 text-sm font-medium whitespace-nowrap ${
                tab === t.value ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
              {t.value === 'unread' && unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-xs text-indigo-700">{unreadCount}</span>
              )}
              {tab === t.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-indigo-600" />}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState label="Loading notifications…" />
        ) : error ? (
          <div className="p-5">
            <ErrorAlert message={error} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title={tab === 'unread' ? 'No unread notifications' : tab === 'read' ? 'No read notifications' : 'No notifications yet'}
            description="Updates about expense claims, your team and your account will appear here."
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id} className={busyId === n.id ? 'opacity-60' : ''}>
                  <NotificationItem
                    notification={n}
                    onOpen={open}
                    actions={
                      <>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(n)}
                            disabled={busyId === n.id}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                            aria-label={`Mark "${n.title}" as read`}
                            title="Mark as read"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => remove(n)}
                          disabled={busyId === n.id}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete "${n.title}"`}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
            <div className="flex flex-col items-center gap-2 border-t border-slate-200 px-4 py-4 text-sm text-slate-500">
              <span>
                Showing {items.length} of {pagination?.total ?? items.length}
              </span>
              {hasMore && (
                <Button variant="secondary" size="sm" onClick={loadMore} loading={loadingMore}>
                  Load more
                </Button>
              )}
            </div>
          </>
        )}
      </Card>
    </>
  );
}
