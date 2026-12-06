import { Archive, Check, Clock, QrCode, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RestrictedImagePreview } from '../components/RestrictedImagePreview.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { foundItemsApi, locationsApi } from '../services/api.js';
import { COMMON_SHELVES, formatCategory, SENSITIVITY_LABELS } from '../utils/labels.js';

const INVENTORY_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING_DEPT_RECEIPT', label: 'Awaiting Desk Receipt' },
  { value: 'IN_CUSTODY', label: 'In Custody' },
  { value: 'POTENTIAL_MATCH', label: 'Match Found' },
  { value: 'CLAIM_REVIEW', label: 'Under Claim Review' },
  { value: 'READY_FOR_HANDOVER', label: 'Ready for Pickup' },
  { value: 'RETURNED', label: 'Returned to Owner' },
  { value: 'ARCHIVED_UNCLAIMED', label: 'Archived (Unclaimed)' },
];

export function InventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    status: searchParams.get('status') || '',
    expiringSoon: searchParams.get('expiringSoon') === 'true',
  });
  const [storageInputs, setStorageInputs] = useState({});
  const [activeTag, setActiveTag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  async function loadInventory(activeFilters = filters) {
    setLoading(true);
    setFeedback('');
    try {
      const params = {};
      if (activeFilters.search) params.search = activeFilters.search;
      if (activeFilters.category) params.category = activeFilters.category;
      if (activeFilters.status) params.status = activeFilters.status;
      if (activeFilters.expiringSoon) params.expiringSoon = 'true';

      setSearchParams(params, { replace: true });

      const [invData, locData] = await Promise.all([
        foundItemsApi.listInventory(params),
        categories.length === 0 ? locationsApi.listMetadata() : Promise.resolve(null),
      ]);

      setItems(invData.items);
      if (locData?.categories) setCategories(locData.categories);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to load restricted inventory');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAcknowledge(itemId) {
    const shelf = (storageInputs[itemId] || '').trim();
    if (shelf.length < 2) {
      setFeedback('Enter or tap a storage shelf/bin before acknowledging physical receipt.');
      return;
    }

    try {
      const data = await foundItemsApi.acknowledge(itemId, shelf);
      setItems((prev) => prev.map((it) => (it.id === itemId ? data.item : it)));
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to acknowledge receipt');
    }
  }

  async function handleShowTag(itemId) {
    try {
      const data = await foundItemsApi.getTag(itemId);
      setActiveTag(data.tag);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Unable to generate QR custody tag');
    }
  }

  return (
    <div className="space-y-5">
      <datalist id="inventory-shelf-presets">
        {COMMON_SHELVES.map((shelf) => (
          <option key={shelf} value={shelf} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Restricted Found Inventory</h1>
          <p className="text-sm text-slate-400">
            Department Staff custody console. Acknowledge drop-offs, assign shelves, and track
            retention.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = { ...filters, expiringSoon: !filters.expiringSoon };
            setFilters(next);
            loadInventory(next);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            filters.expiringSoon
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
              : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Clock className="h-4 w-4" />
          Expiring Soon (≤7d)
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadInventory(filters);
        }}
        className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-5"
      >
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Search ref code, item name, colour, shelf..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={filters.status}
          onChange={(e) => {
            const next = { ...filters, status: e.target.value };
            setFilters(next);
            loadInventory(next);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
        >
          {INVENTORY_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={filters.category}
          onChange={(e) => {
            const next = { ...filters, category: e.target.value };
            setFilters(next);
            loadInventory(next);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.code} value={cat.code}>
              {cat.label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Search
        </button>
      </form>

      {feedback && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-sm text-amber-200">
          {feedback}
        </div>
      )}

      {activeTag && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/40 bg-slate-900 p-4">
          <div>
            <p className="font-mono text-xs text-emerald-400">{activeTag.referenceCode}</p>
            <h2 className="font-semibold text-white">{activeTag.itemName}</h2>
            <p className="text-xs text-slate-400">
              Shelf: {activeTag.storageLocation || 'Unassigned'} • Retention until:{' '}
              {activeTag.retentionExpiresAt
                ? new Date(activeTag.retentionExpiresAt).toLocaleDateString()
                : 'N/A'}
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
            alt={`Custody tag ${activeTag.referenceCode}`}
            className="h-28 w-28 rounded-lg bg-white p-1.5"
          />
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading restricted inventory...</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          <Archive className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          No found items match these filters.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const sensitivity = SENSITIVITY_LABELS[item.sensitivityLevel] || {
              label: item.sensitivityLevel,
              classes: 'bg-slate-800 text-slate-300',
            };

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-emerald-400">
                        {item.referenceCode}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${sensitivity.classes}`}
                      >
                        {sensitivity.label}
                      </span>
                    </div>
                    <h3 className="mt-0.5 font-semibold text-white">{item.itemName}</h3>
                    <p className="text-xs text-slate-400">
                      {formatCategory(item.category)}
                      {item.location ? ` • Found at ${item.location.name}` : ''}
                      {item.dropoffDesk ? ` • Desk: ${item.dropoffDesk}` : ''}
                      {item.storageLocation ? ` • Shelf: ${item.storageLocation}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.status} />
                    <button
                      type="button"
                      onClick={() => handleShowTag(item.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      QR Tag
                    </button>
                  </div>
                </div>

                {item.status === 'PENDING_DEPT_RECEIPT' && (
                  <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-950/20 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        list="inventory-shelf-presets"
                        value={storageInputs[item.id] || ''}
                        onChange={(e) =>
                          setStorageInputs({ ...storageInputs, [item.id]: e.target.value })
                        }
                        placeholder="Assign Shelf / Bin (e.g., Rack B-01)"
                        className="flex-1 min-w-[200px] rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(item.id)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Acknowledge Receipt
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span>Quick pick:</span>
                      {['Rack A-01', 'Rack B-01', 'Safe Vault A-01', 'ID Drawer 1'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setStorageInputs({ ...storageInputs, [item.id]: preset })
                          }
                          className="rounded bg-slate-900 px-2 py-0.5 text-slate-300 ring-1 ring-slate-700 hover:bg-slate-800"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {item.images?.map((img) => (
                  <RestrictedImagePreview key={img.id} image={img} />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
