import type { SelectHTMLAttributes } from 'react';

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={
        'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ' +
        'transition-colors focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 ' +
        'disabled:bg-slate-50 ' +
        className
      }
    />
  );
}
