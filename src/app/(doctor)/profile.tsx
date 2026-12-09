// src/app/(doctor)/profile.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import {
  AlertTriangle,
  Award,
  Building,
  Calendar,
  Camera,
  Check,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  Landmark,
  Languages,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  QrCode,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Upload,
  User,
  X,
} from 'lucide-react-native';
import { doctorApi, normalizeDoctorMediaUrl } from '../../api/doctor';
import { DatePickerField } from '../../components/ui/DatePickerField';
import { LanguageToggle } from '../../components/ui/LanguageToggle';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';

type ProfileTab = 'personal' | 'practice' | 'certificate' | 'security';

const UPI_REGEX = /^[a-zA-Z0-9.\-_]{1,256}@[a-zA-Z0-9.\-_]{1,64}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const DOB_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY_CODES = ['+91', '+1', '+44', '+971'] as const;
const MAX_CERTIFICATE_BYTES = 10 * 1024 * 1024;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function isPdfCertificateUrl(url?: string | null): boolean {
  if (!url) return false;
  return /\.pdf($|\?)/i.test(url) || /\/raw\/upload\//i.test(url);
}

function sanitizePlaceholder(val?: string | null): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  return trimmed === 'Not specified' ? '' : trimmed;
}

function formatDobForInput(raw?: string | Date | null): string {
  if (!raw) return '';
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? '' : raw.toISOString().split('T')[0];
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (DOB_REGEX.test(str)) return str;
  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      const [dd, mm, yyyy] = parts;
      if (yyyy?.length === 4) {
        return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
      }
    }
  }
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? '' : parsed.toISOString().split('T')[0];
}

function isValidCalendarDob(dobStr: string): boolean {
  if (!DOB_REGEX.test(dobStr)) return false;
  const [y, m, d] = dobStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return false;
  }
  return dt <= new Date();
}

function computeAgeFromDob(dobStr: string): number | null {
  if (!isValidCalendarDob(dobStr)) return null;
  const [y, m, d] = dobStr.split('-').map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export default function DoctorProfileScreen() {
  const { t } = useTranslation();
  const { user, logout, updateUser, updateToken } = useAuthStore();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [savingFees, setSavingFees] = useState(false);
  const [savingPayout, setSavingPayout] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);

  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingPayout, setIsEditingPayout] = useState(false);
  const [profileSnapshot, setProfileSnapshot] = useState<any>(null);

  useEffect(() => {
    if (params.tab === 'fees' || params.tab === 'practice') {
      setActiveTab('practice');
    } else if (params.tab === 'certificate') {
      setActiveTab('certificate');
    } else if (params.tab === 'personal') {
      setActiveTab('personal');
    } else if (params.tab === 'security') {
      setActiveTab('security');
    }
  }, [params.tab]);

  // ─── Editable Personal & Professional Fields ─────────────────────────────
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [countryCode, setCountryCode] = useState(user?.countryCode || '+91');
  const [phone, setPhone] = useState(user?.phone || '');
  const [dob, setDob] = useState(formatDobForInput(user?.dob));
  const [registrationNumber, setRegistrationNumber] = useState(user?.registrationNumber || '');
  const [specialization, setSpecialization] = useState(
    Array.isArray(user?.specialization)
      ? user.specialization.filter((s) => s && s !== 'Not specified').join(', ')
      : sanitizePlaceholder(user?.specialization as string)
  );
  const [education, setEducation] = useState(user?.education || '');
  const [college, setCollege] = useState(user?.college || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [timings, setTimings] = useState(user?.timings || '');
  const [experience, setExperience] = useState(
    user?.experience !== undefined && user?.experience !== null ? String(user.experience) : ''
  );
  const [gender, setGender] = useState(user?.gender || 'Male');
  const [address, setAddress] = useState(sanitizePlaceholder(user?.address));
  const [zipCode, setZipCode] = useState(sanitizePlaceholder(user?.zipCode));
  const [languages, setLanguages] = useState(
    Array.isArray(user?.languages) ? user.languages.filter(Boolean).join(', ') : ''
  );
  const [introduction, setIntroduction] = useState(user?.introduction || '');

  // ─── Practice & Payout Settings ──────────────────────────────────────────
  const [price, setPrice] = useState(
    user?.price !== undefined && user?.price !== null ? String(user.price) : ''
  );
  const [dietPlanFee, setDietPlanFee] = useState(
    user?.dietPlanFee !== undefined && user?.dietPlanFee !== null ? String(user.dietPlanFee) : '299'
  );
  const [upiId, setUpiId] = useState(user?.upiId || '');

  // ─── Bank Transfer Settings (Web Parity) ──────────────────────────────────
  const [payoutMode, setPayoutMode] = useState<'upi' | 'bank'>(
    user?.bankDetails?.preferredMode === 'bank_account' ||
      (user?.bankDetails?.preferredMode !== 'upi' && user?.bankDetails?.accountNumber)
      ? 'bank'
      : 'upi'
  );
  const [accountHolderName, setAccountHolderName] = useState(
    user?.bankDetails?.accountHolderName || ''
  );
  const [accountNumber, setAccountNumber] = useState(
    user?.bankDetails?.accountNumber || ''
  );
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(
    user?.bankDetails?.accountNumber || ''
  );
  const [ifscCode, setIfscCode] = useState(user?.bankDetails?.ifscCode || '');
  const [bankName, setBankName] = useState(user?.bankDetails?.bankName || '');

  // ─── Degree Certificate & Media Meta ─────────────────────────────────────
  const [certificateUrl, setCertificateUrl] = useState<string | null>(
    normalizeDoctorMediaUrl(user?.certificate)
  );
  const [profileImage, setProfileImage] = useState<string | null>(
    normalizeDoctorMediaUrl(user?.profileImage)
  );
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(
    normalizeDoctorMediaUrl(user?.qrCode)
  );
  const [cashfreeBeneficiaryId, setCashfreeBeneficiaryId] = useState<string | null>(
    user?.cashfreeBeneficiaryId || null
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [certImageError, setCertImageError] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; title: string } | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<string>(user?.approvalStatus || 'Pending');
  const [forcePasswordReset, setForcePasswordReset] = useState<boolean>(
    Boolean(user?.forcePasswordReset)
  );

  // ─── Security / Password Fields ──────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const hydratePersonalFields = useCallback((data: any) => {
    if (!data) return;
    setFirstName(data.firstName || '');
    setLastName(data.lastName || '');
    setCountryCode(data.countryCode || '+91');
    setPhone(data.phone || '');
    setDob(formatDobForInput(data.dob));
    setRegistrationNumber(data.registrationNumber || '');
    const specList = Array.isArray(data.specialization)
      ? data.specialization.filter((s: string) => s && s !== 'Not specified')
      : sanitizePlaceholder(data.specialization)
        ? [sanitizePlaceholder(data.specialization)]
        : [];
    setSpecialization(specList.join(', '));
    setEducation(data.education || '');
    setCollege(data.college || '');
    setDesignation(data.designation || '');
    setTimings(data.timings || '');
    setExperience(
      data.experience !== undefined && data.experience !== null ? String(data.experience) : ''
    );
    setGender(data.gender || 'Male');
    setAddress(sanitizePlaceholder(data.address));
    setZipCode(sanitizePlaceholder(data.zipCode));
    setLanguages(
      Array.isArray(data.languages)
        ? data.languages.filter(Boolean).join(', ')
        : typeof data.languages === 'string'
          ? data.languages
          : ''
    );
    setIntroduction(data.introduction || '');
  }, []);

  const hydratePracticeFields = useCallback((data: any) => {
    if (!data) return;
    setPrice(data.price !== undefined && data.price !== null ? String(data.price) : '');
    setDietPlanFee(
      data.dietPlanFee !== undefined && data.dietPlanFee !== null ? String(data.dietPlanFee) : '299'
    );

    const b = data.bankDetails || {};
    const resolvedUpi = b.upiId || data.upiId || '';
    setUpiId(resolvedUpi);
    setAccountHolderName(b.accountHolderName || '');
    setAccountNumber(b.accountNumber || '');
    setConfirmAccountNumber(b.accountNumber || '');
    setIfscCode(b.ifscCode || '');
    setBankName(b.bankName || '');

    if (b.preferredMode === 'bank_account') {
      setPayoutMode('bank');
    } else if (b.preferredMode === 'upi') {
      setPayoutMode('upi');
    } else {
      setPayoutMode(b.accountNumber ? 'bank' : 'upi');
    }
  }, []);

  const hydrateFromProfile = useCallback(
    (data: any) => {
      if (!data) return;
      setProfileSnapshot(data);
      hydratePersonalFields(data);
      hydratePracticeFields(data);
      setCertificateUrl(normalizeDoctorMediaUrl(data.certificate));
      setCertImageError(false);
      setProfileImage(normalizeDoctorMediaUrl(data.profileImage));
      setQrCodeUrl(normalizeDoctorMediaUrl(data.qrCode));
      setCashfreeBeneficiaryId(data.cashfreeBeneficiaryId || null);
      setApprovalStatus(data.approvalStatus || 'Pending');
      if (data.forcePasswordReset !== undefined) {
        setForcePasswordReset(Boolean(data.forcePasswordReset));
      }
    },
    [hydratePersonalFields, hydratePracticeFields]
  );

  const fetchDoctorProfile = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await doctorApi.getDoctorProfile(user.id);
      if (data) {
        hydrateFromProfile(data);
        updateUser({
          ...data,
          certificate: normalizeDoctorMediaUrl(data.certificate) || undefined,
          profileImage: normalizeDoctorMediaUrl(data.profileImage) || undefined,
          qrCode: normalizeDoctorMediaUrl(data.qrCode) || undefined,
        });
      }
    } catch (err: any) {
      if (err?.message !== 'Invalid or expired token.') {
        console.warn('Error fetching doctor profile:', err?.message || err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, hydrateFromProfile, updateUser]);

  useEffect(() => {
    fetchDoctorProfile();
  }, [fetchDoctorProfile]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDoctorProfile();
  };

  const commitDoctorUpdates = async (updates: Record<string, any>) => {
    if (!user?.id) return null;
    const res = await doctorApi.updateDoctorProfile(user.id, updates);
    const updatedDoc = res?.data;
    if (updatedDoc) {
      hydrateFromProfile(updatedDoc);
      updateUser({
        ...updatedDoc,
        certificate: normalizeDoctorMediaUrl(updatedDoc.certificate) || undefined,
        profileImage: normalizeDoctorMediaUrl(updatedDoc.profileImage) || undefined,
        qrCode: normalizeDoctorMediaUrl(updatedDoc.qrCode) || undefined,
      });
    } else {
      updateUser(updates);
    }
    return res;
  };

  // ─── Save Tab 1: Personal & Clinical Details ──────────────────────────────
  const handleSavePersonal = async () => {
    if (!user?.id) return;

    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Validation Error', 'First name and last name are required.');
      return;
    }

    const trimmedCode = countryCode.trim() || '+91';
    const trimmedPhone = phone.trim();
    const trimmedZip = zipCode.trim();

    if (trimmedCode === '+91') {
      if (trimmedPhone && !/^\d{10}$/.test(trimmedPhone)) {
        Alert.alert('Invalid Phone Number', 'Please enter a valid 10-digit Indian mobile number.');
        return;
      }
      if (trimmedZip && !/^\d{6}$/.test(trimmedZip)) {
        Alert.alert('Invalid PIN Code', 'PIN code must be exactly 6 digits for India (+91).');
        return;
      }
    } else if (trimmedPhone && !/^\d{7,15}$/.test(trimmedPhone)) {
      Alert.alert('Invalid Phone Number', 'Please enter a valid phone number (7-15 digits).');
      return;
    }

    const trimmedDob = dob.trim();
    if (trimmedDob && !isValidCalendarDob(trimmedDob)) {
      Alert.alert(
        'Invalid Date of Birth',
        'Please enter a valid past date in YYYY-MM-DD format (e.g. 1988-05-14).'
      );
      return;
    }

    if (experience.trim() !== '') {
      const parsedExp = Number(experience);
      if (!Number.isFinite(parsedExp) || parsedExp < 0 || parsedExp > 80) {
        Alert.alert('Invalid Experience', 'Please enter valid years of clinical experience.');
        return;
      }
    }

    setSavingPersonal(true);
    try {
      const specArray = specialization
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'Not specified');

      const langArray = languages
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      const updates: Record<string, any> = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        countryCode: trimmedCode,
        phone: trimmedPhone,
        dob: trimmedDob || null,
        registrationNumber: registrationNumber.trim(),
        specialization: specArray,
        education: education.trim(),
        college: college.trim(),
        designation: designation.trim(),
        timings: timings.trim(),
        experience: experience.trim() === '' ? null : Number(experience),
        gender,
        address: address.trim(),
        zipCode: trimmedZip,
        languages: langArray,
        introduction: introduction.trim(),
      };

      await commitDoctorUpdates(updates);
      setIsEditingPersonal(false);
      Alert.alert('Saved', 'Your practitioner credentials and personal details have been updated.');
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Failed to update practitioner profile.'
      );
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleCancelPersonal = () => {
    if (profileSnapshot) {
      hydratePersonalFields(profileSnapshot);
    }
    setIsEditingPersonal(false);
  };

  // ─── Save Tab 2A: Consultation & Diet Fees ────────────────────────────────
  const handleSaveFees = async () => {
    if (!user?.id) return;

    if (price.trim() === '') {
      Alert.alert('Fee Required', 'Please enter a consultation fee (enter 0 for free sessions).');
      return;
    }
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      Alert.alert('Invalid Consultation Fee', 'Please enter a valid non-negative fee amount.');
      return;
    }

    if (dietPlanFee.trim() === '') {
      Alert.alert('Diet Fee Required', 'Please enter a personalized diet plan fee (or 0).');
      return;
    }
    const parsedDietFee = Number(dietPlanFee);
    if (!Number.isFinite(parsedDietFee) || parsedDietFee < 0) {
      Alert.alert('Invalid Diet Fee', 'Please enter a valid non-negative diet plan fee.');
      return;
    }

    setSavingFees(true);
    try {
      await commitDoctorUpdates({
        price: parsedPrice,
        dietPlanFee: parsedDietFee,
      });
      Alert.alert('Fees Updated', 'Your consultation and diet plan fees have been saved.');
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Failed to save fee settings.'
      );
    } finally {
      setSavingFees(false);
    }
  };

  // ─── Save Tab 2B: Direct Payout Method ────────────────────────────────────
  const handleOpenPayoutEdit = () => {
    if (profileSnapshot) {
      hydratePracticeFields(profileSnapshot);
    }
    setIsEditingPayout(true);
  };

  const handleCancelPayoutEdit = () => {
    if (profileSnapshot) {
      hydratePracticeFields(profileSnapshot);
    }
    setIsEditingPayout(false);
  };

  const handleSavePayout = async () => {
    if (!user?.id) return;

    if (payoutMode === 'upi') {
      const cleanedUpi = upiId.trim();
      if (!cleanedUpi || !UPI_REGEX.test(cleanedUpi)) {
        Alert.alert('Invalid UPI ID', 'Please enter a valid UPI ID (e.g. doctorname@okhdfcbank).');
        return;
      }

      setSavingPayout(true);
      try {
        const res = await commitDoctorUpdates({
          upiId: cleanedUpi,
          bankDetails: {
            preferredMode: 'upi',
            upiId: cleanedUpi,
          },
        });
        setIsEditingPayout(false);
        if (res?.payoutSync && res.payoutSync.synced === false) {
          Alert.alert(
            'UPI Saved (Verification Notice)',
            `Your UPI ID was saved, but Cashfree beneficiary verification returned a warning: ${res.payoutSync.warning}`
          );
        } else {
          Alert.alert('Payout Updated', 'Your UPI payout ID has been linked for direct disbursements.');
        }
      } catch (err: any) {
        Alert.alert(
          'Payout Update Failed',
          err?.response?.data?.message || err?.message || 'Could not update UPI payout method.'
        );
      } finally {
        setSavingPayout(false);
      }
      return;
    }

    const cleanedAcc = accountNumber.trim();
    const cleanedConfirm = confirmAccountNumber.trim();
    const cleanedIfsc = ifscCode.toUpperCase().trim();
    const cleanedHolder = accountHolderName.trim();

    if (!cleanedAcc || !cleanedIfsc || !cleanedHolder) {
      Alert.alert(
        'Bank Details Required',
        'Please enter Account Holder Name, Account Number, and IFSC Code.'
      );
      return;
    }
    if (cleanedAcc !== cleanedConfirm) {
      Alert.alert('Mismatch', 'Account number and confirm account number do not match.');
      return;
    }
    if (!IFSC_REGEX.test(cleanedIfsc)) {
      Alert.alert('Invalid IFSC Code', 'Please enter a valid 11-character IFSC code (e.g. HDFC0001234).');
      return;
    }

    setSavingPayout(true);
    try {
      const res = await commitDoctorUpdates({
        bankDetails: {
          preferredMode: 'bank_account',
          accountHolderName: cleanedHolder,
          accountNumber: cleanedAcc,
          ifscCode: cleanedIfsc,
          bankName: bankName.trim() || null,
        },
      });
      setIsEditingPayout(false);
      if (res?.payoutSync && res.payoutSync.synced === false) {
        Alert.alert(
          'Bank Details Saved (Verification Notice)',
          `Your bank account was saved, but Cashfree beneficiary verification returned a warning: ${res.payoutSync.warning}`
        );
      } else {
        Alert.alert('Payout Updated', 'Your bank account has been linked via Cashfree Payouts.');
      }
    } catch (err: any) {
      Alert.alert(
        'Payout Update Failed',
        err?.response?.data?.message || err?.message || 'Could not update bank payout details.'
      );
    } finally {
      setSavingPayout(false);
    }
  };

  // ─── Profile Avatar Upload & Lightbox ────────────────────────────────────
  const handlePickProfilePhoto = async () => {
    if (!user?.id) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission Needed',
        'Please allow photo library access to update your practitioner profile picture.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return;
    }

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_AVATAR_BYTES) {
      Alert.alert('Image Too Large', 'Profile photo must be 5 MB or smaller.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = await doctorApi.uploadDoctorProfileImage(user.id, {
        uri: asset.uri,
        name: asset.fileName || `doctor-avatar-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });

      const uploadedUrl = normalizeDoctorMediaUrl(res?.url);
      if (uploadedUrl) {
        setProfileImage(uploadedUrl);
        updateUser({ profileImage: uploadedUrl });
        setProfileSnapshot((prev: any) =>
          prev ? { ...prev, profileImage: uploadedUrl } : prev
        );
        Alert.alert('Updated', 'Your practitioner profile photo has been updated.');
      }
    } catch (err: any) {
      Alert.alert(
        'Upload Failed',
        err?.response?.data?.message || err?.message || 'Could not upload profile photo.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleOpenQrModal = async () => {
    if (qrCodeUrl) {
      setShowQrModal(true);
      return;
    }
    if (!user?.id) return;
    try {
      const res = await doctorApi.getDoctorQrCode(user.id);
      if (res?.qrCode) {
        setQrCodeUrl(res.qrCode);
        updateUser({ qrCode: res.qrCode });
        setShowQrModal(true);
      } else {
        Alert.alert('No Practice QR', 'No practice QR code has been assigned yet.');
      }
    } catch {
      Alert.alert('Unavailable', 'Could not load your practice QR code right now.');
    }
  };

  // ─── Degree Certificate Upload ─────────────────────────────────────────────
  const handlePickAndUploadCertificate = async () => {
    if (!user?.id) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const file = result.assets[0];
        if (file.size && file.size > MAX_CERTIFICATE_BYTES) {
          Alert.alert('File Too Large', 'Degree certificate must be 10 MB or smaller.');
          return;
        }

        setUploadingCert(true);

        const res = await doctorApi.uploadDoctorCertificate(
          user.id,
          file.uri,
          file.name,
          file.mimeType || 'application/pdf',
          file.size
        );

        const newCertUrl = normalizeDoctorMediaUrl(res.certificate || res.url);
        if (newCertUrl) {
          setCertificateUrl(newCertUrl);
          setCertImageError(false);
          updateUser({ certificate: newCertUrl });
          Alert.alert(
            'Certificate Uploaded',
            'Your AYUSH medical degree certificate has been securely uploaded and updated on your profile.'
          );
        } else {
          Alert.alert('Upload Finished', 'Certificate submitted successfully.');
        }
      }
    } catch (err: any) {
      Alert.alert('Upload Failed', err?.response?.data?.message || err.message || 'Could not upload certificate.');
    } finally {
      setUploadingCert(false);
    }
  };

  const handleViewCertificate = async () => {
    if (!certificateUrl) {
      Alert.alert('No Certificate', 'No degree certificate has been uploaded yet.');
      return;
    }
    if (!isPdfCertificateUrl(certificateUrl) && !certImageError) {
      setLightboxMedia({ url: certificateUrl, title: 'AYUSH Degree Certificate' });
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(certificateUrl);
    } catch {
      try {
        const supported = await Linking.canOpenURL(certificateUrl);
        if (supported) {
          await Linking.openURL(certificateUrl);
        } else {
          Alert.alert('Cannot Open', 'Unable to open certificate document URL.');
        }
      } catch {
        Alert.alert('Error', 'Could not open certificate viewer.');
      }
    }
  };

  // ─── Change Password ───────────────────────────────────────────────────────
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Validation Error', 'Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert('Validation Error', 'New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Validation Error', 'New password and confirmation do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await doctorApi.changePassword(currentPassword, newPassword);
      if (res?.token) {
        await updateToken(res.token);
      }
      setForcePasswordReset(false);
      updateUser({ forcePasswordReset: false });

      Alert.alert('Success', 'Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert(
        'Password Change Failed',
        err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Failed to change password.'
      );
    } finally {
      setChangingPassword(false);
    }
  };

  // ─── Logout ────────────────────────────────────────────────────────────────
  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of your doctor portal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  const doctorFullName = `Dr. ${firstName} ${lastName}`.trim();
  const initials = `${firstName?.trim()?.[0] || ''}${lastName?.trim()?.[0] || ''}`.toUpperCase();
  const hasAyushCredentialsVerified =
    approvalStatus === 'Approved' &&
    Boolean(registrationNumber.trim()) &&
    Boolean(certificateUrl);
  const computedAge = computeAgeFromDob(dob) ?? (profileSnapshot?.age ?? user?.age ?? null);
  const storedBankDetails = profileSnapshot?.bankDetails || user?.bankDetails;
  const storedPreferredMode = storedBankDetails?.preferredMode || null;
  const storedAccountNumber = storedBankDetails?.accountNumber || '';
  const storedUpiId = storedBankDetails?.upiId || profileSnapshot?.upiId || user?.upiId || '';
  const showBankActive =
    storedPreferredMode !== 'upi' && Boolean(storedAccountNumber);
  const showUpiActive = !showBankActive && Boolean(storedUpiId);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{t('doctorProfile.title')}</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>{t('doctorProfile.subtitle')}</Text>
          </View>
          <LanguageToggle compact />
        </View>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={Colors.oliveAction} />
          <Text style={styles.loadingStateText}>Loading practitioner profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{t('doctorProfile.title')}</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>{t('doctorProfile.subtitle')}</Text>
        </View>
        <LanguageToggle compact />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.olive} />
          }
        >
          {/* Forced Password Reset Alert Banner */}
          {forcePasswordReset && activeTab !== 'security' && (
            <TouchableOpacity
              style={styles.forceResetBanner}
              onPress={() => setActiveTab('security')}
              activeOpacity={0.85}
            >
              <ShieldAlert size={18} color="#b45309" />
              <View style={{ flex: 1 }}>
                <Text style={styles.forceResetTitle}>Temporary Password Active</Text>
                <Text style={styles.forceResetDesc}>
                  Tap here to update your password in Security before continuing clinical practice.
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Verification Rejected Alert Banner */}
          {approvalStatus === 'Rejected' && (
            <TouchableOpacity
              style={styles.rejectedBanner}
              onPress={() => setActiveTab('certificate')}
              activeOpacity={0.85}
            >
              <ShieldAlert size={18} color={Colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rejectedBannerTitle}>Verification Rejected</Text>
                <Text style={styles.rejectedBannerDesc}>
                  Review and update your AYUSH registration number or degree certificate for re-approval.
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Doctor Summary Hero Card */}
          <View style={styles.profileCard}>
            <View style={styles.avatarRow}>
              <View style={styles.avatarOuter}>
                <TouchableOpacity
                  style={styles.avatar}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (profileImage) {
                      setLightboxMedia({
                        url: profileImage,
                        title: doctorFullName || 'Practitioner Photo',
                      });
                    } else {
                      handlePickProfilePhoto();
                    }
                  }}
                >
                  {profileImage ? (
                    <Image source={{ uri: profileImage }} style={styles.avatarImage} />
                  ) : initials ? (
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  ) : (
                    <Stethoscope size={28} color={Colors.oliveDeep} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cameraBadgeBtn}
                  onPress={handlePickProfilePhoto}
                  disabled={uploadingPhoto}
                  accessibilityLabel="Change profile photo"
                >
                  {uploadingPhoto ? (
                    <ActivityIndicator size={11} color={Colors.cream} />
                  ) : (
                    <Camera size={12} color={Colors.cream} />
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.doctorInfo}>
                <Text style={styles.doctorName}>{doctorFullName || 'Dr. Physician'}</Text>
                <Text style={styles.specialization} numberOfLines={2}>
                  {specialization || 'Ayurvedic Practitioner'}
                </Text>
                <View style={styles.badgeRow}>
                  {hasAyushCredentialsVerified ? (
                    <View style={styles.verifiedBadge}>
                      <ShieldCheck size={12} color={Colors.success} />
                      <Text style={styles.verifiedText}>AYUSH Verified</Text>
                    </View>
                  ) : (
                    <View style={styles.pendingCredentialBadge}>
                      <ShieldAlert size={12} color="#b45309" />
                      <Text style={styles.pendingCredentialText}>
                        {registrationNumber.trim() && certificateUrl
                          ? 'Credentials Submitted'
                          : 'Credentials Incomplete'}
                      </Text>
                    </View>
                  )}

                  <View
                    style={[
                      styles.statusBadge,
                      approvalStatus === 'Approved' && styles.statusBadgeApproved,
                      approvalStatus === 'Rejected' && styles.statusBadgeRejected,
                      approvalStatus === 'Pending' && styles.statusBadgePending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        approvalStatus === 'Approved' && styles.statusTextApproved,
                        approvalStatus === 'Rejected' && styles.statusTextRejected,
                        approvalStatus === 'Pending' && styles.statusTextPending,
                      ]}
                    >
                      {approvalStatus === 'Pending' ? 'Verification Pending' : approvalStatus}
                    </Text>
                  </View>
                </View>

                {qrCodeUrl && (
                  <TouchableOpacity
                    style={styles.heroQrBtn}
                    onPress={handleOpenQrModal}
                    activeOpacity={0.8}
                  >
                    <QrCode size={13} color={Colors.oliveDeep} />
                    <Text style={styles.heroQrBtnText}>View Practice QR</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

        {/* Navigation Tabs with Partition Separators */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'personal' && styles.tabItemActive]}
            onPress={() => setActiveTab('personal')}
          >
            <User size={13} color={activeTab === 'personal' ? Colors.cream : Colors.oliveDeep} />
            <Text style={[styles.tabLabel, activeTab === 'personal' && styles.tabLabelActive]}>
              {t('doctorProfile.personal')}
            </Text>
          </TouchableOpacity>

          <View style={styles.tabDivider} />

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'practice' && styles.tabItemActive]}
            onPress={() => setActiveTab('practice')}
          >
            <DollarSign size={13} color={activeTab === 'practice' ? Colors.cream : Colors.oliveDeep} />
            <Text style={[styles.tabLabel, activeTab === 'practice' && styles.tabLabelActive]}>
              {t('doctorProfile.feesAndPayout')}
            </Text>
          </TouchableOpacity>

          <View style={styles.tabDivider} />

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'certificate' && styles.tabItemActive]}
            onPress={() => setActiveTab('certificate')}
          >
            <Award size={13} color={activeTab === 'certificate' ? Colors.cream : Colors.oliveDeep} />
            <Text style={[styles.tabLabel, activeTab === 'certificate' && styles.tabLabelActive]}>
              {t('doctorProfile.certificate')}
            </Text>
          </TouchableOpacity>

          <View style={styles.tabDivider} />

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'security' && styles.tabItemActive]}
            onPress={() => setActiveTab('security')}
          >
            <Lock size={13} color={activeTab === 'security' ? Colors.cream : Colors.oliveDeep} />
            <Text style={[styles.tabLabel, activeTab === 'security' && styles.tabLabelActive]}>
              {t('doctorProfile.security')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── TAB 1: PERSONAL & CLINICAL DETAILS ─────────────────────────── */}
        {activeTab === 'personal' && (
          <View style={styles.sectionCard}>
            <View style={[styles.sectionHeaderRow, styles.sectionHeaderWithAction]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Practitioner Information</Text>
                <Text style={styles.sectionDesc}>
                  {isEditingPersonal
                    ? 'Update your clinical credentials and save when ready'
                    : 'Tap Edit to modify your credentials or contact info'}
                </Text>
              </View>
              {isEditingPersonal ? (
                <TouchableOpacity
                  style={styles.cancelChip}
                  onPress={handleCancelPersonal}
                  activeOpacity={0.8}
                >
                  <X size={13} color={Colors.inkStrong} />
                  <Text style={styles.cancelChipText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.editChip}
                  onPress={() => setIsEditingPersonal(true)}
                  activeOpacity={0.8}
                >
                  <Edit3 size={13} color={Colors.oliveDeep} />
                  <Text style={styles.editChipText}>{t('common.edit')}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.formRow}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>{t('patientProfile.firstName')} *</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <TextInput
                    style={styles.textInput}
                    value={firstName}
                    onChangeText={setFirstName}
                    editable={isEditingPersonal}
                    placeholder="First Name"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Last Name *</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <TextInput
                    style={styles.textInput}
                    value={lastName}
                    onChangeText={setLastName}
                    editable={isEditingPersonal}
                    placeholder="Last Name"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Email Address (Account ID)</Text>
              <View style={[styles.inputWrap, styles.disabledInput]}>
                <Mail size={16} color={Colors.inkMuted} />
                <TextInput
                  style={[styles.textInput, { color: Colors.inkMuted }]}
                  value={user?.email || ''}
                  editable={false}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Country Code & Phone Number</Text>
              <View style={styles.countryChipRow}>
                {COUNTRY_CODES.map((code) => (
                  <TouchableOpacity
                    key={code}
                    style={[
                      styles.countryChip,
                      countryCode === code && styles.countryChipActive,
                      !isEditingPersonal && styles.chipDisabled,
                    ]}
                    onPress={() => isEditingPersonal && setCountryCode(code)}
                    disabled={!isEditingPersonal}
                  >
                    <Text
                      style={[
                        styles.countryChipText,
                        countryCode === code && styles.countryChipTextActive,
                      ]}
                    >
                      {code}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <Globe size={15} color={Colors.inkMuted} />
                <Text style={styles.countryPrefixText}>{countryCode}</Text>
                <Phone size={15} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={phone}
                  onChangeText={setPhone}
                  editable={isEditingPersonal}
                  placeholder={countryCode === '+91' ? '10-digit mobile number' : 'Phone number'}
                  keyboardType="phone-pad"
                  maxLength={countryCode === '+91' ? 10 : 15}
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>AYUSH / Medical Registration Number</Text>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <Award size={16} color={Colors.oliveDeep} />
                <TextInput
                  style={styles.textInput}
                  value={registrationNumber}
                  onChangeText={setRegistrationNumber}
                  editable={isEditingPersonal}
                  placeholder="e.g. AYUSH-DL-2024-8841"
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Ayurvedic Qualifications & Degree</Text>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <GraduationCap size={16} color={Colors.oliveDeep} />
                <TextInput
                  style={styles.textInput}
                  value={education}
                  onChangeText={setEducation}
                  editable={isEditingPersonal}
                  placeholder="e.g. BAMS, MD (Ayurveda)"
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Medical College / University</Text>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <Building size={16} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={college}
                  onChangeText={setCollege}
                  editable={isEditingPersonal}
                  placeholder="e.g. Banaras Hindu University"
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Specialization (comma separated)</Text>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <Sparkles size={16} color={Colors.turmericGold} />
                <TextInput
                  style={styles.textInput}
                  value={specialization}
                  onChangeText={setSpecialization}
                  editable={isEditingPersonal}
                  placeholder="e.g. Kaya Chikitsa, Panchakarma, Rasayana"
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Clinical Designation</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <Building size={16} color={Colors.inkMuted} />
                  <TextInput
                    style={styles.textInput}
                    value={designation}
                    onChangeText={setDesignation}
                    editable={isEditingPersonal}
                    placeholder="Senior Physician"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Consultation Timings</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <Clock size={16} color={Colors.inkMuted} />
                  <TextInput
                    style={styles.textInput}
                    value={timings}
                    onChangeText={setTimings}
                    editable={isEditingPersonal}
                    placeholder="10 AM - 6 PM"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Experience (Years)</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <Clock size={16} color={Colors.inkMuted} />
                  <TextInput
                    style={styles.textInput}
                    value={experience}
                    onChangeText={setExperience}
                    editable={isEditingPersonal}
                    keyboardType="numeric"
                    placeholder="e.g. 8"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
              <View style={styles.halfCol}>
                <DatePickerField
                  label="Date of Birth"
                  value={dob}
                  onChange={setDob}
                  placeholder="Select DOB"
                  disabled={!isEditingPersonal}
                  maximumDate={new Date()}
                  defaultFallbackDate={new Date(1988, 0, 1, 12, 0, 0)}
                  rightBadge={
                    computedAge !== null ? (
                      <Text style={styles.computedAgeBadge}>{computedAge} yrs</Text>
                    ) : undefined
                  }
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Gender</Text>
              <View style={styles.genderRow}>
                {['Male', 'Female', 'Others'].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.genderChip,
                      gender === g && styles.genderChipActive,
                      !isEditingPersonal && styles.chipDisabled,
                    ]}
                    onPress={() => isEditingPersonal && setGender(g)}
                    disabled={!isEditingPersonal}
                  >
                    <Text
                      style={[styles.genderChipText, gender === g && styles.genderChipTextActive]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Languages Spoken (comma separated)</Text>
              <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                <Languages size={16} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={languages}
                  onChangeText={setLanguages}
                  editable={isEditingPersonal}
                  placeholder="e.g. English, Hindi, Sanskrit"
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={{ flex: 2, gap: 6 }}>
                <Text style={styles.inputLabel}>Clinic Address</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <MapPin size={16} color={Colors.inkMuted} />
                  <TextInput
                    style={styles.textInput}
                    value={address}
                    onChangeText={setAddress}
                    editable={isEditingPersonal}
                    placeholder="Street, locality, city"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.inputLabel}>PIN / ZIP</Text>
                <View style={[styles.inputWrap, !isEditingPersonal && styles.disabledInput]}>
                  <TextInput
                    style={styles.textInput}
                    value={zipCode}
                    onChangeText={setZipCode}
                    editable={isEditingPersonal}
                    keyboardType="numeric"
                    maxLength={countryCode === '+91' ? 6 : 10}
                    placeholder={countryCode === '+91' ? '6 digits' : 'ZIP'}
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Doctor Biography / Introduction</Text>
              <View
                style={[
                  styles.inputWrap,
                  styles.textAreaWrap,
                  !isEditingPersonal && styles.disabledInput,
                ]}
              >
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={introduction}
                  onChangeText={setIntroduction}
                  editable={isEditingPersonal}
                  multiline
                  numberOfLines={4}
                  placeholder="Introduce yourself to patients, your philosophy of Ayurvedic healing..."
                  placeholderTextColor={Colors.inkMuted}
                />
              </View>
            </View>

            {isEditingPersonal && (
              <View style={styles.actionButtonRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={handleCancelPersonal}
                  disabled={savingPersonal}
                >
                  <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, { flex: 1, marginTop: 0 }, savingPersonal && styles.btnDisabled]}
                  onPress={handleSavePersonal}
                  disabled={savingPersonal}
                >
                  {savingPersonal ? (
                    <ActivityIndicator size="small" color={Colors.cream} />
                  ) : (
                    <>
                      <Save size={16} color={Colors.cream} />
                      <Text style={styles.saveBtnText}>{t('doctorProfile.saveChanges')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* ─── TAB 2: CONSULTATION FEES & PAYOUT ───────────────────────── */}
        {activeTab === 'practice' && (
          <View style={styles.tabContentGap}>
            {/* Card 2A: Fee Configuration */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Consultation & Diet Fees</Text>
                <Text style={styles.sectionDesc}>
                  Set patient booking pricing (₹0 supported for complimentary sessions).
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.inputLabel}>Online Consultation Fee (₹)</Text>
                <View style={styles.inputWrap}>
                  <DollarSign size={16} color={Colors.oliveDeep} />
                  <TextInput
                    style={styles.textInput}
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="numeric"
                    placeholder="e.g. 500"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.inputLabel}>Personalized 7-Day Diet Plan Fee (₹)</Text>
                <View style={styles.inputWrap}>
                  <DollarSign size={16} color={Colors.oliveDeep} />
                  <TextInput
                    style={styles.textInput}
                    value={dietPlanFee}
                    onChangeText={setDietPlanFee}
                    keyboardType="numeric"
                    placeholder="e.g. 299"
                    placeholderTextColor={Colors.inkMuted}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, savingFees && styles.btnDisabled]}
                onPress={handleSaveFees}
                disabled={savingFees}
              >
                {savingFees ? (
                  <ActivityIndicator size="small" color={Colors.cream} />
                ) : (
                  <>
                    <Save size={16} color={Colors.cream} />
                    <Text style={styles.saveBtnText}>{t('doctorProfile.saveFeesPayout')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Card 2B: Cashfree Payout Settlement Card (View/Edit Lock) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Payout Settlement Method</Text>
                <Text style={styles.sectionDesc}>
                  Disbursed via Cashfree Payouts 7 days after consultation completion (12% fee retained).
                </Text>
              </View>

              {!isEditingPayout ? (
                showBankActive ? (
                  <View style={styles.payoutSummaryCard}>
                    <View style={styles.payoutSummaryLeft}>
                      <Landmark size={24} color={Colors.oliveAction} />
                      <View style={{ flex: 1 }}>
                        <View style={styles.payoutTitleRow}>
                          <Text style={styles.payoutSummaryTitle}>Bank Account Linked</Text>
                          <View style={styles.cashfreePill}>
                            <Text style={styles.cashfreePillText}>Cashfree Payouts</Text>
                          </View>
                          {cashfreeBeneficiaryId && (
                            <View style={styles.beneficiarySyncedPill}>
                              <Text style={styles.beneficiarySyncedText}>Beneficiary Synced</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.payoutSummaryValue}>
                          {storedBankDetails?.bankName ? `${storedBankDetails.bankName} • ` : ''}
                          ••••{storedAccountNumber.slice(-4)} (IFSC: {storedBankDetails?.ifscCode})
                        </Text>
                        <Text style={styles.payoutSummaryMeta}>
                          Holder: {storedBankDetails?.accountHolderName || doctorFullName}
                        </Text>
                        <Text style={styles.payoutSummaryMeta}>
                          Direct payouts disbursed 7 days after consultations (12% platform fee retained).
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.payoutEditIconBtn}
                      onPress={handleOpenPayoutEdit}
                      accessibilityLabel="Edit Payout Method"
                    >
                      <Pencil size={16} color={Colors.oliveDeep} />
                    </TouchableOpacity>
                  </View>
                ) : showUpiActive ? (
                  <View style={styles.payoutSummaryCard}>
                    <View style={styles.payoutSummaryLeft}>
                      <CreditCard size={24} color={Colors.oliveAction} />
                      <View style={{ flex: 1 }}>
                        <View style={styles.payoutTitleRow}>
                          <Text style={styles.payoutSummaryTitle}>UPI ID Configured</Text>
                          <View style={styles.cashfreePill}>
                            <Text style={styles.cashfreePillText}>Cashfree Payouts</Text>
                          </View>
                          {cashfreeBeneficiaryId && (
                            <View style={styles.beneficiarySyncedPill}>
                              <Text style={styles.beneficiarySyncedText}>Beneficiary Synced</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.payoutSummaryValue}>{storedUpiId}</Text>
                        <Text style={styles.payoutSummaryMeta}>
                          Direct payouts disbursed 7 days after consultations (12% platform fee retained).
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.payoutEditIconBtn}
                      onPress={handleOpenPayoutEdit}
                      accessibilityLabel="Edit UPI ID"
                    >
                      <Pencil size={16} color={Colors.oliveDeep} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.warningNoticeCol}>
                    <View style={styles.payoutSummaryLeft}>
                      <AlertTriangle size={22} color="#d97706" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.payoutWarningTitle}>No Payout Method Linked</Text>
                        <Text style={styles.warningText}>
                          Configure a UPI ID or Bank Account to receive consultation earnings automatically.
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.configurePayoutBtn}
                      onPress={handleOpenPayoutEdit}
                    >
                      <Text style={styles.configurePayoutBtnText}>Configure Payout Method</Text>
                    </TouchableOpacity>
                  </View>
                )
              ) : (
                <View style={styles.bankFieldsWrap}>
                  <View style={styles.payoutModeToggle}>
                    <TouchableOpacity
                      style={[
                        styles.payoutModeOption,
                        payoutMode === 'upi' && styles.payoutModeOptionActive,
                      ]}
                      onPress={() => setPayoutMode('upi')}
                      activeOpacity={0.8}
                    >
                      <CreditCard
                        size={16}
                        color={payoutMode === 'upi' ? Colors.cream : Colors.oliveDeep}
                      />
                      <Text
                        style={[
                          styles.payoutModeText,
                          payoutMode === 'upi' && styles.payoutModeTextActive,
                        ]}
                      >
                        UPI ID (VPA)
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.payoutModeOption,
                        payoutMode === 'bank' && styles.payoutModeOptionActive,
                      ]}
                      onPress={() => setPayoutMode('bank')}
                      activeOpacity={0.8}
                    >
                      <Landmark
                        size={16}
                        color={payoutMode === 'bank' ? Colors.cream : Colors.oliveDeep}
                      />
                      <Text
                        style={[
                          styles.payoutModeText,
                          payoutMode === 'bank' && styles.payoutModeTextActive,
                        ]}
                      >
                        Bank Transfer
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {payoutMode === 'upi' ? (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.inputLabel}>Direct UPI ID (VPA)</Text>
                      <View style={styles.inputWrap}>
                        <CreditCard size={16} color={Colors.oliveDeep} />
                        <TextInput
                          style={styles.textInput}
                          value={upiId}
                          onChangeText={setUpiId}
                          placeholder="e.g. doctorname@okhdfcbank"
                          autoCapitalize="none"
                          placeholderTextColor={Colors.inkMuted}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.bankFieldsWrap}>
                      <View style={styles.fieldGroup}>
                        <Text style={styles.inputLabel}>Account Holder Name</Text>
                        <View style={styles.inputWrap}>
                          <User size={16} color={Colors.inkMuted} />
                          <TextInput
                            style={styles.textInput}
                            value={accountHolderName}
                            onChangeText={setAccountHolderName}
                            placeholder={doctorFullName || 'Dr. Full Name'}
                            placeholderTextColor={Colors.inkMuted}
                          />
                        </View>
                      </View>

                      <View style={styles.fieldGroup}>
                        <Text style={styles.inputLabel}>Bank Account Number</Text>
                        <View style={styles.inputWrap}>
                          <Landmark size={16} color={Colors.oliveDeep} />
                          <TextInput
                            style={styles.textInput}
                            value={accountNumber}
                            onChangeText={setAccountNumber}
                            keyboardType="numeric"
                            secureTextEntry={!showAccountNumber}
                            placeholder="e.g. 50100492817291"
                            placeholderTextColor={Colors.inkMuted}
                          />
                          <TouchableOpacity
                            onPress={() => setShowAccountNumber((prev) => !prev)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            {showAccountNumber ? (
                              <EyeOff size={16} color={Colors.inkMuted} />
                            ) : (
                              <Eye size={16} color={Colors.inkMuted} />
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>

                      <View style={styles.fieldGroup}>
                        <Text style={styles.inputLabel}>Confirm Account Number</Text>
                        <View style={styles.inputWrap}>
                          <Landmark size={16} color={Colors.oliveDeep} />
                          <TextInput
                            style={styles.textInput}
                            value={confirmAccountNumber}
                            onChangeText={setConfirmAccountNumber}
                            keyboardType="numeric"
                            placeholder="Re-enter account number"
                            placeholderTextColor={Colors.inkMuted}
                          />
                        </View>
                      </View>

                      <View style={styles.formRow}>
                        <View style={styles.halfCol}>
                          <Text style={styles.inputLabel}>IFSC Code</Text>
                          <View style={styles.inputWrap}>
                            <TextInput
                              style={styles.textInput}
                              value={ifscCode}
                              onChangeText={(t) => setIfscCode(t.toUpperCase())}
                              autoCapitalize="characters"
                              maxLength={11}
                              placeholder="e.g. HDFC0000060"
                              placeholderTextColor={Colors.inkMuted}
                            />
                          </View>
                        </View>

                        <View style={styles.halfCol}>
                          <Text style={styles.inputLabel}>Bank Name (Optional)</Text>
                          <View style={styles.inputWrap}>
                            <TextInput
                              style={styles.textInput}
                              value={bankName}
                              onChangeText={setBankName}
                              placeholder="e.g. HDFC Bank"
                              placeholderTextColor={Colors.inkMuted}
                            />
                          </View>
                        </View>
                      </View>
                    </View>
                  )}

                  <View style={styles.actionButtonRow}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={handleCancelPayoutEdit}
                      disabled={savingPayout}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveBtn, { flex: 1, marginTop: 0 }, savingPayout && styles.btnDisabled]}
                      onPress={handleSavePayout}
                      disabled={savingPayout}
                    >
                      {savingPayout ? (
                        <ActivityIndicator size="small" color={Colors.cream} />
                      ) : (
                        <>
                          <Check size={16} color={Colors.cream} />
                          <Text style={styles.saveBtnText}>Save Payout Method</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ─── TAB 3: AYURVEDIC DEGREE CERTIFICATE ─────────────────────────── */}
        {activeTab === 'certificate' && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>AYUSH Degree Certificate</Text>
                <Text style={styles.sectionDesc}>
                  Your verified degree diploma (BAMS / MD Ayurveda / Council Registration)
                </Text>
              </View>
            </View>

            {/* Certificate Status Box */}
            <View style={styles.certStatusCard}>
              <View style={styles.certIconCol}>
                {certificateUrl ? (
                  <FileCheck size={36} color={Colors.success} />
                ) : (
                  <FileText size={36} color={Colors.turmericGold} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.certCardTitle}>
                  {certificateUrl ? 'Degree Certificate Attached' : 'Certificate Pending'}
                </Text>
                <Text style={styles.certCardDesc}>
                  {certificateUrl
                    ? 'Your AYUSH qualification certificate is securely archived in the JeevanHub cloud.'
                    : 'Please upload a PDF or image of your Ayurvedic Medical Degree certificate.'}
                </Text>

                {certificateUrl && (
                  <TouchableOpacity style={styles.viewDocBtn} onPress={handleViewCertificate}>
                    <Eye size={14} color={Colors.oliveDeep} />
                    <Text style={styles.viewDocBtnText}>
                      {isPdfCertificateUrl(certificateUrl) ? 'Open PDF Certificate' : 'Preview Fullscreen'}
                    </Text>
                    <ExternalLink size={12} color={Colors.oliveDeep} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Inline Thumbnail Preview for Image Certificates */}
            {certificateUrl && !isPdfCertificateUrl(certificateUrl) && !certImageError && (
              <TouchableOpacity
                style={styles.certPreviewWrap}
                activeOpacity={0.9}
                onPress={() =>
                  setLightboxMedia({
                    url: certificateUrl,
                    title: 'AYUSH Degree Certificate',
                  })
                }
              >
                <Image
                  source={{ uri: certificateUrl }}
                  style={styles.certPreviewImage}
                  resizeMode="cover"
                  onError={() => setCertImageError(true)}
                />
                <View style={styles.certPreviewOverlay}>
                  <Eye size={13} color={Colors.cream} />
                  <Text style={styles.certPreviewOverlayText}>Tap to enlarge certificate</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Upload or Replace Button */}
            <TouchableOpacity
              style={[styles.uploadCertBtn, uploadingCert && styles.btnDisabled]}
              onPress={handlePickAndUploadCertificate}
              disabled={uploadingCert}
            >
              {uploadingCert ? (
                <ActivityIndicator size="small" color={Colors.cream} />
              ) : (
                <>
                  <Upload size={16} color={Colors.cream} />
                  <Text style={styles.uploadCertBtnText}>
                    {certificateUrl ? 'Replace Degree Certificate' : 'Upload Degree Certificate (PDF/Image)'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            <Text style={styles.certNoteText}>
              Accepted formats: PDF, JPG, PNG (Max size: 10MB). Verified by JeevanHub Medical Board.
            </Text>
          </View>
        )}

        {/* ─── TAB 4: SECURITY & PASSWORD ─────────────────────────────────── */}
        {activeTab === 'security' && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>{t('doctorProfile.changePassword')}</Text>
              <Text style={styles.sectionDesc}>Update your practitioner login password</Text>
            </View>

            {forcePasswordReset && (
              <View style={styles.warningNotice}>
                <ShieldAlert size={16} color="#d97706" />
                <Text style={styles.warningText}>
                  Your account was created with a temporary password. Set a personal password now to clear this requirement.
                </Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Current Password</Text>
              <View style={styles.inputWrap}>
                <KeyRound size={16} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry={!showCurrentPassword}
                  placeholder="Enter current password"
                  placeholderTextColor={Colors.inkMuted}
                />
                <TouchableOpacity
                  onPress={() => setShowCurrentPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {showCurrentPassword ? (
                    <EyeOff size={16} color={Colors.inkMuted} />
                  ) : (
                    <Eye size={16} color={Colors.inkMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>New Password</Text>
              <View style={styles.inputWrap}>
                <Lock size={16} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showNewPassword}
                  placeholder="At least 8 characters"
                  placeholderTextColor={Colors.inkMuted}
                />
                <TouchableOpacity
                  onPress={() => setShowNewPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {showNewPassword ? (
                    <EyeOff size={16} color={Colors.inkMuted} />
                  ) : (
                    <Eye size={16} color={Colors.inkMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Confirm New Password</Text>
              <View style={styles.inputWrap}>
                <Lock size={16} color={Colors.inkMuted} />
                <TextInput
                  style={styles.textInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  placeholder="Re-enter new password"
                  placeholderTextColor={Colors.inkMuted}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {showConfirmPassword ? (
                    <EyeOff size={16} color={Colors.inkMuted} />
                  ) : (
                    <Eye size={16} color={Colors.inkMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, changingPassword && styles.btnDisabled]}
              onPress={handleChangePassword}
              disabled={changingPassword}
            >
              {changingPassword ? (
                <ActivityIndicator size="small" color={Colors.cream} />
              ) : (
                <>
                  <Lock size={16} color={Colors.cream} />
                  <Text style={styles.saveBtnText}>{t('auth.updatePasswordBtn')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Bottom Sign Out */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
          <LogOut size={16} color={Colors.error} />
          <Text style={styles.logoutText}>{t('common.signOut')}</Text>
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Media Enlargement Lightbox Modal */}
      <Modal
        visible={Boolean(lightboxMedia)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxMedia(null)}
      >
        <Pressable style={styles.lightboxBackdrop} onPress={() => setLightboxMedia(null)}>
          <View style={styles.lightboxHeader}>
            <Text style={styles.lightboxTitle} numberOfLines={1}>
              {lightboxMedia?.title || ''}
            </Text>
            <TouchableOpacity
              style={styles.lightboxCloseBtn}
              onPress={() => setLightboxMedia(null)}
            >
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {lightboxMedia?.url && (
            <Image
              source={{ uri: lightboxMedia.url }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          )}
        </Pressable>
      </Modal>

      {/* Doctor Practice QR Modal */}
      <Modal
        visible={showQrModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQrModal(false)}
      >
        <Pressable style={styles.lightboxBackdrop} onPress={() => setShowQrModal(false)}>
          <Pressable style={styles.qrModalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.qrModalHeader}>
              <Text style={styles.qrModalTitle}>Practice QR Code</Text>
              <TouchableOpacity onPress={() => setShowQrModal(false)}>
                <X size={20} color={Colors.inkStrong} />
              </TouchableOpacity>
            </View>
            <Text style={styles.qrModalSub}>{doctorFullName}</Text>
            {qrCodeUrl ? (
              <Image source={{ uri: qrCodeUrl }} style={styles.qrModalImage} resizeMode="contain" />
            ) : null}
            <Text style={styles.qrModalNote}>
              Consultation Fee: ₹{price || '0'} • Scan to view practitioner reference
            </Text>
          </Pressable>
        </Pressable>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.inkMuted,
    marginTop: 2,
  },
  logoutIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#ffebee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  avatarOuter: {
    position: 'relative',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.creamTint,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.turmericGold,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  cameraBadgeBtn: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.oliveAction,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doctorInfo: {
    flex: 1,
  },
  doctorName: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  specialization: {
    fontSize: 12,
    color: Colors.inkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
    alignItems: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.success,
  },
  pendingCredentialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fffbeb',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  pendingCredentialText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#b45309',
  },
  statusBadge: {
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeApproved: {
    backgroundColor: '#e8f5e9',
  },
  statusBadgePending: {
    backgroundColor: '#fffbeb',
  },
  statusBadgeRejected: {
    backgroundColor: '#ffebee',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  statusTextApproved: {
    color: Colors.success,
  },
  statusTextPending: {
    color: '#b45309',
  },
  statusTextRejected: {
    color: Colors.error,
  },
  heroQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.creamTint,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heroQrBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  rejectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffebee',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ef9a9a',
  },
  rejectedBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.error,
  },
  rejectedBannerDesc: {
    fontSize: 11,
    color: '#b71c1c',
    marginTop: 2,
    lineHeight: 15,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 4,
  },
  tabItemActive: {
    backgroundColor: Colors.oliveAction,
    elevation: 3,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  tabDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#e2e8f0',
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  tabLabelActive: {
    color: Colors.cream,
  },
  payoutModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    gap: 6,
    marginTop: 4,
  },
  payoutModeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
    backgroundColor: 'transparent',
  },
  payoutModeOptionActive: {
    backgroundColor: Colors.oliveAction,
    elevation: 2,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  payoutModeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  payoutModeTextActive: {
    color: Colors.cream,
  },
  bankFieldsWrap: {
    gap: 12,
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
  },
  sectionHeaderRow: {
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.inkMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  formRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cream,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  disabledInput: {
    backgroundColor: '#f1f1f1',
    borderColor: '#e0e0e0',
  },
  textInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.inkStrong,
  },
  textAreaWrap: {
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.cream,
  },
  genderChipActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  genderChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  genderChipTextActive: {
    color: Colors.cream,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.oliveAction,
    borderRadius: 14,
    paddingVertical: 13,
    gap: 8,
    marginTop: 6,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.cream,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  warningNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fffbeb',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fde68a',
    marginTop: 4,
  },
  warningText: {
    flex: 1,
    fontSize: 11,
    color: '#b45309',
    lineHeight: 15,
  },
  successNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginTop: 4,
  },
  successText: {
    flex: 1,
    fontSize: 11,
    color: '#15803d',
    lineHeight: 15,
  },
  certStatusCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: Colors.cream,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  certIconCol: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  certCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  certCardDesc: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 2,
    lineHeight: 15,
  },
  viewDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.creamTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  viewDocBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  uploadCertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.oliveAction,
    borderRadius: 14,
    paddingVertical: 13,
    gap: 8,
    marginTop: 4,
  },
  uploadCertBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.cream,
  },
  certNoteText: {
    fontSize: 11,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 15,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffebee',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#ffcdd2',
    marginTop: 4,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.error,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingStateText: {
    fontSize: 13,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  forceResetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  forceResetTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b45309',
  },
  forceResetDesc: {
    fontSize: 11,
    color: '#92400e',
    marginTop: 2,
    lineHeight: 15,
  },
  sectionHeaderWithAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.creamTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  editChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  cancelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  cancelChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  countryChipRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  countryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.cream,
  },
  countryChipActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  countryChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  countryChipTextActive: {
    color: Colors.cream,
  },
  chipDisabled: {
    opacity: 0.7,
  },
  countryPrefixText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  dobLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  computedAgeBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.oliveDeep,
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  actionButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  tabContentGap: {
    gap: 14,
  },
  payoutSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Colors.cream,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  payoutSummaryLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  payoutTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  payoutSummaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  cashfreePill: {
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cashfreePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  payoutSummaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkStrong,
    marginTop: 3,
  },
  payoutSummaryMeta: {
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 2,
  },
  payoutEditIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningNoticeCol: {
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fde68a',
    gap: 12,
  },
  payoutWarningTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#b45309',
    marginBottom: 2,
  },
  configurePayoutBtn: {
    backgroundColor: Colors.oliveAction,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  configurePayoutBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.cream,
  },
  beneficiarySyncedPill: {
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  beneficiarySyncedText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.success,
  },
  certPreviewWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    height: 150,
    backgroundColor: Colors.cream,
  },
  certPreviewImage: {
    width: '100%',
    height: '100%',
  },
  certPreviewOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingVertical: 6,
  },
  certPreviewOverlayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lightboxHeader: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  lightboxTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
    marginRight: 12,
  },
  lightboxCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    width: '100%',
    height: '72%',
  },
  qrModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  qrModalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  qrModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  qrModalSub: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  qrModalImage: {
    width: 210,
    height: 210,
    borderRadius: 12,
  },
  qrModalNote: {
    fontSize: 11,
    color: Colors.inkMuted,
    textAlign: 'center',
  },
});
