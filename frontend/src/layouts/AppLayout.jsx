import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MailPlus,
  Receipt,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import NotificationBell from '../components/NotificationBell.jsx';
import { RoleBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { NotificationProvider, useNotifications } from '../context/NotificationContext.jsx';

const NAV = {
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/invitations', label: 'Invitations', icon: MailPlus },
    { to: '/admin/claims', label: 'All claims', icon: FileText },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: true },
  ],
  EMPLOYEE: [
    { to: '/employee', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/employee/claims/new', label: 'Submit expense', icon: FilePlus2 },
    { to: '/employee/claims', label: 'My claims', icon: FileText, end: true },
    { to: '/employee/notifications', label: 'Notifications', icon: Bell, badge: true },
  ],
  MANAGER: [
    { to: '/manager', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/manager/queue', label: 'Pending review', icon: ClipboardCheck },
    { to: '/manager/history', label: 'Review history', icon: History },
    { to: '/manager/team', label: 'My team', icon: UserRound },
    { to: '/manager/notifications', label: 'Notifications', icon: Bell, badge: true },
  ],
};

function initials(name = '') {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function Sidebar({ items, onNavigate }) {
  const { unreadCount } = useNotifications();
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {items.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`
          }
        >
          <Icon className="h-5 w-5" />
          <span className="flex-1">{label}</span>
          {badge && unreadCount > 0 && (
            <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
      <span className="rounded-lg bg-indigo-600 p-1.5">
        <Receipt className="h-5 w-5 text-white" />
      </span>
      <span className="text-lg font-semibold tracking-tight text-slate-900">ExpenseFlow</span>
    </div>
  );
}

// The provider wraps the whole signed-in layout so the bell, sidebar and pages share one unread count.
export default function AppLayout() {
  return (
    <NotificationProvider>
      <AppShell />
    </NotificationProvider>
  );
}

function AppShell() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const items = NAV[user.role] ?? [];
  // Longest matching nav path wins (e.g. "/employee/claims/new" over "/employee/claims").
  const current = [...items].sort((a, b) => b.to.length - a.to.length).find((i) => location.pathname.startsWith(i.to));
  // Pages without their own nav entry (e.g. /manager/claims/5) get a descriptive label.
  const topLabel =
    current?.end && location.pathname !== current.to
      ? location.pathname.includes('/claims/')
        ? 'Claim details'
        : current.label
      : current?.label;

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <Brand />
        <Sidebar items={items} />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-xl">
            <button className="absolute top-4 right-3 p-1 text-slate-500" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <Brand />
            <Sidebar items={items} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button className="shrink-0 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-medium text-slate-500">{topLabel}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <div className="hidden max-w-[16rem] text-right md:block">
              <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <NotificationBell />
            <span className="hidden min-[400px]:inline-flex">
              <RoleBadge role={user.role} />
            </span>
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700"
              title={`${user.name} (${user.email})`}
            >
              {initials(user.name)}
            </span>
            <button
              onClick={logout}
              aria-label="Log out"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
