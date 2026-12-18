import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';

interface Account {
  _id: string;
  code: string;
  name: string;
  group: 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense';
  isSystem?: boolean;
}

const GROUP_TONES: Record<string, 'info' | 'warning' | 'neutral' | 'success' | 'danger'> = {
  Asset: 'info',
  Liability: 'warning',
  Equity: 'neutral',
  Income: 'success',
  Expense: 'danger',
};

export function AccountsPage() {
  const queryClient = useQueryClient();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canManage = useAuthStore((s) => s.hasPermission('master.manage'));
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState<Account['group']>('Expense');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['accounts', activeBranchId],
    queryFn: async () => (await http.get<{ items: Account[] }>('/api/accounts')).data,
    enabled: Boolean(activeBranchId),
  });

  const createMutation = useMutation({
    mutationFn: async () => (await http.post('/api/accounts', { code, name, group })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setShowForm(false);
      setCode('');
      setName('');
      setError('');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e?.response?.data?.error?.message || 'Failed to create account');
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Chart of Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">Company-wide ledger accounts</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : '+ New Account'}</Button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Code</span>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Group</span>
              <Select
                value={group}
                onChange={(e) => setGroup(e.target.value as Account['group'])}
                className="w-full"
              >
                {(['Asset', 'Liability', 'Equity', 'Income', 'Expense'] as const).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Account'}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading && <p className="p-10 text-center text-sm text-slate-500">Loading accounts...</p>}
        {data && data.items.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">No accounts found.</p>
        )}
        {data && data.items.length > 0 && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Group</th>
                  <th className="px-5 py-3">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-sm font-medium text-slate-900">{a.code}</td>
                    <td className="px-5 py-3 text-slate-700">{a.name}</td>
                    <td className="px-5 py-3">
                      <Badge tone={GROUP_TONES[a.group] ?? 'neutral'}>{a.group}</Badge>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">{a.isSystem ? 'System' : 'Custom'}</td>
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
