import { CheckCircle2, ChevronDown, ChevronUp, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const STUDENT_EMAIL_REGEX = /^\d{2}[a-z]{3,}@rbunagpur\.in$/;
const FACULTY_EMAIL_REGEX = /^[a-z0-9][a-z0-9._-]*@rbunagpur\.in$/;

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'STUDENT',
    department: '',
    campusId: '',
  });
  const [showOptional, setShowOptional] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const normalizedEmail = form.email.trim().toLowerCase();
  const isStudent = form.role === 'STUDENT';
  const emailValid = normalizedEmail
    ? isStudent
      ? STUDENT_EMAIL_REGEX.test(normalizedEmail)
      : FACULTY_EMAIL_REGEX.test(normalizedEmail)
    : false;

  const detectedBatch =
    isStudent && emailValid ? `20${normalizedEmail.slice(0, 2)}` : null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!emailValid) {
      setError(
        isStudent
          ? 'Student email must follow <batch><surname><initial>@rbunagpur.in (e.g., 24rautv@rbunagpur.in).'
          : 'Faculty email must end with @rbunagpur.in.'
      );
      return;
    }

    setSubmitting(true);

    try {
      await register({
        ...form,
        email: normalizedEmail,
        department: form.department.trim() || null,
        campusId: form.campusId.trim() || null,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const apiErr = err.response?.data;
      if (apiErr?.errors) {
        const firstMsg = Object.values(apiErr.errors).flat()[0];
        setError(firstMsg || apiErr.message);
      } else {
        setError(apiErr?.message || 'Registration failed');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
      <div className="mb-6 space-y-1">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
          <UserPlus className="h-5 w-5" />
        </div>
        <h1 className="pt-2 text-xl font-bold text-white">Create TraceBack Account</h1>
        <p className="text-sm text-slate-400">
          RBU Nagpur institutional registration (<code className="text-emerald-300">@rbunagpur.in</code>).
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Vansh Raut"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="STUDENT">Student</option>
              <option value="FACULTY">Faculty / Staff</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            University Email
          </label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={isStudent ? '24rautv@rbunagpur.in' : 'surname.name@rbunagpur.in'}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            {isStudent
              ? 'Format: <2-digit batch><surname><first initial>@rbunagpur.in'
              : 'Format: <name>@rbunagpur.in institutional address'}
          </p>
          {detectedBatch && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified Student Email (Batch {detectedBatch})
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Password (min 8 chars)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 8 characters"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowOptional((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            {showOptional ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            Add Campus ID &amp; Department (optional)
          </button>

          {showOptional && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Campus ID
                </label>
                <input
                  type="text"
                  value={form.campusId}
                  onChange={(e) => setForm({ ...form, campusId: e.target.value })}
                  placeholder="STU-2024-104"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Department
                </label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Computer Science"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-400">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-emerald-400 hover:text-emerald-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}
