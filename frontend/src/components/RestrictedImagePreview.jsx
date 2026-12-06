import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { imagesApi } from '../services/api.js';

/**
 * Requests a short-lived signed URL on demand so restricted photos are never exposed publicly.
 */
export function RestrictedImagePreview({ image }) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleView() {
    if (signedUrl) {
      setSignedUrl(null);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await imagesApi.requestAccess(image.id);
      setSignedUrl(data.url);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load restricted image');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-300">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          Restricted photo ({Math.round(image.byteSize / 1024)} KB • EXIF stripped)
        </span>
        <button
          type="button"
          onClick={handleView}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-50"
        >
          {signedUrl ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              Hide
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              {loading ? 'Authorizing...' : 'View Photo'}
            </>
          )}
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}

      {signedUrl && (
        <div className="mt-2 overflow-hidden rounded-md border border-slate-800">
          <img
            src={signedUrl}
            alt="Authorized item attachment"
            className="max-h-56 w-full object-contain bg-slate-900"
          />
        </div>
      )}
    </div>
  );
}
