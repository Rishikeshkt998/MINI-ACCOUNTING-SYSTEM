import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fromMinorUnits } from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';

type ReportTab = 'trial-balance' | 'statement' | 'day-book' | 'pnl' | 'balance-sheet' | 'all-branches';

const tabLabels: Record<ReportTab, string> = {
  'trial-balance': 'Trial Balance',
  statement: 'Statement',
  'day-book': 'Day Book',
  pnl: 'P&L',
  'balance-sheet': 'Balance Sheet',
  'all-branches': 'All Branches',
};

interface TbRow {
  accountId: string;
  code: string;
  name: string;
  group: string;
  debit: number;
  credit: number;
}

interface StatementRow {
  _id: string;
  date: string;
  debit: number;
  credit: number;
  runningBalance: number;
  voucherId?: { _id: string; number: string; type: string; narration?: string };
  accountId?: { code: string; name: string };
}

interface StatementData {
  openingBalance: number;
  rows: StatementRow[];
  closingBalance: number;
}

interface PnlData {
  income: TbRow[];
  expenses: TbRow[];
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}

interface BalanceSheetData {
  assets: TbRow[];
  liabilities: TbRow[];
  equity: TbRow[];
  currentYearProfit: number;
  totalAssets: number;
  totalLiabilitiesAndEquity: number;
}

interface DayBookVoucher {
  _id: string;
  number: string;
  type: string;
  date: string;
  status: string;
  partyId?: { name: string };
  totals: { totalMinor: number };
}

function AccountRows({ rows }: { rows: TbRow[] }) {
  return (
    <tbody className="divide-y divide-slate-100">
      {rows.map((r) => (
        <tr key={r.accountId} className="hover:bg-slate-50">
          <td className="px-5 py-2.5">
            <span className="font-medium text-slate-900">{r.code}</span>
            <span className="ml-2 text-slate-600">{r.name}</span>
          </td>
          <td className="tnum px-5 py-2.5 text-right text-slate-700">{fromMinorUnits(r.debit)}</td>
          <td className="tnum px-5 py-2.5 text-right text-slate-700">{fromMinorUnits(r.credit)}</td>
        </tr>
      ))}
      {rows.length === 0 && (
        <tr>
          <td colSpan={3} className="px-5 py-6 text-center text-sm text-slate-400">
            No entries
          </td>
        </tr>
      )}
    </tbody>
  );
}

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('trial-balance');
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const [stmtAccountId, setStmtAccountId] = useState('');
  const [stmtPartyId, setStmtPartyId] = useState('');
  const [stmtFrom, setStmtFrom] = useState('');
  const [stmtTo, setStmtTo] = useState('');

  const tabs: ReportTab[] = hasPermission('report.all_branches')
    ? ['trial-balance', 'statement', 'day-book', 'pnl', 'balance-sheet', 'all-branches']
    : ['trial-balance', 'statement', 'day-book', 'pnl', 'balance-sheet'];

  const isTb = tab === 'trial-balance' || tab === 'all-branches';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['report', tab, activeBranchId, stmtAccountId, stmtPartyId, stmtFrom, stmtTo],
    queryFn: async () => {
      let endpoint = `/api/reports/${tab}`;
      if (tab === 'all-branches') endpoint = '/api/reports/all-branches';
      if (tab === 'statement') {
        const params = new URLSearchParams();
        if (stmtAccountId) params.set('accountId', stmtAccountId);
        if (stmtPartyId) params.set('partyId', stmtPartyId);
        if (stmtFrom) params.set('from', new Date(stmtFrom).toISOString());
        if (stmtTo) params.set('to', new Date(stmtTo).toISOString());
        const qs = params.toString();
        if (qs) endpoint += `?${qs}`;
      }
      return (await http.get(endpoint)).data;
    },
    enabled: Boolean(activeBranchId),
  });

  const { data: accountsData } = useQuery({
    queryKey: ['accounts', activeBranchId],
    queryFn: async () => (await http.get<{ items: Array<{ _id: string; code: string; name: string }> }>('/api/accounts')).data,
    enabled: Boolean(activeBranchId) && tab === 'statement',
  });

  const { data: partiesData } = useQuery({
    queryKey: ['parties', activeBranchId],
    queryFn: async () =>
      (await http.get<{ items: Array<{ _id: string; name: string; type: string }> }>('/api/parties')).data,
    enabled: Boolean(activeBranchId) && tab === 'statement',
  });

  function downloadCsv() {
    window.open(
      `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/api/reports/trial-balance?format=csv`,
      '_blank',
    );
  }

  const tb = data as { rows?: TbRow[]; totalDebit?: number; totalCredit?: number; balanced?: boolean } | undefined;
  const statement = data as StatementData | undefined;
  const pnl = data as PnlData | undefined;
  const bs = data as BalanceSheetData | undefined;
  const dayBook = (data as { items?: DayBookVoucher[] } | undefined)?.items;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Financial Reports</h1>
          <p className="mt-1 text-sm text-slate-500">Branch-scoped financial statements</p>
        </div>
        {tab === 'trial-balance' && (
          <Button variant="secondary" onClick={downloadCsv}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            Export CSV
          </Button>
        )}
      </div>

      <div className="scroll-thin -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              'whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ' +
              (tab === t ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')
            }
          >
            {tabLabels[t]}
          </button>
        ))}
      </div>

      {tab === 'statement' && (
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <Select value={stmtAccountId} onChange={(e) => setStmtAccountId(e.target.value)} aria-label="Account">
            <option value="">All accounts</option>
            {(accountsData?.items ?? []).map((a) => (
              <option key={a._id} value={a._id}>
                {a.code} - {a.name}
              </option>
            ))}
          </Select>
          <Select value={stmtPartyId} onChange={(e) => setStmtPartyId(e.target.value)} aria-label="Party">
            <option value="">All parties</option>
            {(partiesData?.items ?? []).map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input type="date" value={stmtFrom} onChange={(e) => setStmtFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={stmtTo} onChange={(e) => setStmtTo(e.target.value)} aria-label="To date" />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading report...</p>}
        {isError && <p className="p-10 text-center text-sm text-red-600">Failed to load report.</p>}

        {!isLoading && !isError && isTb && tb && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Group</th>
                  <th className="px-5 py-3 text-right">Debit</th>
                  <th className="px-5 py-3 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tb.rows ?? []).map((r) => (
                  <tr key={r.accountId} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <span className="font-medium text-slate-900">{r.code}</span>
                      <span className="ml-2 text-slate-600">{r.name}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        {r.group}
                      </span>
                    </td>
                    <td className="tnum px-5 py-3 text-right text-slate-700">{fromMinorUnits(r.debit)}</td>
                    <td className="tnum px-5 py-3 text-right text-slate-700">{fromMinorUnits(r.credit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-50 font-semibold">
                  <td colSpan={2} className="px-5 py-3 text-slate-900">
                    Total
                    <span
                      className={
                        'ml-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ' +
                        (tb.balanced
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-red-50 text-red-700 ring-red-200')
                      }
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${tb.balanced ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      {tb.balanced ? 'Balanced' : 'Unbalanced'}
                    </span>
                  </td>
                  <td className="tnum px-5 py-3 text-right">{fromMinorUnits(tb.totalDebit ?? 0)}</td>
                  <td className="tnum px-5 py-3 text-right">{fromMinorUnits(tb.totalCredit ?? 0)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {!isLoading && !isError && tab === 'statement' && statement && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Voucher</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3 text-right">Debit</th>
                  <th className="px-5 py-3 text-right">Credit</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/60 font-medium">
                  <td className="px-5 py-2.5 text-slate-500" colSpan={5}>
                    Opening Balance
                  </td>
                  <td className="tnum px-5 py-2.5 text-right text-slate-700">
                    {fromMinorUnits(statement.openingBalance)}
                  </td>
                </tr>
                {statement.rows.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">
                      {new Date(r.date).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-2.5">
                      {r.voucherId ? (
                        <Link
                          to={`/vouchers/${r.voucherId._id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {r.voucherId.number}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">
                      {r.accountId ? `${r.accountId.code} - ${r.accountId.name}` : '—'}
                    </td>
                    <td className="tnum px-5 py-2.5 text-right text-slate-700">
                      {r.debit ? fromMinorUnits(r.debit) : '—'}
                    </td>
                    <td className="tnum px-5 py-2.5 text-right text-slate-700">
                      {r.credit ? fromMinorUnits(r.credit) : '—'}
                    </td>
                    <td className="tnum px-5 py-2.5 text-right font-medium text-slate-900">
                      {fromMinorUnits(r.runningBalance)}
                    </td>
                  </tr>
                ))}
                {statement.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-6 text-center text-sm text-slate-400">
                      No entries in range
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-50 font-semibold">
                  <td colSpan={5} className="px-5 py-3 text-slate-900">
                    Closing Balance
                  </td>
                  <td className="tnum px-5 py-3 text-right">{fromMinorUnits(statement.closingBalance)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {!isLoading && !isError && tab === 'day-book' && dayBook && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Number</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Party</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayBook.map((v) => (
                  <tr key={v._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">
                      {new Date(v.date).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-2.5">
                      <Link
                        to={`/vouchers/${v._id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {v.number}
                      </Link>
                    </td>
                    <td className="px-5 py-2.5">
                      <Badge tone="neutral">{v.type}</Badge>
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">{v.partyId?.name ?? '—'}</td>
                    <td className="px-5 py-2.5">
                      <Badge
                        tone={v.status === 'Posted' ? 'success' : v.status === 'Cancelled' ? 'danger' : 'warning'}
                      >
                        {v.status}
                      </Badge>
                    </td>
                    <td className="tnum px-5 py-2.5 text-right font-medium text-slate-900">
                      {fromMinorUnits(v.totals.totalMinor)}
                    </td>
                  </tr>
                ))}
                {dayBook.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-6 text-center text-sm text-slate-400">
                      No vouchers
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !isError && tab === 'pnl' && pnl && (
          <div className="grid gap-6 p-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Income</h3>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <AccountRows rows={pnl.income} />
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="px-5 py-2.5 text-slate-900" colSpan={2}>
                      Total Income
                    </td>
                    <td className="tnum px-5 py-2.5 text-right">{fromMinorUnits(pnl.totalIncome)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Expenses</h3>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <AccountRows rows={pnl.expenses} />
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="px-5 py-2.5 text-slate-900" colSpan={2}>
                      Total Expenses
                    </td>
                    <td className="tnum px-5 py-2.5 text-right">{fromMinorUnits(pnl.totalExpenses)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between rounded-lg bg-slate-900 px-5 py-3 text-white">
                <span className="font-semibold">Net Profit</span>
                <span className="tnum text-lg font-bold">{fromMinorUnits(pnl.netProfit)}</span>
              </div>
            </div>
          </div>
        )}

        {!isLoading && !isError && tab === 'balance-sheet' && bs && (
          <div className="grid gap-6 p-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Assets</h3>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <AccountRows rows={bs.assets} />
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="px-5 py-2.5 text-slate-900" colSpan={2}>
                      Total Assets
                    </td>
                    <td className="tnum px-5 py-2.5 text-right">{fromMinorUnits(bs.totalAssets)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">
                Liabilities & Equity
              </h3>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <AccountRows rows={bs.liabilities} />
                  <AccountRows rows={bs.equity} />
                  <tr>
                    <td className="px-5 py-2 text-slate-500" colSpan={2}>
                      Current Year Profit
                    </td>
                    <td className="tnum px-5 py-2 text-right text-slate-500">
                      {fromMinorUnits(bs.currentYearProfit)}
                    </td>
                  </tr>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="px-5 py-2.5 text-slate-900" colSpan={2}>
                      Total L + E
                    </td>
                    <td className="tnum px-5 py-2.5 text-right">
                      {fromMinorUnits(bs.totalLiabilitiesAndEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
