import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fromMinorUnits } from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';

interface VoucherRow {
  _id: string;
  number: string;
  type: string;
  date: string;
  status: string;
  partyId?: { name: string };
  totals: { totalMinor: number };
}

const statusTones: Record<string, 'neutral' | 'success' | 'danger' | 'warning'> = {
  Draft: 'warning',
  Posted: 'success',
  Cancelled: 'danger',
};

const typeTones: Record<string, string> = {
  SI: 'bg-sky-50 text-sky-700 ring-sky-200',
  PI: 'bg-violet-50 text-violet-700 ring-violet-200',
  CN: 'bg-amber-50 text-amber-700 ring-amber-200',
  DN: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function VoucherConsolePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');

  const page = Number(searchParams.get('page') ?? 1);
  const type = searchParams.get('type') ?? '';
  const status = searchParams.get('status') ?? '';
  const search = searchParams.get('search') ?? '';

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput) next.set('search', searchInput);
      else next.delete('search');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['vouchers', activeBranchId, page, type, status, search],
    queryFn: async () => {
      const res = await http.get<{ items: VoucherRow[]; total: number; limit: number }>(
        '/api/vouchers',
        { params: { page, type: type || undefined, status: status || undefined, search: search || undefined } },
      );
      return res.data;
    },
    enabled: Boolean(activeBranchId),
  });

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Vouchers</h1>
          <p className="mt-1 text-sm text-slate-500">Manage sales, purchase, credit and debit notes</p>
        </div>
        <Link
          to="/vouchers/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-700"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Voucher
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <Input
            placeholder="Search voucher number..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={type} onChange={(e) => updateFilter('type', e.target.value)} aria-label="Filter by type">
          <option value="">All Types</option>
          {['SI', 'PI', 'RV', 'PV', 'JV', 'CN', 'DN'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => updateFilter('status', e.target.value)} aria-label="Filter by status">
          <option value="">All Statuses</option>
          {['Draft', 'Posted', 'Cancelled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-8 text-center text-sm text-slate-500">Loading vouchers...</p>}
        {isError && <p className="p-8 text-center text-sm text-red-600">Failed to load vouchers.</p>}
        {data && data.items.length === 0 && (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No vouchers found</p>
            <p className="mt-1 text-sm text-slate-500">Try adjusting your filters or create a new voucher.</p>
          </div>
        )}

        {data && data.items.length > 0 && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((v) => (
                  <tr key={v._id} className="transition-colors hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/vouchers/${v._id}`}
                        className="font-medium text-slate-900 underline-offset-2 hover:text-slate-600 hover:underline"
                      >
                        {v.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          'inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ' +
                          (typeTones[v.type] ?? 'bg-slate-50 text-slate-600 ring-slate-200')
                        }
                      >
                        {v.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{new Date(v.date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-slate-600">{v.partyId?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTones[v.status] ?? 'neutral'}>{v.status}</Badge>
                    </td>
                    <td className="tnum px-4 py-3 text-right font-medium text-slate-900">
                      {fromMinorUnits(v.totals.totalMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data && data.total > data.limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Page {page} of {Math.ceil(data.total / data.limit)}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => updateFilter('page', String(page - 1))}>
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={page * data.limit >= data.total}
              onClick={() => updateFilter('page', String(page + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
