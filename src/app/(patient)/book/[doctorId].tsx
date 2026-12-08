// src/app/(patient)/book/[doctorId].tsx
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Salad,
  ShieldCheck,
  User,
  Video,
} from 'lucide-react-native';
import { patientApi } from '../../../api/patient';
import { BACKEND_URL } from '../../../config';
import { Button } from '../../../components/ui/Button';
import { Colors } from '../../../constants/theme';
import { useAuthStore } from '../../../store/authStore';
import { DoctorProfile, DoctorSlotOption } from '../../../types/patient';

interface DateOption {
  dateStr: string; // YYYY-MM-DD
  dayName: string; // Mon, Tue
  dayNum: string; // 29, 30
  isToday: boolean;
}

const isSlotPastForDate = (dateStr: string, startTime: string): boolean => {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;
  if (dateStr !== todayStr) return false;
  const m = String(startTime || '').trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return false;
  let hours = Number(m[1]);
  const minutes = Number(m[2]);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  const slotDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    hours,
    minutes
  );
  return slotDate.getTime() <= Date.now();
};

export default function BookAppointmentScreen() {
  const router = useRouter();
  const { doctorId } = useLocalSearchParams<{ doctorId: string }>();
  const { user } = useAuthStore();

  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  // Booking selections
  const [dateList, setDateList] = useState<DateOption[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<DoctorSlotOption[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [consultationType, setConsultationType] = useState<'Online' | 'In-Person'>('Online');
  const [includeDietPlan, setIncludeDietPlan] = useState(false);
  const [symptoms, setSymptoms] = useState('');

  // Generate next 7 days
  useEffect(() => {
    const dates: DateOption[] = [];
    const today = new Date();

    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNum = String(d.getDate());

      dates.push({
        dateStr,
        dayName,
        dayNum,
        isToday: i === 0,
      });
    }

    setDateList(dates);
    if (dates.length > 0) {
      setSelectedDate(dates[0].dateStr);
    }
  }, []);

  useEffect(() => {
    if (doctorId) {
      loadDoctorInfo(doctorId);
    }
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId || !selectedDate) return;
    let active = true;
    setSlotsLoading(true);
    setSelectedSlotId('');
    patientApi
      .getDoctorSlots(doctorId, selectedDate)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.slots) ? res.slots : [];
        setAvailableSlots(list);
        const firstOpen = list.find(
          (s) =>
            (s.remainingCapacity === undefined || s.remainingCapacity > 0) &&
            !isSlotPastForDate(selectedDate, s.startTime)
        );
        if (firstOpen) {
          setSelectedSlotId(firstOpen._id);
        }
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctorId, selectedDate]);

  const loadDoctorInfo = async (id: string) => {
    try {
      const data = await patientApi.getDoctorById(id);
      setDoctor(data);
    } catch (err) {
      console.error('Error fetching doctor details for booking:', err);
    } finally {
      setLoading(false);
    }
  };

  const selectedSlotObj =
    availableSlots.find((s) => s._id === selectedSlotId) || null;
  const baseSlotFee =
    selectedSlotObj?.fee !== undefined
      ? Number(selectedSlotObj.fee)
      : Number(doctor?.price ?? 500);
  const dietPlanFee =
    doctor?.dietPlanFee !== undefined ? Number(doctor.dietPlanFee) : 299;
  const totalPayable = baseSlotFee + (includeDietPlan ? dietPlanFee : 0);

  const handleConfirmBooking = async () => {
    if (!doctor || !user?.id) {
      Alert.alert('Session Error', 'Please ensure you are logged in.');
      return;
    }

    if (!selectedDate || !selectedSlotObj?._id) {
      Alert.alert(
        'Select Time Slot',
        'Please select an available date and time slot.'
      );
      return;
    }

    if (!doctor.email) {
      Alert.alert(
        'Doctor Info Missing',
        'Unable to verify doctor email. Please go back and try again.'
      );
      return;
    }

    setBookingLoading(true);
    try {
      const doctorRawName = `${doctor.firstName || ''} ${doctor.lastName || ''}`.trim();
      const doctorName = `Dr. ${doctorRawName}`.trim();
      const patientName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Patient';

      let cashfreeOrderId = '';
      let cashfreePaymentId = '';

      if (totalPayable > 0) {
        const cfOrder = await patientApi.createCashfreeOrder({
          amount: Number(totalPayable.toFixed(2)),
          customerName: patientName,
          customerEmail: user.email,
          customerPhone: user.phone,
        });

        if (!cfOrder?.payment_session_id || !cfOrder?.order_id) {
          throw new Error('Could not start Cashfree payment session.');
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
          Alert.alert(
            'Payment Incomplete',
            'Payment was not completed. Your consultation was not booked.'
          );
          return;
        }

        const parsed = Linking.parse(authResult.url);
        const q = parsed.queryParams || {};
        const status = String(q.status || '');
        if (status !== 'success') {
          const msg = q.error
            ? String(q.error)
            : status === 'cancelled'
              ? 'Payment was cancelled. Your consultation was not booked.'
              : 'Payment did not complete. Your consultation was not booked.';
          Alert.alert('Payment Cancelled', msg);
          return;
        }

        cashfreeOrderId = String(q.orderId || cfOrder.order_id);
        cashfreePaymentId = q.cfOrderId
          ? String(q.cfOrderId)
          : cfOrder.cf_order_id
            ? String(cfOrder.cf_order_id)
            : cashfreeOrderId;

        const verifyRes = await patientApi.verifyCashfreePayment(cashfreeOrderId);
        if (!verifyRes?.verified) {
          throw new Error(
            verifyRes?.message || 'Payment could not be verified. Consultation was not booked.'
          );
        }
      }

      const createdBooking = await patientApi.createBooking({
        doctorId: doctor._id,
        doctorName: doctorRawName || doctorName,
        doctorEmail: doctor.email,
        slotId: selectedSlotObj._id,
        dateOfAppointment: selectedDate,
        patientId: user.id,
        email: user.email,
        patientEmail: user.email,
        patientName,
        patientGender: user.gender || 'Other',
        patientAge: user.age,
        patientIllness: symptoms.trim() || 'General Ayurvedic consultation',
        meetLink: 'no',
        amountPaid: totalPayable,
        dietPlanRequested: includeDietPlan,
        dietPlanFee: includeDietPlan ? dietPlanFee : 0,
      });

      if (totalPayable > 0 && cashfreeOrderId) {
        await patientApi.verifyBookingPayment(createdBooking._id, {
          cashfreeOrderId,
          cashfreePaymentId,
        });
      }

      Alert.alert(
        'Appointment Confirmed! 🌿',
        `Your consultation with ${doctorName} is scheduled for ${selectedDate} at ${selectedSlotObj.startTime}.`,
        [
          {
            text: 'View Bookings',
            onPress: () => router.replace('/(patient)/appointments' as any),
          },
        ]
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not schedule appointment. Please try again.';
      Alert.alert('Booking Error', msg);
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.olive} />
          <Text style={styles.loadingText}>Loading doctor schedule...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const doctorName = doctor ? `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim() : 'Doctor';
  const fee = doctor?.price || 500;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Top Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity style={styles.navBackBtn} onPress={() => router.back()} activeOpacity={0.7}>
            <ArrowLeft size={20} color={Colors.inkStrong} />
          </TouchableOpacity>
          <Text style={styles.navTitle}>Schedule Consultation</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Doctor Summary Banner */}
          <View style={styles.doctorBanner}>
            <View style={styles.avatar}>
              <User size={24} color={Colors.cream} />
            </View>
            <View style={styles.bannerInfo}>
              <Text style={styles.doctorNameText}>{doctorName}</Text>
              <Text style={styles.doctorSpecText}>
                {(doctor?.specialization && doctor.specialization.join(' • ')) || 'Ayurveda Specialist'}
              </Text>
            </View>
            <View style={styles.feeBadge}>
              <Text style={styles.feeBadgeVal}>₹{fee}</Text>
            </View>
          </View>

          {/* Consultation Type Selector */}
          <Text style={styles.sectionHeader}>Consultation Mode</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[
                styles.modeCard,
                consultationType === 'Online' && styles.modeCardActive,
              ]}
              onPress={() => setConsultationType('Online')}
              activeOpacity={0.8}
            >
              <Video
                size={20}
                color={consultationType === 'Online' ? Colors.oliveAction : Colors.inkMuted}
              />
              <Text
                style={[
                  styles.modeCardTitle,
                  consultationType === 'Online' && styles.modeCardTitleActive,
                ]}
              >
                Video Consult
              </Text>
              <Text style={styles.modeCardDesc}>HD Video call via browser/app</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeCard,
                consultationType === 'In-Person' && styles.modeCardActive,
              ]}
              onPress={() => setConsultationType('In-Person')}
              activeOpacity={0.8}
            >
              <MapPin
                size={20}
                color={consultationType === 'In-Person' ? Colors.oliveAction : Colors.inkMuted}
              />
              <Text
                style={[
                  styles.modeCardTitle,
                  consultationType === 'In-Person' && styles.modeCardTitleActive,
                ]}
              >
                Clinic Visit
              </Text>
              <Text style={styles.modeCardDesc}>At doctor's clinical facility</Text>
            </TouchableOpacity>
          </View>

          {/* Date Selector */}
          <Text style={styles.sectionHeader}>Select Consultation Date</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateScroll}
          >
            {dateList.map((d) => {
              const isSelected = selectedDate === d.dateStr;
              return (
                <TouchableOpacity
                  key={d.dateStr}
                  style={[styles.dateCard, isSelected && styles.dateCardActive]}
                  onPress={() => setSelectedDate(d.dateStr)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.dayName, isSelected && styles.dayTextActive]}>
                    {d.isToday ? 'Today' : d.dayName}
                  </Text>
                  <Text style={[styles.dayNum, isSelected && styles.dayTextActive]}>
                    {d.dayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Time Slot Selector */}
          <Text style={styles.sectionHeader}>Available Time Slots</Text>
          {slotsLoading ? (
            <View style={styles.slotsLoadingBox}>
              <ActivityIndicator size="small" color={Colors.olive} />
              <Text style={styles.slotsLoadingText}>Checking doctor availability...</Text>
            </View>
          ) : availableSlots.length === 0 ? (
            <View style={styles.emptySlotsBox}>
              <Text style={styles.emptySlotsTitle}>No slots available on {selectedDate}</Text>
              <Text style={styles.emptySlotsSub}>
                Please choose another date above to view open consultation slots.
              </Text>
            </View>
          ) : (
            <View style={styles.slotsGrid}>
              {availableSlots.map((slot) => {
                const isSelected = selectedSlotId === slot._id;
                const isFull =
                  slot.remainingCapacity !== undefined && slot.remainingCapacity <= 0;
                const isPast = isSlotPastForDate(selectedDate, slot.startTime);
                const disabled = isFull || isPast;
                return (
                  <TouchableOpacity
                    key={slot._id}
                    style={[
                      styles.slotChip,
                      isSelected && styles.slotChipActive,
                      disabled && styles.slotChipDisabled,
                    ]}
                    onPress={() => !disabled && setSelectedSlotId(slot._id)}
                    disabled={disabled}
                    activeOpacity={0.75}
                  >
                    <Clock
                      size={14}
                      color={
                        disabled
                          ? Colors.inkLight
                          : isSelected
                            ? Colors.cream
                            : Colors.oliveDeep
                      }
                    />
                    <Text
                      style={[
                        styles.slotText,
                        isSelected && styles.slotTextActive,
                        disabled && styles.slotTextDisabled,
                      ]}
                    >
                      {slot.startTime}
                      {isFull ? ' (Full)' : isPast ? ' (Passed)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Optional 7-Day Diet Plan Add-on */}
          <TouchableOpacity
            style={[styles.dietAddonCard, includeDietPlan && styles.dietAddonCardActive]}
            onPress={() => setIncludeDietPlan((v) => !v)}
            activeOpacity={0.8}
          >
            <View style={styles.dietAddonIcon}>
              <Salad size={18} color={Colors.oliveDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.dietAddonTitle}>
                Add 7-Day Ayurvedic Diet Plan (+₹{dietPlanFee})
              </Text>
              <Text style={styles.dietAddonSub}>
                Doctor-customized meal & lifestyle plan after consultation
              </Text>
            </View>
            <View style={[styles.checkBox, includeDietPlan && styles.checkBoxActive]}>
              {includeDietPlan ? <Check size={14} color={Colors.cream} /> : null}
            </View>
          </TouchableOpacity>

          {/* Health Symptoms & Notes */}
          <Text style={styles.sectionHeader}>Health Notes & Symptoms (Optional)</Text>
          <View style={styles.notesContainer}>
            <TextInput
              style={styles.notesInput}
              placeholder="Describe your health symptoms, past diagnosis, or wellness goals for the doctor..."
              placeholderTextColor={Colors.inkMuted}
              multiline
              numberOfLines={4}
              value={symptoms}
              onChangeText={setSymptoms}
              textAlignVertical="top"
            />
          </View>

          {/* Booking Summary Box */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Consultation Mode</Text>
              <Text style={styles.summaryValue}>{consultationType}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Scheduled Time</Text>
              <Text style={styles.summaryValue}>
                {selectedDate} {selectedSlotObj ? `at ${selectedSlotObj.startTime}` : '(Select slot)'}
              </Text>
            </View>
            {includeDietPlan ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>7-Day Diet Plan</Text>
                <Text style={styles.summaryValue}>₹{dietPlanFee}</Text>
              </View>
            ) : null}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalValue}>₹{totalPayable}</Text>
            </View>
          </View>

          {/* Submit Button */}
          <Button
            title={
              totalPayable > 0
                ? `Book & Pay ₹${totalPayable} (Cashfree)`
                : 'Confirm Free Booking'
            }
            onPress={handleConfirmBooking}
            loading={bookingLoading}
            disabled={!selectedSlotObj}
            size="lg"
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.cream,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.cream,
  },
  navBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  doctorBanner: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.oliveAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerInfo: {
    flex: 1,
  },
  doctorNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  doctorSpecText: {
    fontSize: 12,
    color: Colors.olive,
    marginTop: 2,
  },
  feeBadge: {
    backgroundColor: Colors.sagePale,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  feeBadgeVal: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.inkStrong,
    marginBottom: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  modeCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  modeCardActive: {
    borderColor: Colors.oliveAction,
    backgroundColor: '#f6f8f0',
  },
  modeCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginTop: 8,
    marginBottom: 2,
  },
  modeCardTitleActive: {
    color: Colors.oliveDeep,
  },
  modeCardDesc: {
    fontSize: 11,
    color: Colors.inkMuted,
  },
  dateScroll: {
    gap: 10,
    paddingBottom: 4,
    marginBottom: 20,
  },
  dateCard: {
    width: 64,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  dateCardActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  dayName: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkMuted,
    marginBottom: 4,
  },
  dayNum: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  dayTextActive: {
    color: Colors.cream,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  slotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  slotChipActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  slotText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  slotTextActive: {
    color: Colors.cream,
  },
  slotChipDisabled: {
    backgroundColor: Colors.creamTint,
    borderColor: Colors.border,
    opacity: 0.6,
  },
  slotTextDisabled: {
    color: Colors.inkLight,
  },
  slotsLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  slotsLoadingText: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  emptySlotsBox: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  emptySlotsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginBottom: 4,
  },
  emptySlotsSub: {
    fontSize: 12,
    color: Colors.inkMuted,
    lineHeight: 17,
  },
  dietAddonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  dietAddonCardActive: {
    borderColor: Colors.oliveAction,
    backgroundColor: Colors.sagePale,
  },
  dietAddonIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.creamTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietAddonTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  dietAddonSub: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 2,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  notesContainer: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    marginBottom: 20,
  },
  notesInput: {
    fontSize: 13,
    color: Colors.inkStrong,
    minHeight: 80,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 10,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  submitBtn: {
    marginBottom: 20,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: Colors.inkMuted,
  },
});
