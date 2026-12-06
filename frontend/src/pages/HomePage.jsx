import { CheckCircle2, FileSearch, Lock, SearchCheck, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Clean campus landing page explaining the privacy-first recovery flow.
 */
export function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/25">
            Privacy-First Campus Recovery
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
            Lost something on campus? Recover it privately and securely.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            TraceBack replaces public lost-and-found boards and paper registers with quick
            reporting, private match alerts, and verified desk pickups—without exposing found
            photos or personal details.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Open Workspace
                </Link>
                <Link
                  to="/report-lost"
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Report Lost Item
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Get Started
                </Link>
                <Link
                  to="/login"
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
          How It Works in 3 Steps
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <FileSearch className="h-4 w-4 text-sky-400" />
              1. File a 15-Second Report
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Start with just the item name, category, and campus zone. Photos and clues are
              optional and stay private.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <SearchCheck className="h-4 w-4 text-emerald-400" />
              2. Review Private Match Leads
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              TraceBack checks campus custody records immediately and alerts you if a likely
              item turns up.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-violet-400" />
              3. Verify &amp; Pick Up with PIN
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Answer a quick staff verification question, get your one-time 6-digit PIN, and
              collect your item at the desk.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <Lock className="mb-3 h-5 w-5 text-emerald-400" />
          <h2 className="font-semibold text-white">Restricted Inventory</h2>
          <p className="mt-1 text-sm text-slate-400">
            Found-item records and images remain accessible only to authorized staff—never
            exposed on a public feed.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <ShieldCheck className="mb-3 h-5 w-5 text-sky-400" />
          <h2 className="font-semibold text-white">Auditable Custody &amp; Handover</h2>
          <p className="mt-1 text-sm text-slate-400">
            Every intake, verification decision, shelf transfer, and PIN handover is logged
            from drop-off to return.
          </p>
        </div>
      </section>
    </div>
  );
}
