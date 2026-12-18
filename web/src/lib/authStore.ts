import { create } from 'zustand';

export interface Membership {
  branchId: { _id: string; name: string; code: string; currency: string };
  roleId: { _id: string; name: string; permissions: string[] };
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  companyId: string;
  memberships: Membership[];
}

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  activeBranchId: string | null;
  sessionExpired: boolean;
  setAuth: (accessToken: string, user: AuthUser) => void;
  setAccessToken: (accessToken: string) => void;
  setActiveBranch: (branchId: string) => void;
  setSessionExpired: (expired: boolean) => void;
  logout: () => void;
  hasPermission: (perm: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  activeBranchId: null,
  sessionExpired: false,

  setAuth: (accessToken, user) =>
    set({
      accessToken,
      user,
      activeBranchId: user.memberships[0]?.branchId._id ?? null,
      sessionExpired: false,
    }),

  setAccessToken: (accessToken) => set({ accessToken, sessionExpired: false }),

  setActiveBranch: (branchId) => set({ activeBranchId: branchId }),

  setSessionExpired: (sessionExpired) => set({ sessionExpired }),

  logout: () =>
    set({
      accessToken: null,
      user: null,
      activeBranchId: null,
      sessionExpired: false,
    }),

  hasPermission: (perm) => {
    const { user, activeBranchId } = get();
    if (!user || !activeBranchId) return false;
    const membership = user.memberships.find((m) => m.branchId._id === activeBranchId);
    return membership?.roleId.permissions.includes(perm) ?? false;
  },
}));
