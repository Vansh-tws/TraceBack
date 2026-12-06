import { ChevronDown, ChevronUp, LogOut, Save, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { usersApi } from '../services/api.js';

const ROLE_SUMMARIES = {
  STUDENT: 'Report lost or found items, review your match leads, and submit ownership claims.',
  FACULTY: 'Report lost or found items, review your match leads, and submit ownership claims.',
  SECURITY_GUARD: 'Log found items at campus security checkpoints and track desk drop-offs.',
  DEPARTMENT_STAFF:
    'Manage restricted custody inventory, review matches, verify claims, and complete PIN handovers.',
  SUPER_ADMIN:
    'Full institutional custody oversight, user role administration, and security audit logs.',
};

export function ProfilePage() {
  const { user, setUser, logoutAll } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: user.fullName || '',
    department: user.department || '',
    campusId: user.campusId || '',
  });
  const [showTechPerms, setShowTechPerms] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });

    try {
      const data = await usersApi.updateMe({
        fullName: form.fullName.trim(),
        department: form.department.trim() || null,
        campusId: form.campusId.trim() || null,
      });
      setUser(data.user);
      setStatus({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update profile.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoutAll() {
    await logoutAll();
    navigate('/login', { replace: true });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
        <h1 className="text-lg font-bold text-white">My Profile</h1>
        <p className="mt-1 text-sm text-slate-400">
          Update your contact identity details. Role assignments are managed by Super Admins.
        </p>

        {status.message && (
          <div
            className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
              status.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
            }`}
          >
            {status.message}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Campus ID</label>
              <input
                type="text"
                value={form.campusId}
                onChange={(e) => setForm({ ...form, campusId: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </section>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Role &amp; Access
          </div>
          <div className="space-y-2">
            {user.roles.map((role) => (
              <div key={role} className="rounded-lg bg-slate-950/60 p-3">
                <div className="text-xs font-semibold text-emerald-300">{role.replace(/_/g, ' ')}</div>
                <p className="mt-1 text-xs text-slate-400">
                  {ROLE_SUMMARIES[role] || 'Institutional TraceBack access.'}
                </p>
              </div>
            ))}
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowTechPerms((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-200"
            >
              {showTechPerms ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              Technical permission codes ({user.permissions.length})
            </button>
            {showTechPerms && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {user.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                  >
                    {perm}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Session Security</h2>
          <p className="mt-1 text-xs text-slate-400">
            Sign out from all active browsers or devices at once.
          </p>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
          >
            <LogOut className="h-4 w-4" />
            Sign Out All Sessions
          </button>
        </div>
      </aside>
    </div>
  );
}
