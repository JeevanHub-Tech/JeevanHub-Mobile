// src/store/authStore.ts
import { create } from 'zustand';
import { authApi } from '../api/auth';
import { loadRuntimeBackendUrl } from '../config';
import { User, UserRole } from '../types/auth';
import { storage } from '../utils/storage';

interface AuthState {
  user: User | null;
  token: string | null;
  role: UserRole | null;
  isLoading: boolean;
  isBootstrapping: boolean;
  bootstrapNetworkError: string | null;
  error: string | null;

  // Actions
  login: (email: string, password: string, role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  bootstrap: () => Promise<void>;
  setAuth: (token: string, user: User) => Promise<void>;
  updateToken: (token: string) => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  role: null,
  isLoading: false,
  isBootstrapping: true,
  bootstrapNetworkError: null,
  error: null,

  clearError: () => set({ error: null }),

  login: async (email: string, password: string, role: UserRole) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authApi.login(email, password, role);
      await storage.setItem('token', data.token);
      await storage.setItem('role', role);

      const mergedUser: User = {
        ...data.user,
        forcePasswordReset:
          data.forcePasswordReset ?? data.user?.forcePasswordReset ?? false,
      };

      set({
        token: data.token,
        user: mergedUser,
        role: role,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      set({
        isLoading: false,
        error: err.message || 'Login failed. Please check your credentials.',
      });
      throw err;
    }
  },

  setAuth: async (token: string, user: User) => {
    await storage.setItem('token', token);
    await storage.setItem('role', user.role);

    set({
      token,
      user,
      role: user.role,
      isLoading: false,
      error: null,
    });
  },

  updateToken: async (token: string) => {
    await storage.setItem('token', token);
    set({ token });
  },

  updateUser: (updates: Partial<User>) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : null,
    }));
  },

  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      await storage.removeItem('token');
      await storage.removeItem('role');
      set({
        token: null,
        user: null,
        role: null,
        error: null,
      });
    }
  },

  bootstrap: async () => {
    set({ bootstrapNetworkError: null });
    try {
      await loadRuntimeBackendUrl();
      const token = await storage.getItem('token');
      const savedRole = (await storage.getItem('role')) as UserRole | null;
      if (token) {
        try {
          const user = await authApi.getCurrentUser();
          set({
            token,
            user,
            role: user.role,
            isBootstrapping: false,
            bootstrapNetworkError: null,
          });
          return;
        } catch (err: any) {
          if (err?.status === 401 || err?.status === 403) {
            await storage.removeItem('token');
            await storage.removeItem('role');
          } else {
            // Preserve valid token across transient offline/cold-start launches
            set({
              token,
              user: null,
              role: savedRole || null,
              isBootstrapping: false,
              bootstrapNetworkError: err?.message || 'Unable to verify session right now.',
            });
            return;
          }
        }
      }
    } catch (e) {
      console.warn('Bootstrap error:', e);
    }
    set({
      token: null,
      user: null,
      role: null,
      isBootstrapping: false,
      bootstrapNetworkError: null,
    });
  },
}));
