import { useEffect, useState } from 'react';
import { adminApi } from '../services/api.js';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadLogs(page = 1) {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.getAuditLogs({ page, limit: 20 });
      setLogs(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs(1);
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Security Audit Logs</h1>
        <p className="text-sm text-slate-400">
          Immutable trail of authentication, role assignments, and account status events.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-900/80">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-emerald-300">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {log.actor ? `${log.actor.fullName} (${log.actor.email})` : 'System / Anonymous'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {log.entityType}
                    {log.entityId ? `:${log.entityId.slice(0, 8)}` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => loadLogs(pagination.page - 1)}
            className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => loadLogs(pagination.page + 1)}
            className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
