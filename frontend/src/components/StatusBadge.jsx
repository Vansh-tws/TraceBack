import { getStatusMeta } from '../utils/labels.js';

/**
 * Renders a human-readable status pill for Lost/Found items, Matches, Claims, and Cases.
 */
export function StatusBadge({ status, labelOverride, className = '' }) {
  const meta = getStatusMeta(status);
  return (
    <span
      title={status}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.classes} ${className}`}
    >
      {labelOverride || meta.label}
    </span>
  );
}
