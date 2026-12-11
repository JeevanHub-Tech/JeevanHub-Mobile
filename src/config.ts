// src/config.ts
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { storage } from './utils/storage';

const PORT = 5000;
const CUSTOM_BACKEND_STORAGE_KEY = 'custom_backend_url';

const normalizeBaseUrl = (raw?: string | null): string => {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/.+/i.test(trimmed)) return '';
  return trimmed;
};

export const PRODUCTION_BACKEND_URL = 'https://jeevanhub-ht9f.onrender.com';

export const getLocalDevBackendUrl = (): string | null => {
  if (Platform.OS === 'web') {
    return `http://localhost:${PORT}`;
  }

  const debuggerHost = (Constants as any).expoGoConfig?.debuggerHost;
  if (debuggerHost) return `http://${debuggerHost.split(':')[0]}:${PORT}`;

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) return `http://${hostUri.split(':')[0]}:${PORT}`;

  const linkingUri = Constants.linkingUri;
  if (linkingUri && linkingUri.includes('://')) {
    const raw = linkingUri.split('://')[1];
    const host = raw?.split(':')[0];
    if (host && host !== 'exp' && !host.includes('/')) {
      return `http://${host}:${PORT}`;
    }
  }

  return null;
};

/**
 * Resolves the default backend URL:
 * 1. Explicit EXPO_PUBLIC_BACKEND_URL (recommended override)
 * 2. Local Expo LAN IP (:5000) only when EXPO_PUBLIC_USE_LOCAL_BACKEND=true in dev
 * 3. Live Render HTTPS backend by default (works in both APK and Expo Go)
 */
const resolveDefaultBackendUrl = (): string => {
  const envUrl = normalizeBaseUrl(process.env.EXPO_PUBLIC_BACKEND_URL);
  if (envUrl) return envUrl;

  if (
    process.env.EXPO_PUBLIC_USE_LOCAL_BACKEND === 'true' &&
    typeof __DEV__ !== 'undefined' &&
    __DEV__
  ) {
    return getLocalDevBackendUrl() || PRODUCTION_BACKEND_URL;
  }

  return PRODUCTION_BACKEND_URL;
};

export const DEFAULT_BACKEND_URL = resolveDefaultBackendUrl();
let runtimeBackendUrl = DEFAULT_BACKEND_URL;

export const getBackendUrl = (): string => runtimeBackendUrl;

export const BACKEND_URL = DEFAULT_BACKEND_URL;
export const API_TIMEOUT = 45000; // 45 seconds (tolerates Render free-tier cold starts)

export async function loadRuntimeBackendUrl(): Promise<string> {
  const saved = await storage.getItem(CUSTOM_BACKEND_STORAGE_KEY);
  const normalized = normalizeBaseUrl(saved);
  if (normalized) {
    runtimeBackendUrl = normalized;
  }
  return runtimeBackendUrl;
}

export async function setRuntimeBackendUrl(url?: string | null): Promise<string> {
  if (!url || !url.trim()) {
    await storage.removeItem(CUSTOM_BACKEND_STORAGE_KEY);
    runtimeBackendUrl = DEFAULT_BACKEND_URL;
    return runtimeBackendUrl;
  }
  const normalized = normalizeBaseUrl(url);
  if (!normalized) {
    throw new Error('Server URL must start with http:// or https://');
  }
  await storage.setItem(CUSTOM_BACKEND_STORAGE_KEY, normalized);
  runtimeBackendUrl = normalized;
  return runtimeBackendUrl;
}
