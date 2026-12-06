import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileSearch,
  KeyRound,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.jsx';
import { analyticsApi } from '../services/api.js';
import { formatCategory } from '../utils/labels.js';

const ROLE_LABELS = {
  STUDENT: 'Student',
  FACULTY: 'Faculty / Staff',
  SECURITY_GUARD: 'Security Guard',
  DEPARTMENT_STAFF: 'Department Staff',
  SUPER_ADMIN: 'Super Admin',
};

const PIE_COLORS = ['#10b981', '#38bdf8', '#f59e0b', '#8b5cf6', '#f43f5e'];

function StatCard({ label, value, accent = 'text-white', to }) {
  const content = (
    <div
      className={`rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition ${
        to ? 'hover:border-slate-600' : ''
      }`}
    >
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${accent}`}>{value ?? 0}</div>
    </div>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}

function ActionItem({ icon: Icon, tone, title, description, to, cta }) {
  const tones = {
    emerald: 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300',
    amber: 'border-amber-500/30 bg-amber-950/20 text-amber-300',
    sky: 'border-sky-500/30 bg-sky-950/20 text-sky-300',
    rose: 'border-rose-500/30 bg-rose-950/20 text-rose-300',
  };

  return (
    <Link
      to={to}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition hover:brightness-110 ${
        tones[tone] || tones.emerald
      }`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <div className="text-sm font-semibold text-white">{title}</div>
          <p className="text-xs text-slate-300">{description}</p>
        </div>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
        {cta}
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </Link>
  );
}

/**
 * Action-first role-aware workspace dashboard with live RBAC-scoped analytics.
 */
export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    analyticsApi
      .getDashboard()
      .then((res) => setAnalytics(res.analytics))
      .catch(() => {});
  }, []);

  const chartCategories = (analytics?.categoryBreakdown || []).map((row) => ({
    ...row,
    label: formatCategory(row.category),
  }));

  const actionItems = [];
  if (analytics?.scope === 'REPORTER') {
    if (analytics.summary.potentialMatches > 0) {
      actionItems.push({
        key: 'matches',
        icon: Sparkles,
        tone: 'emerald',
        title: `${analytics.summary.potentialMatches} potential match lead${
          analytics.summary.potentialMatches > 1 ? 's' : ''
        } waiting`,
        description: 'Review your match leads and submit an ownership claim if one looks like yours.',
        to: '/matches',
        cta: 'Review Matches',
      });
    }
    if (analytics.summary.pendingClaims > 0) {
      actionItems.push({
        key: 'claims',
        icon: ClipboardCheck,
        tone: 'amber',
        title: `${analytics.summary.pendingClaims} active ownership claim${
          analytics.summary.pendingClaims > 1 ? 's' : ''
        }`,
        description: 'Check for staff verification questions or pickup approval.',
        to: '/claims',
        cta: 'Open Claims',
      });
    }
    if (analytics.summary.totalLostReports === 0) {
      actionItems.push({
        key: 'first-lost',
        icon: FileSearch,
        tone: 'sky',
        title: 'Lost something on campus?',
        description: 'File a quick 15-second report—TraceBack immediately scans found inventory.',
        to: '/report-lost',
        cta: 'Report Lost Item',
      });
    }
  }

  if (analytics?.scope === 'SECURITY_GUARD' && analytics.summary.awaitingDeptAcknowledgement > 0) {
    actionItems.push({
      key: 'guard-pending',
      icon: Clock,
      tone: 'amber',
      title: `${analytics.summary.awaitingDeptAcknowledgement} item${
        analytics.summary.awaitingDeptAcknowledgement > 1 ? 's' : ''
      } awaiting Lost & Found desk receipt`,
      description: 'Items logged at checkpoints are pending department storage acknowledgement.',
      to: '/report-found',
      cta: 'View Submissions',
    });
  }

  if (analytics?.scope === 'DEPARTMENT_STAFF' || analytics?.scope === 'SUPER_ADMIN') {
    if (analytics.summary.pendingDeptReceipt > 0) {
      actionItems.push({
        key: 'dept-receipt',
        icon: PackageCheck,
        tone: 'amber',
        title: `${analytics.summary.pendingDeptReceipt} drop-off${
          analytics.summary.pendingDeptReceipt > 1 ? 's' : ''
        } awaiting shelf assignment`,
        description: 'Acknowledge physical receipt and assign a storage shelf/bin.',
        to: '/inventory?status=PENDING_DEPT_RECEIPT',
        cta: 'Process Intake',
      });
    }
    if (analytics.summary.multiClaimHolds > 0) {
      actionItems.push({
        key: 'multi-claim',
        icon: AlertTriangle,
        tone: 'rose',
        title: `${analytics.summary.multiClaimHolds} multi-claim hold${
          analytics.summary.multiClaimHolds > 1 ? 's' : ''
        } require resolution`,
        description: 'Multiple claimants requested the same item—verify ownership before handover.',
        to: '/cases?status=MULTI_CLAIM_HOLD',
        cta: 'Resolve Holds',
      });
    }
    if (analytics.summary.pendingClaims > 0) {
      actionItems.push({
        key: 'staff-claims',
        icon: ClipboardCheck,
        tone: 'sky',
        title: `${analytics.summary.pendingClaims} claim${
          analytics.summary.pendingClaims > 1 ? 's' : ''
        } awaiting verification`,
        description: 'Ask private verification questions or approve pickup.',
        to: '/claims',
        cta: 'Review Claims',
      });
    }
    if (analytics.summary.readyForHandover > 0) {
      actionItems.push({
        key: 'handovers',
        icon: KeyRound,
        tone: 'emerald',
        title: `${analytics.summary.readyForHandover} item${
          analytics.summary.readyForHandover > 1 ? 's' : ''
        } ready for PIN handover`,
        description: 'Verify claimant ID and 6-digit handover PIN at pickup.',
        to: '/cases?status=APPROVED_FOR_HANDOVER',
        cta: 'Complete Handover',
      });
    }
    if (analytics.summary.pendingMatches > 0) {
      actionItems.push({
        key: 'pending-matches',
        icon: Sparkles,
        tone: 'sky',
        title: `${analytics.summary.pendingMatches} match lead${
          analytics.summary.pendingMatches > 1 ? 's' : ''
        } to review`,
        description: 'Authorize strong matches or dismiss false positives.',
        to: '/matches',
        cta: 'Review Leads',
      });
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
              Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">Welcome, {user.fullName}</h1>
            <p className="mt-1 text-sm text-slate-400">
              {user.email}
              {user.department ? ` • ${user.department}` : ''}
              {user.campusId ? ` • ID: ${user.campusId}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user.roles.map((role) => (
              <span
                key={role}
                className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30"
              >
                {ROLE_LABELS[role] || role}
              </span>
            ))}
            {hasPermission('lost:create') && (
              <Link
                to="/report-lost"
                className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                + Report Lost
              </Link>
            )}
            {hasPermission('found:create') && (
              <Link
                to="/report-found"
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                + Register Found
              </Link>
            )}
          </div>
        </div>
      </section>

      {actionItems.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Needs Your Attention
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {actionItems.map((item) => (
              <ActionItem key={item.key} {...item} />
            ))}
          </div>
        </section>
      )}

      {analytics?.scope === 'REPORTER' && (
        <section className="grid gap-3 sm:grid-cols-5">
          <StatCard label="Total Lost Reports" value={analytics.summary.totalLostReports} to="/report-lost" />
          <StatCard
            label="Active Searches"
            value={analytics.summary.activeReports}
            accent="text-sky-400"
            to="/report-lost"
          />
          <StatCard
            label="Potential Matches"
            value={analytics.summary.potentialMatches}
            accent="text-emerald-400"
            to="/matches"
          />
          <StatCard
            label="Pending Claims"
            value={analytics.summary.pendingClaims}
            accent="text-amber-400"
            to="/claims"
          />
          <StatCard
            label="Resolved"
            value={analytics.summary.resolvedReports}
            accent="text-violet-400"
            to="/report-lost"
          />
        </section>
      )}

      {analytics?.scope === 'SECURITY_GUARD' && (
        <section className="grid gap-3 sm:grid-cols-4">
          <StatCard
            label="Found Items Registered"
            value={analytics.summary.totalFoundRegistered}
            to="/report-found"
          />
          <StatCard
            label="Awaiting Desk Receipt"
            value={analytics.summary.awaitingDeptAcknowledgement}
            accent="text-amber-400"
            to="/report-found"
          />
          <StatCard
            label="In Department Custody"
            value={analytics.summary.inCustodyCount}
            accent="text-sky-400"
          />
          <StatCard
            label="Returned to Owners"
            value={analytics.summary.returnedCount}
            accent="text-emerald-400"
          />
        </section>
      )}

      {(analytics?.scope === 'DEPARTMENT_STAFF' || analytics?.scope === 'SUPER_ADMIN') && (
        <section className="space-y-4">
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Total Found" value={analytics.summary.totalFound} to="/inventory" />
            <StatCard
              label="Awaiting Receipt"
              value={analytics.summary.pendingDeptReceipt}
              accent="text-amber-400"
              to="/inventory?status=PENDING_DEPT_RECEIPT"
            />
            <StatCard
              label="Pending Matches"
              value={analytics.summary.pendingMatches}
              accent="text-sky-400"
              to="/matches"
            />
            <StatCard
              label="Multi-Claim Holds"
              value={analytics.summary.multiClaimHolds}
              accent="text-rose-400"
              to="/cases?status=MULTI_CLAIM_HOLD"
            />
            <StatCard
              label="Ready for Handover"
              value={analytics.summary.readyForHandover}
              accent="text-emerald-400"
              to="/cases?status=APPROVED_FOR_HANDOVER"
            />
            <StatCard
              label="Recovery Rate"
              value={`${analytics.summary.recoveryRatePercent}%`}
              accent="text-violet-400"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-2">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                Lost vs. Found Volume by Category
              </div>
              {chartCategories.length > 0 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartCategories}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={52}
                      />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          color: '#f8fafc',
                        }}
                      />
                      <Bar dataKey="lost" name="Lost" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="found" name="Found" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-12 text-center text-xs text-slate-500">
                  No category activity recorded yet.
                </p>
              )}
            </div>

            {analytics.adminOverview ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-1 text-sm font-semibold text-white">
                  Institutional Role Distribution
                </h2>
                <p className="mb-3 text-xs text-slate-400">
                  {analytics.adminOverview.activeUsers}/{analytics.adminOverview.totalUsers} active
                  users • {analytics.adminOverview.recentAuditCount} audit events (7d)
                </p>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.adminOverview.roleDistribution}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        outerRadius={72}
                        label
                      >
                        {analytics.adminOverview.roleDistribution.map((entry, idx) => (
                          <Cell
                            key={entry.role}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          color: '#f8fafc',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-white">Operational Summary</h2>
                <div className="space-y-2 text-xs text-slate-300">
                  <Link
                    to="/inventory"
                    className="flex justify-between rounded bg-slate-950/60 px-3 py-2 hover:bg-slate-950"
                  >
                    <span>Unmatched Found Items</span>
                    <span className="font-semibold text-white">
                      {analytics.summary.unmatchedFound}
                    </span>
                  </Link>
                  <Link
                    to="/claims"
                    className="flex justify-between rounded bg-slate-950/60 px-3 py-2 hover:bg-slate-950"
                  >
                    <span>Pending Claims</span>
                    <span className="font-semibold text-amber-300">
                      {analytics.summary.pendingClaims}
                    </span>
                  </Link>
                  <Link
                    to="/inventory?expiringSoon=true"
                    className="flex justify-between rounded bg-slate-950/60 px-3 py-2 hover:bg-slate-950"
                  >
                    <span>Expiring Retention (≤7d)</span>
                    <span className="font-semibold text-rose-300">
                      {analytics.summary.expiringRetentionCount}
                    </span>
                  </Link>
                  <div className="flex justify-between rounded bg-slate-950/60 px-3 py-2">
                    <span>Avg. Recovery Time</span>
                    <span className="font-semibold text-emerald-300">
                      {analytics.summary.avgRecoveryHours !== null
                        ? `${analytics.summary.avgRecoveryHours}h`
                        : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {analytics?.scope === 'REPORTER' && actionItems.length === 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <div>
              <div className="text-sm font-semibold text-white">You are all caught up</div>
              <p className="text-xs text-slate-400">
                No pending matches or verification questions right now. You will receive a
                notification as soon as a match is detected.
              </p>
            </div>
          </div>
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            <ClipboardList className="h-4 w-4 text-sky-400" />
            View My Reports
          </Link>
        </section>
      )}
    </div>
  );
}
