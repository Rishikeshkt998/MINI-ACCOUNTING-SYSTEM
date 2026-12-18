import axios from 'axios';
import { useAuthStore } from './authStore';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  withCredentials: true,
});

http.interceptors.request.use((config) => {
  const { accessToken, activeBranchId } = useAuthStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeBranchId) {
    config.headers['x-branch-id'] = activeBranchId;
  }
  return config;
});

let refreshingPromise: Promise<string> | null = null;

http.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry && !original.url?.includes('/api/auth/')) {
      original._retry = true;
      try {
        if (!refreshingPromise) {
          refreshingPromise = http
            .post<{ accessToken: string }>('/api/auth/refresh')
            .then((r) => {
              useAuthStore.getState().setAccessToken(r.data.accessToken);
              return r.data.accessToken;
            })
            .finally(() => {
              refreshingPromise = null;
            });
        }
        const newToken = await refreshingPromise;
        original.headers.Authorization = `Bearer ${newToken}`;
        return http(original);
      } catch {
        useAuthStore.getState().setSessionExpired(true);
      }
    }
    return Promise.reject(err);
  },
);
