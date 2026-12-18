import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  calculateInvoiceTotals,
  formatWithSeparators,
  fromMinorUnits,
  stripSeparators,
  toMinorUnits,
} from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';

type VoucherType = 'SI' | 'PI' | 'RV' | 'PV' | 'JV' | 'CN' | 'DN';

const ALL_TYPES: VoucherType[] = ['SI', 'PI', 'RV', 'PV', 'JV', 'CN', 'DN'];
const ITEM_TYPES: VoucherType[] = ['SI', 'PI', 'CN', 'DN'];
const RECEIPT_TYPES: VoucherType[] = ['RV', 'PV'];

const TYPE_LABELS: Record<VoucherType, string> = {
  SI: 'Sales Invoice (SI)',
  PI: 'Purchase Invoice (PI)',
  RV: 'Receipt (RV)',
  PV: 'Payment (PV)',
  JV: 'Journal (JV)',
  CN: 'Credit Note (CN)',
  DN: 'Debit Note (DN)',
};

function requiredPartyType(type: VoucherType): 'Customer' | 'Supplier' | null {
  if (type === 'SI' || type === 'CN' || type === 'RV') return 'Customer';
  if (type === 'PI' || type === 'DN' || type === 'PV') return 'Supplier';
  return null;
}

interface LineDraft {
  itemId: string;
  description: string;
  qty: number;
  rate: string;
  discPct: number;
  vatPct: number;
}

interface JournalDraft {
  accountId: string;
  debit: string;
  credit: string;
  narration: string;
}

const emptyLine = (): LineDraft => ({ itemId: '', description: '', qty: 1, rate: '0.00', discPct: 0, vatPct: 5 });
const emptyJournalRow = (): JournalDraft => ({ accountId: '', debit: '', credit: '', narration: '' });

const cellInput =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300';

function moneyInputValue(raw: string) {
  return formatWithSeparators(raw);
}

function onMoneyChange(setter: (v: string) => void) {
  return (e: React.ChangeEvent<HTMLInputElement>) => setter(stripSeparators(e.target.value));
}

interface ApiAccount {
  _id: string;
  code: string;
  name: string;
  group: string;
  isSystem?: boolean;
}

interface ApiParty {
  _id: string;
  name: string;
  type: string;
}

interface ApiItem {
  _id: string;
  name: string;
  price: number;
  vatRate: number;
}

interface FieldErrors {
  [key: string]: string[];
}

export function VoucherFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id: editId } = useParams<{ id: string }>();
  const isEdit = Boolean(editId);
  const activeBranchId = useAuthStore((s) => s.activeBranchId);

  const [type, setType] = useState<VoucherType>('SI');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [partyId, setPartyId] = useState('');
  const [cashBankAccountId, setCashBankAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);
  const [journalRows, setJournalRows] = useState<JournalDraft[]>([emptyJournalRow(), emptyJournalRow()]);
  const [version, setVersion] = useState<number | null>(null);
  const [voucherStatus, setVoucherStatus] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loadingEdit, setLoadingEdit] = useState(isEdit);

  const { data: nextNumData } = useQuery({
    queryKey: ['next-number', activeBranchId, type],
    queryFn: async () => (await http.get<{ number: string }>('/api/vouchers/next-number', { params: { type } })).data,
    enabled: Boolean(activeBranchId) && !isEdit,
  });

  const { data: partiesData } = useQuery({
    queryKey: ['parties', activeBranchId],
    queryFn: async () => (await http.get<{ items: ApiParty[] }>('/api/parties')).data,
    enabled: Boolean(activeBranchId),
  });

  const { data: accountsData } = useQuery({
    queryKey: ['accounts', activeBranchId],
    queryFn: async () => (await http.get<{ items: ApiAccount[] }>('/api/accounts')).data,
    enabled: Boolean(activeBranchId),
  });

  const { data: itemsData } = useQuery({
    queryKey: ['items', activeBranchId],
    queryFn: async () => (await http.get<{ items: ApiItem[] }>('/api/items')).data,
    enabled: Boolean(activeBranchId) && ITEM_TYPES.includes(type),
  });

  const { data: editData } = useQuery({
    queryKey: ['voucher', editId],
    queryFn: async () =>
      (
        await http.get<{
          voucher: {
            _id: string;
            type: VoucherType;
            status: string;
            date: string;
            version: number;
            partyId?: string;
            cashBankAccountId?: string;
            narration?: string;
            totals: { totalMinor: number };
            lines: Array<{
              itemId?: string;
              description?: string;
              qty: number;
              rateMinor: number;
              discPct: number;
              vatPct: number;
            }>;
            journalRows: Array<{ accountId: string; debit: number; credit: number; narration?: string }>;
          };
        }>(`/api/vouchers/${editId}`)
      ).data,
    enabled: isEdit && Boolean(editId),
  });

  useEffect(() => {
    if (!editData) return;
    const v = editData.voucher;
    setType(v.type);
    setDate(new Date(v.date).toISOString().slice(0, 10));
    setPartyId(v.partyId ?? '');
    setCashBankAccountId(v.cashBankAccountId ?? '');
    setNarration(v.narration ?? '');
    setVersion(v.version);
    setVoucherStatus(v.status);
    if (ITEM_TYPES.includes(v.type) && v.lines.length > 0) {
      setLines(
        v.lines.map((l) => ({
          itemId: l.itemId ?? '',
          description: l.description ?? '',
          qty: l.qty,
          rate: fromMinorUnits(l.rateMinor),
          discPct: l.discPct ?? 0,
          vatPct: l.vatPct ?? 0,
        })),
      );
    }
    if (v.type === 'JV' && v.journalRows.length > 0) {
      setJournalRows(
        v.journalRows.map((r) => ({
          accountId: String(r.accountId),
          debit: r.debit ? fromMinorUnits(r.debit) : '',
          credit: r.credit ? fromMinorUnits(r.credit) : '',
          narration: r.narration ?? '',
        })),
      );
    }
    if (RECEIPT_TYPES.includes(v.type)) {
      setAmount(fromMinorUnits(v.totals.totalMinor));
    }
    setLoadingEdit(false);
  }, [editData]);

  const partyTypeNeeded = requiredPartyType(type);
  const parties = useMemo(
    () => (partiesData?.items ?? []).filter((p) => !partyTypeNeeded || p.type === partyTypeNeeded),
    [partiesData, partyTypeNeeded],
  );

  const cashBankAccounts = useMemo(() => {
    const all = accountsData?.items ?? [];
    const named = all.filter((a) => /cash|bank/i.test(a.name));
    return named.length > 0 ? named : all.filter((a) => a.group === 'Asset');
  }, [accountsData]);

  const isItemType = ITEM_TYPES.includes(type);
  const isReceiptType = RECEIPT_TYPES.includes(type);
  const isJournal = type === 'JV';

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        isItemType
          ? lines.map((l) => ({
              qty: Number(l.qty) || 0,
              rateMinor: toMinorUnits(stripSeparators(l.rate || '0')),
              discPct: Number(l.discPct) || 0,
              vatPct: Number(l.vatPct) || 0,
            }))
          : [],
      ),
    [lines, isItemType],
  );

  const journalDebit = journalRows.reduce((s, r) => s + toMinorUnits(stripSeparators(r.debit || '0')), 0);
  const journalCredit = journalRows.reduce((s, r) => s + toMinorUnits(stripSeparators(r.credit || '0')), 0);
  const journalDiff = journalDebit - journalCredit;

  function fieldError(key: string): string | undefined {
    const messages = fieldErrors[`body.${key}`] ?? fieldErrors[key];
    return messages?.[0];
  }

  const saveMutation = useMutation({
    mutationFn: async (post: boolean) => {
      const base = {
        date: new Date(date).toISOString(),
        partyId: partyId || undefined,
        cashBankAccountId: cashBankAccountId || undefined,
        narration: narration || undefined,
      };
      let payload: Record<string, unknown>;
      if (isJournal) {
        payload = {
          ...base,
          lines: [],
          journalRows: journalRows
            .filter((r) => r.accountId && (stripSeparators(r.debit) || stripSeparators(r.credit)))
            .map((r) => ({
              accountId: r.accountId,
              debit: toMinorUnits(stripSeparators(r.debit || '0')),
              credit: toMinorUnits(stripSeparators(r.credit || '0')),
              narration: r.narration || undefined,
            })),
        };
      } else if (isReceiptType) {
        payload = {
          ...base,
          amountMinor: toMinorUnits(stripSeparators(amount || '0')),
          lines: [],
          journalRows: [],
        };
      } else {
        payload = {
          ...base,
          lines: lines.map((l) => ({
            itemId: l.itemId || undefined,
            description: l.description,
            qty: Number(l.qty) || 0,
            rateMinor: toMinorUnits(stripSeparators(l.rate || '0')),
            discPct: Number(l.discPct) || 0,
            vatPct: Number(l.vatPct) || 0,
          })),
        };
      }

      if (isEdit) {
        const res = await http.patch(`/api/vouchers/${editId}`, { ...payload, version });
        return res.data;
      }
      const res = await http.post('/api/vouchers', { type, ...payload, post });
      return res.data;
    },
    onSuccess: (data: { voucher: { _id: string } }) => {
      queryClient.invalidateQueries({ queryKey: ['vouchers'] });
      navigate(`/vouchers/${data.voucher._id}`);
    },
    onError: (err: unknown) => {
      const axiosErr = err as {
        response?: { data?: { error?: { message?: string; fields?: FieldErrors } } };
      };
      setError(axiosErr?.response?.data?.error?.message || 'Failed to save voucher');
      setFieldErrors(axiosErr?.response?.data?.error?.fields ?? {});
    },
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Insert' && isItemType) {
        e.preventDefault();
        setLines((prev) => [...prev, emptyLine()]);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!saveMutation.isPending) saveMutation.mutate(true);
      } else if (e.key === 'Escape') {
        if (window.confirm('Discard changes?')) navigate('/vouchers');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveMutation.isPending, isItemType]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    saveMutation.mutate(true);
  }

  if (loadingEdit) {
    return <p className="text-sm text-slate-500">Loading voucher...</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isEdit ? `Edit ${editData?.voucher.type ?? ''} Voucher` : 'New Voucher'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isEdit
              ? 'Changes replace the ledger entries and increase the version'
              : 'Number is assigned automatically when saved'}
          </p>
        </div>
        {!isEdit && (
          <Badge tone="info" className="w-fit font-mono text-sm">
            Next: {nextNumData?.number ?? '...'}
          </Badge>
        )}
        {isEdit && voucherStatus && <Badge tone="info">{voucherStatus}</Badge>}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {Object.keys(fieldErrors).length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <div className="font-medium">Please fix the following:</div>
          <ul className="mt-1 list-inside list-disc">
            {Object.entries(fieldErrors).map(([k, msgs]) => (
              <li key={k}>
                <span className="font-mono text-xs">{k.replace(/^body\.?/, '')}</span>: {msgs.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Voucher Type</span>
            {isEdit ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                {TYPE_LABELS[type]}
              </div>
            ) : (
              <Select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as VoucherType);
                  setPartyId('');
                  setCashBankAccountId('');
                }}
                className="w-full"
              >
                {ALL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            )}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Date</span>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {fieldError('date') && <span className="mt-1 block text-xs text-red-600">{fieldError('date')}</span>}
          </label>
          {!isJournal && (
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Party {partyTypeNeeded ? `(${partyTypeNeeded})` : ''}
              </span>
              <Select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                required={!isEdit}
                className={`w-full ${fieldError('partyId') ? 'border-red-400' : ''}`}
              >
                <option value="">Select party...</option>
                {parties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.type})
                  </option>
                ))}
              </Select>
              {fieldError('partyId') && (
                <span className="mt-1 block text-xs text-red-600">{fieldError('partyId')}</span>
              )}
            </label>
          )}
          {isReceiptType && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Amount</span>
                <Input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={moneyInputValue(amount)}
                  onChange={onMoneyChange(setAmount)}
                  className="text-right tnum"
                />
                {fieldError('amountMinor') && (
                  <span className="mt-1 block text-xs text-red-600">{fieldError('amountMinor')}</span>
                )}
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Cash / Bank Account</span>
                <Select
                  value={cashBankAccountId}
                  onChange={(e) => setCashBankAccountId(e.target.value)}
                  required={!isEdit}
                  className={`w-full ${fieldError('cashBankAccountId') ? 'border-red-400' : ''}`}
                >
                  <option value="">Select account...</option>
                  {cashBankAccounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.code} - {a.name}
                    </option>
                  ))}
                </Select>
                {fieldError('cashBankAccountId') && (
                  <span className="mt-1 block text-xs text-red-600">{fieldError('cashBankAccountId')}</span>
                )}
              </label>
            </>
          )}
        </div>
      </div>

      {isItemType && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="w-20 px-3 py-3">Qty</th>
                  <th className="w-32 px-3 py-3">Rate</th>
                  <th className="w-20 px-3 py-3">Disc %</th>
                  <th className="w-20 px-3 py-3">VAT %</th>
                  <th className="w-24 px-3 py-3 text-right">Net</th>
                  <th className="w-24 px-3 py-3 text-right">VAT</th>
                  <th className="w-24 px-3 py-3 text-right">Total</th>
                  <th className="w-10 px-2 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((line, idx) => (
                  <tr key={idx}>
                    <td className="w-44 px-3 py-2">
                      <Select
                        value={line.itemId}
                        onChange={(e) => {
                          const itemId = e.target.value;
                          const item = (itemsData?.items ?? []).find((i) => i._id === itemId);
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? {
                                    ...l,
                                    itemId,
                                    description: item ? item.name : l.description,
                                    rate: item ? fromMinorUnits(item.price) : l.rate,
                                    vatPct: item ? item.vatRate : l.vatPct,
                                  }
                                : l,
                            ),
                          );
                        }}
                        className="w-full"
                      >
                        <option value="">— Custom —</option>
                        {(itemsData?.items ?? []).map((item) => (
                          <option key={item._id} value={item._id}>
                            {item.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={line.description}
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l)))
                        }
                        placeholder="Item description"
                        className={cellInput}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={line.qty}
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, qty: Number(e.target.value) } : l)))
                        }
                        className={`${cellInput} text-right`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        inputMode="decimal"
                        value={moneyInputValue(line.rate)}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, rate: stripSeparators(e.target.value) } : l)),
                          )
                        }
                        className={`${cellInput} text-right tnum`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={line.discPct}
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, discPct: Number(e.target.value) } : l)))
                        }
                        className={`${cellInput} text-right`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={line.vatPct}
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, vatPct: Number(e.target.value) } : l)))
                        }
                        className={`${cellInput} text-right`}
                      />
                    </td>
                    <td className="tnum px-3 py-2 text-right text-sm text-slate-700">
                      {fromMinorUnits(totals.lines[idx]?.netMinor ?? 0)}
                    </td>
                    <td className="tnum px-3 py-2 text-right text-sm text-slate-700">
                      {fromMinorUnits(totals.lines[idx]?.vatMinor ?? 0)}
                    </td>
                    <td className="tnum px-3 py-2 text-right text-sm font-medium text-slate-900">
                      {fromMinorUnits(totals.lines[idx]?.totalMinor ?? 0)}
                    </td>
                    <td className="px-2 py-2">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          aria-label="Remove line"
                        >
                          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isReceiptType && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mx-auto max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Amount</span>
              <span className="tnum font-medium text-slate-900">
                {amount ? fromMinorUnits(toMinorUnits(stripSeparators(amount))) : '0.00'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Posts Dr {type === 'RV' ? 'Cash/Bank' : 'Supplier'} / Cr {type === 'RV' ? 'Customer' : 'Cash/Bank'} for
              the full amount.
            </p>
          </div>
        </div>
      )}

      {isJournal && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">Account</th>
                  <th className="w-36 px-3 py-3">Debit</th>
                  <th className="w-36 px-3 py-3">Credit</th>
                  <th className="px-3 py-3">Narration</th>
                  <th className="w-10 px-2 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {journalRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <Select
                        value={row.accountId}
                        onChange={(e) =>
                          setJournalRows((prev) => prev.map((r, i) => (i === idx ? { ...r, accountId: e.target.value } : r)))
                        }
                        className="w-full"
                      >
                        <option value="">Select account...</option>
                        {(accountsData?.items ?? []).map((a) => (
                          <option key={a._id} value={a._id}>
                            {a.code} - {a.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        inputMode="decimal"
                        placeholder="0.00"
                        value={moneyInputValue(row.debit)}
                        onChange={(e) =>
                          setJournalRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, debit: stripSeparators(e.target.value) } : r)),
                          )
                        }
                        className={`${cellInput} text-right tnum`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        inputMode="decimal"
                        placeholder="0.00"
                        value={moneyInputValue(row.credit)}
                        onChange={(e) =>
                          setJournalRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, credit: stripSeparators(e.target.value) } : r)),
                          )
                        }
                        className={`${cellInput} text-right tnum`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={row.narration}
                        onChange={(e) =>
                          setJournalRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, narration: e.target.value } : r)),
                          )
                        }
                        placeholder="Optional"
                        className={cellInput}
                      />
                    </td>
                    <td className="px-2 py-2">
                      {journalRows.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setJournalRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          aria-label="Remove row"
                        >
                          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setJournalRows((prev) => [...prev, emptyJournalRow()])}
              className="w-fit"
            >
              + Add Row
            </Button>
            <div className="flex items-center gap-4">
              <span className="text-slate-500">
                Dr <span className="tnum font-medium text-slate-900">{fromMinorUnits(journalDebit)}</span>
              </span>
              <span className="text-slate-500">
                Cr <span className="tnum font-medium text-slate-900">{fromMinorUnits(journalCredit)}</span>
              </span>
              <Badge tone={journalDiff === 0 ? 'success' : 'danger'}>
                {journalDiff === 0 ? 'Balanced' : `Diff ${fromMinorUnits(Math.abs(journalDiff))}`}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {isItemType && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono">Insert</kbd> add
              line
            </span>
            <span>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono">Ctrl+S</kbd>{' '}
              {isEdit ? 'save' : 'post'}
            </span>
            <span>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono">Esc</kbd> discard
            </span>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setLines((prev) => [...prev, emptyLine()])}
          >
            + Add Line
          </Button>
        </>
      )}

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Narration</span>
            <Input
              placeholder="Optional notes for this voucher..."
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          {isItemType && (
            <div className="space-y-1 text-sm">
              <div className="flex justify-between gap-8 sm:justify-end">
                <span className="text-slate-500">Net</span>
                <span className="tnum font-medium text-slate-900">{fromMinorUnits(totals.netMinor)}</span>
              </div>
              <div className="flex justify-between gap-8 sm:justify-end">
                <span className="text-slate-500">VAT</span>
                <span className="tnum font-medium text-slate-900">{fromMinorUnits(totals.vatMinor)}</span>
              </div>
              <div className="flex justify-between gap-8 border-t border-slate-200 pt-1 sm:justify-end">
                <span className="font-semibold text-slate-900">Total</span>
                <span className="tnum text-lg font-bold text-slate-900">{fromMinorUnits(totals.totalMinor)}</span>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            {!isEdit && (
              <Button
                type="button"
                variant="secondary"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate(false)}
              >
                Save Draft
              </Button>
            )}
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Post'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
