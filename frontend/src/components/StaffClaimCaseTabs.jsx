import { Briefcase, ClipboardCheck } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Unified switcher between Ownership Claims and Recovery Cases/Handovers for staff.
 */
export function StaffClaimCaseTabs() {
  const { hasPermission } = useAuth();
  if (!hasPermission('custody:manage')) return null;

  const tabClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
      isActive
        ? 'bg-emerald-500 text-slate-950'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
      <NavLink to="/claims" className={tabClass}>
        <ClipboardCheck className="h-3.5 w-3.5" />
        Claims &amp; Verification
      </NavLink>
      <NavLink to="/cases" className={tabClass}>
        <Briefcase className="h-3.5 w-3.5" />
        Cases &amp; Handovers
      </NavLink>
    </div>
  );
}
