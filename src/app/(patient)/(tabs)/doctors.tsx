import { SafeAreaView } from 'react-native-safe-area-context';
// src/app/(patient)/doctors.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Award,
  ChevronRight,
  Filter,
  MapPin,
  Search,
  Sparkles,
  Star,
  Stethoscope,
  User,
  X,
} from 'lucide-react-native';
import { patientApi } from '../../../api/patient';
import { Colors } from '../../../constants/theme';
import { DoctorProfile } from '../../../types/patient';

const SPECIALIZATIONS = [
  'All',
  'Ayurveda',
  'Panchakarma',
  'Kayachikitsa',
  'Shalya Tantra',
  'Prasuti & Stri Roga',
  'Kaumarbhritya',
];

export default function DoctorsScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState('All');

  // AI Match state (matches website DoctorsScreen.jsx)
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState('');
  const [aiStatus, setAiStatus] = useState<'idle' | 'loading' | 'clarify' | 'ready' | 'error'>('idle');
  const [aiMessage, setAiMessage] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [aiError, setAiError] = useState('');
  const [aiRanking, setAiRanking] = useState<Record<string, { score: number; reason: string }> | null>(null);

  const fetchDoctors = async () => {
    try {
      const data = await patientApi.getDoctors();
      setDoctors(data);
    } catch (err) {
      console.error('Error fetching doctors:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDoctors();
  };

  const runAiMatch = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? aiQuery).trim();
    if (!query) return;
    if (overrideQuery !== undefined) setAiQuery(overrideQuery);
    setAiStatus('loading');
    setAiError('');
    try {
      const data = await patientApi.aiMatchDoctors(query);
      if (data.status === 'clarify') {
        setAiRanking(null);
        setAiMessage(data.message || "Could you share a bit more about what you're experiencing?");
        setAiSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        setAiStatus('clarify');
        return;
      }

      const map: Record<string, { score: number; reason: string }> = {};
      (data.ranked || []).forEach((r) => {
        if (r?.id) map[r.id] = { score: r.score, reason: r.reason };
      });
      setAiRanking(map);
      setAiMessage('');
      setAiSuggestions([]);
      setAiStatus('ready');
    } catch (err: any) {
      setAiError(
        err?.response?.data?.message ||
          err?.message ||
          'Something went wrong. Please try again.'
      );
      setAiStatus('error');
    }
  };

  const clearAiMatch = () => {
    setAiQuery('');
    setAiRanking(null);
    setAiMessage('');
    setAiSuggestions([]);
    setAiStatus('idle');
    setAiError('');
  };

  const filteredDoctors = useMemo(() => {
    const base = doctors.filter((doc) => {
      const fullName = `${doc.firstName} ${doc.lastName || ''}`.toLowerCase();
      const matchesSearch =
        fullName.includes(searchQuery.toLowerCase()) ||
        (doc.specialization && doc.specialization.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()))) ||
        (doc.education && doc.education.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesSpec =
        selectedSpecialization === 'All' ||
        (doc.specialization &&
          doc.specialization.some(
            (s) => s.toLowerCase() === selectedSpecialization.toLowerCase()
          ));

      return matchesSearch && matchesSpec;
    });

    if (!aiRanking) return base;
    return [...base].sort((a, b) => {
      const scoreA = aiRanking[a._id]?.score ?? -1;
      const scoreB = aiRanking[b._id]?.score ?? -1;
      return scoreB - scoreA;
    });
  }, [doctors, searchQuery, selectedSpecialization, aiRanking]);

  const renderDoctorItem = ({ item }: { item: DoctorProfile }) => {
    const doctorName = `Dr. ${item.firstName} ${item.lastName || ''}`.trim();
    const fee = item.price || 500;
    const experience = item.experience ? `${item.experience} yrs exp` : 'Experienced';
    const rating =
      typeof item.rating === 'number' && item.rating > 0
        ? item.rating.toFixed(1)
        : 'New';
    const aiMatch = aiRanking?.[item._id];

    return (
      <TouchableOpacity
        style={styles.doctorCard}
        activeOpacity={0.85}
        onPress={() => router.push(`/(patient)/doctor/${item._id}` as any)}
      >
        <View style={styles.cardHeader}>
          {/* Avatar */}
          <View style={styles.avatar}>
            <User size={24} color={Colors.cream} />
          </View>

          {/* Info */}
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.doctorName}>{doctorName}</Text>
              <View style={styles.ratingBox}>
                <Star size={12} color={Colors.turmericGold} fill={Colors.turmericGold} />
                <Text style={styles.ratingText}>{rating}</Text>
              </View>
            </View>

            <Text style={styles.doctorDegree}>
              {item.education || 'BAMS (Ayurveda)'}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Award size={13} color={Colors.olive} />
                <Text style={styles.metaText}>{experience}</Text>
              </View>
              {item.address && (
                <View style={styles.metaItem}>
                  <MapPin size={13} color={Colors.inkMuted} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {item.address.split(',')[0]}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Specialization Tags */}
        <View style={styles.tagsRow}>
          {item.specialization && item.specialization.slice(0, 3).map((tag, idx) => (
            <View key={idx} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>

        {aiMatch ? (
          <View style={styles.aiMatchBox}>
            <View style={styles.aiScoreBadge}>
              <Sparkles size={12} color={Colors.cream} />
              <Text style={styles.aiScoreText}>{aiMatch.score}% match</Text>
            </View>
            {aiMatch.reason ? (
              <Text style={styles.aiReasonText}>{aiMatch.reason}</Text>
            ) : null}
          </View>
        ) : null}

        {/* Card Footer: Fee & Action */}
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.feeLabel}>Consultation Fee</Text>
            <Text style={styles.feeValue}>₹{fee}</Text>
          </View>

          <TouchableOpacity
            style={styles.bookButton}
            onPress={() => router.push(`/(patient)/book/${item._id}` as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.bookButtonText}>Book Slot</Text>
            <ChevronRight size={16} color={Colors.cream} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t('wellness.doctorsTitle')}</Text>
            <Text style={styles.headerSubtitle}>
              {t('wellness.doctorsSubtitle')}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.aiToggleBtn, (aiOpen || aiRanking) && styles.aiToggleBtnActive]}
            onPress={() => setAiOpen((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Sparkles size={14} color={aiOpen || aiRanking ? Colors.cream : Colors.oliveDeep} />
            <Text style={[styles.aiToggleText, (aiOpen || aiRanking) && styles.aiToggleTextActive]}>
              AI Match
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View style={styles.searchBar}>
          <Search size={18} color={Colors.inkMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, specialization, or clinic..."
            placeholderTextColor={Colors.inkMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
        </View>

        {/* Specialization Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {SPECIALIZATIONS.map((spec) => {
            const isSelected = selectedSpecialization === spec;
            return (
              <TouchableOpacity
                key={spec}
                style={[styles.filterPill, isSelected && styles.filterPillActive]}
                onPress={() => setSelectedSpecialization(spec)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isSelected && styles.filterPillTextActive,
                  ]}
                >
                  {spec}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Doctor List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.olive} />
          <Text style={styles.loadingText}>Finding Ayurvedic specialists...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredDoctors}
          keyExtractor={(item) => item._id}
          renderItem={renderDoctorItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            aiOpen ? (
              <View style={styles.aiCard}>
                <View style={styles.aiCardHeader}>
                  <View style={styles.aiBadge}>
                    <Sparkles size={12} color={Colors.oliveDeep} />
                    <Text style={styles.aiBadgeText}>AI Match</Text>
                  </View>
                  <TouchableOpacity onPress={() => setAiOpen(false)} activeOpacity={0.7}>
                    <X size={18} color={Colors.inkMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.aiHeading}>Describe your concern, meet your doctor</Text>
                <Text style={styles.aiDesc}>
                  Tell us your symptoms or condition in your own words. Our AI ranks the doctors best suited to help.
                </Text>

                <TextInput
                  style={styles.aiInput}
                  placeholder="e.g., chronic acidity, joint pain, skin rash, stress..."
                  placeholderTextColor={Colors.inkMuted}
                  value={aiQuery}
                  onChangeText={setAiQuery}
                  multiline
                  numberOfLines={2}
                />

                <View style={styles.aiBtnRow}>
                  <TouchableOpacity
                    style={[styles.aiSubmitBtn, (!aiQuery.trim() || aiStatus === 'loading') && { opacity: 0.65 }]}
                    onPress={() => runAiMatch()}
                    disabled={!aiQuery.trim() || aiStatus === 'loading'}
                    activeOpacity={0.85}
                  >
                    {aiStatus === 'loading' ? (
                      <ActivityIndicator size="small" color={Colors.cream} />
                    ) : (
                      <Sparkles size={14} color={Colors.cream} />
                    )}
                    <Text style={styles.aiSubmitText}>
                      {aiStatus === 'loading' ? 'Matching...' : 'Find Best Doctors'}
                    </Text>
                  </TouchableOpacity>

                  {aiStatus !== 'idle' ? (
                    <TouchableOpacity
                      style={styles.aiClearBtn}
                      onPress={clearAiMatch}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.aiClearText}>Clear</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {aiStatus === 'error' && aiError ? (
                  <Text style={styles.aiErrorText}>{aiError}</Text>
                ) : null}

                {aiStatus === 'clarify' && aiMessage ? (
                  <View style={styles.aiClarifyBox}>
                    <Text style={styles.aiClarifyText}>{aiMessage}</Text>
                    {aiSuggestions.length > 0 ? (
                      <View style={styles.aiSuggestionsRow}>
                        {aiSuggestions.map((s, idx) => (
                          <TouchableOpacity
                            key={idx}
                            style={styles.aiSuggestionChip}
                            onPress={() => runAiMatch(s)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.aiSuggestionText}>{s}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : undefined
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.olive} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrap}>
                <Stethoscope size={36} color={Colors.inkMuted} />
              </View>
              <Text style={styles.emptyTitle}>No Doctors Found</Text>
              <Text style={styles.emptySubtitle}>
                Try adjusting your search query or selecting a different specialization filter.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.cream,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 24 : 10,
    paddingBottom: 14,
    backgroundColor: Colors.cream,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  aiToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  aiToggleBtnActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  aiToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  aiToggleTextActive: {
    color: Colors.cream,
  },
  aiCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    gap: 10,
  },
  aiCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  aiHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  aiDesc: {
    fontSize: 12,
    color: Colors.inkMuted,
    lineHeight: 17,
  },
  aiInput: {
    backgroundColor: Colors.creamTint,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.inkStrong,
    minHeight: 62,
    textAlignVertical: 'top',
  },
  aiBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiSubmitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.oliveAction,
    paddingVertical: 10,
    borderRadius: 12,
  },
  aiSubmitText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.cream,
  },
  aiClearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.sagePale,
  },
  aiClearText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  aiErrorText: {
    fontSize: 12,
    color: Colors.error,
    fontWeight: '600',
  },
  aiClarifyBox: {
    backgroundColor: Colors.creamTint,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  aiClarifyText: {
    fontSize: 12,
    color: Colors.inkStrong,
    lineHeight: 17,
  },
  aiSuggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  aiSuggestionChip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  aiSuggestionText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.oliveDeep,
  },
  aiMatchBox: {
    backgroundColor: Colors.sagePale,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    gap: 6,
  },
  aiScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  aiScoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.cream,
  },
  aiReasonText: {
    fontSize: 12,
    color: Colors.oliveDeep,
    lineHeight: 17,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.oliveDeep,
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.inkMuted,
    marginTop: 2,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 6,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.inkStrong,
  },
  filterScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  filterPillTextActive: {
    color: Colors.cream,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 14,
  },
  doctorCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: Colors.oliveAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
    flex: 1,
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff8e6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  doctorDegree: {
    fontSize: 12,
    color: Colors.olive,
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: Colors.inkMuted,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  tag: {
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 11,
    color: Colors.oliveDeep,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0ece3',
    paddingTop: 12,
  },
  feeLabel: {
    fontSize: 11,
    color: Colors.inkMuted,
  },
  feeValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  bookButton: {
    backgroundColor: Colors.oliveAction,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bookButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.cream,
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
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 24,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.inkStrong,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
