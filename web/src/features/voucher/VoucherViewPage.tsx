import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fromMinorUnits } from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { AuditDiff } from '../../components/molecules/AuditDiff';

const statusTones: Record<string, 'neutral' | 'success' | 'danger' | 'warning'> = {
  Draft: 'warning',
  Posted: 'success',
  Cancelled: 'danger',
};

export function VoucherViewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const [tab, setTab] = useState<'details' | 'history'>('details');

  const { data, isLoading } = useQuery({
    queryKey: ['voucher', id],
    queryFn: async () =>
      (
        await http.get<{
          voucher: {
            _id: string;
            number: string;
            type: string;
            status: string;
            date: string;
            version: number;
            totals: { netMinor: number; vatMinor: number; totalMinor: number };
          };
          ledgerEntries: Array<{
            _id: string;
            accountId: { code: string; name: string };
            debit: number;
            credit: number;
            isReversal: boolean;
          }>;
          auditLogs: Array<{
            _id: string;
            action: string;
            at: string;
            who?: { name: string };
            before: Record<string, unknown> | null;
            after: Record<string, unknown> | null;
          }>;
        }>(`/api/vouchers/${id}`)
      ).data,
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: async (reason: string) => http.post(`/api/vouchers/${id}/cancel`, { reason }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['voucher', id] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => http.delete(`/api/vouchers/${id}`),
    onSuccess: () => navigate('/vouchers'),
  });

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-5xl">
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading voucher...
        </div>
      </div>
    );
  }

  const { voucher, ledgerEntries, auditLogs } = data;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {voucher.number}
              </h1>
              <Badge tone={statusTones[voucher.status] ?? 'neutral'}>{voucher.status}</Badge>
              <Badge tone="neutral">{voucher.type}</Badge>
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              {new Date(voucher.date).toLocaleDateString()} · Version {voucher.version}
            </p>
          </div>
          <div className="flex gap-2">
            {voucher.status !== 'Cancelled' && hasPermission('voucher.edit') && (
              <Link to={`/vouchers/${voucher._id}/edit`}>
                <Button variant="secondary">Edit</Button>
              </Link>
            )}
            {voucher.status === 'Posted' && hasPermission('voucher.cancel') && (
              <Button
                variant="danger"
                onClick={() => {
                  const reason = window.prompt('Enter cancellation reason:');
                  if (reason) cancelMutation.mutate(reason);
                }}
              >
                Cancel Voucher
              </Button>
            )}
            {voucher.status === 'Draft' && hasPermission('voucher.delete') && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (window.confirm('Delete this draft?')) deleteMutation.mutate();
                }}
              >
                Delete Draft
              </Button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Net</div>
            <div className="tnum mt-1 text-sm font-semibold text-slate-900 sm:text-base">
              {fromMinorUnits(voucher.totals.netMinor)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">VAT</div>
            <div className="tnum mt-1 text-sm font-semibold text-slate-900 sm:text-base">
              {fromMinorUnits(voucher.totals.vatMinor)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Total</div>
            <div className="tnum mt-1 text-base font-bold text-slate-900 sm:text-lg">
              {fromMinorUnits(voucher.totals.totalMinor)}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex gap-1 border-b border-slate-200 px-4 pt-3">
          {(['details', 'history'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={
                'rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ' +
                (tab === t
                  ? 'border-b-2 border-slate-900 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800')
              }
            >
              {t === 'details' ? 'Ledger Entries' : `History (${auditLogs.length})`}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-5">
          {tab === 'details' ? (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Account</th>
                    <th className="py-2 pr-4 text-right">Debit</th>
                    <th className="py-2 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerEntries.map((r) => (
                    <tr key={r._id}>
                      <td className="py-2.5 pr-4">
                        <span className="font-medium text-slate-900">
                          {r.accountId.code} - {r.accountId.name}
                        </span>
                        {r.isReversal && <Badge tone="warning" className="ml-2">Reversal</Badge>}
                      </td>
                      <td className="tnum py-2.5 pr-4 text-right text-slate-700">
                        {r.debit ? fromMinorUnits(r.debit) : '—'}
                      </td>
                      <td className="tnum py-2.5 text-right text-slate-700">
                        {r.credit ? fromMinorUnits(r.credit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-5">
              {auditLogs.map((log) => (
                <li key={log._id} className="relative">
                  <span className="absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full bg-slate-300 ring-4 ring-white" />
                  <div className="text-sm font-semibold text-slate-900">{log.action}</div>
                  <div className="text-xs text-slate-500">
                    {log.who?.name ?? 'System'} · {new Date(log.at).toLocaleString()}
                  </div>
                  <AuditDiff before={log.before} after={log.after} />
                </li>
              ))}
              {auditLogs.length === 0 && <p className="text-sm text-slate-500">No history yet.</p>}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
