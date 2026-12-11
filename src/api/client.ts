// src/api/client.ts
import axios from 'axios';
import { API_TIMEOUT, getBackendUrl } from '../config';
import { storage } from '../utils/storage';

export const apiClient = axios.create({
  baseURL: getBackendUrl(),
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Resolve dynamic backend URL & attach JWT token
apiClient.interceptors.request.use(
  async (config) => {
    config.baseURL = getBackendUrl();
    const token = await storage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Format error messages & handle session expiration
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Only evict credentials on confirmed 401 from server (never on network timeout)
    if (error.response?.status === 401) {
      try {
        const { useAuthStore } = await import('../store/authStore');
        const logout = useAuthStore.getState().logout;
        if (logout) {
          await logout();
        }
      } catch (logoutErr) {
        console.warn('Failed to auto-logout on 401:', logoutErr);
      }
    }

    const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;
    const targetUrl = error.config?.baseURL || getBackendUrl();
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
        ? isDevRuntime
          ? `Request timed out connecting to ${targetUrl}. Please wait a moment and retry.`
          : 'Request timed out. Please wait a moment and try again.'
        : error.message === 'Network Error' || error.code === 'ERR_NETWORK'
          ? isDevRuntime
            ? `Unable to reach JeevanHub server (${targetUrl}). Check internet/DNS or tap the Server link below.`
            : 'Unable to reach JeevanHub server. Please check your internet connection and try again.'
          : error.message) ||
      'An unexpected network error occurred';
    const wrapped: any = new Error(message);
    wrapped.status = error.response?.status;
    wrapped.isNetworkError = !error.response;
    return Promise.reject(wrapped);
  }
);
