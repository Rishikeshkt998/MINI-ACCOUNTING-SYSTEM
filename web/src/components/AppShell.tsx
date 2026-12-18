import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../lib/authStore';
import { http } from '../lib/http';
import { SessionExpiredModal } from './SessionExpiredModal';

export function AppShell() {
  const { user, activeBranchId, setActiveBranch, logout, hasPermission } = useAuthStore();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const activeMembership = user.memberships.find((m) => m.branchId._id === activeBranchId);

  async function handleLogout() {
    await http.post('/api/auth/logout').catch(() => {});
    logout();
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <aside
        style={{
          width: 220,
          background: '#0f172a',
          color: '#e2e8f0',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>Aurify Accounting</div>
        {hasPermission('voucher.view') && (
          <Link to="/vouchers" style={{ color: '#e2e8f0', textDecoration: 'none', padding: '6px 0' }}>
            Vouchers
          </Link>
        )}
        {hasPermission('voucher.create') && (
          <Link to="/vouchers/new" style={{ color: '#e2e8f0', textDecoration: 'none', padding: '6px 0' }}>
            New Voucher
          </Link>
        )}
        {hasPermission('report.view') && (
          <Link to="/reports" style={{ color: '#e2e8f0', textDecoration: 'none', padding: '6px 0' }}>
            Reports
          </Link>
        )}
        {hasPermission('audit.view') && (
          <Link to="/audit" style={{ color: '#e2e8f0', textDecoration: 'none', padding: '6px 0' }}>
            Audit Log
          </Link>
        )}
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 24px',
            borderBottom: '1px solid #e2e8f0',
            background: '#fff',
          }}
        >
          <div>
            <label style={{ fontSize: 14, marginRight: 8 }}>Branch:</label>
            <select
              value={activeBranchId ?? ''}
              onChange={(e) => setActiveBranch(e.target.value)}
              style={{ padding: '4px 8px' }}
            >
              {user.memberships.map((m) => (
                <option key={m.branchId._id} value={m.branchId._id}>
                  {m.branchId.name} ({m.branchId.code})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 14 }}>
            <span>
              {user.name} ({activeMembership?.roleId.name})
            </span>
            <button onClick={handleLogout} style={{ padding: '4px 10px', cursor: 'pointer' }}>
              Logout
            </button>
          </div>
        </header>

        <main style={{ flex: 1, padding: 24, background: '#f8fafc' }}>
          <Outlet />
        </main>
      </div>
      <SessionExpiredModal />
    </div>
  );
}
