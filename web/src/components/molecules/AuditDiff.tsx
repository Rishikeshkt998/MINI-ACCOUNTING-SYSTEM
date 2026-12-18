const SKIP_KEYS = new Set(['_id', 'createdAt', 'updatedAt', '__v', 'idempotencyKey']);
const MAX_LEN = 80;

function fmt(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') {
    const s = JSON.stringify(value);
    return s.length > MAX_LEN ? s.slice(0, MAX_LEN) + '…' : s;
  }
  const s = String(value);
  return s.length > MAX_LEN ? s.slice(0, MAX_LEN) + '…' : s;
}

export function AuditDiff({
  before,
  after,
}: {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}) {
  if (!before && !after) return null;

  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes = [...keys]
    .filter((k) => !SKIP_KEYS.has(k))
    .filter((k) => JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k]))
    .slice(0, 8);

  if (changes.length === 0) return null;

  return (
    <dl className="mt-2 space-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs">
      {changes.map((k) => (
        <div key={k} className="flex flex-wrap gap-x-2">
          <dt className="font-mono font-semibold text-slate-500">{k}</dt>
          <dd className="text-slate-600">
            <span className="text-red-600 line-through">{fmt(before?.[k])}</span>
            <span className="mx-1 text-slate-400">→</span>
            <span className="text-emerald-700">{fmt(after?.[k])}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
