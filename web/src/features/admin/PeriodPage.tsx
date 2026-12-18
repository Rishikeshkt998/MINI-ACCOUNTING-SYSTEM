import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';

interface FinancialYear {
  _id: string;
  year: string;
  start: string;
  end: string;
  lockDate: string | null;
}

export function PeriodPage() {
  const queryClient = useQueryClient();
  const canLock = useAuthStore((s) => s.hasPermission('period.lock'));
  const [lockInputs, setLockInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['periods'],
    queryFn: async () => (await http.get<{ items: FinancialYear[] }>('/api/periods')).data,
  });

  useEffect(() => {
    if (!data) return;
    setLockInputs((prev) => {
      const next = { ...prev };
      for (const fy of data.items) {
        if (!(fy._id in next)) {
          next[fy._id] = fy.lockDate ? fy.lockDate.slice(0, 10) : '';
        }
      }
      return next;
    });
  }, [data]);

  const lockMutation = useMutation({
    mutationFn: async ({ id, lockDate }: { id: string; lockDate: string | null }) =>
      (await http.patch(`/api/periods/${id}/lock`, { lockDate })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['periods'] });
      setError('');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e?.response?.data?.error?.message || 'Failed to update lock date');
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Financial Years & Period Lock</h1>
        <p className="mt-1 text-sm text-slate-500">
          Vouchers cannot be posted or edited on or before the lock date
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading...</p>}
        {data && data.items.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">No financial years found.</p>
        )}
        {data && data.items.length > 0 && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Year</th>
                <th className="px-5 py-3">Start</th>
                <th className="px-5 py-3">End</th>
                <th className="px-5 py-3">Lock Date</th>
                {canLock && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((fy) => (
                <tr key={fy._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold text-slate-900">FY {fy.year}</td>
                  <td className="px-5 py-3 text-slate-600">{new Date(fy.start).toLocaleDateString()}</td>
                  <td className="px-5 py-3 text-slate-600">{new Date(fy.end).toLocaleDateString()}</td>
                  <td className="px-5 py-3">
                    {fy.lockDate ? (
                      <Badge tone="danger">Locked until {new Date(fy.lockDate).toLocaleDateString()}</Badge>
                    ) : (
                      <Badge tone="success">Open</Badge>
                    )}
                  </td>
                  {canLock && (
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Input
                          type="date"
                          value={lockInputs[fy._id] ?? ''}
                          onChange={(e) =>
                            setLockInputs((prev) => ({ ...prev, [fy._id]: e.target.value }))
                          }
                          className="w-40"
                        />
                        <Button
                          variant="secondary"
                          disabled={lockMutation.isPending}
                          onClick={() =>
                            lockMutation.mutate({
                              id: fy._id,
                              lockDate: lockInputs[fy._id]
                                ? new Date(`${lockInputs[fy._id]}T23:59:59.999Z`).toISOString()
                                : null,
                            })
                          }
                        >
                          Set
                        </Button>
                        {fy.lockDate && (
                          <Button
                            variant="ghost"
                            disabled={lockMutation.isPending}
                            onClick={() => lockMutation.mutate({ id: fy._id, lockDate: null })}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
