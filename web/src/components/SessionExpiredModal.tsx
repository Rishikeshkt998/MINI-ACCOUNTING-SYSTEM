import { useState, type FormEvent } from 'react';
import { http } from '../lib/http';
import { useAuthStore, type AuthUser } from '../lib/authStore';
import { Button } from './atoms/Button';
import { Input } from './atoms/Input';

export function SessionExpiredModal() {
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!sessionExpired || !user) return null;

  async function handleReLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await http.post<{ accessToken: string; user: AuthUser }>('/api/auth/login', {
        email: user!.email,
        password,
      });
      setAuth(res.data.accessToken, res.data.user);
      setPassword('');
    } catch {
      setError('Invalid password');
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <form
        onSubmit={handleReLogin}
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <h2 className="text-lg font-bold text-slate-900">Session Expired</h2>
        <p className="mt-1 text-sm text-slate-500">
          Re-enter your password for <span className="font-medium text-slate-700">{user.email}</span> to
          continue.
        </p>
        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        <div className="mt-4">
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
            autoComplete="current-password"
          />
        </div>
        <Button type="submit" className="mt-4 w-full">
          Continue
        </Button>
      </form>
    </div>
  );
}
