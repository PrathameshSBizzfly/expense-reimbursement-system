import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MailPlus,
  Menu,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import { Avatar, RoleBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { NotificationProvider, useNotifications } from '../context/NotificationContext.jsx';
import { ROLE_LABELS } from '../utils/format.js';

// `section` groups items under a small heading in the sidebar.
const NAV = {
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, section: 'Overview' },
    { to: '/admin/users', label: 'Users', icon: Users, section: 'People' },
    { to: '/admin/invitations', label: 'Invitations', icon: MailPlus, section: 'People' },
    { to: '/admin/claims', label: 'All claims', icon: FileText, section: 'Expenses' },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: true, section: 'Inbox' },
  ],
  EMPLOYEE: [
    { to: '/employee', label: 'Dashboard', icon: LayoutDashboard, end: true, section: 'Overview' },
    { to: '/employee/claims/new', label: 'Submit expense', icon: FilePlus2, section: 'Expenses' },
    { to: '/employee/claims', label: 'My claims', icon: FileText, end: true, section: 'Expenses' },
    { to: '/employee/notifications', label: 'Notifications', icon: Bell, badge: true, section: 'Inbox' },
  ],
  MANAGER: [
    { to: '/manager', label: 'Dashboard', icon: LayoutDashboard, end: true, section: 'Overview' },
    { to: '/manager/queue', label: 'Pending review', icon: ClipboardCheck, section: 'Approvals' },
    { to: '/manager/history', label: 'Review history', icon: History, section: 'Approvals' },
    { to: '/manager/team', label: 'My team', icon: UserRound, section: 'People' },
    { to: '/manager/notifications', label: 'Notifications', icon: Bell, badge: true, section: 'Inbox' },
  ],
};

function Sidebar({ items, user, onNavigate, onLogout }) {
  const { unreadCount } = useNotifications();
  const sections = items.reduce((acc, item) => {
    (acc[item.section] ||= []).push(item);
    return acc;
  }, {});

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#0b1020] text-slate-300">
      {/* Decorative glow */}
      <div className="pointer-events-none absolute -top-24 -left-20 h-64 w-64 rounded-full bg-indigo-600/30 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-0 -right-24 h-56 w-56 rounded-full bg-violet-600/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex h-16 items-center px-5">
        <BrandLogo tone="light" />
      </div>

      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {Object.entries(sections).map(([section, sectionItems]) => (
          <div key={section}>
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{section}</p>
            <div className="space-y-1">
              {sectionItems.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-500/25 to-violet-500/10 text-white shadow-[inset_0_0_0_1px_rgb(129_140_248/0.25)]'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-gradient-to-b from-indigo-400 to-violet-400" aria-hidden="true" />}
                      <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-indigo-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
                      <span className="flex-1">{label}</span>
                      {badge && unreadCount > 0 && (
                        <span className="rounded-full bg-gradient-to-r from-rose-500 to-red-500 px-1.5 py-0.5 text-[11px] leading-none font-bold text-white shadow shadow-red-500/40">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Profile card */}
      <div className="relative m-3 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} className="ring-[#0b1020]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{ROLE_LABELS[user.role]}</p>
          </div>
          <button
            onClick={onLogout}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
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

  // Close the mobile drawer on navigation and lock background scroll while it's open.
  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 lg:block">
        <Sidebar items={items} user={user} onLogout={logout} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[280px] max-w-[85vw] animate-fade-in shadow-2xl">
            <button
              className="absolute top-4 right-3 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <Sidebar items={items} user={user} onNavigate={() => setMobileOpen(false)} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200/60 bg-white/70 px-3 backdrop-blur-xl sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              className="shrink-0 rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-700">{topLabel}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <NotificationBell />
            <span className="hidden min-[400px]:inline-flex">
              <RoleBadge role={user.role} />
            </span>
            <div className="hidden h-8 w-px bg-slate-200 md:block" aria-hidden="true" />
            <div className="flex items-center gap-2.5" title={`${user.name} (${user.email})`}>
              <Avatar name={user.name} />
              <div className="hidden max-w-[14rem] md:block">
                <p className="truncate text-sm leading-tight font-semibold text-slate-900">{user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              aria-label="Log out"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div key={location.pathname} className="mx-auto max-w-7xl animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
