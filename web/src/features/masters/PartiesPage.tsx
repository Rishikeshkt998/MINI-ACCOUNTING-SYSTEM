import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatWithSeparators, fromMinorUnits, stripSeparators, toMinorUnits } from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';

interface Party {
  _id: string;
  type: 'Customer' | 'Supplier';
  name: string;
  creditLimit: number;
  currency: string;
  accountId?: { code: string; name: string } | string;
}

interface Account {
  _id: string;
  code: string;
  name: string;
  group: string;
}

export function PartiesPage() {
  const queryClient = useQueryClient();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canManage = useAuthStore((s) => s.hasPermission('master.manage'));
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState<'Customer' | 'Supplier'>('Customer');
  const [name, setName] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState('AED');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['parties', activeBranchId],
    queryFn: async () => (await http.get<{ items: Party[] }>('/api/parties')).data,
    enabled: Boolean(activeBranchId),
  });

  const { data: accountsData } = useQuery({
    queryKey: ['accounts', activeBranchId],
    queryFn: async () => (await http.get<{ items: Account[] }>('/api/accounts')).data,
    enabled: Boolean(activeBranchId),
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await http.post('/api/parties', {
          type,
          name,
          creditLimit: toMinorUnits(stripSeparators(creditLimit || '0')),
          accountId,
          currency,
        })
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parties'] });
      setShowForm(false);
      setName('');
      setCreditLimit('');
      setAccountId('');
      setError('');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e?.response?.data?.error?.message || 'Failed to create party');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Parties</h1>
          <p className="mt-1 text-sm text-slate-500">Customers and suppliers used on vouchers</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : '+ New Party'}</Button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Type</span>
              <Select value={type} onChange={(e) => setType(e.target.value as 'Customer' | 'Supplier')} className="w-full">
                <option value="Customer">Customer</option>
                <option value="Supplier">Supplier</option>
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Credit Limit</span>
              <Input
                inputMode="decimal"
                placeholder="0.00"
                value={formatWithSeparators(creditLimit)}
                onChange={(e) => setCreditLimit(stripSeparators(e.target.value))}
                className="text-right tnum"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Control Account</span>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required className="w-full">
                <option value="">Select account...</option>
                {(accountsData?.items ?? []).map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.code} - {a.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Currency</span>
              <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} required />
            </label>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Party'}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading parties...</p>}
        {data && data.items.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">No parties yet. Create one to use on vouchers.</p>
        )}
        {data && data.items.length > 0 && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3 text-right">Credit Limit</th>
                  <th className="px-5 py-3">Currency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-5 py-3">
                      <Badge tone={p.type === 'Customer' ? 'info' : 'neutral'}>{p.type}</Badge>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {typeof p.accountId === 'object' && p.accountId
                        ? `${p.accountId.code} - ${p.accountId.name}`
                        : '—'}
                    </td>
                    <td className="tnum px-5 py-3 text-right text-slate-700">
                      {fromMinorUnits(p.creditLimit)}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{p.currency}</td>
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
