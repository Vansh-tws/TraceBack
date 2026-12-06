import { ArrowRight, CheckCircle2, RefreshCw, Send, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RestrictedImagePreview } from '../components/RestrictedImagePreview.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claimsApi, matchesApi } from '../services/api.js';
import { notifyNotificationsUpdated } from '../utils/labels.js';

export function MatchesPage() {
  const { hasRole } = useAuth();
  const isStaff = hasRole('DEPARTMENT_STAFF', 'SUPER_ADMIN');

  const [matches, setMatches] = useState([]);
  const [showDismissed, setShowDismissed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [notesById, setNotesById] = useState({});
  const [statementsById, setStatementsById] = useState({});

  async function handleSubmitClaim(matchId) {
    const statement = (statementsById[matchId] || '').trim();
    if (statement.length < 10) {
      setFeedback('Please enter at least 10 characters explaining why this item belongs to you.');
      return;
    }

    setFeedback('');
    try {
      const res = await claimsApi.submit({ matchId, claimantStatement: statement });
      setMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, status: 'CLAIM_SUBMITTED' } : m))
      );
      notifyNotificationsUpdated();
      setFeedback(
        `Claim ${res.claim.referenceCode} submitted under case ${res.claim.caseNumber}. Check Claims for verification questions.`
      );
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to submit claim');
    }
  }

  async function loadMatches() {
    setLoading(true);
    setFeedback('');
    try {
      const data = await matchesApi.list();
      setMatches(data.matches);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load matches');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMatches();
  }, []);

  async function handleReview(matchId, status) {
    setFeedback('');
    try {
      const data = await matchesApi.review(matchId, {
        status,
        reviewNotes: (notesById[matchId] || '').trim() || null,
      });
      setMatches((prev) => prev.map((m) => (m.id === matchId ? data.match : m)));
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to save match review decision');
    }
  }

  async function handleRecompute() {
    setRecomputing(true);
    setFeedback('');
    try {
      const res = await matchesApi.recompute();
      setFeedback(
        `Evaluated ${res.evaluatedLostItems} active lost reports (${res.activeMatchesCount} active leads).`
      );
      await loadMatches();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Recompute failed');
    } finally {
      setRecomputing(false);
    }
  }

  const visibleMatches = showDismissed
    ? matches
    : matches.filter((m) => m.status !== 'DISMISSED');
  const dismissedCount = matches.filter((m) => m.status === 'DISMISSED').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Potential Matches</h1>
          <p className="text-sm text-slate-400">
            {isStaff
              ? 'Review match leads between lost reports and found inventory, and authorize leads for verification.'
              : 'Privacy-safe leads for your reports. Submit a claim if a lead matches your missing item.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dismissedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowDismissed((v) => !v)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              {showDismissed ? 'Hide Dismissed' : `Show Dismissed (${dismissedCount})`}
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={handleRecompute}
              disabled={recomputing}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-slate-700 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${recomputing ? 'animate-spin' : ''}`} />
              {recomputing ? 'Evaluating...' : 'Re-run Matching'}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <span>
          <strong>Privacy Protection:</strong> Found-item photos and private clues stay hidden
          from claimants until Department Staff verify ownership.
        </span>
      </div>

      {feedback && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/40 bg-sky-950/30 px-3 py-2 text-sm text-sky-200">
          <span>{feedback}</span>
          {feedback.includes('Claim ') && (
            <Link
              to="/claims"
              className="inline-flex items-center gap-1 text-xs font-semibold text-white underline"
            >
              Open Claims
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading potential matches...</p>
      ) : visibleMatches.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          No active match leads yet.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleMatches.map((match) => (
            <div
              key={match.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-lg font-bold text-white">{match.score}%</span>
                  <StatusBadge status={match.confidenceBand} />
                  <StatusBadge status={match.status} />
                </div>
                <span className="text-xs text-slate-500">
                  Detected {new Date(match.createdAt).toLocaleString()}
                </span>
              </div>

              {match.reasons?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {match.reasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded bg-slate-800/90 px-2.5 py-1 text-xs text-slate-300"
                    >
                      {reason}
                    </span>
                  ))}
                </div>
              )}

              {isStaff && match.factorBreakdown && (
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                  {[
                    ['Text', match.factorBreakdown.textSimilarity],
                    ['Category', match.factorBreakdown.category],
                    ['Attributes', match.factorBreakdown.attributes],
                    ['Location', match.factorBreakdown.location],
                    ['Date', match.factorBreakdown.date],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-lg bg-slate-950/60 px-3 py-2">
                      <div className="text-slate-400">{label}</div>
                      <div className="font-semibold text-white">{val}%</div>
                    </div>
                  ))}
                </div>
              )}

              {match.viewScope === 'STAFF' && (
                <div className="grid gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                    <div className="text-xs font-semibold text-sky-400">
                      LOST REPORT • {match.lostItem.referenceCode}
                    </div>
                    <div className="font-semibold text-white">{match.lostItem.itemName}</div>
                    <p className="text-xs text-slate-400">
                      Reporter: {match.lostItem.reporter?.fullName} •{' '}
                      {match.lostItem.location?.name || 'No zone'} • Colour:{' '}
                      {match.lostItem.colour || 'N/A'}
                    </p>
                    {match.lostItem.distinctiveFeatures && (
                      <p className="text-xs text-slate-300">
                        Clues: {match.lostItem.distinctiveFeatures}
                      </p>
                    )}
                    {match.lostItem.images?.map((img) => (
                      <RestrictedImagePreview key={img.id} image={img} />
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                    <div className="text-xs font-semibold text-emerald-400">
                      FOUND INVENTORY • {match.foundItem.referenceCode}
                    </div>
                    <div className="font-semibold text-white">{match.foundItem.itemName}</div>
                    <p className="text-xs text-slate-400">
                      Zone: {match.foundItem.location?.name || 'No zone'} • Shelf:{' '}
                      {match.foundItem.storageLocation || 'Pending'} • Colour:{' '}
                      {match.foundItem.colour || 'N/A'}
                    </p>
                    {match.foundItem.description && (
                      <p className="text-xs text-slate-300">{match.foundItem.description}</p>
                    )}
                    {match.foundItem.images?.map((img) => (
                      <RestrictedImagePreview key={img.id} image={img} />
                    ))}
                  </div>
                </div>
              )}

              {match.viewScope === 'REPORTER_BLIND_LEAD' && (
                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg bg-slate-950/60 p-3">
                      <div className="font-semibold text-sky-400">Your Lost Report</div>
                      <div className="mt-1 text-white">
                        {match.lostItem.referenceCode} — {match.lostItem.itemName}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 p-3">
                      <div className="font-semibold text-emerald-400">
                        Matched Custody Record
                      </div>
                      <div className="mt-1 text-slate-300">
                        Ref: {match.foundLead.referenceCode} • Zone:{' '}
                        {match.foundLead.locationName || 'Restricted'}
                        {match.foundLead.dropoffDesk ? ` • Desk: ${match.foundLead.dropoffDesk}` : ''}
                      </div>
                    </div>
                  </div>

                  {match.status === 'CLAIM_SUBMITTED' || match.status === 'RESOLVED' ? (
                    <div className="flex items-center justify-between rounded-lg bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
                      <span>Claim submitted — check Claims for verification questions or pickup approval.</span>
                      <Link to="/claims" className="font-semibold text-emerald-300 underline">
                        Open Claims →
                      </Link>
                    </div>
                  ) : (
                    match.status !== 'DISMISSED' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={statementsById[match.id] || ''}
                          onChange={(e) =>
                            setStatementsById({ ...statementsById, [match.id]: e.target.value })
                          }
                          placeholder="Describe an identifying detail to claim this item..."
                          className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitClaim(match.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit Claim
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}

              {match.viewScope === 'FINDER_STATUS_ONLY' && (
                <div className="border-t border-slate-800 pt-3 text-xs text-slate-300">
                  Your found submission{' '}
                  <span className="font-mono text-emerald-400">
                    {match.foundItem.referenceCode}
                  </span>{' '}
                  has a potential lead ({match.lostLead.referenceCode}). Department staff manage
                  verification and handover.
                </div>
              )}

              {isStaff && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                  <input
                    type="text"
                    value={notesById[match.id] ?? match.reviewNotes ?? ''}
                    onChange={(e) =>
                      setNotesById({ ...notesById, [match.id]: e.target.value })
                    }
                    placeholder="Optional staff review note..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleReview(match.id, 'AUTHORIZED_LEAD')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Authorize Lead
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(match.id, 'DISMISSED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
