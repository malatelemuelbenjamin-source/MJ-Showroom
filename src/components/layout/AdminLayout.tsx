import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  Briefcase,
  Calendar,
  ExternalLink,
  FileText,
  FolderKanban,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import { markNotificationRead } from '../../services/firestoreService';
import type { AppNotification } from '../../types';
import { formatTimestampDateTime } from '../../utils/format';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  adminOnly?: boolean;
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/products', label: 'Products & Categories', icon: Package, adminOnly: true },
  { to: '/admin/services', label: 'Services & Portfolio', icon: Layers, adminOnly: true },
  { to: '/admin/quotations', label: 'Quotations', icon: FileText },
  { to: '/admin/bookings', label: 'Consultations', icon: Calendar },
  { to: '/admin/inquiries', label: 'Inquiries & Leads', icon: MessageSquare },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
  { to: '/admin/finance', label: 'Sales & Finance', icon: Wallet, adminOnly: true },
  { to: '/admin/customers', label: 'Customers & Staff', icon: Users, adminOnly: true },
  { to: '/admin/settings', label: 'Business Settings', icon: Settings, adminOnly: true },
  { to: '/admin/setup', label: 'Setup Wizard', icon: Sparkles, adminOnly: true },
];

export function AdminLayout() {
  const { user, profile, authReady, role, isAdmin, isStaff, signInWithGoogle, signInWithEmail, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const location = useLocation();

  useEffect(() => {
    if (!authReady || !user || !isStaff) return;
    const q = query(collection(db, 'notifications'), where('recipientRole', '==', 'ADMIN'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as AppNotification)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
          .slice(0, 30);
        setNotifications(list);
      },
      () => setNotifications([])
    );
    return () => unsub();
  }, [authReady, user, isStaff]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F6F0] flex items-center justify-center text-sm text-[#252525]/70">
        Verifying administrator session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#191919] border border-[#D4AF37]/30 p-8 space-y-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#E6C875] mb-2">Protected Management System</p>
            <h1 className="font-serif text-3xl text-white">MJ Golden Home&apos;s Admin</h1>
            <p className="text-xs text-white/70 mt-2 leading-relaxed">
              Sign in with your authorized owner, administrator, or staff account to access showroom operations.
            </p>
          </div>
          {authError && (
            <div className="p-3.5 bg-red-950/60 border border-red-400/40 text-xs text-red-100 leading-relaxed space-y-1.5">
              <p>{authError}</p>
              {authError.includes('Authorized Domains') && (
                <a
                  href="https://console.firebase.google.com/project/genial-proton-m01dl/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block underline text-[#E6C875]"
                >
                  Open Firebase Authorized Domains Settings →
                </a>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              setAuthError(null);
              try {
                await signInWithGoogle();
              } catch (err) {
                setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
              } finally {
                setAuthBusy(false);
              }
            }}
            className="w-full py-3 bg-[#D4AF37] text-[#111111] text-sm font-semibold hover:bg-[#E6C875] disabled:opacity-50 transition-colors"
          >
            {authBusy ? 'Signing In...' : 'Sign In with Google'}
          </button>

          <div className="flex items-center gap-3 text-[11px] text-white/40">
            <div className="flex-1 h-px bg-white/10" />
            <span>or sign in with email</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthBusy(true);
              setAuthError(null);
              try {
                await signInWithEmail(adminEmail, adminPassword);
              } catch (err) {
                setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
              } finally {
                setAuthBusy(false);
              }
            }}
            className="space-y-3"
          >
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="Staff / Owner Email"
              className="w-full px-3.5 py-2.5 bg-[#111111] border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#D4AF37]"
            />
            <input
              type="password"
              required
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 bg-[#111111] border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 border border-white/25 text-white text-xs font-medium hover:bg-white/10 disabled:opacity-50 transition-colors"
            >
              {authBusy ? 'Signing In...' : 'Sign In with Email'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-white/60 pt-2 border-t border-white/10">
            <Link to="/account" className="underline hover:text-white">
              Register / Reset Password
            </Link>
            <Link to="/" className="hover:text-[#E6C875]">
              ← Back to Showroom
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-[#F8F6F0] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#111111]/15 p-8 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-red-700 mx-auto" />
          <h1 className="font-serif text-2xl text-[#111111]">Administrator Access Required</h1>
          <p className="text-sm text-[#252525]/75 leading-relaxed">
            Your account ({user.email}) currently holds the <strong>{role}</strong> role and does not have permission to access the management dashboard.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/account" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
              Go to Customer Portal
            </Link>
            <Link to="/" className="px-5 py-2.5 border border-[#111111]/20 text-xs font-medium text-[#111111]">
              Return to Showroom
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const visibleNav = ADMIN_NAV.filter((item) => !item.adminOnly || isAdmin);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeNav = visibleNav.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)));

  const renderNavLinks = (closeOnClick = false) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => closeOnClick && setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                  : 'text-white/75 hover:bg-white/8 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F6F0] text-[#252525]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-[#111111] text-white shrink-0 border-r border-white/10 no-print">
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to="/admin" className="font-serif text-base text-[#E6C875] tracking-tight whitespace-nowrap">
            MJ Golden Home&apos;s
          </Link>
        </div>
        {renderNavLinks(false)}
        <div className="p-4 border-t border-white/10 text-xs space-y-3">
          <div className="truncate">
            <p className="font-medium text-white truncate">{profile?.displayName || user.email}</p>
            <p className="text-[11px] text-[#E6C875]">{role}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="inline-flex items-center gap-1 text-white/70 hover:text-white">
              <ExternalLink className="w-3.5 h-3.5" /> Showroom
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1 text-white/70 hover:text-red-300"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#111111] text-white flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-serif text-base text-[#E6C875]">MJ Golden Home&apos;s</span>
              <button type="button" onClick={() => setSidebarOpen(false)} className="text-white/70 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="p-4 border-t border-white/10 flex items-center justify-between text-xs">
              <Link to="/" className="text-white/75">View Showroom</Link>
              <button type="button" onClick={() => void logout()} className="text-red-300">
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb left, Notification + Quick Showroom link right */}
        <header className="h-16 bg-white border-b border-[#111111]/10 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-[#111111] hover:bg-[#F8F6F0]"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#252525]/60 truncate">
              <Briefcase className="w-3.5 h-3.5 text-[#B08D26] shrink-0" />
              <span className="hidden sm:inline">Management</span>
              <span className="hidden sm:inline">/</span>
              <span className="font-semibold text-[#111111] truncate">{activeNav?.label || 'Dashboard'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 border border-[#111111]/15 hover:bg-[#F8F6F0] text-[#111111]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#111111] text-[#E6C875] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Live Showroom
            </Link>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white border border-[#111111]/15 shadow-2xl z-50 max-h-[70vh] flex flex-col">
                <div className="px-4 py-3 border-b border-[#111111]/10 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111111]">
                    Admin Notifications ({unreadCount} unread)
                  </span>
                  <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#252525]/60">
                    Close
                  </button>
                </div>
                <div className="overflow-y-auto divide-y divide-[#111111]/8">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-xs text-[#252525]/60 text-center">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`p-3.5 text-xs space-y-1 ${n.isRead ? 'bg-white' : 'bg-[#F8F6F0]'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-[#111111]">{n.title}</p>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => void markNotificationRead(n.id)}
                              className="text-[11px] underline text-[#B08D26] shrink-0"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="text-[#252525]/75">{n.message}</p>
                        <div className="flex items-center justify-between pt-1 text-[11px] text-[#252525]/50">
                          <span>{formatTimestampDateTime(n.createdAt)}</span>
                          {n.link && (
                            <Link
                              to={n.link}
                              onClick={() => {
                                setNotifOpen(false);
                                if (!n.isRead) void markNotificationRead(n.id);
                              }}
                              className="text-[#111111] font-medium underline"
                            >
                              Open →
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
