// src/components/wellness/DietPlanRequestModal.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Salad,
  Stethoscope,
  X,
} from 'lucide-react-native';
import { patientApi } from '../../api/patient';
import { BACKEND_URL } from '../../config';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import type { Appointment } from '../../types/patient';
import {
  getBookingDietFee,
  getBookingDisplayDate,
  getBookingDoctorName,
  isBookingAccepted,
} from '../../utils/wellnessHelpers';

interface DietPlanRequestModalProps {
  visible: boolean;
  onClose: () => void;
  booking?: Appointment | null;
  bookings?: Appointment[];
  onSuccess?: () => void;
  onFindDoctor?: () => void;
}

const EMPTY_BOOKINGS: Appointment[] = [];

export function DietPlanRequestModal({
  visible,
  onClose,
  booking: singleBooking,
  bookings = EMPTY_BOOKINGS,
  onSuccess,
  onFindDoctor,
}: DietPlanRequestModalProps) {
  const eligibleBookings = useMemo(() => {
    if (singleBooking) return [singleBooking];
    return bookings.filter(
      (b) =>
        isBookingAccepted(b) &&
        !(b.dietPlanRequested && b.dietPlanStatus === 'completed')
    );
  }, [singleBooking, bookings]);

  const { user } = useAuthStore();
  const [selectedId, setSelectedId] = useState<string>('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (singleBooking?._id) {
      setSelectedId(singleBooking._id);
    } else if (eligibleBookings.length > 0) {
      setSelectedId(eligibleBookings[0]._id);
    } else {
      setSelectedId('');
    }
  }, [visible, singleBooking?._id, eligibleBookings]);

  const activeBooking = useMemo(
    () =>
      eligibleBookings.find((b) => b._id === selectedId) ||
      eligibleBookings[0] ||
      null,
    [eligibleBookings, selectedId]
  );

  const fee = getBookingDietFee(activeBooking);
  const doctorName = activeBooking ? getBookingDoctorName(activeBooking) : '';

  const handleCashfreePayAndRequest = async () => {
    if (!activeBooking || paying) return;
    setPaying(true);
    try {
      const fullName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim();
      const cfOrder = await patientApi.createCashfreeOrder({
        amount: Number(fee),
        customerName: fullName || undefined,
        customerEmail: user?.email || undefined,
        customerPhone: user?.phone || undefined,
      });

      if (!cfOrder?.payment_session_id || !cfOrder?.order_id) {
        throw new Error('Could not initialize Cashfree payment order.');
      }

      const redirectUri = Linking.createURL('cashfree-callback');
      const qs = new URLSearchParams({
        paymentSessionId: cfOrder.payment_session_id,
        orderId: cfOrder.order_id,
        cfOrderId: cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : '',
        redirectUri,
      }).toString();

      const checkoutUrl = `${BACKEND_URL}/api/payment/mobile-checkout?${qs}`;
      const authResult = await WebBrowser.openAuthSessionAsync(
        checkoutUrl,
        redirectUri
      );

      if (authResult.type !== 'success' || !authResult.url) {
        Alert.alert('Payment Cancelled', 'Payment window was closed before completion.');
        return;
      }

      const parsed = Linking.parse(authResult.url);
      const q = parsed.queryParams || {};
      const status = String(q.status || '');
      if (status !== 'success') {
        const msg = q.error
          ? String(q.error)
          : status === 'cancelled'
            ? 'Payment was cancelled.'
            : 'Payment did not complete.';
        Alert.alert('Payment Not Completed', msg);
        return;
      }

      const verifyRes = await patientApi.verifyCashfreePayment(cfOrder.order_id);
      if (!verifyRes?.verified) {
        throw new Error(verifyRes?.message || 'Payment could not be verified.');
      }

      await patientApi.requestDietPlanPostBooking(activeBooking._id, {
        cashfreeOrderId: cfOrder.order_id,
        cashfreePaymentId: cfOrder.cf_order_id
          ? String(cfOrder.cf_order_id)
          : cfOrder.order_id,
      });

      Alert.alert(
        'Diet Plan Requested',
        `Payment successful! Your Personalized Diet Plan request has been sent to ${doctorName}.`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      Alert.alert(
        'Payment Failed',
        err?.message || 'Could not complete Cashfree payment right now.'
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Salad size={20} color={Colors.oliveAction} />
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>
                Request Doctor-Certified Plan
              </Text>
              <Text style={styles.headerSub}>
                Personalized 7-day Ayurvedic Diet & Yoga review
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X size={20} color={Colors.inkStrong} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {!activeBooking ? (
              <View style={styles.emptyBox}>
                <Stethoscope size={36} color={Colors.olive} />
                <Text style={styles.emptyTitle}>No Eligible Appointments Yet</Text>
                <Text style={styles.emptyDesc}>
                  Book and confirm a consultation with an Ayurvedic doctor first so they can review and certify your diet & yoga plan.
                </Text>
                {onFindDoctor ? (
                  <TouchableOpacity
                    style={styles.findDocBtn}
                    onPress={() => {
                      onClose();
                      onFindDoctor();
                    }}
                  >
                    <Stethoscope size={16} color="#ffffff" />
                    <Text style={styles.findDocBtnText}>Find a Doctor</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <>
                {/* Choose Appointment if multiple */}
                {!singleBooking && eligibleBookings.length > 1 ? (
                  <View style={styles.pickerSection}>
                    <Text style={styles.pickerLabel}>
                      Select Consultation to Attach Request
                    </Text>
                    <View style={styles.bookingOptions}>
                      {eligibleBookings.map((b) => {
                        const selected = b._id === activeBooking._id;
                        return (
                          <TouchableOpacity
                            key={b._id}
                            style={[
                              styles.bookingOptionCard,
                              selected && styles.bookingOptionCardActive,
                            ]}
                            onPress={() => setSelectedId(b._id)}
                          >
                            <View style={styles.bookingOptRow}>
                              <Text style={styles.bookingOptDoctor}>
                                {getBookingDoctorName(b)}
                              </Text>
                              <Text style={styles.bookingOptFee}>
                                ₹{getBookingDietFee(b)}
                              </Text>
                            </View>
                            <View style={styles.bookingOptDateRow}>
                              <Calendar size={12} color={Colors.inkMuted} />
                              <Text style={styles.bookingOptDate}>
                                {getBookingDisplayDate(b)}
                              </Text>
                              {b.dietPlanRequested ? (
                                <Text style={styles.pendingTag}>
                                  • Already Requested ({b.dietPlanStatus || 'pending'})
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* Summary Card */}
                <View style={styles.summaryCard}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Consulting Doctor</Text>
                    <Text style={styles.summaryVal}>{doctorName}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Add-on Service</Text>
                    <Text style={styles.summaryVal}>7-Day Diet & Yoga Review</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryRow}>
                    <Text style={styles.totalLabel}>Consultation Add-on Fee</Text>
                    <Text style={styles.totalVal}>₹{fee}</Text>
                  </View>
                </View>

                {activeBooking.dietPlanRequested &&
                activeBooking.dietPlanStatus === 'pending' ? (
                  <View style={styles.alreadyRequestedBox}>
                    <CheckCircle2 size={18} color={Colors.success} />
                    <Text style={styles.alreadyRequestedText}>
                      A personalized plan request is already pending for this appointment.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.actionsCol}>
                    <Text style={styles.helperNote}>
                      Your doctor will review your Prakriti Dosha, health conditions, and food habits to tailor meals, recipes, cooking notes, and yoga videos.
                    </Text>

                    <TouchableOpacity
                      style={[styles.primaryBtn, paying && styles.disabledBtn]}
                      onPress={handleCashfreePayAndRequest}
                      disabled={paying}
                      activeOpacity={0.85}
                    >
                      {paying ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <CreditCard size={17} color="#ffffff" />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {paying
                          ? 'Processing Payment...'
                          : `Pay ₹${fee} via Cashfree & Request Plan`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  headerSub: {
    fontSize: 12,
    color: Colors.inkMuted,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    maxHeight: 560,
  },
  bodyContent: {
    padding: 18,
    gap: 14,
    paddingBottom: 28,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  emptyDesc: {
    fontSize: 13,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  findDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 6,
  },
  findDocBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  pickerSection: {
    gap: 8,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  bookingOptions: {
    gap: 8,
  },
  bookingOptionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  bookingOptionCardActive: {
    borderColor: Colors.oliveAction,
    backgroundColor: Colors.creamTint,
  },
  bookingOptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bookingOptDoctor: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  bookingOptFee: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  bookingOptDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bookingOptDate: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  pendingTag: {
    fontSize: 11,
    color: Colors.warning,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 2,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  totalVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  alreadyRequestedBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.successBg,
    borderRadius: 12,
    padding: 12,
  },
  alreadyRequestedText: {
    flex: 1,
    fontSize: 12,
    color: Colors.inkStrong,
    lineHeight: 17,
  },
  actionsCol: {
    gap: 10,
  },
  helperNote: {
    fontSize: 12,
    color: Colors.inkMuted,
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.oliveAction,
    borderRadius: 14,
    paddingVertical: 13,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.sagePale,
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  upiBox: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 10,
  },
  upiHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  qrFrame: {
    padding: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qrImg: {
    width: 150,
    height: 150,
  },
  upiIdText: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  openUpiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  openUpiBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  proofSection: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
    gap: 8,
  },
  proofTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  proofGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  proofThumbWrap: {
    position: 'relative',
    width: 62,
    height: 62,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.sagePale,
  },
  proofThumb: {
    width: '100%',
    height: '100%',
  },
  removeProofBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addProofBtn: {
    width: 62,
    height: 62,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addProofText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.oliveAction,
  },
  upiFooterRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.sagePale,
    justifyContent: 'center',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  submitProofBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.oliveAction,
    borderRadius: 12,
    paddingVertical: 11,
  },
  submitProofText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  disabledBtn: {
    opacity: 0.5,
  },
});

