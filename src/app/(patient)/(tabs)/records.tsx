import { SafeAreaView } from 'react-native-safe-area-context';
// src/app/(patient)/(tabs)/records.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderHeart,
  Pill,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  User,
  X,
} from 'lucide-react-native';
import { patientApi } from '../../../api/patient';
import { DatePickerField } from '../../../components/ui/DatePickerField';
import { Colors } from '../../../constants/theme';
import { useAuthStore } from '../../../store/authStore';
import type { MedicalRecordItem, MedicalVerificationDraft } from '../../../types/patient';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB backend limit

const isImageDoc = (doc: MedicalRecordItem): boolean => {
  if (doc.mimeType?.startsWith('image/')) return true;
  const cleanUrl = (doc.url || '').split('?')[0].toLowerCase();
  const cleanName = (doc.fileName || '').toLowerCase();
  return /\.(jpe?g|png|webp|gif)$/.test(cleanUrl) || /\.(jpe?g|png|webp|gif)$/.test(cleanName);
};

export default function RecordsScreen() {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  const [records, setRecords] = useState<MedicalRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  // In-app image viewer modal
  const [previewDoc, setPreviewDoc] = useState<MedicalRecordItem | null>(null);

  // Verification / OCR edit modal
  const [verifyDoc, setVerifyDoc] = useState<MedicalRecordItem | null>(null);
  const [draft, setDraft] = useState<MedicalVerificationDraft>({ medicines: [] });
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const fetchRecords = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await patientApi.getMedicalHistory(user.id);
      setRecords(data);
    } catch (err) {
      console.error('Failed to fetch records:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecords();
  };

  const handlePickAndUpload = async () => {
    if (!user?.id) return;

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      if (file.size && file.size > MAX_UPLOAD_BYTES) {
        Alert.alert(
          'File Too Large',
          'Documents must be 10 MB or smaller. Please compress or choose another file.'
        );
        return;
      }

      setUploading(true);

      await patientApi.uploadMedicalRecord(user.id, {
        uri: file.uri,
        name: file.name,
        type: file.mimeType || 'application/pdf',
      });

      Alert.alert(
        'Upload Successful',
        'Your medical record is in your vault. Review the extracted medicines and submit verification when ready.'
      );
      await fetchRecords();
    } catch (err: any) {
      Alert.alert('Upload Failed', err.message || 'Could not upload document.');
    } finally {
      setUploading(false);
    }
  };

  const handleOpenDocument = async (doc: MedicalRecordItem) => {
    if (isImageDoc(doc)) {
      setPreviewDoc(doc);
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(doc.url);
    } catch {
      Linking.openURL(doc.url).catch(() => {
        Alert.alert('Open Failed', 'Unable to open this document on your device.');
      });
    }
  };

  const handleDeleteRecord = (doc: MedicalRecordItem) => {
    if (!user?.id || !doc._id) return;
    Alert.alert(
      'Delete Record',
      `Permanently remove "${doc.fileName}" from your Medical Vault?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusyDocId(doc._id!);
            try {
              const next = await patientApi.deleteMedicalRecord(user.id, doc._id!);
              setRecords(next);
            } catch (err: any) {
              Alert.alert('Delete Failed', err?.message || 'Could not delete document.');
            } finally {
              setBusyDocId(null);
            }
          },
        },
      ]
    );
  };

  const handleRetryOcr = async (doc: MedicalRecordItem) => {
    if (!user?.id || !doc._id) return;
    setBusyDocId(doc._id);
    try {
      const updatedDoc = await patientApi.retryMedicalRecordOcr(user.id, doc._id);
      if (updatedDoc) {
        setRecords((prev) => prev.map((r) => (r._id === doc._id ? updatedDoc : r)));
        Alert.alert('OCR Complete', 'Prescription details have been re-extracted.');
      } else {
        await fetchRecords();
      }
    } catch (err: any) {
      Alert.alert('OCR Failed', err?.message || 'Could not analyze document right now.');
    } finally {
      setBusyDocId(null);
    }
  };

  const openVerificationModal = (doc: MedicalRecordItem) => {
    const pv = doc.patientVerification;
    const ocr = doc.ocr;
    const sourceMeds =
      pv?.medicines && pv.medicines.length > 0
        ? pv.medicines
        : ocr?.medicines || [];

    setDraft({
      status: pv?.status || 'pending',
      doctorName: pv?.doctorName || ocr?.doctorName || '',
      doctorRegistrationNumber:
        pv?.doctorRegistrationNumber || ocr?.doctorRegistrationNumber || '',
      prescriptionDate: pv?.prescriptionDate || ocr?.prescriptionDate || '',
      patientNameOnDocument:
        pv?.patientNameOnDocument || ocr?.patientNameOnDocument || '',
      notes: pv?.notes || '',
      submittedAt: pv?.submittedAt,
      medicines:
        sourceMeds.length > 0
          ? sourceMeds.map((m) => ({
              name: m.name || '',
              dosage: m.dosage || '',
              frequency: m.frequency || '',
              duration: m.duration || '',
              instructions: m.instructions || '',
            }))
          : [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
    });
    setVerifyDoc(doc);
  };

  const updateMedicineField = (
    idx: number,
    key: 'name' | 'dosage' | 'frequency' | 'duration' | 'instructions',
    val: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, i) => (i === idx ? { ...m, [key]: val } : m)),
    }));
  };

  const handleSaveDraft = async () => {
    if (!user?.id || !verifyDoc?._id) return;
    setSavingDraft(true);
    try {
      const cleanDraft: MedicalVerificationDraft = {
        ...draft,
        medicines: draft.medicines.filter((m) => m.name.trim().length > 0),
      };
      const updatedDoc = await patientApi.saveMedicalRecordVerification(
        user.id,
        verifyDoc._id,
        cleanDraft
      );
      if (updatedDoc) {
        setRecords((prev) => prev.map((r) => (r._id === verifyDoc._id ? updatedDoc : r)));
      } else {
        await fetchRecords();
      }
      Alert.alert('Draft Saved', 'Your prescription edits have been saved.');
      setVerifyDoc(null);
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save verification draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmitFinal = () => {
    if (!user?.id || !verifyDoc?._id) return;
    const validMeds = draft.medicines.filter((m) => m.name.trim().length > 0);
    if (validMeds.length === 0) {
      Alert.alert('Medicine Required', 'Add at least one medicine name before submitting.');
      return;
    }

    Alert.alert(
      'Submit Final Verification',
      'Once submitted, this verified prescription is locked and shared with consulting doctors. Continue?',
      [
        { text: 'Review More', style: 'cancel' },
        {
          text: 'Submit Final',
          onPress: async () => {
            setSubmittingDraft(true);
            try {
              const updatedDoc = await patientApi.submitMedicalRecordVerification(
                user.id,
                verifyDoc._id!,
                { ...draft, medicines: validMeds }
              );
              if (updatedDoc) {
                setRecords((prev) =>
                  prev.map((r) => (r._id === verifyDoc._id ? updatedDoc : r))
                );
              } else {
                await fetchRecords();
              }
              Alert.alert('Submitted', 'Verified prescription saved and locked.');
              setVerifyDoc(null);
            } catch (err: any) {
              Alert.alert('Submit Failed', err?.message || 'Could not submit verification.');
            } finally {
              setSubmittingDraft(false);
            }
          },
        },
      ]
    );
  };

  const renderRecordItem = ({ item }: { item: MedicalRecordItem }) => {
    const ocrStatus = item.ocr?.status || 'pending';
    const isDone = ocrStatus === 'done';
    const isProcessing = ocrStatus === 'processing' || ocrStatus === 'pending';
    const isFailed = ocrStatus === 'failed';
    const verifyStatus = item.patientVerification?.status || 'pending';
    const isSubmitted = verifyStatus === 'submitted';
    const isInReview = verifyStatus === 'in_review';

    const medicines =
      (isSubmitted || isInReview) &&
      item.patientVerification?.medicines &&
      item.patientVerification.medicines.length > 0
        ? item.patientVerification.medicines
        : item.ocr?.medicines || [];
    const docBusy = busyDocId === item._id;

    return (
      <View style={styles.card}>
        {/* Document Header */}
        <View style={styles.cardHeader}>
          <View style={styles.iconWrap}>
            <FileText size={22} color={Colors.olive} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.docName} numberOfLines={1}>
              {item.fileName}
            </Text>
            <Text style={styles.uploadDate}>
              Uploaded {new Date(item.uploadedAt).toLocaleDateString()}
            </Text>
          </View>

          {item._id ? (
            <TouchableOpacity
              onPress={() => handleDeleteRecord(item)}
              disabled={docBusy}
              style={styles.deleteIconBtn}
              hitSlop={8}
            >
              {docBusy ? (
                <ActivityIndicator size="small" color={Colors.error} />
              ) : (
                <Trash2 size={16} color={Colors.error} />
              )}
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Status Badges */}
        <View style={styles.badgesRow}>
          <View
            style={[
              styles.statusBadge,
              isDone && styles.statusBadgeDone,
              isProcessing && styles.statusBadgeProcessing,
              isFailed && styles.statusBadgeFailed,
            ]}
          >
            {isDone && <CheckCircle2 size={11} color={Colors.success} />}
            {isProcessing && <Clock size={11} color={Colors.warning} />}
            {isFailed && <AlertCircle size={11} color={Colors.error} />}
            <Text
              style={[
                styles.statusBadgeText,
                isDone && { color: Colors.success },
                isProcessing && { color: Colors.warning },
                isFailed && { color: Colors.error },
              ]}
            >
              {isDone ? t('records.ocrExtracted') : isFailed ? t('records.ocrFailed') : t('records.ocrPending')}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              isSubmitted
                ? styles.statusBadgeDone
                : isInReview
                  ? styles.statusBadgeProcessing
                  : undefined,
            ]}
          >
            <ShieldCheck
              size={11}
              color={
                isSubmitted
                  ? Colors.success
                  : isInReview
                    ? Colors.warning
                    : Colors.inkMuted
              }
            />
            <Text
              style={[
                styles.statusBadgeText,
                {
                  color: isSubmitted
                    ? Colors.success
                    : isInReview
                      ? Colors.warning
                      : Colors.inkMuted,
                },
              ]}
            >
              {isSubmitted
                ? t('records.verifiedFinal')
                : isInReview
                  ? t('records.draftSaved')
                  : t('records.needsReview')}
            </Text>
          </View>
        </View>

        {/* Prescriptions Breakdown (Verified or OCR) */}
        {medicines.length > 0 && (
          <View style={styles.ocrBox}>
            <View style={styles.ocrHeader}>
              <Sparkles size={14} color={Colors.turmericGold} />
              <Text style={styles.ocrTitle}>
                {isSubmitted
                  ? 'Verified Clinical Prescription'
                  : 'Prescription Intelligence (Gemini OCR)'}
              </Text>
            </View>

            {(item.patientVerification?.doctorName || item.ocr?.doctorName) && (
              <View style={styles.prescribedByRow}>
                <User size={13} color={Colors.inkMuted} />
                <Text style={styles.prescribedByText}>
                  Doctor:{' '}
                  <Text style={{ fontWeight: '700' }}>
                    {item.patientVerification?.doctorName || item.ocr?.doctorName}
                  </Text>
                </Text>
              </View>
            )}

            <View style={styles.medsList}>
              {medicines.map((med, idx) => (
                <View key={idx} style={styles.medItem}>
                  <View style={styles.medNameRow}>
                    <Pill size={14} color={Colors.olive} />
                    <Text style={styles.medName}>{med.name}</Text>
                  </View>
                  {(med.dosage || med.frequency || med.duration) ? (
                    <Text style={styles.medDetails}>
                      {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ')}
                    </Text>
                  ) : null}
                  {med.instructions ? (
                    <Text style={styles.medInstructions}>💡 {med.instructions}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Action Footer */}
        <View style={styles.cardFooter}>
          <TouchableOpacity
            style={styles.footerSecondaryBtn}
            onPress={() => handleOpenDocument(item)}
            activeOpacity={0.75}
          >
            <Eye size={13} color={Colors.oliveDeep} />
            <Text style={styles.footerSecondaryText}>{t('records.view')}</Text>
          </TouchableOpacity>

          {item._id && !isSubmitted && (isFailed || ocrStatus === 'pending') ? (
            <TouchableOpacity
              style={styles.footerSecondaryBtn}
              onPress={() => handleRetryOcr(item)}
              disabled={docBusy}
              activeOpacity={0.75}
            >
              <RefreshCw size={13} color={Colors.oliveDeep} />
              <Text style={styles.footerSecondaryText}>{t('records.retryOcr')}</Text>
            </TouchableOpacity>
          ) : null}

          {item._id ? (
            <TouchableOpacity
              style={[styles.footerPrimaryBtn, isSubmitted && styles.footerVerifiedBtn]}
              onPress={() => openVerificationModal(item)}
              activeOpacity={0.8}
            >
              {isSubmitted ? (
                <CheckCircle2 size={13} color={Colors.oliveDeep} />
              ) : (
                <Edit3 size={13} color="#ffffff" />
              )}
              <Text
                style={[
                  styles.footerPrimaryText,
                  isSubmitted && { color: Colors.oliveDeep },
                ]}
              >
                {isSubmitted ? t('records.verifiedDetails') : t('records.verifyAndEdit')}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  };

  const isVerifyLocked = verifyDoc?.patientVerification?.status === 'submitted';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t('records.title')}</Text>
            <Text style={styles.headerSubtitle}>
              {t('records.subtitle')}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.uploadBtn}
            onPress={handlePickAndUpload}
            disabled={uploading}
            activeOpacity={0.8}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={Colors.cream} />
            ) : (
              <>
                <UploadCloud size={16} color={Colors.cream} />
                <Text style={styles.uploadBtnText}>{t('records.upload')}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Record List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.olive} />
          <Text style={styles.loadingText}>{t('records.loading')}</Text>
        </View>
      ) : (
        <FlatList
          data={records}
          keyExtractor={(item, index) => item._id || String(index)}
          renderItem={renderRecordItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.olive} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrap}>
                <FolderHeart size={38} color={Colors.inkMuted} />
              </View>
              <Text style={styles.emptyTitle}>{t('records.emptyTitle')}</Text>
              <Text style={styles.emptySubtitle}>
                {t('records.emptySub')}
              </Text>
              <TouchableOpacity
                style={styles.emptyUploadBtn}
                onPress={handlePickAndUpload}
                disabled={uploading}
                activeOpacity={0.8}
              >
                <UploadCloud size={18} color={Colors.cream} />
                <Text style={styles.emptyUploadBtnText}>{t('records.uploadFirst')}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* In-App Document Image Preview Modal */}
      <Modal
        visible={Boolean(previewDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={styles.previewBackdrop}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle} numberOfLines={1}>
              {previewDoc?.fileName || 'Document'}
            </Text>
            <TouchableOpacity onPress={() => setPreviewDoc(null)} style={styles.previewCloseBtn}>
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {previewDoc?.url ? (
            <Image
              source={{ uri: previewDoc.url }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : null}
          {previewDoc?.url ? (
            <TouchableOpacity
              style={styles.previewExternalBtn}
              onPress={() => {
                const url = previewDoc.url;
                setPreviewDoc(null);
                Linking.openURL(url).catch(() => {});
              }}
            >
              <ExternalLink size={15} color="#ffffff" />
              <Text style={styles.previewExternalText}>Open in Browser</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </Modal>

      {/* Prescription Verification & Edit Modal */}
      <Modal
        visible={Boolean(verifyDoc)}
        animationType="slide"
        transparent
        onRequestClose={() => setVerifyDoc(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {isVerifyLocked ? 'Verified Prescription' : 'Verify & Edit Prescription'}
                </Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {verifyDoc?.fileName}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setVerifyDoc(null)} style={styles.modalCloseBtn}>
                <X size={18} color={Colors.inkStrong} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {isVerifyLocked ? (
                <View style={styles.lockedBanner}>
                  <CheckCircle2 size={16} color={Colors.success} />
                  <Text style={styles.lockedBannerText}>
                    Submitted & locked. Consulting doctors can now inspect these medicines.
                  </Text>
                </View>
              ) : null}

              <Text style={styles.inputLabel}>Prescribing Doctor Name</Text>
              <TextInput
                style={[styles.textField, isVerifyLocked && styles.textFieldLocked]}
                value={draft.doctorName || ''}
                onChangeText={(v) => setDraft((d) => ({ ...d, doctorName: v }))}
                editable={!isVerifyLocked}
                placeholder="Dr. Name"
                placeholderTextColor={Colors.inkLight}
              />

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Registration No.</Text>
                  <TextInput
                    style={[styles.textField, isVerifyLocked && styles.textFieldLocked]}
                    value={draft.doctorRegistrationNumber || ''}
                    onChangeText={(v) =>
                      setDraft((d) => ({ ...d, doctorRegistrationNumber: v }))
                    }
                    editable={!isVerifyLocked}
                    placeholder="AYUSH Reg #"
                    placeholderTextColor={Colors.inkLight}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DatePickerField
                    label="Prescription Date"
                    value={draft.prescriptionDate || ''}
                    onChange={(v) => setDraft((d) => ({ ...d, prescriptionDate: v }))}
                    disabled={isVerifyLocked}
                    placeholder="Select date"
                    maximumDate={new Date()}
                    defaultFallbackDate={new Date()}
                  />
                </View>
              </View>

              <View style={styles.medsHeaderRow}>
                <Text style={styles.inputLabel}>
                  Extracted Medicines ({draft.medicines.length})
                </Text>
                {!isVerifyLocked ? (
                  <TouchableOpacity
                    style={styles.addMedBtn}
                    onPress={() =>
                      setDraft((d) => ({
                        ...d,
                        medicines: [
                          ...d.medicines,
                          { name: '', dosage: '', frequency: '', duration: '', instructions: '' },
                        ],
                      }))
                    }
                  >
                    <Plus size={13} color={Colors.oliveDeep} />
                    <Text style={styles.addMedText}>Add Medicine</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {draft.medicines.map((med, idx) => (
                <View key={idx} style={styles.medEditorCard}>
                  <View style={styles.medEditorHeader}>
                    <Text style={styles.medEditorIndex}>Medicine #{idx + 1}</Text>
                    {!isVerifyLocked && draft.medicines.length > 1 ? (
                      <TouchableOpacity
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            medicines: d.medicines.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2 size={14} color={Colors.error} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TextInput
                    style={[styles.textField, isVerifyLocked && styles.textFieldLocked]}
                    value={med.name}
                    onChangeText={(v) => updateMedicineField(idx, 'name', v)}
                    editable={!isVerifyLocked}
                    placeholder="Medicine Name *"
                    placeholderTextColor={Colors.inkLight}
                  />
                  <View style={styles.twoColRow}>
                    <TextInput
                      style={[
                        styles.textField,
                        { flex: 1 },
                        isVerifyLocked && styles.textFieldLocked,
                      ]}
                      value={med.dosage || ''}
                      onChangeText={(v) => updateMedicineField(idx, 'dosage', v)}
                      editable={!isVerifyLocked}
                      placeholder="Dosage (e.g. 500mg)"
                      placeholderTextColor={Colors.inkLight}
                    />
                    <TextInput
                      style={[
                        styles.textField,
                        { flex: 1 },
                        isVerifyLocked && styles.textFieldLocked,
                      ]}
                      value={med.frequency || ''}
                      onChangeText={(v) => updateMedicineField(idx, 'frequency', v)}
                      editable={!isVerifyLocked}
                      placeholder="Frequency (1-0-1)"
                      placeholderTextColor={Colors.inkLight}
                    />
                  </View>
                  <View style={styles.twoColRow}>
                    <TextInput
                      style={[
                        styles.textField,
                        { flex: 1 },
                        isVerifyLocked && styles.textFieldLocked,
                      ]}
                      value={med.duration || ''}
                      onChangeText={(v) => updateMedicineField(idx, 'duration', v)}
                      editable={!isVerifyLocked}
                      placeholder="Duration (15 days)"
                      placeholderTextColor={Colors.inkLight}
                    />
                    <TextInput
                      style={[
                        styles.textField,
                        { flex: 1 },
                        isVerifyLocked && styles.textFieldLocked,
                      ]}
                      value={med.instructions || ''}
                      onChangeText={(v) => updateMedicineField(idx, 'instructions', v)}
                      editable={!isVerifyLocked}
                      placeholder="Notes (After food)"
                      placeholderTextColor={Colors.inkLight}
                    />
                  </View>
                </View>
              ))}

              <Text style={styles.inputLabel}>Additional Notes</Text>
              <TextInput
                style={[
                  styles.textField,
                  styles.notesArea,
                  isVerifyLocked && styles.textFieldLocked,
                ]}
                value={draft.notes || ''}
                onChangeText={(v) => setDraft((d) => ({ ...d, notes: v }))}
                editable={!isVerifyLocked}
                multiline
                placeholder="Any notes or corrections for your doctor..."
                placeholderTextColor={Colors.inkLight}
              />

              {!isVerifyLocked ? (
                <View style={styles.modalActionsRow}>
                  <TouchableOpacity
                    style={styles.draftSaveBtn}
                    onPress={handleSaveDraft}
                    disabled={savingDraft || submittingDraft}
                  >
                    {savingDraft ? (
                      <ActivityIndicator size="small" color={Colors.oliveDeep} />
                    ) : (
                      <Text style={styles.draftSaveText}>Save Draft</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.submitFinalBtn}
                    onPress={handleSubmitFinal}
                    disabled={savingDraft || submittingDraft}
                  >
                    {submittingDraft ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.submitFinalText}>Submit Final</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    paddingBottom: 16,
    backgroundColor: Colors.cream,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.inkMuted,
    marginTop: 2,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  uploadBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.cream,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 14,
  },
  card: {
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
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  docName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginBottom: 2,
  },
  uploadDate: {
    fontSize: 11,
    color: Colors.inkMuted,
  },
  deleteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
  },
  statusBadgeDone: {
    backgroundColor: '#e8f5e9',
  },
  statusBadgeProcessing: {
    backgroundColor: '#fff8e1',
  },
  statusBadgeFailed: {
    backgroundColor: '#ffebee',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  ocrBox: {
    backgroundColor: '#fbfaf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e8e2d5',
    marginBottom: 12,
  },
  ocrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  ocrTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  prescribedByRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  prescribedByText: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  medsList: {
    gap: 8,
  },
  medItem: {
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  medNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  medName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  medDetails: {
    fontSize: 11,
    color: Colors.oliveAction,
    fontWeight: '600',
    marginLeft: 20,
  },
  medInstructions: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginLeft: 20,
    marginTop: 2,
    fontStyle: 'italic',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0ece3',
  },
  footerSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  footerSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  footerPrimaryBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.oliveAction,
  },
  footerVerifiedBtn: {
    backgroundColor: Colors.successBg,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  footerPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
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
    marginBottom: 20,
  },
  emptyUploadBtn: {
    backgroundColor: Colors.oliveAction,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyUploadBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.cream,
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    paddingTop: Platform.OS === 'ios' ? 54 : 30,
    paddingBottom: 24,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  previewCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '72%',
  },
  previewExternalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  previewExternalText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  modalSubtitle: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.sagePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 16,
    paddingBottom: 34,
    gap: 10,
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.successBg,
    borderRadius: 10,
    padding: 10,
  },
  lockedBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.success,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
    marginTop: 2,
  },
  textField: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.inkStrong,
  },
  textFieldLocked: {
    backgroundColor: Colors.creamTint,
    color: Colors.inkMuted,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  medsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  addMedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  addMedText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  medEditorCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  medEditorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  medEditorIndex: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.inkMuted,
    textTransform: 'uppercase',
  },
  notesArea: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  draftSaveBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  draftSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  submitFinalBtn: {
    flex: 1.3,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: Colors.oliveAction,
  },
  submitFinalText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
