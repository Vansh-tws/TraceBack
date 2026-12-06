export const COMMON_SHELVES = [
  'Rack A-01',
  'Rack A-02',
  'Rack B-01',
  'Rack B-02',
  'Safe Vault A-01',
  'ID Drawer 1',
  'Gate Holding Bin',
];

export const CATEGORY_LABELS = {
  ELECTRONICS: 'Electronics & Devices',
  ID_CARDS_DOCUMENTS: 'ID Cards & Documents',
  KEYS: 'Keys & Access Cards',
  WALLETS_BAGS: 'Wallets & Bags',
  BOOKS_NOTES: 'Books & Notes',
  ACCESSORIES_WATCHES: 'Watches & Accessories',
  CLOTHING: 'Clothing & Outerwear',
  BOTTLES_UMBRELLAS: 'Bottles & Umbrellas',
  OTHER: 'Other Belongings',
};

export const SENSITIVITY_LABELS = {
  STANDARD: { label: 'Standard', classes: 'bg-slate-800 text-slate-300' },
  HIGH_VALUE: { label: 'High Value', classes: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30' },
  SENSITIVE_ID: { label: 'Sensitive ID', classes: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30' },
  URGENT: { label: 'Urgent', classes: 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30' },
};

export const STATUS_META = {
  // Lost item statuses
  OPEN: {
    label: 'Searching for Match',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  POTENTIAL_MATCH: {
    label: 'Match Found',
    classes: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  },
  CLAIM_IN_PROGRESS: {
    label: 'Claim in Progress',
    classes: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  },
  RECOVERED: {
    label: 'Recovered',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  CLOSED: {
    label: 'Closed',
    classes: 'bg-slate-800 text-slate-400',
  },
  ARCHIVED: {
    label: 'Archived',
    classes: 'bg-slate-800 text-slate-400',
  },

  // Found item statuses
  REPORTED: {
    label: 'Reported',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  PENDING_DEPT_RECEIPT: {
    label: 'Awaiting Desk Receipt',
    classes: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  },
  IN_CUSTODY: {
    label: 'In Custody',
    classes: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  },
  CLAIM_REVIEW: {
    label: 'Under Claim Review',
    classes: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  },
  READY_FOR_HANDOVER: {
    label: 'Ready for Pickup',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  RETURNED: {
    label: 'Returned to Owner',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  ARCHIVED_UNCLAIMED: {
    label: 'Archived (Unclaimed)',
    classes: 'bg-slate-800 text-slate-400',
  },

  // Match statuses & bands
  PENDING_REVIEW: {
    label: 'Pending Review',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  AUTHORIZED_LEAD: {
    label: 'Staff Authorized',
    classes: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  },
  CLAIM_SUBMITTED: {
    label: 'Claim Submitted',
    classes: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  },
  DISMISSED: {
    label: 'Dismissed',
    classes: 'bg-slate-800 text-slate-400',
  },
  RESOLVED: {
    label: 'Resolved',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  HIGH: {
    label: 'Strong Match',
    classes: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  },
  MEDIUM: {
    label: 'Possible Match',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  LOW: {
    label: 'Weak Match',
    classes: 'bg-slate-800 text-slate-300 ring-1 ring-slate-700',
  },

  // Claim statuses
  SUBMITTED: {
    label: 'Submitted for Review',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  VERIFICATION_REQUIRED: {
    label: 'Action Needed: Answer Question',
    classes: 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40',
  },
  VERIFICATION_SUBMITTED: {
    label: 'Answer Under Review',
    classes: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  },
  APPROVED: {
    label: 'Approved for Pickup',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  REJECTED: {
    label: 'Not Approved',
    classes: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    classes: 'bg-slate-800 text-slate-400',
  },

  // Recovery case statuses
  UNDER_VERIFICATION: {
    label: 'Under Verification',
    classes: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  },
  MULTI_CLAIM_HOLD: {
    label: 'Multi-Claim Hold',
    classes: 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40',
  },
  APPROVED_FOR_HANDOVER: {
    label: 'Ready for Handover',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },
  CLOSED_RETURNED: {
    label: 'Closed & Returned',
    classes: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40',
  },

  // Custody actions
  REGISTERED: { label: 'Registered', classes: 'bg-slate-800 text-sky-300' },
  DEPT_ACKNOWLEDGED: { label: 'Received at Desk', classes: 'bg-slate-800 text-emerald-300' },
  STORAGE_ASSIGNED: { label: 'Shelf Assigned', classes: 'bg-slate-800 text-emerald-300' },
  TRANSFERRED: { label: 'Relocated', classes: 'bg-slate-800 text-violet-300' },
  HANDOVER_AUTHORIZED: { label: 'Handover Authorized', classes: 'bg-slate-800 text-emerald-300' },
  RETURNED_TO_OWNER: { label: 'Returned to Owner', classes: 'bg-slate-800 text-emerald-200' },
};

export const NOTIFICATION_TYPE_LABELS = {
  MATCH_FOUND: 'Match Lead',
  CLAIM_SUBMITTED: 'New Claim',
  VERIFICATION_QUESTION: 'Question Asked',
  CLAIM_APPROVED: 'Claim Approved',
  CLAIM_REJECTED: 'Claim Update',
  HANDOVER_COMPLETED: 'Item Returned',
  MULTI_CLAIM_HOLD: 'Multi-Claim Hold',
};

export function getStatusMeta(code) {
  return (
    STATUS_META[code] || {
      label: String(code || '')
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      classes: 'bg-slate-800 text-slate-200',
    }
  );
}

export function formatCategory(code) {
  return CATEGORY_LABELS[code] || code;
}

/**
 * Formats a Date object as a local `YYYY-MM-DDTHH:mm` string for `<input type="datetime-local">`.
 */
export function formatLocalDateTimeInput(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function notifyNotificationsUpdated() {
  window.dispatchEvent(new Event('traceback:notifications-updated'));
}
