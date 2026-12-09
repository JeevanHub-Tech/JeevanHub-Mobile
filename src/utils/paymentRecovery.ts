// src/utils/paymentRecovery.ts
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { patientApi } from '../api/patient';
import { getBackendUrl } from '../config';
import { storage } from './storage';
import type { ShippingAddress } from '../types/patient';

const PENDING_CF_KEY = 'jh_pending_cashfree_order';

export type CashfreeLaunchResult =
  | {
      ok: true;
      cashfreeOrderId: string;
      cashfreePaymentId: string;
    }
  | {
      ok: false;
      cancelled: boolean;
      message: string;
    };

/**
 * Shared Cashfree WebBrowser AuthSession bridge.
 * Also handles the common Android case where a user pays via external UPI app
 * and closes Chrome Custom Tab instead of waiting for deep-link redirect.
 */
export async function launchCashfreeMobileCheckout(params: {
  orderId: string;
  paymentSessionId: string;
  cfOrderId?: string | number;
}): Promise<CashfreeLaunchResult> {
  const redirectUri = Linking.createURL('cashfree-callback');
  const qs = new URLSearchParams({
    paymentSessionId: params.paymentSessionId,
    orderId: params.orderId,
    cfOrderId: params.cfOrderId ? String(params.cfOrderId) : '',
    redirectUri,
  }).toString();

  const checkoutUrl = `${getBackendUrl()}/api/payment/mobile-checkout?${qs}`;
  const authResult = await WebBrowser.openAuthSessionAsync(checkoutUrl, redirectUri);

  let candidateOrderId = params.orderId;
  let candidateCfId = params.cfOrderId ? String(params.cfOrderId) : params.orderId;

  if (authResult.type === 'success' && authResult.url) {
    const parsed = Linking.parse(authResult.url);
    const q = parsed.queryParams || {};
    const status = String(q.status || '');
    candidateOrderId = String(q.orderId || params.orderId);
    if (q.cfOrderId) candidateCfId = String(q.cfOrderId);

    if (status !== 'success') {
      const msg = q.error
        ? String(q.error)
        : status === 'cancelled'
          ? 'Payment was cancelled before completion.'
          : 'Payment did not complete.';
      return { ok: false, cancelled: status === 'cancelled', message: msg };
    }
  } else {
    // Check server directly in case UPI payment settled right as browser closed
    const quickCheck = await patientApi.verifyCashfreePayment(candidateOrderId).catch(() => null);
    if (quickCheck?.verified) {
      return {
        ok: true,
        cashfreeOrderId: candidateOrderId,
        cashfreePaymentId: quickCheck.cfOrderId
          ? String(quickCheck.cfOrderId)
          : candidateCfId,
      };
    }
    return {
      ok: false,
      cancelled: true,
      message: 'Payment window was closed before completion.',
    };
  }

  const verification = await patientApi.verifyCashfreePayment(candidateOrderId);
  if (!verification?.verified) {
    return {
      ok: false,
      cancelled: false,
      message:
        verification?.message ||
        `Payment not verified yet (status: ${verification?.status || 'pending'}).`,
    };
  }

  return {
    ok: true,
    cashfreeOrderId: candidateOrderId,
    cashfreePaymentId: verification.cfOrderId
      ? String(verification.cfOrderId)
      : candidateCfId,
  };
}

export type PendingCashfreeMeta =
  | {
      type: 'consultation';
      bookingId: string;
      cashfreeOrderId: string;
      doctorName?: string;
      selectedDate?: string;
      slotTime?: string;
      createdAt: number;
    }
  | {
      type: 'diet_plan';
      bookingId: string;
      cashfreeOrderId: string;
      doctorName?: string;
      createdAt: number;
    }
  | {
      type: 'medicine_order';
      cashfreeOrderId: string;
      orderPayload: {
        items: Array<{ medicineId: string; quantity: number }>;
        buyer: { firstName: string; lastName: string; type: string };
        shippingAddress: ShippingAddress;
        paymentMethod: 'onlinePayment' | 'cashOnDelivery';
        shippingCharge: number;
        prescriptionUrls?: string[];
        doctorCartId?: string;
      };
      createdAt: number;
    };

export async function savePendingCashfreeOrder(meta: PendingCashfreeMeta): Promise<void> {
  try {
    const serialized = JSON.stringify(meta);
    if (serialized.length < 1900) {
      await storage.setItem(PENDING_CF_KEY, serialized);
    }
  } catch {
    // Non-fatal: webhook handles booking/diet if storage write fails
  }
}

export async function getPendingCashfreeOrder(): Promise<PendingCashfreeMeta | null> {
  try {
    const raw = await storage.getItem(PENDING_CF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingCashfreeMeta;
    // Expire recovery records older than 24h
    if (parsed?.createdAt && Date.now() - parsed.createdAt > 24 * 60 * 60 * 1000) {
      await storage.removeItem(PENDING_CF_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearPendingCashfreeOrder(): Promise<void> {
  await storage.removeItem(PENDING_CF_KEY);
}

/**
 * Checks whether an interrupted Cashfree checkout session actually settled on
 * Cashfree PG and finalizes the consultation, diet plan, or medicine order.
 */
export async function reconcilePendingCashfreeOrder(): Promise<{
  recovered: boolean;
  type?: PendingCashfreeMeta['type'];
  message?: string;
}> {
  const pending = await getPendingCashfreeOrder();
  if (!pending?.cashfreeOrderId) {
    return { recovered: false };
  }

  try {
    const verify = await patientApi.verifyCashfreePayment(pending.cashfreeOrderId);
    if (!verify?.verified) {
      if (verify?.status && verify.status !== 'ACTIVE') {
        await clearPendingCashfreeOrder();
      }
      return { recovered: false };
    }

    const cfPaymentId = verify.cfOrderId
      ? String(verify.cfOrderId)
      : pending.cashfreeOrderId;

    if (pending.type === 'consultation' && pending.bookingId) {
      await patientApi.verifyBookingPayment(pending.bookingId, {
        cashfreeOrderId: pending.cashfreeOrderId,
        cashfreePaymentId: cfPaymentId,
      });
      await clearPendingCashfreeOrder();
      return {
        recovered: true,
        type: 'consultation',
        message: `Your payment for ${pending.doctorName || 'consultation'} was confirmed!`,
      };
    }

    if (pending.type === 'diet_plan' && pending.bookingId) {
      await patientApi.requestDietPlanPostBooking(pending.bookingId, {
        cashfreeOrderId: pending.cashfreeOrderId,
        cashfreePaymentId: cfPaymentId,
      });
      await clearPendingCashfreeOrder();
      return {
        recovered: true,
        type: 'diet_plan',
        message: `Your Personalized Diet Plan request for ${pending.doctorName || 'your consultation'} was confirmed!`,
      };
    }

    if (pending.type === 'medicine_order' && pending.orderPayload) {
      await patientApi.createMedicineOrder({
        ...pending.orderPayload,
        cashfreeOrderId: pending.cashfreeOrderId,
        cashfreePaymentId: cfPaymentId,
      });
      await clearPendingCashfreeOrder();
      return {
        recovered: true,
        type: 'medicine_order',
        message: 'Your pharmacy payment succeeded and your order has been placed!',
      };
    }
  } catch (err: any) {
    // 409 means order/payment was already finalized by parallel webhook/client call
    if (err?.status === 409 || String(err?.message || '').toLowerCase().includes('already')) {
      await clearPendingCashfreeOrder();
      return {
        recovered: true,
        type: pending.type,
        message: 'Your recent Cashfree payment has already been confirmed.',
      };
    }
  }

  return { recovered: false };
}
