// src/i18n/index.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { storage } from '../utils/storage';
import en from './en.json';
import hi from './hi.json';

export type AppLanguage = 'en' | 'hi';
const LANG_STORAGE_KEY = 'jh_language';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
    },
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export async function loadSavedLanguage(): Promise<AppLanguage> {
  try {
    const saved = await storage.getItem(LANG_STORAGE_KEY);
    const next: AppLanguage = saved === 'hi' ? 'hi' : 'en';
    if (i18n.language !== next) {
      await i18n.changeLanguage(next);
    }
    return next;
  } catch {
    return 'en';
  }
}

export async function setAppLanguage(lang: AppLanguage): Promise<void> {
  await storage.setItem(LANG_STORAGE_KEY, lang);
  await i18n.changeLanguage(lang);
}

export function getCurrentLanguage(): AppLanguage {
  return i18n.language?.startsWith('hi') ? 'hi' : 'en';
}

export default i18n;
