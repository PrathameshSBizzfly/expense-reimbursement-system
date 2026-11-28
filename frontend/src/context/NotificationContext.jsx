import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { notificationService } from '../services/index.js';

const NotificationContext = createContext(null);
const POLL_MS = 30_000;

/**
 * Shares the unread-notification count between the bell and the Notifications page.
 * The count is refreshed every 30 s, when the tab regains focus, and after any change.
 */
export function NotificationProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  // Bumped whenever notifications change, so open lists can reload.
  const [version, setVersion] = useState(0);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const count = await notificationService.unreadCount();
      if (mounted.current) setUnreadCount(count);
    } catch {
      // Network hiccup or logged out - keep the last known value.
    }
  }, []);

  const changed = useCallback(() => {
    setVersion((v) => v + 1);
    refresh();
  }, [refresh]);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  const value = useMemo(() => ({ unreadCount, setUnreadCount, refresh, changed, version }), [unreadCount, refresh, changed, version]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return ctx;
}
