import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatWithSeparators, fromMinorUnits, stripSeparators, toMinorUnits } from '@mini-accounting/shared';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';

interface Item {
  _id: string;
  name: string;
  price: number;
  vatRate: number;
}

export function ItemsPage() {
  const queryClient = useQueryClient();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canManage = useAuthStore((s) => s.hasPermission('master.manage'));
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [vatRate, setVatRate] = useState('5');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['items', activeBranchId],
    queryFn: async () => (await http.get<{ items: Item[] }>('/api/items')).data,
    enabled: Boolean(activeBranchId),
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await http.post('/api/items', {
          name,
          price: toMinorUnits(stripSeparators(price || '0')),
          vatRate: Number(vatRate) || 0,
        })
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setShowForm(false);
      setName('');
      setPrice('');
      setVatRate('5');
      setError('');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e?.response?.data?.error?.message || 'Failed to create item');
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Items</h1>
          <p className="mt-1 text-sm text-slate-500">Products and services with default price and VAT</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : '+ New Item'}</Button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Price</span>
              <Input
                inputMode="decimal"
                placeholder="0.00"
                value={formatWithSeparators(price)}
                onChange={(e) => setPrice(stripSeparators(e.target.value))}
                className="text-right tnum"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">VAT %</span>
              <Input
                type="number"
                min={0}
                max={100}
                step="any"
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
                className="text-right"
              />
            </label>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Item'}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading items...</p>}
        {data && data.items.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">No items yet.</p>
        )}
        {data && data.items.length > 0 && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3 text-right">VAT %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{item.name}</td>
                    <td className="tnum px-5 py-3 text-right text-slate-700">{fromMinorUnits(item.price)}</td>
                    <td className="tnum px-5 py-3 text-right text-slate-700">{item.vatRate}%</td>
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
