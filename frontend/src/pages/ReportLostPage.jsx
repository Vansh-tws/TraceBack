import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RestrictedImagePreview } from '../components/RestrictedImagePreview.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { locationsApi, lostItemsApi } from '../services/api.js';
import { formatCategory, notifyNotificationsUpdated } from '../utils/labels.js';

export function ReportLostPage() {
  const [meta, setMeta] = useState({ locations: [], categories: [] });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  const [form, setForm] = useState({
    itemName: '',
    category: 'OTHER',
    locationId: '',
    locationDetail: '',
    approximateLostAt: '',
    colour: '',
    description: '',
    distinctiveFeatures: '',
    maskedIdentifier: '',
    additionalNotes: '',
  });
  const [files, setFiles] = useState([]);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [error, setError] = useState('');
  const [submitResult, setSubmitResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadInitial() {
    setLoading(true);
    try {
      const [locData, lostData] = await Promise.all([
        locationsApi.listMetadata(),
        lostItemsApi.listMine(),
      ]);
      setMeta({ locations: locData.locations, categories: locData.categories });
      setItems(lostData.items);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load lost item reports');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  async function submitReport(confirmDuplicate = false) {
    setError('');
    setSubmitResult(null);
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('itemName', form.itemName.trim());
      fd.append('category', form.category);
      if (form.locationId) fd.append('locationId', form.locationId);
      if (form.locationDetail.trim()) fd.append('locationDetail', form.locationDetail.trim());
      if (form.approximateLostAt) fd.append('approximateLostAt', form.approximateLostAt);
      if (form.colour.trim()) fd.append('colour', form.colour.trim());
      if (form.description.trim()) fd.append('description', form.description.trim());
      if (form.distinctiveFeatures.trim()) {
        fd.append('distinctiveFeatures', form.distinctiveFeatures.trim());
      }
      if (form.maskedIdentifier.trim()) {
        fd.append('maskedIdentifier', form.maskedIdentifier.trim());
      }
      if (form.additionalNotes.trim()) fd.append('additionalNotes', form.additionalNotes.trim());
      if (confirmDuplicate) fd.append('confirmDuplicate', 'true');

      for (const file of files) {
        fd.append('images', file);
      }

      const data = await lostItemsApi.create(fd);
      setItems((prev) => [data.item, ...prev]);
      setDuplicateWarning(null);
      setSubmitResult({
        referenceCode: data.item.referenceCode,
        matchesFound: data.item.potentialMatchesFound || 0,
      });
      if ((data.item.potentialMatchesFound || 0) > 0) {
        notifyNotificationsUpdated();
      }
      setForm({
        itemName: '',
        category: 'OTHER',
        locationId: '',
        locationDetail: '',
        approximateLostAt: '',
        colour: '',
        description: '',
        distinctiveFeatures: '',
        maskedIdentifier: '',
        additionalNotes: '',
      });
      setFiles([]);
      setShowMoreDetails(false);
    } catch (err) {
      const resp = err.response?.data;
      if (err.response?.status === 409 && resp?.details?.code === 'DUPLICATE_REPORT_WARNING') {
        setDuplicateWarning(resp.details.possibleDuplicates);
      } else {
        setError(resp?.message || 'Unable to submit lost item report');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitReport(false);
  }

  async function handleCloseReport(itemId) {
    try {
      const data = await lostItemsApi.update(itemId, {
        status: 'CLOSED',
        closedReason: 'Closed by reporter',
      });
      setItems((prev) => prev.map((it) => (it.id === itemId ? data.item : it)));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to close report');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
        <div className="mb-3 flex items-center gap-2.5">
          <FilePlus2 className="h-5 w-5 text-sky-400" />
          <h1 className="text-lg font-bold text-white">Report Lost Item</h1>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          Start with just the item name—we automatically scan found inventory as soon as you
          submit. Extra details and photos remain private.
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {submitResult && (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-100 space-y-2">
            <div className="flex items-center gap-2 font-medium text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Report {submitResult.referenceCode} submitted.
            </div>
            {submitResult.matchesFound > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-500/15 px-2.5 py-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {submitResult.matchesFound} potential match
                  {submitResult.matchesFound > 1 ? 'es' : ''} found!
                </span>
                <Link
                  to="/matches"
                  className="inline-flex items-center gap-1 font-semibold text-white underline hover:text-emerald-200"
                >
                  Review Matches
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <p className="text-emerald-200/80">
                No matches in custody yet—we will notify you automatically if a match arrives.
              </p>
            )}
          </div>
        )}

        {duplicateWarning && (
          <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-100">
            <div className="flex items-center gap-1.5 font-semibold text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Similar Recent Lost Report Found
            </div>
            <ul className="mt-1.5 list-disc pl-4 text-amber-200/90">
              {duplicateWarning.map((d) => (
                <li key={d.id}>
                  {d.referenceCode} — {d.itemName}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => submitReport(true)}
              className="mt-2.5 rounded bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400"
            >
              Submit Anyway
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              What did you lose? *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={form.itemName}
              onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              placeholder="e.g., Black Dell Laptop Charger / Student ID Card"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {meta.categories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Colour (Optional)
              </label>
              <input
                type="text"
                value={form.colour}
                onChange={(e) => setForm({ ...form, colour: e.target.value })}
                placeholder="e.g., Matte Black"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Last Known Campus Zone (Optional)
            </label>
            <select
              value={form.locationId}
              onChange={(e) => setForm({ ...form, locationId: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">Not sure / Select zone</option>
              {meta.locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
            <button
              type="button"
              onClick={() => setShowMoreDetails((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-slate-300 hover:text-white"
            >
              <span>Add more details (spot, date, verification clues, photo)</span>
              {showMoreDetails ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {showMoreDetails && (
              <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Exact Spot / Room
                    </label>
                    <input
                      type="text"
                      value={form.locationDetail}
                      onChange={(e) => setForm({ ...form, locationDetail: e.target.value })}
                      placeholder="e.g., 2nd floor reading desk 14"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Approx. Date Lost
                    </label>
                    <input
                      type="datetime-local"
                      value={form.approximateLostAt}
                      onChange={(e) => setForm({ ...form, approximateLostAt: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Private Verification Clues
                  </label>
                  <input
                    type="text"
                    value={form.distinctiveFeatures}
                    onChange={(e) =>
                      setForm({ ...form, distinctiveFeatures: e.target.value })
                    }
                    placeholder="e.g., Small sticker near hinge, initials inside"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Masked ID / Serial (Last 4 chars only)
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={form.maskedIdentifier}
                    onChange={(e) => setForm({ ...form, maskedIdentifier: e.target.value })}
                    placeholder="e.g., **4821"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Brand, contents, or context..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Optional Photo (JPEG, PNG, WebP • max 5 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
                    className="w-full text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            {submitting ? 'Searching & Submitting...' : 'Submit Lost Report'}
          </button>
        </form>
      </section>

      <section className="space-y-4 lg:col-span-3">
        <h2 className="text-lg font-bold text-white">My Lost Item Reports</h2>

        {loading ? (
          <p className="text-sm text-slate-400">Loading your reports...</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
            You have not submitted any lost-item reports yet.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-sky-400">{item.referenceCode}</span>
                    <h3 className="font-semibold text-white">{item.itemName}</h3>
                    <p className="text-xs text-slate-400">
                      {formatCategory(item.category)}
                      {item.location ? ` • ${item.location.name}` : ''}
                      {item.colour ? ` • ${item.colour}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.status} />
                    {item.status === 'POTENTIAL_MATCH' && (
                      <Link
                        to="/matches"
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                      >
                        View Matches
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                    {item.status === 'CLAIM_IN_PROGRESS' && (
                      <Link
                        to="/claims"
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/25"
                      >
                        Track Claim
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                    {item.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => handleCloseReport(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Close
                      </button>
                    )}
                  </div>
                </div>

                {item.description && (
                  <p className="text-xs text-slate-300">{item.description}</p>
                )}

                {item.images?.map((img) => (
                  <RestrictedImagePreview key={img.id} image={img} />
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
