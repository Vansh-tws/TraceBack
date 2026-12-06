import { Search, UserCheck, UserX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { adminApi } from '../services/api.js';

const AVAILABLE_ROLES = [
  'STUDENT',
  'FACULTY',
  'SECURITY_GUARD',
  'DEPARTMENT_STAFF',
  'SUPER_ADMIN',
];

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  async function loadUsers(query = '') {
    setLoading(true);
    try {
      const data = await adminApi.listUsers(query ? { search: query } : {});
      setUsers(data.users);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleToggleStatus(targetUser) {
    setFeedback('');
    try {
      const data = await adminApi.updateUserStatus(targetUser.id, !targetUser.isActive);
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? data.user : u)));
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to update user status');
    }
  }

  async function handleRoleToggle(targetUser, roleCode) {
    setFeedback('');
    const exists = targetUser.roles.includes(roleCode);
    const nextRoles = exists
      ? targetUser.roles.filter((r) => r !== roleCode)
      : [...targetUser.roles, roleCode];

    if (nextRoles.length === 0) {
      setFeedback('A user must retain at least one role.');
      return;
    }

    try {
      const data = await adminApi.updateUserRoles(targetUser.id, nextRoles);
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? data.user : u)));
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to update user roles');
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadUsers(search);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">User &amp; Role Management</h1>
          <p className="text-sm text-slate-400">
            Assign institutional roles and activate or deactivate user accounts.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, ID..."
              className="rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Filter
          </button>
        </form>
      </div>

      {feedback && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-sm text-amber-200">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  Loading users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-900/80">
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{u.fullName}</div>
                    <div className="text-xs text-slate-400">
                      {u.email}
                      {u.campusId ? ` • ${u.campusId}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        u.isActive
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {AVAILABLE_ROLES.map((roleCode) => {
                        const checked = u.roles.includes(roleCode);
                        return (
                          <button
                            key={roleCode}
                            type="button"
                            onClick={() => handleRoleToggle(u, roleCode)}
                            className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                              checked
                                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {roleCode}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={u.id === currentUser.id}
                      onClick={() => handleToggleStatus(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                    >
                      {u.isActive ? (
                        <>
                          <UserX className="h-3.5 w-3.5 text-rose-400" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                          Activate
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
