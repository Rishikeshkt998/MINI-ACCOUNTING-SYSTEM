import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http } from '../../lib/http';
import { useAuthStore } from '../../lib/authStore';
import { Badge } from '../../components/atoms/Badge';
import { Button } from '../../components/atoms/Button';

interface Role {
  _id: string;
  name: string;
  permissions: string[];
}

const PERMISSION_GROUPS: Array<{ module: string; permissions: string[] }> = [
  {
    module: 'Vouchers',
    permissions: ['voucher.view', 'voucher.create', 'voucher.post', 'voucher.edit', 'voucher.cancel', 'voucher.delete'],
  },
  { module: 'Masters', permissions: ['master.manage'] },
  { module: 'Reports', permissions: ['report.view', 'report.all_branches'] },
  { module: 'Audit', permissions: ['audit.view'] },
  {
    module: 'Administration',
    permissions: ['period.lock', 'user.manage', 'role.manage', 'branch.manage'],
  },
];

const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((g) => g.permissions);

export function RolesPage() {
  const queryClient = useQueryClient();
  const canManage = useAuthStore((s) => s.hasPermission('role.manage'));
  const [edits, setEdits] = useState<Record<string, Set<string>>>({});
  const [savedRole, setSavedRole] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await http.get<{ items: Role[] }>('/api/roles')).data,
    enabled: canManage,
  });

  useEffect(() => {
    if (!data) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const role of data.items) {
        if (!next[role._id]) next[role._id] = new Set(role.permissions);
      }
      return next;
    });
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async ({ roleId, permissions }: { roleId: string; permissions: string[] }) =>
      (await http.patch(`/api/roles/${roleId}/permissions`, { permissions })).data,
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setSavedRole(vars.roleId);
      setTimeout(() => setSavedRole(null), 2000);
    },
  });

  function toggle(roleId: string, perm: string, checked: boolean) {
    setEdits((prev) => {
      const set = new Set(prev[roleId] ?? []);
      if (checked) set.add(perm);
      else set.delete(perm);
      return { ...prev, [roleId]: set };
    });
  }

  function isDirty(role: Role) {
    const current = edits[role._id];
    if (!current) return false;
    if (current.size !== role.permissions.length) return true;
    return role.permissions.some((p) => !current.has(p));
  }

  if (!canManage) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">You don't have permission to manage roles.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Roles & Permissions</h1>
        <p className="mt-1 text-sm text-slate-500">
          Tick the permissions each role has. Changes apply to every branch using that role.
        </p>
      </div>

      {isLoading && <p className="text-sm text-slate-500">Loading roles...</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        {(data?.items ?? []).map((role) => {
          const current = edits[role._id] ?? new Set<string>();
          const dirty = isDirty(role);
          return (
            <div key={role._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{role.name}</h2>
                {savedRole === role._id ? (
                  <Badge tone="success">Saved</Badge>
                ) : dirty ? (
                  <Badge tone="warning">Unsaved</Badge>
                ) : null}
              </div>
              <div className="space-y-4">
                {PERMISSION_GROUPS.map((group) => (
                  <div key={group.module}>
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {group.module}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {group.permissions.map((perm) => (
                        <label
                          key={perm}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={current.has(perm) || ALL_PERMISSIONS.indexOf(perm) === -1}
                            onChange={(e) => toggle(role._id, perm, e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                          />
                          <span className="font-mono text-xs">{perm}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end">
                <Button
                  disabled={!dirty || saveMutation.isPending}
                  onClick={() =>
                    saveMutation.mutate({ roleId: role._id, permissions: Array.from(current) })
                  }
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save Permissions'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
