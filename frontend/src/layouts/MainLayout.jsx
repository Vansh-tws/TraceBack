import { Bell, ChevronDown, LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { notificationsApi } from '../services/api.js';

/**
 * Primary application shell with privacy-first institutional branding and streamlined role-aware nav.
 */
export function MainLayout() {
  const { user, isAuthenticated, logout, hasRole, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  const isStaff = hasPermission('custody:manage');
  const isAdmin = hasRole('SUPER_ADMIN');

  const refreshUnread = useCallback(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    notificationsApi
      .list({ unreadOnly: true, limit: 1 })
      .then((data) => setUnreadCount(data.unreadCount || 0))
      .catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnread();
    setMobileOpen(false);
    setAdminMenuOpen(false);
  }, [refreshUnread, location.pathname]);

  useEffect(() => {
    const handler = () => refreshUnread();
    window.addEventListener('traceback:notifications-updated', handler);
    return () => window.removeEventListener('traceback:notifications-updated', handler);
  }, [refreshUnread]);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  const navLinkClass = ({ isActive }) =>
    `text-sm transition ${isActive ? 'font-semibold text-emerald-400' : 'text-slate-300 hover:text-white'}`;

  const claimsOrCasesActive =
    location.pathname.startsWith('/claims') || location.pathname.startsWith('/cases');
  const adminActive = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to={isAuthenticated ? '/dashboard' : '/'} className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-white">TraceBack</span>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Find what matters. Return what belongs.
              </p>
            </div>
          </Link>

          {isAuthenticated ? (
            <>
              <nav className="hidden md:flex items-center gap-5">
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                {hasPermission('lost:create') && (
                  <NavLink to="/report-lost" className={navLinkClass}>
                    Report Lost
                  </NavLink>
                )}
                {hasPermission('found:create') && (
                  <NavLink to="/report-found" className={navLinkClass}>
                    Report Found
                  </NavLink>
                )}
                {hasPermission('found:read:inventory') && (
                  <NavLink to="/inventory" className={navLinkClass}>
                    Inventory
                  </NavLink>
                )}
                {hasPermission('matches:read:own') && (
                  <NavLink to="/matches" className={navLinkClass}>
                    Matches
                  </NavLink>
                )}
                {isStaff ? (
                  <Link
                    to="/claims"
                    className={`text-sm transition ${
                      claimsOrCasesActive
                        ? 'font-semibold text-emerald-400'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Claims &amp; Cases
                  </Link>
                ) : (
                  hasPermission('claims:create') && (
                    <NavLink to="/claims" className={navLinkClass}>
                      Claims
                    </NavLink>
                  )
                )}

                {isAdmin && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAdminMenuOpen((v) => !v)}
                      className={`inline-flex items-center gap-1 text-sm transition ${
                        adminActive ? 'font-semibold text-emerald-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Admin
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    {adminMenuOpen && (
                      <div className="absolute right-0 mt-2 w-44 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-xl">
                        <Link
                          to="/admin/users"
                          className="block rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
                        >
                          Users &amp; Roles
                        </Link>
                        <Link
                          to="/admin/audit-logs"
                          className="block rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
                        >
                          Security Audit Logs
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </nav>

              <div className="flex items-center gap-2.5">
                <NavLink
                  to="/notifications"
                  className="relative inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-slate-700 hover:text-white"
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>

                <NavLink
                  to="/profile"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <User className="h-3.5 w-3.5 text-emerald-400" />
                  {user.fullName}
                </NavLink>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>

                <button
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:text-white md:hidden"
                  aria-label="Toggle navigation menu"
                >
                  {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              </div>
            </>
          ) : (
            <nav className="flex items-center gap-4">
              <NavLink to="/login" className={navLinkClass}>
                Sign In
              </NavLink>
              <Link
                to="/register"
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Register
              </Link>
            </nav>
          )}
        </div>

        {isAuthenticated && mobileOpen && (
          <div className="border-t border-slate-800 bg-slate-900/95 px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2.5">
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              {hasPermission('lost:create') && (
                <NavLink to="/report-lost" className={navLinkClass}>
                  Report Lost
                </NavLink>
              )}
              {hasPermission('found:create') && (
                <NavLink to="/report-found" className={navLinkClass}>
                  Report Found
                </NavLink>
              )}
              {hasPermission('found:read:inventory') && (
                <NavLink to="/inventory" className={navLinkClass}>
                  Inventory
                </NavLink>
              )}
              {hasPermission('matches:read:own') && (
                <NavLink to="/matches" className={navLinkClass}>
                  Matches
                </NavLink>
              )}
              {isStaff ? (
                <>
                  <NavLink to="/claims" className={navLinkClass}>
                    Claims &amp; Verification
                  </NavLink>
                  <NavLink to="/cases" className={navLinkClass}>
                    Cases &amp; Handovers
                  </NavLink>
                </>
              ) : (
                hasPermission('claims:create') && (
                  <NavLink to="/claims" className={navLinkClass}>
                    Claims
                  </NavLink>
                )
              )}
              {isAdmin && (
                <>
                  <NavLink to="/admin/users" className={navLinkClass}>
                    Users &amp; Roles
                  </NavLink>
                  <NavLink to="/admin/audit-logs" className={navLinkClass}>
                    Security Audit Logs
                  </NavLink>
                </>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-3">
                <NavLink to="/profile" className="text-xs font-medium text-emerald-300">
                  Profile ({user.fullName})
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-medium text-slate-300 hover:text-white"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
        TraceBack — Privacy-First Campus Lost &amp; Found Platform
      </footer>
    </div>
  );
}
