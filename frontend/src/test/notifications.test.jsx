import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationBell from '../components/NotificationBell.jsx';
import { NotificationProvider } from '../context/NotificationContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import NotificationsPage from '../pages/shared/NotificationsPage.jsx';
import { notificationStyle, timeAgo } from '../utils/notifications.js';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 4, role: 'EMPLOYEE', name: 'Rahul Verma' } }),
}));

const api = {
  list: vi.fn(),
  unreadCount: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  remove: vi.fn(),
};
vi.mock('../services/index.js', () => ({
  notificationService: {
    list: (...a) => api.list(...a),
    unreadCount: (...a) => api.unreadCount(...a),
    markRead: (...a) => api.markRead(...a),
    markAllRead: (...a) => api.markAllRead(...a),
    remove: (...a) => api.remove(...a),
  },
}));

const NOW = new Date().toISOString();
const ITEMS = [
  { id: 1, type: 'CLAIM_APPROVED', title: 'Expense Claim Approved', message: 'Your expense claim of ₹2,500.00 has been approved by Priya Sharma.', link: '/employee/claims/7', isRead: false, createdAt: NOW },
  { id: 2, type: 'CLAIM_REJECTED', title: 'Expense Claim Rejected', message: 'Your expense claim of ₹900.00 has been rejected. Reason: Missing receipt', link: '/employee/claims/8', isRead: true, createdAt: NOW },
];

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.unreadCount.mockResolvedValue(1);
  api.list.mockResolvedValue({ items: ITEMS, unreadCount: 1, pagination: { page: 1, pageSize: 15, total: 2, totalPages: 1 } });
  api.markRead.mockResolvedValue({ ...ITEMS[0], isRead: true });
  api.markAllRead.mockResolvedValue({ updated: 1 });
  api.remove.mockResolvedValue(null);
});

function renderWith(ui, path = '/employee') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <NotificationProvider>
          <Routes>
            <Route path="/employee" element={ui} />
            <Route path="/employee/notifications" element={<NotificationsPage />} />
            <Route path="/employee/claims/:id" element={<p>Claim page</p>} />
          </Routes>
        </NotificationProvider>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('Notification bell', () => {
  it('shows the unread count badge', async () => {
    renderWith(<NotificationBell />);
    expect(await screen.findByRole('button', { name: 'Notifications (1 unread)' })).toHaveTextContent('1');
  });

  it('shows no badge when everything is read', async () => {
    api.unreadCount.mockResolvedValue(0);
    renderWith(<NotificationBell />);
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('opens a dropdown with the latest notifications', async () => {
    renderWith(<NotificationBell />);
    await userEvent.click(await screen.findByRole('button', { name: /notifications \(1 unread\)/i }));
    const panel = await screen.findByRole('dialog', { name: 'Notifications' });
    expect(within(panel).getByText('Expense Claim Approved')).toBeInTheDocument();
    expect(within(panel).getByText(/approved by Priya Sharma/)).toBeInTheDocument();
    expect(within(panel).getAllByText('just now')).toHaveLength(2);
    expect(within(panel).getByRole('link', { name: 'View all notifications' })).toHaveAttribute('href', '/employee/notifications');
    expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 6 });
  });

  it('clicking a notification marks it read and opens the related claim', async () => {
    renderWith(<NotificationBell />);
    await userEvent.click(await screen.findByRole('button', { name: /notifications \(1 unread\)/i }));
    await userEvent.click(await screen.findByRole('button', { name: 'Expense Claim Approved (unread)' }));
    expect(api.markRead).toHaveBeenCalledWith(1);
    expect(await screen.findByText('Claim page')).toBeInTheDocument();
  });

  it('marks all as read', async () => {
    renderWith(<NotificationBell />);
    await userEvent.click(await screen.findByRole('button', { name: /notifications \(1 unread\)/i }));
    api.unreadCount.mockResolvedValue(0);
    await userEvent.click(await screen.findByRole('button', { name: /mark all as read/i }));
    expect(api.markAllRead).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });
});

describe('Notifications page', () => {
  it('lists notifications and filters by tab', async () => {
    renderWith(<p />, '/employee/notifications');
    expect(await screen.findByText('Expense Claim Rejected')).toBeInTheDocument();
    expect(screen.getByText(/Reason: Missing receipt/)).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: /unread/i }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 15, status: 'unread' }));
  });

  it('marks one as read and deletes another', async () => {
    renderWith(<p />, '/employee/notifications');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark "Expense Claim Approved" as read' }));
    expect(api.markRead).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('button', { name: 'Mark "Expense Claim Approved" as read' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete "Expense Claim Rejected"' }));
    expect(api.remove).toHaveBeenCalledWith(2);
    await waitFor(() => expect(screen.queryByText('Expense Claim Rejected')).not.toBeInTheDocument());
  });

  it('loads more when there are further pages', async () => {
    api.list
      .mockResolvedValueOnce({ items: [ITEMS[0]], unreadCount: 1, pagination: { page: 1, pageSize: 15, total: 2, totalPages: 2 } })
      .mockResolvedValueOnce({ items: [ITEMS[1]], unreadCount: 1, pagination: { page: 2, pageSize: 15, total: 2, totalPages: 2 } });
    renderWith(<p />, '/employee/notifications');
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Expense Claim Rejected')).toBeInTheDocument();
    expect(api.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 15, status: 'all' });
  });

  it('shows an empty state', async () => {
    api.list.mockResolvedValue({ items: [], unreadCount: 0, pagination: { page: 1, pageSize: 15, total: 0, totalPages: 1 } });
    renderWith(<p />, '/employee/notifications');
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
  });
});

describe('notification helpers', () => {
  it('uses the agreed colours per type', () => {
    expect(notificationStyle('CLAIM_APPROVED').tint).toContain('emerald');
    expect(notificationStyle('CLAIM_REJECTED').tint).toContain('red');
    expect(notificationStyle('NEW_CLAIM_TO_REVIEW').tint).toContain('blue');
    expect(notificationStyle('EMPLOYEE_ASSIGNED').tint).toContain('indigo');
    expect(notificationStyle('USER_ACTIVATED').tint).toContain('emerald');
    expect(notificationStyle('SYSTEM_WARNING').tint).toContain('amber');
  });

  it('formats relative times', () => {
    const now = Date.parse('2026-11-28T12:00:00Z');
    expect(timeAgo('2026-11-28T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-11-28T11:50:00Z', now)).toBe('10 min ago');
    expect(timeAgo('2026-11-28T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-11-26T12:00:00Z', now)).toBe('2 d ago');
  });
});
