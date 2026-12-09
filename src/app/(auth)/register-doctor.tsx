import { SafeAreaView } from 'react-native-safe-area-context';
// src/app/(auth)/register-doctor.tsx
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import {
  Award,
  Calendar,
  CheckCircle,
  CreditCard,
  FileText,
  Lock,
  Mail,
  MapPin,
  Phone,
  Stethoscope,
  Upload,
  User,
} from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { Button } from '../../components/ui/Button';
import { DatePickerField } from '../../components/ui/DatePickerField';
import { Input } from '../../components/ui/Input';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';

const COUNTRY_CODES = ['+91', '+1', '+44', '+971'] as const;
const GENDERS = ['Male', 'Female', 'Others'] as const;
const MAX_CERT_BYTES = 5 * 1024 * 1024;
const DOB_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{1,256}@[a-zA-Z0-9.\-_]{1,64}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export default function RegisterDoctorScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { setAuth } = useAuthStore();

  // Personal
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState<string>('+91');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<string>('');
  const [zipCode, setZipCode] = useState('');

  // Professional Credentials
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experience, setExperience] = useState('');
  const [education, setEducation] = useState('');
  const [designation, setDesignation] = useState('');
  const [price, setPrice] = useState('');
  const [upiId, setUpiId] = useState('');

  // Certificate Document
  const [certificateAsset, setCertificateAsset] = useState<{
    uri: string;
    name: string;
    mimeType?: string;
    size?: number;
  } | null>(null);

  // Security
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pickCertificate = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const file = result.assets[0];
        if (file.size && file.size > MAX_CERT_BYTES) {
          Alert.alert('File Too Large', 'Registration certificate must be 5 MB or smaller.');
          return;
        }
        setCertificateAsset({
          uri: file.uri,
          name: file.name,
          mimeType: file.mimeType || 'image/jpeg',
          size: file.size,
        });
      }
    } catch (e: any) {
      Alert.alert('File Picker Error', e.message || 'Could not pick document.');
    }
  };

  const handleRegister = async () => {
    setErrorMessage(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('Please provide your full first and last name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }
    const cleanPhone = phone.trim();
    const cleanZip = zipCode.trim();
    if (countryCode === '+91') {
      if (!/^\d{10}$/.test(cleanPhone)) {
        setErrorMessage('Phone number must be exactly 10 digits for India (+91).');
        return;
      }
      if (!/^\d{6}$/.test(cleanZip)) {
        setErrorMessage('PIN code must be exactly 6 digits for India (+91).');
        return;
      }
    } else {
      if (!cleanPhone || !/^\d{7,15}$/.test(cleanPhone)) {
        setErrorMessage('Please provide a valid phone number.');
        return;
      }
      if (!cleanZip) {
        setErrorMessage('Please provide your postal / ZIP code.');
        return;
      }
    }
    const cleanDob = dob.trim();
    if (!DOB_REGEX.test(cleanDob)) {
      setErrorMessage('Please enter your Date of Birth in YYYY-MM-DD format.');
      return;
    }
    const [y, m, d] = cleanDob.split('-').map(Number);
    const dobDate = new Date(Date.UTC(y, m - 1, d));
    if (
      isNaN(dobDate.getTime()) ||
      dobDate.getUTCFullYear() !== y ||
      dobDate.getUTCMonth() !== m - 1 ||
      dobDate.getUTCDate() !== d ||
      dobDate >= new Date()
    ) {
      setErrorMessage('Please enter a valid past Date of Birth.');
      return;
    }
    if (!gender) {
      setErrorMessage('Please select your gender.');
      return;
    }
    if (!registrationNumber.trim()) {
      setErrorMessage('Ayurvedic Medical Registration Number is required.');
      return;
    }
    if (!education.trim() || !designation.trim() || !specialization.trim()) {
      setErrorMessage('Degree, Designation, and Specialization(s) are required.');
      return;
    }
    if (experience.trim() === '' || Number(experience) < 0 || !Number.isFinite(Number(experience))) {
      setErrorMessage('Please enter valid years of clinical experience.');
      return;
    }
    if (price.trim() === '' || Number(price) < 0 || !Number.isFinite(Number(price))) {
      setErrorMessage('Please enter a valid consultation fee (0 or higher).');
      return;
    }
    if (upiId.trim() && !UPI_REGEX.test(upiId.trim())) {
      setErrorMessage('Enter a valid UPI ID (e.g. doctor@okicici) or leave it blank.');
      return;
    }
    if (!certificateAsset) {
      setErrorMessage('Ayurvedic degree certificate / registration proof is required.');
      return;
    }
    if (certificateAsset.size && certificateAsset.size > MAX_CERT_BYTES) {
      setErrorMessage('Registration certificate file must be 5 MB or smaller.');
      return;
    }
    if (!PASSWORD_REGEX.test(password)) {
      setErrorMessage('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.registerDoctor({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        registrationNumber: registrationNumber.trim(),
        email: email.trim().toLowerCase(),
        countryCode,
        phone: cleanPhone,
        dob: cleanDob,
        gender,
        zipCode: cleanZip,
        experience: parseFloat(experience),
        specialization: specialization.trim(),
        education: education.trim(),
        designation: designation.trim(),
        price: parseFloat(price),
        upiId: upiId.trim() || undefined,
        password,
        confirmPassword,
        certificateUri: certificateAsset.uri,
        certificateFileName: certificateAsset.name,
        certificateMimeType: certificateAsset.mimeType,
      });

      await setAuth(data.token, data.user);
      Alert.alert(
        'Doctor Account Created',
        `Welcome Dr. ${data.user.firstName}! Your profile has been submitted and is pending administrative verification.`,
        [{ text: 'Continue to Dashboard', onPress: () => router.replace('/(doctor)') }]
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Doctor registration failed. Please review the details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.heading}>{t('auth.createDoctorTitle')}</Text>
            <Text style={styles.subheading}>
              Join the JeevanHub clinical network. Provide your medical credentials and practice information.
            </Text>

            {errorMessage && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            )}

            {/* Section 1: Personal Details */}
            <Text style={styles.sectionTitle}>1. {t('patientProfile.personalInfo')}</Text>

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Input
                  label={`${t('patientProfile.firstName')} *`}
                  placeholder="e.g. Aarav"
                  value={firstName}
                  onChangeText={setFirstName}
                  leftIcon={<User size={16} color={Colors.inkMuted} />}
                />
              </View>
              <View style={styles.halfCol}>
                <Input
                  label={`${t('patientProfile.lastName')} *`}
                  placeholder="e.g. Verma"
                  value={lastName}
                  onChangeText={setLastName}
                />
              </View>
            </View>

            <Input
              label={`${t('auth.emailLabel')} *`}
              placeholder="e.g. dr.verma@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Mail size={16} color={Colors.inkMuted} />}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Country Code *</Text>
              <View style={styles.chipRow}>
                {COUNTRY_CODES.map((code) => (
                  <TouchableOpacity
                    key={code}
                    onPress={() => setCountryCode(code)}
                    style={[
                      styles.chip,
                      countryCode === code && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        countryCode === code && styles.chipTextActive,
                      ]}
                    >
                      {code}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Input
              label={countryCode === '+91' ? 'Contact Phone (10 digits) *' : 'Contact Phone *'}
              placeholder="e.g. 9876543210"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={countryCode === '+91' ? 10 : 15}
              leftIcon={<Phone size={16} color={Colors.inkMuted} />}
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <DatePickerField
                  label="Date of Birth *"
                  placeholder="Select DOB"
                  value={dob}
                  onChange={setDob}
                  maximumDate={new Date()}
                  defaultFallbackDate={new Date(1990, 0, 1, 12, 0, 0)}
                />
              </View>
              <View style={styles.halfCol}>
                <Input
                  label={countryCode === '+91' ? 'PIN Code (6 digits) *' : 'ZIP / Postal Code *'}
                  placeholder="e.g. 110001"
                  value={zipCode}
                  onChangeText={setZipCode}
                  keyboardType="number-pad"
                  maxLength={countryCode === '+91' ? 6 : 10}
                  leftIcon={<MapPin size={16} color={Colors.inkMuted} />}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Gender *</Text>
              <View style={styles.chipRow}>
                {GENDERS.map((g) => (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setGender(g)}
                    style={[
                      styles.chip,
                      { flex: 1 },
                      gender === g && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        gender === g && styles.chipTextActive,
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Section 2: Clinical Credentials */}
            <Text style={styles.sectionTitle}>2. Medical & Clinical Credentials</Text>

            <Input
              label="Medical Registration Number *"
              placeholder="e.g. AYUSH-DL-2018-9842"
              value={registrationNumber}
              onChangeText={setRegistrationNumber}
              leftIcon={<Award size={16} color={Colors.inkMuted} />}
            />

            <Input
              label="Degree / Education *"
              placeholder="e.g. BAMS, MD (Ayurveda)"
              value={education}
              onChangeText={setEducation}
              leftIcon={<FileText size={16} color={Colors.inkMuted} />}
            />

            <Input
              label="Designation / Title *"
              placeholder="e.g. Senior Ayurvedic Consultant"
              value={designation}
              onChangeText={setDesignation}
              leftIcon={<Stethoscope size={16} color={Colors.inkMuted} />}
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Input
                  label="Experience (Years) *"
                  placeholder="e.g. 5"
                  value={experience}
                  onChangeText={setExperience}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.halfCol}>
                <Input
                  label="Consultation Fee (₹) *"
                  placeholder="e.g. 500"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <Input
              label="Specialization(s) (comma separated) *"
              placeholder="e.g. Panchakarma, Rasayana, Nadi Pariksha"
              value={specialization}
              onChangeText={setSpecialization}
            />

            <Input
              label="UPI ID for Payouts (Optional)"
              placeholder="e.g. doctor@okicici"
              value={upiId}
              onChangeText={setUpiId}
              leftIcon={<CreditCard size={16} color={Colors.inkMuted} />}
            />

            {/* Certificate Upload Picker */}
            <Text style={styles.sectionTitle}>3. Ayurvedic Degree Certificate *</Text>
            <TouchableOpacity
              onPress={pickCertificate}
              activeOpacity={0.8}
              style={[
                styles.uploadBox,
                certificateAsset && styles.uploadBoxSuccess,
              ]}
            >
              {certificateAsset ? (
                <View style={styles.uploadSelected}>
                  <CheckCircle size={24} color={Colors.success} />
                  <View style={styles.uploadSelectedInfo}>
                    <Text style={styles.uploadSelectedName} numberOfLines={1}>
                      {certificateAsset.name}
                    </Text>
                    <Text style={styles.uploadSelectedHint}>
                      File selected (Tap to change)
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.uploadPrompt}>
                  <Upload size={24} color={Colors.olive} />
                  <Text style={styles.uploadPromptText}>
                    Tap to upload certificate (PDF or Image, max 5MB)
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Section 4: Security */}
            <Text style={styles.sectionTitle}>4. Account Security</Text>

            <Input
              label={`${t('auth.passwordLabel')} *`}
              placeholder="Create strong password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              leftIcon={<Lock size={16} color={Colors.inkMuted} />}
            />

            <Input
              label={`${t('auth.confirmPassword')} *`}
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              leftIcon={<Lock size={16} color={Colors.inkMuted} />}
            />

            {/* Submit Button */}
            <Button
              title={t('auth.createDoctorBtn')}
              onPress={handleRegister}
              loading={loading}
              size="lg"
              style={styles.submitBtn}
            />

            {/* Link back */}
            <View style={styles.footerRow}>
              <Text style={styles.footerText}>{t('auth.alreadyHaveAccount')}</Text>
              <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
                <Text style={styles.footerLink}>{t('auth.signInLink')}</Text>
              </TouchableOpacity>
            </View>
          </View>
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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.oliveDeep,
    marginBottom: 6,
  },
  subheading: {
    fontSize: 13,
    color: Colors.inkMuted,
    lineHeight: 18,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.oliveDeep,
    marginTop: 10,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.oliveLight,
    backgroundColor: Colors.sagePale,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  uploadBoxSuccess: {
    borderColor: Colors.success,
    backgroundColor: Colors.successBg,
    borderStyle: 'solid',
  },
  uploadPrompt: {
    alignItems: 'center',
    gap: 8,
  },
  uploadPromptText: {
    fontSize: 13,
    color: Colors.oliveDeep,
    fontWeight: '600',
    textAlign: 'center',
  },
  uploadSelected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  uploadSelectedInfo: {
    flex: 1,
  },
  uploadSelectedName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  uploadSelectedHint: {
    fontSize: 12,
    color: Colors.success,
    marginTop: 2,
  },
  errorBanner: {
    backgroundColor: Colors.errorBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  errorBannerText: {
    fontSize: 13,
    color: Colors.error,
    fontWeight: '500',
  },
  submitBtn: {
    marginTop: 14,
    marginBottom: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: Colors.inkMuted,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.oliveAction,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkStrong,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.cream,
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: Colors.oliveAction,
    borderColor: Colors.oliveAction,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  chipTextActive: {
    color: Colors.cream,
  },
});
