import { useQuery } from '@tanstack/react-query';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';

const actionTones: Record<string, 'neutral' | 'success' | 'danger' | 'warning' | 'info'> = {
  create: 'success',
  post: 'info',
  edit: 'warning',
  cancel: 'danger',
  delete: 'danger',
};

export function AuditLogPage() {
  const activeBranchId = useAuthStore((s) => s.activeBranchId);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['audit', activeBranchId],
    queryFn: async () =>
      (
        await http.get<{
          items: Array<{
            _id: string;
            action: string;
            entityType: string;
            at: string;
            ip: string;
            who?: { name: string; email: string };
          }>;
        }>('/api/audit')
      ).data,
    enabled: Boolean(activeBranchId),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit Log</h1>
        <p className="mt-1 text-sm text-slate-500">Append-only record of all system activity</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading audit log...</p>}
        {isError && <p className="p-10 text-center text-sm text-red-600">Failed to load audit log.</p>}
        {data && data.items.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">No audit entries yet.</p>
        )}

        {data && data.items.length > 0 && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">When</th>
                  <th className="px-5 py-3">Who</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Entity</th>
                  <th className="px-5 py-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {new Date(row.at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{row.who?.name ?? '—'}</div>
                      {row.who?.email && <div className="text-xs text-slate-500">{row.who.email}</div>}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={actionTones[row.action] ?? 'neutral'}>{row.action}</Badge>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{row.entityType}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{row.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
