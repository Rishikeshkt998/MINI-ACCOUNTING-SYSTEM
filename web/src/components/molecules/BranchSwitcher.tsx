import { Select } from '../atoms/Select';
import { useAuthStore } from '../../lib/authStore';

export function BranchSwitcher({ className = '' }: { className?: string }) {
  const { user, activeBranchId, setActiveBranch } = useAuthStore();
  if (!user) return null;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="hidden text-sm font-medium text-slate-500 sm:inline">Branch</span>
      <Select
        value={activeBranchId ?? ''}
        onChange={(e) => setActiveBranch(e.target.value)}
        aria-label="Active branch"
        className="border-slate-200 bg-slate-50 py-1.5 text-sm font-medium"
      >
        {user.memberships.map((m) => (
          <option key={m.branchId._id} value={m.branchId._id}>
            {m.branchId.name} ({m.branchId.code})
          </option>
        ))}
      </Select>
    </div>
  );
}
