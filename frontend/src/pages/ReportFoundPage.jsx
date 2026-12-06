import { AlertTriangle, ArrowRight, CheckCircle2, PackagePlus, QrCode, Sparkles, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RestrictedImagePreview } from '../components/RestrictedImagePreview.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { foundItemsApi, locationsApi } from '../services/api.js';
import {
  formatCategory,
  formatLocalDateTimeInput,
  notifyNotificationsUpdated,
} from '../utils/labels.js';

export function ReportFoundPage() {
  const { hasPermission } = useAuth();
  const canReadAllMatches = hasPermission('matches:read:all');

  const [meta, setMeta] = useState({ locations: [], categories: [], dropoffDesks: [] });
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickMode, setQuickMode] = useState(false);

  const [form, setForm] = useState({
    itemName: '',
    category: 'OTHER',
    locationId: '',
    discoveryLocationDetail: '',
    discoveredAt: formatLocalDateTimeInput(),
    colour: '',
    description: '',
    visibleCharacteristics: '',
    maskedIdentifier: '',
    dropoffDesk: '',
  });
  const [files, setFiles] = useState([]);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [activeTag, setActiveTag] = useState(null);
  const [error, setError] = useState('');
  const [submitResult, setSubmitResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [locData, myFound] = await Promise.all([
          locationsApi.listMetadata(),
          foundItemsApi.listMine(),
        ]);
        setMeta({
          locations: locData.locations,
          categories: locData.categories,
          dropoffDesks: locData.dropoffDesks || [],
        });
        setSubmissions(myFound.items);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load found item submissions');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function submitFound(confirmDuplicate = false) {
    setError('');
    setSubmitResult(null);
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('itemName', form.itemName.trim());
      fd.append('category', form.category);
      fd.append('intakeMode', quickMode ? 'QUICK_SECURITY' : 'STANDARD');
      fd.append(
        'discoveredAt',
        quickMode ? formatLocalDateTimeInput() : form.discoveredAt || formatLocalDateTimeInput()
      );
      if (form.locationId) fd.append('locationId', form.locationId);
      if (form.dropoffDesk) fd.append('dropoffDesk', form.dropoffDesk);
      if (form.colour.trim()) fd.append('colour', form.colour.trim());
      if (!quickMode) {
        if (form.discoveryLocationDetail.trim()) {
          fd.append('discoveryLocationDetail', form.discoveryLocationDetail.trim());
        }
        if (form.description.trim()) fd.append('description', form.description.trim());
        if (form.visibleCharacteristics.trim()) {
          fd.append('visibleCharacteristics', form.visibleCharacteristics.trim());
        }
        if (form.maskedIdentifier.trim()) {
          fd.append('maskedIdentifier', form.maskedIdentifier.trim());
        }
      }
      if (confirmDuplicate) fd.append('confirmDuplicate', 'true');

      for (const file of files) {
        fd.append('images', file);
      }

      const data = await foundItemsApi.create(fd);
      setSubmissions((prev) => [data.item, ...prev]);
      setDuplicateWarning(null);
      setSubmitResult({
        referenceCode: data.item.referenceCode,
        status: data.item.status,
        matchesFound: data.item.potentialMatchesFound || 0,
      });
      if ((data.item.potentialMatchesFound || 0) > 0) {
        notifyNotificationsUpdated();
      }
      setForm({
        ...form,
        itemName: '',
        discoveryLocationDetail: '',
        discoveredAt: formatLocalDateTimeInput(),
        colour: '',
        description: '',
        visibleCharacteristics: '',
        maskedIdentifier: '',
      });
      setFiles([]);
    } catch (err) {
      const resp = err.response?.data;
      if (err.response?.status === 409 && resp?.details?.code === 'DUPLICATE_REPORT_WARNING') {
        setDuplicateWarning(resp.details.possibleDuplicates);
      } else {
        setError(resp?.message || 'Unable to register found item');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleViewTag(itemId) {
    try {
      const data = await foundItemsApi.getTag(itemId);
      setActiveTag(data.tag);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to generate custody QR tag');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-emerald-400" />
            <h1 className="text-lg font-bold text-white">Register Found Item</h1>
          </div>

          <button
            type="button"
            onClick={() => setQuickMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              quickMode
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
            title="Hides optional fields and uses current time for fast checkpoint logging"
          >
            <Zap className="h-3.5 w-3.5" />
            {quickMode ? 'Quick Intake ON' : 'Quick Intake'}
          </button>
        </div>

        <p className="mb-4 text-xs text-slate-400">
          {quickMode
            ? 'Fast checkpoint mode: logs item with current timestamp and core attributes.'
            : 'Found records and photos enter restricted custody and are never publicly browsable.'}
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
              Found item {submitResult.referenceCode} recorded.
            </div>
            {submitResult.matchesFound > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-500/15 px-2.5 py-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {submitResult.matchesFound} matching lost report
                  {submitResult.matchesFound > 1 ? 's' : ''} detected!
                </span>
                {canReadAllMatches && (
                  <Link
                    to="/matches"
                    className="inline-flex items-center gap-1 font-semibold text-white underline"
                  >
                    Review Matches
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {duplicateWarning && (
          <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-100">
            <div className="flex items-center gap-1.5 font-semibold text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Similar Found Item Logged Recently
            </div>
            <ul className="mt-1.5 list-disc pl-4">
              {duplicateWarning.map((d) => (
                <li key={d.id}>
                  {d.referenceCode} — {d.itemName}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => submitFound(true)}
              className="mt-2.5 rounded bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400"
            >
              Confirm Distinct Item
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitFound(false);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Item Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={form.itemName}
              onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              placeholder="e.g., Silver Casio Watch / Blue Flask"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {meta.categories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Colour</label>
              <input
                type="text"
                value={form.colour}
                onChange={(e) => setForm({ ...form, colour: e.target.value })}
                placeholder="e.g., Silver / Blue"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Discovery Zone
              </label>
              <select
                value={form.locationId}
                onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="">Select zone</option>
                {meta.locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Drop-Off Desk
              </label>
              <select
                value={form.dropoffDesk}
                onChange={(e) => setForm({ ...form, dropoffDesk: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="">Select submission desk</option>
                {meta.dropoffDesks.map((desk) => (
                  <option key={desk} value={desk}>
                    {desk}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!quickMode && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Discovery Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.discoveredAt}
                    onChange={(e) => setForm({ ...form, discoveredAt: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Masked ID / Serial
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={form.maskedIdentifier}
                    onChange={(e) => setForm({ ...form, maskedIdentifier: e.target.value })}
                    placeholder="e.g., **4821"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Exact Discovery Spot
                </label>
                <input
                  type="text"
                  value={form.discoveryLocationDetail}
                  onChange={(e) =>
                    setForm({ ...form, discoveryLocationDetail: e.target.value })
                  }
                  placeholder="e.g., Near North Stairwell Bench"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Description &amp; Visible Characteristics
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Item Photo (Optional • EXIF Stripped)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
              className="w-full text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting ? 'Registering...' : 'Register Found Item'}
          </button>
        </form>
      </section>

      <section className="space-y-4 lg:col-span-3">
        <h2 className="text-lg font-bold text-white">My Found Item Submissions</h2>

        {activeTag && (
          <div className="rounded-xl border border-emerald-500/40 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-emerald-400">{activeTag.referenceCode}</p>
              <h3 className="font-semibold text-white">{activeTag.itemName}</h3>
              <p className="text-xs text-slate-400">
                Shelf: {activeTag.storageLocation || 'Awaiting Desk Assignment'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className="mt-2 text-xs text-slate-400 underline hover:text-white"
              >
                Close Tag
              </button>
            </div>
            <img
              src={activeTag.qrDataUrl}
              alt={`QR tag for ${activeTag.referenceCode}`}
              className="h-28 w-28 rounded-lg bg-white p-1.5"
            />
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-400">Loading your submissions...</p>
        ) : submissions.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
            No found-item submissions recorded by your account yet.
          </div>
        ) : (
          <div className="space-y-3">
            {submissions.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-emerald-400">
                      {item.referenceCode}
                    </span>
                    <h3 className="font-semibold text-white">{item.itemName}</h3>
                    <p className="text-xs text-slate-400">
                      {formatCategory(item.category)}
                      {item.location ? ` • ${item.location.name}` : ''}
                      {item.storageLocation ? ` • Shelf: ${item.storageLocation}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />
                    <button
                      type="button"
                      onClick={() => handleViewTag(item.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Custody Tag
                    </button>
                  </div>
                </div>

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
