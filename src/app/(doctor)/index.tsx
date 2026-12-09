// src/app/(doctor)/index.tsx
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  FileEdit,
  History,
  Landmark,
  LogOut,
  MessageSquareQuote,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Users,
  Video,
} from 'lucide-react-native';
import { doctorApi, normalizeDoctorMediaUrl } from '../../api/doctor';
import { notificationApi } from '../../api/notification';
import { LanguageToggle } from '../../components/ui/LanguageToggle';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { DoctorAppointment } from '../../types/doctor';
import {
  formatBookingDate,
  formatBookingTime,
  getBookingComplaints,
  getBookingFee,
  getBookingMode,
  getBookingStatusLabel,
  isBookingCompleted,
  isBookingOverdue,
  isBookingToday,
  isBookingUpcoming,
} from '../../utils/bookingHelpers';

export default function DoctorHomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, logout, updateUser } = useAuthStore();
  const doctorName = user ? `Dr. ${user.firstName} ${user.lastName || ''}`.trim() : 'Doctor';

  const [bookings, setBookings] = useState<DoctorAppointment[]>([]);
  const [profileData, setProfileData] = useState<any>(null);
  const [averageRating, setAverageRating] = useState('—');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadUnreadNotifications = async () => {
    try {
      const items = await notificationApi.getNotifications();
      setUnreadNotifications(items.filter((n) => !n.isRead).length);
    } catch {
      // Non-blocking badge fetch
    }
  };

  const fetchDashboardData = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      const [bookingsRes, profileRes] = await Promise.all([
        doctorApi.getDoctorBookings(user.id),
        doctorApi.getDoctorProfile(user.id),
      ]);
      setBookings(bookingsRes || []);
      setProfileData(profileRes || null);
      if (profileRes) {
        updateUser(profileRes);
        if (profileRes.rating && Number(profileRes.rating) > 0) {
          setAverageRating(Number(profileRes.rating).toFixed(1));
        }
      }

      loadUnreadNotifications();

      if (user?.email) {
        doctorApi.getDoctorReviews(user.email).then((revs) => {
          if (Array.isArray(revs) && revs.length > 0) {
            const avg = (
              revs.reduce((sum: number, r: any) => sum + Number(r.rating || r.stars || 5), 0) /
              revs.length
            ).toFixed(1);
            setAverageRating(avg);
          } else {
            setAverageRating(
              profileRes?.rating && Number(profileRes.rating) > 0
                ? Number(profileRes.rating).toFixed(1)
                : 'New'
            );
          }
        }).catch(() => {});
      }
    } catch (err) {
      console.error('Error loading doctor dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user?.id]);

  useFocusEffect(
    React.useCallback(() => {
      if (user?.id) loadUnreadNotifications();
    }, [user?.id])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  // ─── Filter Bookings for Today & Queue ─────────────────────────────────────
  const todayBookings = bookings
    .filter((b) => isBookingToday(b) && b.requestAccept !== 'denied' && b.status !== 'cancelled')
    .sort((a, b) => new Date(a.dateOfAppointment || a.date).getTime() - new Date(b.dateOfAppointment || b.date).getTime());

  const todayCompleted = todayBookings.filter((b) => isBookingCompleted(b));
  const todayQueue = todayBookings.filter((b) => !isBookingCompleted(b));
  const overdueToday = todayQueue.filter((b) => isBookingOverdue(b));
  const upcomingToday = todayQueue.filter((b) => !isBookingOverdue(b));

  const activeNextAppointment =
    upcomingToday[0] ||
    overdueToday[0] ||
    bookings.find((b) => isBookingUpcoming(b)) ||
    null;

  const isHeroOverdue = activeNextAppointment ? isBookingOverdue(activeNextAppointment) : false;

  // ─── Dynamic Onboarding & Clinical Readiness Checks ────────────────────────
  const approvalStatus = profileData?.approvalStatus || user?.approvalStatus || 'Pending';
  const isApproved = approvalStatus === 'Approved';
  const isRejected = approvalStatus === 'Rejected';

  const specVal = profileData?.specialization ?? user?.specialization;
  const hasValidSpecialization = Array.isArray(specVal)
    ? specVal.some((s: any) => typeof s === 'string' && s.trim() && s.trim() !== 'Not specified')
    : Boolean(typeof specVal === 'string' && specVal.trim() && specVal.trim() !== 'Not specified');

  const hasProfile = Boolean(
    (profileData?.registrationNumber || user?.registrationNumber) &&
    hasValidSpecialization &&
    (profileData?.education || user?.education) &&
    (profileData?.designation || user?.designation)
  );
  const hasCertificate = Boolean(profileData?.certificate || user?.certificate);

  const hasPayout = Boolean(
    profileData?.upiId ||
    user?.upiId ||
    profileData?.bankDetails?.isSubmitted ||
    profileData?.bankDetails?.accountNumber ||
    user?.bankDetails?.accountNumber
  );

  const rawPrice = profileData?.price ?? user?.price;
  const rawDietFee = profileData?.dietPlanFee ?? user?.dietPlanFee;
  const hasFees =
    Number(rawPrice ?? 0) > 0 ||
    Number(rawDietFee ?? 0) > 0 ||
    Boolean(hasPayout && rawPrice === 0);

  const slotsObj = profileData?.availableSlots || {};
  const totalSlotsCount = Object.values(slotsObj).reduce(
    (acc: number, arr: any) => acc + (Array.isArray(arr) ? arr.length : 0),
    0
  );
  const hasSlots = totalSlotsCount > 0;

  const onboardingSteps = [
    {
      id: 'profile',
      label: 'Doctor Profile & AYUSH Reg.',
      isDone: hasProfile,
      link: '/(doctor)/profile?tab=personal',
      actionText: 'Complete',
    },
    {
      id: 'certificate',
      label: 'AYUSH Degree Certificate',
      isDone: hasCertificate,
      link: '/(doctor)/profile?tab=certificate',
      actionText: 'Upload',
    },
    {
      id: 'fees',
      label: 'Consultation & Diet Fees',
      isDone: hasFees,
      link: '/(doctor)/profile?tab=practice',
      actionText: 'Set Fees',
    },
    {
      id: 'payout',
      label: 'Bank Account or UPI Payout',
      isDone: hasPayout,
      link: '/(doctor)/profile?tab=practice',
      actionText: 'Connect',
    },
    {
      id: 'slots',
      label: 'Weekly Availability Slots',
      isDone: hasSlots,
      link: '/(doctor)/slots',
      actionText: 'Add Slots',
    },
  ];

  const completedStepsCount = onboardingSteps.filter((s) => s.isDone).length;
  const allStepsSubmitted = completedStepsCount === onboardingSteps.length;
  const allOnboardingComplete = allStepsSubmitted && isApproved;
  const heroAvatarUrl = normalizeDoctorMediaUrl(profileData?.profileImage || user?.profileImage);

  const handleStartCall = (appointment: DoctorAppointment) => {
    router.push(`/consultation/${appointment._id}` as any);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.olive} />
        }
      >
        {/* Top Header */}
        <View style={styles.topBar}>
          <View style={styles.headerDoctorInfo}>
            <TouchableOpacity
              style={styles.headerAvatar}
              onPress={() => router.push('/(doctor)/profile' as any)}
              activeOpacity={0.8}
            >
              {heroAvatarUrl ? (
                <Image source={{ uri: heroAvatarUrl }} style={styles.headerAvatarImg} />
              ) : (
                <Stethoscope size={22} color={Colors.oliveDeep} />
              )}
            </TouchableOpacity>
            <View>
              <Text style={styles.greeting}>{t('doctorHome.roleSubtitle')}</Text>
              <Text style={styles.userName}>{doctorName}</Text>
            </View>
          </View>

          <View style={styles.topBarActions}>
            <LanguageToggle compact />
            <TouchableOpacity
              onPress={() => router.push('/notifications' as any)}
              style={styles.notifBtn}
              activeOpacity={0.7}
            >
              <Bell size={20} color={Colors.oliveDeep} />
              {unreadNotifications > 0 ? <View style={styles.notifDot} /> : null}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={logout}
              style={styles.notifBtn}
              activeOpacity={0.7}
              accessibilityLabel="Sign out"
            >
              <LogOut size={18} color={Colors.oliveDeep} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── CLINICAL ONBOARDING & VISIBILITY STEPPER ─────────────────────── */}
        {allOnboardingComplete ? (
          <View style={styles.verifiedLiveBanner}>
            <View style={styles.liveBannerLeft}>
              <View style={styles.liveBadgeDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.liveBannerTitle}>{t('doctorHome.liveTitle')}</Text>
                <Text style={styles.liveBannerDesc}>
                  {t('doctorHome.liveDesc')}
                </Text>
              </View>
            </View>
            <ShieldCheck size={26} color={Colors.success} />
          </View>
        ) : isRejected ? (
          <View style={styles.rejectedCard}>
            <View style={styles.rejectedHeaderRow}>
              <ShieldAlert size={20} color={Colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rejectedTitle}>Verification Rejected — Review Profile</Text>
                <Text style={styles.rejectedDesc}>
                  Your credentials were not approved yet. Update your AYUSH registration number or degree certificate to resubmit.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.rejectedActionBtn}
              onPress={() => router.push('/(doctor)/profile?tab=certificate' as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.rejectedActionText}>Review Credentials</Text>
              <ChevronRight size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : allStepsSubmitted ? (
          <View style={styles.pendingReviewCard}>
            <View style={styles.pendingReviewLeft}>
              <Clock size={22} color="#b45309" />
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingReviewTitle}>
                  {t('doctorHome.underReviewTitle')}
                </Text>
                <Text style={styles.pendingReviewDesc}>
                  All profile, credential, payout, and availability requirements are complete. You will go live once the AYUSH board approves your application.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.pendingReviewBtn}
              onPress={() => router.push('/(doctor)/profile?tab=certificate' as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.pendingReviewBtnText}>View Submission</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.onboardingCard}>
            <View style={styles.onboardingHeader}>
              <View style={{ flex: 1 }}>
                <View style={styles.onboardingBadge}>
                  <AlertCircle size={13} color="#b45309" />
                  <Text style={styles.onboardingBadgeText}>
                    Onboarding Setup: {completedStepsCount} of {onboardingSteps.length} Complete
                  </Text>
                </View>
                <Text style={styles.onboardingTitle}>{t('doctorHome.onboardingTitle')}</Text>
                <Text style={styles.onboardingDesc}>
                  Complete these steps to activate patient bookings and appear in the AYUSH directory:
                </Text>
              </View>
            </View>

            {/* Progress Bar */}
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round((completedStepsCount / onboardingSteps.length) * 100)}%` },
                ]}
              />
            </View>

            {/* Steps List */}
            <View style={styles.stepsList}>
              {onboardingSteps.map((step) => (
                <View key={step.id} style={styles.stepItemRow}>
                  <View style={styles.stepItemLeft}>
                    {step.isDone ? (
                      <CheckCircle2 size={16} color={Colors.success} />
                    ) : (
                      <View style={styles.pendingDot} />
                    )}
                    <Text
                      style={[styles.stepItemLabel, step.isDone && styles.stepItemLabelDone]}
                    >
                      {step.label}
                    </Text>
                  </View>
                  {!step.isDone ? (
                    <TouchableOpacity
                      style={styles.stepActionBtn}
                      onPress={() => router.push(step.link as any)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.stepActionBtnText}>{step.actionText}</Text>
                      <ChevronRight size={12} color={Colors.cream} />
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.stepDoneBadge}>Ready</Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ─── INTERACTIVE CLINICAL KPIS (Contextual Clickable Jump Links) ──── */}
        <View style={styles.statsRow}>
          {/* 1. Today's Completed Visits */}
          <TouchableOpacity
            style={styles.statBox}
            activeOpacity={0.7}
            onPress={() => router.push('/(doctor)/appointments?tab=completed' as any)}
          >
            <View style={styles.statTopRow}>
              <Text style={styles.statNumber}>{todayCompleted.length}</Text>
              <ChevronRight size={13} color={Colors.inkMuted} />
            </View>
            <Text style={styles.statLabel}>{t('doctorHome.todayVisits')}</Text>
          </TouchableOpacity>

          {/* 2. Today's Upcoming Queue */}
          <TouchableOpacity
            style={styles.statBox}
            activeOpacity={0.7}
            onPress={() => router.push('/(doctor)/appointments?tab=today' as any)}
          >
            <View style={styles.statTopRow}>
              <Text style={styles.statNumber}>{todayQueue.length}</Text>
              <ChevronRight size={13} color={Colors.inkMuted} />
            </View>
            <Text style={styles.statLabel}>{t('doctorHome.inQueue')}</Text>
          </TouchableOpacity>

          {/* 3. Patient Rating */}
          <TouchableOpacity
            style={styles.statBox}
            activeOpacity={0.7}
            onPress={() => router.push('/(doctor)/reviews' as any)}
          >
            <View style={styles.statTopRow}>
              <View style={styles.ratingRow}>
                <Star size={11} color={Colors.turmericGold} fill={Colors.turmericGold} />
                <Text style={styles.statNumber}>{averageRating}</Text>
              </View>
              <ChevronRight size={13} color={Colors.inkMuted} />
            </View>
            <Text style={styles.statLabel}>{t('doctorHome.rating')}</Text>
          </TouchableOpacity>

          {/* 4. Consultation Visit Fee */}
          <TouchableOpacity
            style={styles.statBox}
            activeOpacity={0.7}
            onPress={() => router.push('/(doctor)/profile?tab=fees' as any)}
          >
            <View style={styles.statTopRow}>
              <Text style={styles.statNumber}>₹{profileData?.price ?? user?.price ?? 600}</Text>
              <ChevronRight size={13} color={Colors.inkMuted} />
            </View>
            <Text style={styles.statLabel}>{t('doctorHome.visitFee')}</Text>
          </TouchableOpacity>
        </View>

        {/* ─── NEXT SCHEDULED PATIENT HERO CARD ────────────────────────────── */}
        {activeNextAppointment ? (
          <View style={styles.nextCard}>
            <View style={styles.nextHeader}>
              <View
                style={[
                  styles.nextBadge,
                  isHeroOverdue && styles.overdueBadge,
                ]}
              >
                <View
                  style={[
                    styles.liveDot,
                    isHeroOverdue && { backgroundColor: '#dc2626' },
                  ]}
                />
                <Text
                  style={[
                    styles.nextBadgeText,
                    isHeroOverdue && styles.overdueBadgeText,
                  ]}
                >
                  {isHeroOverdue ? t('doctorHome.overdueConsult') : t('doctorHome.nextConsult')}
                </Text>
              </View>
              <Text style={styles.nextMode}>{getBookingMode(activeNextAppointment)}</Text>
            </View>

            <Text style={styles.patientName}>
              {activeNextAppointment.patientName ||
                (typeof activeNextAppointment.patientId === 'object' && activeNextAppointment.patientId !== null
                  ? `${activeNextAppointment.patientId.firstName} ${activeNextAppointment.patientId.lastName || ''}`.trim()
                  : 'Patient')}
            </Text>
            <Text style={styles.appointmentTime}>
              📅 {formatBookingDate(activeNextAppointment)} at {formatBookingTime(activeNextAppointment)}
            </Text>
            {getBookingComplaints(activeNextAppointment) ? (
              <Text style={styles.symptomsText} numberOfLines={2}>
                Chief Complaints: {getBookingComplaints(activeNextAppointment)}
              </Text>
            ) : null}

            {isHeroOverdue && (
              <View style={styles.overdueWarningBox}>
                <AlertCircle size={14} color="#b91c1c" />
                <Text style={styles.overdueWarningText}>
                  Scheduled slot time has passed. Please launch call, prescribe, or conclude this visit.
                </Text>
              </View>
            )}

            {/* Quick Action Buttons */}
            <View style={styles.nextActionsRow}>
              {getBookingMode(activeNextAppointment) === 'Online Video' && (
                <TouchableOpacity
                  style={styles.startCallBtn}
                  onPress={() => handleStartCall(activeNextAppointment)}
                  activeOpacity={0.8}
                >
                  <Video size={16} color={Colors.cream} />
                  <Text style={styles.startCallText}>{t('doctorHome.startVideoCall')}</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.prescribeBtn}
                onPress={() =>
                  router.push(`/(doctor)/prescribe/${activeNextAppointment._id}` as any)
                }
                activeOpacity={0.8}
              >
                <FileEdit size={16} color={Colors.oliveDeep} />
                <Text style={styles.prescribeText}>{t('doctorHome.prescribe')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.queueClearCard}>
            <View style={styles.queueClearIcon}>
              <Sparkles size={24} color={Colors.olive} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.queueClearTitle}>Consultation Queue Clear</Text>
              <Text style={styles.queueClearDesc}>
                No pending consultations scheduled right now. Check availability slots or patient dossiers.
              </Text>
            </View>
          </View>
        )}

        {/* ─── TODAY'S CLINICAL TIMELINE ───────────────────────────────────── */}
        {todayBookings.length > 0 && (
          <View style={styles.timelineCard}>
            <View style={styles.timelineHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <CalendarDays size={18} color={Colors.oliveDeep} />
                <Text style={styles.timelineTitle}>Today's Schedule ({todayBookings.length})</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/(doctor)/appointments?tab=today' as any)}
                activeOpacity={0.7}
              >
                <Text style={styles.viewQueueLink}>View All →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.timelineList}>
              {todayBookings.map((b, idx) => {
                const isDone = isBookingCompleted(b);
                const isOverdue = !isDone && isBookingOverdue(b);
                const timeStr = formatBookingTime(b);
                const modeStr = getBookingMode(b);
                const pName =
                  b.patientName ||
                  (typeof b.patientId === 'object' && b.patientId !== null
                    ? `${b.patientId.firstName} ${b.patientId.lastName || ''}`.trim()
                    : 'Patient');
                return (
                  <View key={b._id || idx} style={styles.timelineItem}>
                    <View style={styles.timePill}>
                      <Text style={styles.timePillText}>{timeStr}</Text>
                    </View>
                    <View style={styles.timelineInfo}>
                      <Text style={styles.timelinePatient}>{pName}</Text>
                      <Text style={styles.timelineMode} numberOfLines={1}>
                        {modeStr}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.timelineStatusBadge,
                        isDone
                          ? styles.statusDoneBadge
                          : isOverdue
                          ? styles.statusOverdueBadge
                          : styles.statusWaitBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.timelineStatusText,
                          isDone
                            ? styles.statusDoneText
                            : isOverdue
                            ? styles.statusOverdueText
                            : styles.statusWaitText,
                        ]}
                      >
                        {isDone ? 'Completed' : isOverdue ? 'Overdue' : 'Upcoming'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ─── SPECIALIZED CLINICAL TOOLS (Non-Tab Tools Only) ──────────────── */}
        <Text style={styles.sectionHeader}>{t('doctorHome.quickTools')}</Text>

        <View style={styles.grid}>
          {/* 1. Practice Analytics & Revenue */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push('/(doctor)/analytics' as any)}
          >
            <View style={[styles.iconWrap, { backgroundColor: '#e0f2fe' }]}>
              <BarChart3 size={24} color="#0284c7" />
            </View>
            <Text style={styles.cardTitle}>{t('doctorHome.analytics')}</Text>
            <Text style={styles.cardDesc}>
              Revenue charts, monthly visits, patient demographics, and payout logs
            </Text>
          </TouchableOpacity>

          {/* 2. Patient Reviews & Testimonials */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push('/(doctor)/reviews' as any)}
          >
            <View style={[styles.iconWrap, { backgroundColor: '#fffbeb' }]}>
              <MessageSquareQuote size={24} color={Colors.turmericGold} />
            </View>
            <Text style={styles.cardTitle}>{t('doctorHome.reviews')}</Text>
            <Text style={styles.cardDesc}>
              Patient feedback ratings, clinical reviews, and verified testimonials
            </Text>
          </TouchableOpacity>

          {/* 3. My Health Blogs */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push('/(doctor)/blogs' as any)}
          >
            <View style={[styles.iconWrap, { backgroundColor: '#fef3c7' }]}>
              <BookOpen size={24} color="#b45309" />
            </View>
            <Text style={styles.cardTitle}>My Health Blogs</Text>
            <Text style={styles.cardDesc}>
              Author Ayurvedic lifestyle articles, edit posts, and draft content with AI
            </Text>
          </TouchableOpacity>

          {/* 4. Appointment History Archive */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => router.push('/(doctor)/history' as any)}
          >
            <View style={[styles.iconWrap, { backgroundColor: '#f1f5f9' }]}>
              <History size={24} color="#475569" />
            </View>
            <Text style={styles.cardTitle}>Appointment History</Text>
            <Text style={styles.cardDesc}>
              Complete consultation archive, past visit records, and payment receipts
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.cream,
  },
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  headerDoctorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e8efe0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#d2debe',
    overflow: 'hidden',
  },
  headerAvatarImg: {
    width: '100%',
    height: '100%',
  },
  greeting: {
    fontSize: 12,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    position: 'relative',
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.turmericGold,
    position: 'absolute',
    top: 9,
    right: 10,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },

  // ─── Verified Live Banner ─────────────────────────────────────────────────
  verifiedLiveBanner: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  liveBadgeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.success,
  },
  liveBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#166534',
  },
  liveBannerDesc: {
    fontSize: 11,
    color: '#15803d',
    marginTop: 2,
    lineHeight: 15,
  },
  rejectedCard: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#ef9a9a',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  rejectedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rejectedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.error,
  },
  rejectedDesc: {
    fontSize: 11.5,
    color: '#991b1b',
    marginTop: 2,
    lineHeight: 16,
  },
  rejectedActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: Colors.error,
    borderRadius: 10,
    paddingVertical: 9,
  },
  rejectedActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  pendingReviewCard: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  pendingReviewLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  pendingReviewTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400e',
  },
  pendingReviewDesc: {
    fontSize: 11.5,
    color: '#78350f',
    marginTop: 2,
    lineHeight: 16,
  },
  pendingReviewBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  pendingReviewBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400e',
  },

  // ─── Onboarding Stepper Card ──────────────────────────────────────────────
  onboardingCard: {
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 14,
    gap: 10,
  },
  onboardingHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  onboardingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  onboardingBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400e',
  },
  onboardingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#92400e',
  },
  onboardingDesc: {
    fontSize: 11.5,
    color: '#78350f',
    marginTop: 2,
    lineHeight: 16,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#fde68a',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.oliveAction,
    borderRadius: 3,
  },
  stepsList: {
    gap: 7,
    marginTop: 2,
  },
  stepItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#fef08a',
  },
  stepItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#d97706',
  },
  stepItemLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.ink,
  },
  stepItemLabelDone: {
    color: Colors.inkMuted,
    textDecorationLine: 'line-through',
  },
  stepActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  stepActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.cream,
  },
  stepDoneBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },

  // ─── Clickable Stats Row ──────────────────────────────────────────────────
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  statTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  statLabel: {
    fontSize: 10.5,
    color: Colors.inkMuted,
    marginTop: 3,
    fontWeight: '600',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },

  // ─── Next Consultation Hero Card ──────────────────────────────────────────
  nextCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  nextHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  nextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#e8efe0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  overdueBadge: {
    backgroundColor: '#fee2e2',
  },
  overdueBadgeText: {
    color: '#b91c1c',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.oliveAction,
  },
  nextBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  nextMode: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveAction,
  },
  patientName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  appointmentTime: {
    fontSize: 12.5,
    color: Colors.inkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  symptomsText: {
    fontSize: 12,
    color: Colors.ink,
    marginTop: 6,
    backgroundColor: Colors.creamTint,
    padding: 8,
    borderRadius: 8,
    lineHeight: 16,
  },
  overdueWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  overdueWarningText: {
    fontSize: 11.5,
    color: '#b91c1c',
    fontWeight: '600',
    flex: 1,
    lineHeight: 15,
  },
  nextActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  startCallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.oliveAction,
    paddingVertical: 10,
    borderRadius: 10,
  },
  startCallText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.cream,
  },
  prescribeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.creamTint,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d2debe',
  },
  prescribeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },

  // ─── Queue Clear Notice ───────────────────────────────────────────────────
  queueClearCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  queueClearIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e8efe0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueClearTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  queueClearDesc: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 2,
    lineHeight: 15,
  },

  // ─── Today's Clinical Timeline ────────────────────────────────────────────
  timelineCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  viewQueueLink: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveAction,
  },
  timelineList: {
    gap: 8,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.creamTint,
    padding: 10,
    borderRadius: 12,
    gap: 10,
  },
  timePill: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  timePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  timelineInfo: {
    flex: 1,
  },
  timelinePatient: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  timelineMode: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 1,
  },
  timelineStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDoneBadge: {
    backgroundColor: '#dcfce7',
  },
  statusWaitBadge: {
    backgroundColor: '#fef3c7',
  },
  statusOverdueBadge: {
    backgroundColor: '#fee2e2',
  },
  timelineStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusDoneText: {
    color: '#15803d',
  },
  statusWaitText: {
    color: '#b45309',
  },
  statusOverdueText: {
    color: '#b91c1c',
  },

  // ─── Practice Tools Grid ──────────────────────────────────────────────────
  sectionHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.oliveDeep,
    marginTop: 6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.oliveDeep,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 10.5,
    color: Colors.inkMuted,
    lineHeight: 14,
  },
});
