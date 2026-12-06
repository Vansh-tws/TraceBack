import { ArrowRight, ArrowRightLeft, Briefcase, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RestrictedImagePreview } from '../components/RestrictedImagePreview.jsx';
import { StaffClaimCaseTabs } from '../components/StaffClaimCaseTabs.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { casesApi, custodyApi, handoversApi } from '../services/api.js';
import { COMMON_SHELVES, notifyNotificationsUpdated } from '../utils/labels.js';

const CASE_STATUS_OPTIONS = [
  { value: '', label: 'All Case Statuses' },
  { value: 'UNDER_VERIFICATION', label: 'Under Verification' },
  { value: 'MULTI_CLAIM_HOLD', label: 'Multi-Claim Hold' },
  { value: 'APPROVED_FOR_HANDOVER', label: 'Ready for Handover' },
  { value: 'CLOSED_RETURNED', label: 'Closed & Returned' },
];

export function CasesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [cases, setCases] = useState([]);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const caseFilter = searchParams.get('case') || '';
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const [transferInputs, setTransferInputs] = useState({});
  const [handoverForms, setHandoverForms] = useState({});

  async function loadCases(status = statusFilter) {
    setLoading(true);
    setFeedback('');
    try {
      const data = await casesApi.list(status ? { status } : {});
      setCases(data.cases);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to load recovery cases');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCases(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCustodyTransfer(foundItemId) {
    const storageLocation = (transferInputs[foundItemId] || '').trim();
    if (storageLocation.length < 2) {
      setFeedback('Enter or choose a destination shelf/location for custody transfer.');
      return;
    }

    try {
      await custodyApi.transfer(foundItemId, {
        storageLocation,
        notes: 'Custody shelf relocation',
      });
      setTransferInputs({ ...transferInputs, [foundItemId]: '' });
      await loadCases();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to record custody transfer');
    }
  }

  async function handleCompleteHandover(caseId) {
    const form = handoverForms[caseId] || {};
    try {
      const res = await handoversApi.complete(caseId, {
        handoverPin: (form.handoverPin || '').trim(),
        idDocumentVerified: Boolean(form.idDocumentVerified),
        idDocumentType: (form.idDocumentType || 'University Student ID').trim(),
        idLast4: (form.idLast4 || '').trim() || null,
        handoverNotes: (form.handoverNotes || '').trim() || null,
      });
      setCases((prev) => prev.map((c) => (c.id === caseId ? res.case : c)));
      notifyNotificationsUpdated();
      setFeedback(`Case ${res.case.caseNumber} closed — item handover recorded.`);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Handover completion failed');
    }
  }

  const visibleCases = caseFilter
    ? cases.filter((c) => c.caseNumber === caseFilter)
    : cases;

  return (
    <div className="space-y-5">
      <datalist id="case-shelf-presets">
        {COMMON_SHELVES.map((shelf) => (
          <option key={shelf} value={shelf} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <StaffClaimCaseTabs />
          <div className="flex items-center gap-2.5">
            <Briefcase className="h-5 w-5 text-violet-400" />
            <div>
              <h1 className="text-xl font-bold text-white">Recovery Cases &amp; Handovers</h1>
              <p className="text-sm text-slate-400">
                Track custody timelines, resolve holds, and complete PIN-verified pickups.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {caseFilter && (
            <button
              type="button"
              onClick={() => {
                const nextParams = statusFilter ? { status: statusFilter } : {};
                setSearchParams(nextParams, { replace: true });
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Showing {caseFilter} • Show All
            </button>
          )}
          <select
            value={statusFilter}
            onChange={(e) => {
              const nextStatus = e.target.value;
              setStatusFilter(nextStatus);
              const nextParams = {};
              if (nextStatus) nextParams.status = nextStatus;
              if (caseFilter) nextParams.case = caseFilter;
              setSearchParams(nextParams, { replace: true });
              loadCases(nextStatus);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
          >
            {CASE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 px-3 py-2 text-sm text-sky-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading cases...</p>
      ) : visibleCases.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
          No recovery cases match the selected filter.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleCases.map((c) => {
            const hForm = handoverForms[c.id] || {
              handoverPin: '',
              idDocumentType: 'University Student ID',
              idLast4: '',
              idDocumentVerified: false,
            };

            return (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-violet-400">{c.caseNumber}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <h2 className="mt-1 font-semibold text-white">
                      {c.foundItem?.referenceCode} — {c.foundItem?.itemName}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Shelf: {c.foundItem?.storageLocation || 'Unassigned'} • Claims:{' '}
                      {c.claims?.length || 0}
                    </p>
                  </div>

                  {c.claims?.length > 0 && c.status !== 'CLOSED_RETURNED' && (
                    <Link
                      to={`/claims?case=${encodeURIComponent(c.caseNumber)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      Manage Claims ({c.claims.length})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {c.claims?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {c.claims.map((cl) => (
                      <div
                        key={cl.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-300"
                      >
                        <span className="font-mono text-emerald-400">{cl.referenceCode}</span>
                        <span>{cl.claimant?.fullName}</span>
                        <StatusBadge status={cl.status} />
                      </div>
                    ))}
                  </div>
                )}

                {c.foundItem?.images?.map((img) => (
                  <RestrictedImagePreview key={img.id} image={img} />
                ))}

                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <div className="text-xs font-semibold text-slate-300">Custody Timeline</div>
                  <div className="space-y-1.5">
                    {c.custodyRecords?.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-950/60 px-3 py-1.5 text-xs"
                      >
                        <StatusBadge status={rec.action} />
                        <span className="text-slate-300">
                          {rec.storageLocation || rec.notes || 'Recorded'}
                        </span>
                        <span className="text-slate-500">
                          {rec.recordedBy?.fullName} • {new Date(rec.recordedAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>

                  {c.status !== 'CLOSED_RETURNED' && c.foundItem && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        list="case-shelf-presets"
                        value={transferInputs[c.foundItem.id] || ''}
                        onChange={(e) =>
                          setTransferInputs({
                            ...transferInputs,
                            [c.foundItem.id]: e.target.value,
                          })
                        }
                        placeholder="Relocate shelf/vault (e.g., Safe Vault A-01)"
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleCustodyTransfer(c.foundItem.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Transfer Custody
                      </button>
                    </div>
                  )}
                </div>

                {c.status === 'APPROVED_FOR_HANDOVER' && c.handover && !c.handover.completedAt && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                      <KeyRound className="h-4 w-4" />
                      Complete Verified Handover
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        maxLength={6}
                        value={hForm.handoverPin}
                        onChange={(e) =>
                          setHandoverForms({
                            ...handoverForms,
                            [c.id]: { ...hForm, handoverPin: e.target.value },
                          })
                        }
                        placeholder="6-digit Owner PIN"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={hForm.idDocumentType}
                        onChange={(e) =>
                          setHandoverForms({
                            ...handoverForms,
                            [c.id]: { ...hForm, idDocumentType: e.target.value },
                          })
                        }
                        placeholder="ID Document Type"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={10}
                        value={hForm.idLast4}
                        onChange={(e) =>
                          setHandoverForms({
                            ...handoverForms,
                            [c.id]: { ...hForm, idLast4: e.target.value },
                          })
                        }
                        placeholder="ID Last 4 (e.g. **4821)"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-200">
                        <input
                          type="checkbox"
                          checked={Boolean(hForm.idDocumentVerified)}
                          onChange={(e) =>
                            setHandoverForms({
                              ...handoverForms,
                              [c.id]: { ...hForm, idDocumentVerified: e.target.checked },
                            })
                          }
                          className="rounded border-slate-600 bg-slate-900"
                        />
                        Physical campus/government ID inspected and verified
                      </label>

                      <button
                        type="button"
                        onClick={() => handleCompleteHandover(c.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Complete Handover
                      </button>
                    </div>
                  </div>
                )}

                {c.status === 'CLOSED_RETURNED' && (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>{c.resolutionSummary}</span>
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
