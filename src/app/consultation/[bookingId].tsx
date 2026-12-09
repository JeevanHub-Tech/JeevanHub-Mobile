import { SafeAreaView } from 'react-native-safe-area-context';
// src/app/consultation/[bookingId].tsx
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowLeft,
  Calendar,
  CheckCircle,
  Clock,
  ExternalLink,
  FileEdit,
  FileText,
  Link as LinkIcon,
  PhoneOff,
  Save,
  ShieldCheck,
  User,
  Video,
  X,
} from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { consultationApi } from '../../api/consultation';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';

export default function ConsultationRoomScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { user } = useAuthStore();
  const isDoctor = user?.role === 'doctor';

  const [booking, setBooking] = useState<any>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sessionActive, setSessionActive] = useState(false);

  // Backup link editing state (web parity with AppointmentSlots.jsx)
  const [editingLink, setEditingLink] = useState(false);
  const [backupLinkValue, setBackupLinkValue] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  // Wall-clock timer that doesn't freeze in background
  useEffect(() => {
    if (!sessionActive || !sessionStartTime) return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - sessionStartTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionActive, sessionStartTime]);

  const fetchSessionInfo = async () => {
    if (!bookingId) return;
    try {
      const [bookingData, joinInfo] = await Promise.all([
        consultationApi.getBooking(bookingId),
        consultationApi.getDailyJoinInfo(bookingId),
      ]);

      setBooking(bookingData);

      let computedUrl = joinInfo?.url || joinInfo?.roomUrl;
      if (!computedUrl) {
        if (bookingData?.meetLink && bookingData.meetLink !== 'no') {
          computedUrl = bookingData.meetLink;
        } else if (bookingData?.meetingLink && bookingData.meetingLink !== 'no') {
          computedUrl = bookingData.meetingLink;
        } else {
          computedUrl = `https://meet.jit.si/JeevanHub-${bookingId}`;
        }
      }

      setRoomUrl(computedUrl || null);
      setBackupLinkValue(bookingData?.meetLink && bookingData.meetLink !== 'no' ? bookingData.meetLink : '');
    } catch (err) {
      console.error('Error fetching consultation session:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessionInfo();
  }, [bookingId]);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleLaunchVideoRoom = async () => {
    if (!roomUrl) return;
    if (!sessionStartTime) {
      setSessionStartTime(Date.now());
    }
    setSessionActive(true);
    try {
      await WebBrowser.openBrowserAsync(roomUrl, {
        showTitle: true,
        enableBarCollapsing: false,
        dismissButtonStyle: 'close',
      });
    } catch {
      Linking.openURL(roomUrl).catch(() => {
        Alert.alert('Error', 'Unable to launch consultation video stream.');
      });
    }
  };

  const handleSaveBackupLink = async () => {
    const raw = backupLinkValue.trim();
    if (!raw) return;
    const normalizedUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setSavingLink(true);
    try {
      await apiClient.put(`/api/bookings/update/meet-link/${bookingId}`, {
        meetLink: normalizedUrl,
      });
      setBackupLinkValue(normalizedUrl);
      setRoomUrl(normalizedUrl);
      setEditingLink(false);
      Alert.alert('Saved', 'Meeting link updated successfully.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update meeting link.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleEndSession = () => {
    Alert.alert(
      'Leave Consultation',
      isDoctor
        ? 'Do you want to leave and mark this clinical visit as completed?'
        : 'Do you want to leave the consultation room?',
      [
        { text: 'Keep In Room', style: 'cancel' },
        {
          text: isDoctor ? 'Mark Completed & Exit' : 'Exit Room',
          style: 'destructive',
          onPress: async () => {
            if (isDoctor && bookingId) {
              await consultationApi.endConsultation(bookingId);
            }
            router.back();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.olive} />
          <Text style={styles.loadingText}>Securing Clinical Room Connection...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const otherPersonName = isDoctor
    ? (typeof booking?.patientId === 'object' && booking?.patientId !== null
        ? `${booking.patientId.firstName} ${booking.patientId.lastName || ''}`.trim()
        : booking?.patientName || 'Patient')
    : (typeof booking?.doctorId === 'object' && booking?.doctorId !== null
        ? `Dr. ${booking.doctorId.firstName} ${booking.doctorId.lastName || ''}`.trim()
        : booking?.doctorName || 'Doctor');

  const patientIdStr =
    typeof booking?.patientId === 'object' && booking?.patientId !== null
      ? booking.patientId._id
      : booking?.patientId;

  const complaints = booking?.patientIllness || booking?.symptoms || '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <ArrowLeft size={20} color={Colors.cream} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{t('doctorScreens.consultRoomTitle')}</Text>
          <Text style={styles.headerSubtitle}>Encrypted Clinical Session</Text>
        </View>
        <View style={styles.statusPill}>
          <View style={styles.liveDot} />
          <Text style={styles.statusText}>{sessionActive ? 'IN SESSION' : 'READY'}</Text>
        </View>
      </View>

      {/* Main Video Presentation Container */}
      <View style={styles.container}>
        {/* Virtual Room Card */}
        <View style={styles.roomCard}>
          <View style={styles.avatarWrap}>
            <User size={48} color={Colors.oliveDeep} />
          </View>
          <Text style={styles.participantName}>{otherPersonName}</Text>
          <Text style={styles.sessionMode}>
            {booking?.consultationType || 'Online'} Ayurvedic Consultation
          </Text>

          {/* Session Duration Counter */}
          <View style={styles.timerBox}>
            <Clock size={16} color={Colors.turmericGold} />
            <Text style={styles.timerText}>{formatTimer(elapsedSeconds)}</Text>
          </View>

          {/* Call-to-action button */}
          <TouchableOpacity
            style={styles.joinBtn}
            onPress={handleLaunchVideoRoom}
            activeOpacity={0.8}
          >
            <Video size={20} color={Colors.cream} />
            <Text style={styles.joinBtnText}>
              {sessionActive ? t('doctorScreens.reopenVideo') : t('doctorScreens.launchVideo')}
            </Text>
          </TouchableOpacity>

          {/* Backup Meeting Link Bar (Web Parity) */}
          {isDoctor && (
            <View style={styles.linkBarWrap}>
              {!editingLink ? (
                <TouchableOpacity
                  style={styles.editLinkBtn}
                  onPress={() => setEditingLink(true)}
                  activeOpacity={0.7}
                >
                  <LinkIcon size={13} color="#a3b899" />
                  <Text style={styles.editLinkBtnText}>
                    {backupLinkValue ? 'Change Meeting Link (Zoom / Meet)' : 'Add Custom Meeting Link (Zoom / Meet)'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.linkInputBox}>
                  <TextInput
                    style={styles.linkInput}
                    placeholder="e.g. https://meet.google.com/abc-defg-hij"
                    placeholderTextColor="#64748b"
                    value={backupLinkValue}
                    onChangeText={setBackupLinkValue}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <View style={styles.linkActionButtons}>
                    <TouchableOpacity
                      style={styles.saveLinkBtn}
                      onPress={handleSaveBackupLink}
                      disabled={savingLink}
                    >
                      {savingLink ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Save size={14} color="#ffffff" />
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cancelLinkBtn}
                      onPress={() => setEditingLink(false)}
                    >
                      <X size={14} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Doctor In-Consultation Side Actions */}
        {isDoctor && (
          <View style={styles.toolsCard}>
            <Text style={styles.toolsHeader}>Physician In-Call Tools</Text>
            <View style={styles.toolsRow}>
              {patientIdStr && (
                <TouchableOpacity
                  style={styles.toolBtn}
                  onPress={() => router.push(`/(doctor)/patient/${patientIdStr}` as any)}
                  activeOpacity={0.8}
                >
                  <FileText size={18} color={Colors.oliveDeep} />
                  <Text style={styles.toolBtnText}>{t('doctorScreens.viewDossier')}</Text>
                </TouchableOpacity>
              )}

              {bookingId && (
                <TouchableOpacity
                  style={styles.toolBtn}
                  onPress={() => router.push(`/(doctor)/prescribe/${bookingId}` as any)}
                  activeOpacity={0.8}
                >
                  <FileEdit size={18} color={Colors.oliveDeep} />
                  <Text style={styles.toolBtnText}>{t('doctorScreens.prescribeMeds')}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Patient Symptoms Card */}
        {complaints ? (
          <View style={styles.symptomsCard}>
            <Text style={styles.symptomsTitle}>Chief Complaints / Reported Symptoms:</Text>
            <Text style={styles.symptomsBody}>{complaints}</Text>
          </View>
        ) : null}

        {/* End Call / Leave Button */}
        <View style={{ flex: 1, justifyContent: 'flex-end', marginBottom: 20 }}>
          <TouchableOpacity style={styles.hangupBtn} onPress={handleEndSession} activeOpacity={0.8}>
            <PhoneOff size={20} color="#ffffff" />
            <Text style={styles.hangupText}>
              {isDoctor ? 'Conclude Visit & Mark Completed' : 'Leave Consultation Room'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#1a2212',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.cream,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: Colors.inkMuted,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 24 : 10,
    paddingBottom: 14,
    backgroundColor: '#252f19',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  backBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.cream,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#a3b899',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(74, 92, 40, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.oliveAction,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#81c784',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#81c784',
  },
  container: {
    flex: 1,
    padding: 20,
  },
  roomCard: {
    backgroundColor: '#252f19',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginTop: 10,
  },
  avatarWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  participantName: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.cream,
    marginBottom: 4,
  },
  sessionMode: {
    fontSize: 13,
    color: '#a3b899',
    marginBottom: 16,
  },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 20,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.turmericGold,
    letterSpacing: 1,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.oliveAction,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 10,
    width: '100%',
  },
  joinBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.cream,
  },
  linkBarWrap: {
    width: '100%',
    marginTop: 12,
  },
  editLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  editLinkBtnText: {
    fontSize: 11.5,
    color: '#a3b899',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  linkInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    gap: 6,
  },
  linkInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 12,
    paddingVertical: 6,
  },
  linkActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  saveLinkBtn: {
    backgroundColor: Colors.oliveAction,
    padding: 6,
    borderRadius: 6,
  },
  cancelLinkBtn: {
    padding: 6,
  },
  toolsCard: {
    backgroundColor: '#252f19',
    borderRadius: 18,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  toolsHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#a3b899',
    marginBottom: 10,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toolBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.sagePale,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  toolBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  symptomsCard: {
    backgroundColor: 'rgba(200, 162, 74, 0.1)',
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(200, 162, 74, 0.3)',
  },
  symptomsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.turmericGold,
    marginBottom: 4,
  },
  symptomsBody: {
    fontSize: 13,
    color: Colors.cream,
    lineHeight: 18,
  },
  hangupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d32f2f',
    paddingVertical: 15,
    borderRadius: 16,
    gap: 8,
  },
  hangupText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
});
