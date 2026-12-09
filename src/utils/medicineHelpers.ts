// src/utils/medicineHelpers.ts
import { getBackendUrl } from '../config';
import type { MedicineItem, MedicineRetailerInfo } from '../types/patient';

export const FALLBACK_MEDICINE_IMAGE =
  'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?q=80&w=1169&auto=format&fit=crop';

export function resolveMedicineImageUrl(imgPath?: string | null): string | null {
  if (!imgPath) return null;
  const trimmed = imgPath.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(trimmed)) {
    const rest = trimmed.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, '');
    const clean = rest.startsWith('/') ? rest : `/${rest}`;
    return `${getBackendUrl()}${clean}`;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const clean = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${getBackendUrl()}${clean}`;
}

export function getMedicineThumbUrl(medicine?: Partial<MedicineItem> | null): string | null {
  if (!medicine) return FALLBACK_MEDICINE_IMAGE;
  const first = (medicine.images || []).filter(Boolean)[0] || medicine.image;
  return resolveMedicineImageUrl(first) || FALLBACK_MEDICINE_IMAGE;
}

export function getRetailerDisplayName(
  retailer?: MedicineRetailerInfo | string | null
): string {
  if (!retailer || typeof retailer === 'string') return 'JeevanHub Verified Pharmacy';
  if (retailer.BusinessName && retailer.BusinessName.trim()) {
    return retailer.BusinessName.trim();
  }
  const full = `${retailer.firstName || ''} ${retailer.lastName || ''}`.trim();
  return full || 'JeevanHub Verified Pharmacy';
}

export function isRetailerVerified(
  retailer?: MedicineRetailerInfo | string | null
): boolean {
  if (!retailer || typeof retailer === 'string') return false;
  return Boolean(retailer.adminVerification?.isVerified);
}

export function formatInr(amount?: number | null): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${num.toFixed(2)}`;
}

