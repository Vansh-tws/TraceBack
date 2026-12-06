import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  MessageSquare,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StaffClaimCaseTabs } from '../components/StaffClaimCaseTabs.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claimsApi } from '../services/api.js';
import { notifyNotificationsUpdated } from '../utils/labels.js';

export function ClaimsPage() {
  const { hasRole } = useAuth();
  const isStaff = hasRole('DEPARTMENT_STAFF', 'SUPER_ADMIN');
  const [searchParams, setSearchParams] = useSearchParams();
  const caseFilter = searchParams.get('case') || '';

  const [claims, setClaims] = useState([]);
  const [multiOnly, setMultiOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [approvedCaseNumber, setApprovedCaseNumber] = useState('');

  const [questionInputs, setQuestionInputs] = useState({});
  const [hintInputs, setHintInputs] = useState({});
  const [answerInputs, setAnswerInputs] = useState({});
  const [rejectReasonInputs, setRejectReasonInputs] = useState({});

  async function loadClaims(filterMulti = multiOnly) {
    setLoading(true);
    setFeedback('');
    try {
      const data = await claimsApi.list(filterMulti ? { multiClaimOnly: 'true' } : {});
      setClaims(data.claims);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load claims');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClaims();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAskQuestion(claimId) {
    const question = (questionInputs[claimId] || '').trim();
    if (question.length < 5) {
      setFeedback('Enter a verification question (min 5 characters).');
      return;
    }

    try {
      const res = await claimsApi.askQuestion(claimId, {
        question,
        expectedHint: (hintInputs[claimId] || '').trim() || null,
      });
      setClaims((prev) => prev.map((c) => (c.id === claimId ? res.claim : c)));
      setQuestionInputs({ ...questionInputs, [claimId]: '' });
      setHintInputs({ ...hintInputs, [claimId]: '' });
      notifyNotificationsUpdated();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to send verification question');
    }
  }

  async function handleAnswerQuestion(claimId, questionId) {
    const answer = (answerInputs[questionId] || '').trim();
    if (!answer) return;

    try {
      const res = await claimsApi.submitResponse(claimId, { questionId, answer });
      setClaims((prev) => prev.map((c) => (c.id === claimId ? res.claim : c)));
      setAnswerInputs({ ...answerInputs, [questionId]: '' });
      notifyNotificationsUpdated();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to submit answer');
    }
  }

  async function handleDecision(claimId, status) {
    setFeedback('');
    setApprovedCaseNumber('');
    const rejectionReason = (rejectReasonInputs[claimId] || '').trim();
    if (status === 'REJECTED' && rejectionReason.length < 3) {
      setFeedback('Enter a documented rejection reason before rejecting a claim.');
      return;
    }

    try {
      const res = await claimsApi.decide(claimId, {
        status,
        ...(status === 'REJECTED' ? { rejectionReason } : {}),
      });
      setClaims((prev) => prev.map((c) => (c.id === claimId ? res.claim : c)));
      notifyNotificationsUpdated();
      if (res.handoverPin) {
        setApprovedCaseNumber(res.claim?.recoveryCase?.caseNumber || '');
        setFeedback(
          `Claim approved! One-time Handover PIN (${res.handoverPin}) was issued to the claimant.`
        );
      }
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to save claim decision');
    }
  }

  const visibleClaims = caseFilter
    ? claims.filter(
        (c) => (c.recoveryCase?.caseNumber || c.caseNumber) === caseFilter
      )
    : claims;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <StaffClaimCaseTabs />
          <div>
            <h1 className="text-xl font-bold text-white">Ownership Claims &amp; Verification</h1>
            <p className="text-sm text-slate-400">
              {isStaff
                ? 'Verify claimant answers, resolve multi-claim holds, and approve pickup PINs.'
                : 'Track your ownership claims, answer verification questions, and view pickup status.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {caseFilter && (
            <button
              type="button"
              onClick={() => setSearchParams({}, { replace: true })}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Showing {caseFilter} • Show All
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={() => {
                const next = !multiOnly;
                setMultiOnly(next);
                loadClaims(next);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                multiOnly
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              Multi-Claim Holds Only
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/40 bg-sky-950/30 px-3 py-2 text-sm text-sky-200">
          <span>{feedback}</span>
          {approvedCaseNumber && isStaff && (
            <Link
              to={`/cases?case=${encodeURIComponent(approvedCaseNumber)}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-white underline"
            >
              Complete Handover in Cases
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading claims...</p>
      ) : visibleClaims.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
          {caseFilter ? (
            <span>No claims found for case {caseFilter}.</span>
          ) : (
            <span>
              No claims yet. When a match is found, submit a claim from{' '}
              <Link to="/matches" className="text-emerald-400 underline">
                Matches
              </Link>
              .
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleClaims.map((claim) => {
            const caseNumber = claim.recoveryCase?.caseNumber || claim.caseNumber;

            return (
              <div
                key={claim.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-emerald-400">
                        {claim.referenceCode}
                      </span>
                      <StatusBadge status={claim.status} />
                      {claim.isMultiClaimFlagged && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          Competing Claim Flagged
                        </span>
                      )}
                      {isStaff && claim.claimantRiskSignal?.hasMultipleRejectedClaims && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                          <ShieldAlert className="h-3 w-3" />
                          {claim.claimantRiskSignal.priorRejectedClaimsCount} Prior Rejections
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm text-white">
                      {isStaff
                        ? `${claim.claimant?.fullName} (${claim.claimant?.email}) claiming ${claim.foundItem?.referenceCode} — ${claim.foundItem?.itemName}`
                        : `Lost report ${claim.lostItem?.referenceCode || ''} • Case ${caseNumber || 'Pending'}`}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      Statement: “{claim.claimantStatement}”
                    </p>
                    {claim.rejectionReason && (
                      <p className="mt-1 text-xs text-rose-300">
                        Reason: {claim.rejectionReason}
                      </p>
                    )}
                  </div>

                  {isStaff && caseNumber && (
                    <Link
                      to={`/cases?case=${encodeURIComponent(caseNumber)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      {claim.status === 'APPROVED' ? 'Complete Handover' : 'Open Case'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {!isStaff && claim.status === 'APPROVED' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5 text-xs text-emerald-100">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <div>
                        <div className="font-semibold text-emerald-200">
                          Ready for Pickup — Bring your Campus ID &amp; 6-digit Handover PIN
                        </div>
                        <p className="mt-0.5 text-emerald-200/80">
                          Pickup desk: {claim.foundLead?.dropoffDesk || 'Central Lost & Found Office'}.
                          Your one-time PIN was sent to your Notifications inbox.
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/notifications"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      View PIN in Notifications
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}

                {claim.verificationQuestions?.length > 0 && (
                  <div className="space-y-2 border-t border-slate-800 pt-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                      <HelpCircle className="h-4 w-4" />
                      Private Verification Questions
                    </div>
                    {claim.verificationQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2 text-xs"
                      >
                        <div className="font-medium text-white">{q.question}</div>
                        {isStaff && q.expectedHint && (
                          <div className="text-amber-300">
                            Staff Expected Clue: {q.expectedHint}
                          </div>
                        )}

                        {q.responses?.map((resp) => (
                          <div
                            key={resp.id}
                            className="flex items-start gap-2 rounded bg-slate-900 px-2.5 py-1.5 text-slate-200"
                          >
                            <MessageSquare className="mt-0.5 h-3.5 w-3.5 text-emerald-400" />
                            <span>{resp.answer}</span>
                          </div>
                        ))}

                        {!isStaff &&
                          !['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(claim.status) && (
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={answerInputs[q.id] || ''}
                                onChange={(e) =>
                                  setAnswerInputs({ ...answerInputs, [q.id]: e.target.value })
                                }
                                placeholder="Enter your private answer..."
                                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleAnswerQuestion(claim.id, q.id)}
                                className="rounded bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                              >
                                Send Answer
                              </button>
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}

                {isStaff && !['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(claim.status) && (
                  <div className="space-y-3 border-t border-slate-800 pt-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={questionInputs[claim.id] || ''}
                        onChange={(e) =>
                          setQuestionInputs({ ...questionInputs, [claim.id]: e.target.value })
                        }
                        placeholder="Ask private verification question..."
                        className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={hintInputs[claim.id] || ''}
                          onChange={(e) =>
                            setHintInputs({ ...hintInputs, [claim.id]: e.target.value })
                          }
                          placeholder="Staff hint (optional)"
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAskQuestion(claim.id)}
                          className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                        >
                          Ask
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rejectReasonInputs[claim.id] || ''}
                        onChange={(e) =>
                          setRejectReasonInputs({
                            ...rejectReasonInputs,
                            [claim.id]: e.target.value,
                          })
                        }
                        placeholder="Rejection reason (required if rejecting)..."
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve &amp; Issue PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(claim.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject Claim
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
