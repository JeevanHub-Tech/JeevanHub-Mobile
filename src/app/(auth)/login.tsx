import { SafeAreaView } from 'react-native-safe-area-context';
// src/app/(auth)/login.tsx
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Leaf, Lock, Mail, Server } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LanguageToggle } from '../../components/ui/LanguageToggle';
import { RoleToggle } from '../../components/ui/RoleToggle';
import {
  DEFAULT_BACKEND_URL,
  PRODUCTION_BACKEND_URL,
  getBackendUrl,
  getLocalDevBackendUrl,
  loadRuntimeBackendUrl,
  setRuntimeBackendUrl,
} from '../../config';
import { Colors } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { UserRole } from '../../types/auth';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { login, isLoading, error, clearError } = useAuthStore();

  const [role, setRole] = useState<'patient' | 'doctor'>('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState(getBackendUrl());
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState(getBackendUrl());
  const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;
  const localDevUrl = isDevRuntime ? getLocalDevBackendUrl() : null;

  useEffect(() => {
    loadRuntimeBackendUrl().then((resolved) => {
      setServerUrl(resolved);
      setServerInput(resolved);
    });
  }, []);

  const handleSaveServerUrl = async () => {
    try {
      const next = await setRuntimeBackendUrl(serverInput);
      setServerUrl(next);
      setServerInput(next);
      setServerModalOpen(false);
      Alert.alert('Server Updated', `App will connect to:\n${next}`);
    } catch (err: any) {
      Alert.alert('Invalid URL', err?.message || 'Enter a valid http:// or https:// URL.');
    }
  };

  const handleResetServerUrl = async () => {
    const next = await setRuntimeBackendUrl(null);
    setServerUrl(next);
    setServerInput(next);
    setServerModalOpen(false);
  };

  const handleRoleChange = (newRole: 'patient' | 'doctor') => {
    setRole(newRole);
    clearError();
    setLocalError(null);
  };


  const handleLogin = async () => {
    clearError();
    setLocalError(null);

    if (!email.trim() || !password) {
      setLocalError('Please enter both email and password.');
      return;
    }

    try {
      console.log(`[AUTH] Attempting login: ${email.trim()} (${role}) -> ${getBackendUrl()}`);
      await login(email.trim(), password, role);
      console.log(`[AUTH] Login succeeded, navigating to: ${role}`);
      const loggedInUser = useAuthStore.getState().user;
      if (role === 'doctor') {
        if (loggedInUser?.forcePasswordReset) {
          router.replace('/(doctor)/profile?tab=security');
        } else {
          router.replace('/(doctor)');
        }
      } else {
        router.replace('/(patient)/(tabs)');
      }
    } catch (err: any) {
      console.warn('[AUTH] Login failed:', getBackendUrl(), err?.message || err);
    }
  };

  const navigateToRegister = () => {
    clearError();
    if (role === 'patient') {
      router.push('/(auth)/register-patient');
    } else {
      router.push('/(auth)/register-doctor');
    }
  };

  const displayError = localError || error;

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
          {/* Top Language Switcher Row */}
          <View style={styles.langRow}>
            <LanguageToggle />
          </View>

          {/* Header Branding */}
          <View style={styles.header}>
            <View style={styles.logoBadge}>
              <Leaf size={28} color={Colors.cream} />
            </View>
            <Text style={styles.brandTitle}>{t('auth.brandTitle')}</Text>
            <Text style={styles.tagline}>
              {t('auth.brandTagline')}
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <Text style={styles.welcomeText}>{t('auth.welcomeBack')}</Text>
            <Text style={styles.instructionText}>
              {t('auth.selectRoleDesc')}
            </Text>
            {/* Role Switcher */}
            <RoleToggle selectedRole={role} onSelectRole={handleRoleChange} />

            {/* Error Banner */}
            {displayError && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{displayError}</Text>
              </View>
            )}

            {/* Inputs */}
            <Input
              label={t('auth.emailLabel')}
              placeholder={`e.g. ${role}@example.com`}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (displayError) {
                  clearError();
                  setLocalError(null);
                }
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              leftIcon={<Mail size={18} color={Colors.inkMuted} />}
            />

            <Input
              label={t('auth.passwordLabel')}
              placeholder="••••••••"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (displayError) {
                  clearError();
                  setLocalError(null);
                }
              }}
              secureTextEntry
              leftIcon={<Lock size={18} color={Colors.inkMuted} />}
            />

            {/* Forgot Password Link */}
            <TouchableOpacity
              onPress={() => router.push('/(auth)/forgot-password')}
              style={styles.forgotPasswordContainer}
            >
              <Text style={styles.forgotPasswordText}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>

            {/* Sign In Button */}
            <Button
              title={role === 'patient' ? t('auth.signInPatient') : t('auth.signInDoctor')}
              onPress={handleLogin}
              loading={isLoading}
              size="lg"
              style={styles.submitButton}
            />

            {/* Register Link */}
            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>{t('auth.noAccount')}</Text>
              <TouchableOpacity onPress={navigateToRegister}>
                <Text style={styles.registerLink}>
                  {role === 'patient' ? t('auth.signUpPatient') : t('auth.signUpDoctor')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Server Connection Indicator (Tap to configure QA/Staging server) */}
          <TouchableOpacity
            onPress={() => {
              setServerInput(serverUrl);
              setServerModalOpen(true);
            }}
            style={styles.serverIndicatorBtn}
            activeOpacity={0.75}
          >
            <Server size={12} color={Colors.inkMuted} />
            <Text style={styles.serverIndicatorText}>
              {t('auth.serverLabel', { url: serverUrl })}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={serverModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Backend Server URL</Text>
            <Text style={styles.modalDesc}>
              Set your hosted HTTPS URL or local LAN IP (e.g. http://192.168.1.10:5000) for testing.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder={DEFAULT_BACKEND_URL}
              placeholderTextColor={Colors.inkLight}
            />
            {isDevRuntime ? (
              <View style={styles.modalPresetsRow}>
                <TouchableOpacity
                  style={styles.modalPresetChip}
                  onPress={() => setServerInput(PRODUCTION_BACKEND_URL)}
                >
                  <Text style={styles.modalPresetText}>Live Render</Text>
                </TouchableOpacity>
                {localDevUrl ? (
                  <TouchableOpacity
                    style={styles.modalPresetChip}
                    onPress={() => setServerInput(localDevUrl)}
                  >
                    <Text style={styles.modalPresetText}>Local (:5000)</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalResetBtn}
                onPress={handleResetServerUrl}
              >
                <Text style={styles.modalResetText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setServerModalOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 30 : 10,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  langRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: Colors.oliveAction,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: Colors.oliveDeep,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.oliveDeep,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 13,
    color: Colors.inkMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginBottom: 4,
  },
  instructionText: {
    fontSize: 13,
    color: Colors.inkMuted,
    marginBottom: 20,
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
    textAlign: 'center',
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: Colors.oliveAction,
    fontWeight: '600',
  },
  submitButton: {
    marginBottom: 20,
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerText: {
    fontSize: 14,
    color: Colors.inkMuted,
  },
  registerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.oliveAction,
  },
  serverIndicatorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 6,
  },
  serverIndicatorText: {
    fontSize: 11,
    color: Colors.inkMuted,
    textAlign: 'center',
    opacity: 0.85,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 12,
    color: Colors.inkMuted,
    lineHeight: 17,
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.inkStrong,
    marginBottom: 10,
  },
  modalPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  modalPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalPresetText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  modalResetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: Colors.sagePale,
  },
  modalResetText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  modalCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  modalSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: Colors.oliveAction,
  },
  modalSaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
});
