import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { notificationsApi } from '../services/api.js';
import { NOTIFICATION_TYPE_LABELS, notifyNotificationsUpdated } from '../utils/labels.js';

export function NotificationsPage() {
  const { hasPermission } = useAuth();
  const isStaff = hasPermission('custody:manage');

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await notificationsApi.list();
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleMarkRead(id) {
    await notificationsApi.markRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    notifyNotificationsUpdated();
  }

  async function handleMarkAllRead() {
    await notificationsApi.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    notifyNotificationsUpdated();
  }

  function resolveLink(notification) {
    switch (notification.entityType) {
      case 'item_match':
        return { to: '/matches', label: 'View Match Lead →' };
      case 'claim':
        return { to: '/claims', label: 'View Claim Details →' };
      case 'recovery_case':
        return isStaff
          ? { to: '/cases', label: 'Open Case →' }
          : { to: '/claims', label: 'View Claim Update →' };
      case 'found_item':
        return isStaff
          ? { to: '/inventory', label: 'Open Inventory →' }
          : { to: '/report-found', label: 'View Found Submission →' };
      default:
        return null;
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-emerald-400" />
          <div>
            <h1 className="text-xl font-bold text-white">Notifications</h1>
            <p className="text-sm text-slate-400">
              {unreadCount} unread privacy-safe alert{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
          >
            <CheckCheck className="h-4 w-4 text-emerald-400" />
            Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading notifications...</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const action = resolveLink(n);
            const typeLabel = NOTIFICATION_TYPE_LABELS[n.type] || n.type;

            return (
              <div
                key={n.id}
                className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 ${
                  n.isRead
                    ? 'border-slate-800 bg-slate-900/40 text-slate-300'
                    : 'border-emerald-500/40 bg-slate-900/80 text-white'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      {typeLabel}
                    </span>
                    <span className="text-xs text-slate-500">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold">{n.title}</h2>
                  <p className="text-xs text-slate-300">{n.message}</p>
                  {action && (
                    <Link
                      to={action.to}
                      className="inline-block pt-1 text-xs font-medium text-emerald-400 hover:underline"
                    >
                      {action.label}
                    </Link>
                  )}
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
