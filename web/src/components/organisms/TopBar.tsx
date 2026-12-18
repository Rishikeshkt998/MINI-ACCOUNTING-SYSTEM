import { BranchSwitcher } from '../molecules/BranchSwitcher';
import { Button } from '../atoms/Button';
import { Badge } from '../atoms/Badge';
import { useAuthStore } from '../../lib/authStore';
import { http } from '../../lib/http';

export function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, activeBranchId, logout } = useAuthStore();
  const activeMembership = user?.memberships.find((m) => m.branchId._id === activeBranchId);

  async function handleLogout() {
    await http.post('/api/auth/logout').catch(() => {});
    logout();
  }

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>
        <BranchSwitcher />
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <div className="text-sm font-semibold text-slate-900">{user?.name}</div>
          {activeMembership && (
            <Badge tone="info" className="mt-0.5">
              {activeMembership.roleId.name}
            </Badge>
          )}
        </div>
        <Button variant="secondary" onClick={handleLogout} className="px-3 py-1.5 text-xs">
          Logout
        </Button>
      </div>
    </header>
  );
}
