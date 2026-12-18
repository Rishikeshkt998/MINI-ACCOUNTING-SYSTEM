import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';

interface Tax {
  _id: string;
  name: string;
  rate: number;
}

export function TaxesPage() {
  const queryClient = useQueryClient();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canManage = useAuthStore((s) => s.hasPermission('master.manage'));
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [rate, setRate] = useState('5');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['taxes', activeBranchId],
    queryFn: async () => (await http.get<{ items: Tax[] }>('/api/taxes')).data,
    enabled: Boolean(activeBranchId),
  });

  const createMutation = useMutation({
    mutationFn: async () => (await http.post('/api/taxes', { name, rate: Number(rate) || 0 })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxes'] });
      setShowForm(false);
      setName('');
      setRate('5');
      setError('');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e?.response?.data?.error?.message || 'Failed to create tax');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Taxes</h1>
          <p className="mt-1 text-sm text-slate-500">Tax rates available on invoice lines</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : '+ New Tax'}</Button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. VAT 5%" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Rate %</span>
              <Input
                type="number"
                min={0}
                max={100}
                step="any"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="text-right"
                required
              />
            </label>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Tax'}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading taxes...</p>}
        {data && data.items.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No taxes found.</p>}
        {data && data.items.length > 0 && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-900">{t.name}</td>
                  <td className="tnum px-5 py-3 text-right text-slate-700">{t.rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
