// src/app/_layout.tsx
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import '../i18n';
import { loadSavedLanguage } from '../i18n';
import { Colors } from '../constants/theme';
import { useAuthStore } from '../store/authStore';

export default function RootLayout() {
  const { t } = useTranslation();
  const { token, user, role, isBootstrapping, bootstrapNetworkError, bootstrap } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    loadSavedLanguage();
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (isBootstrapping) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!token && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (token && inAuthGroup && !bootstrapNetworkError) {
      if (role === 'doctor') {
        router.replace('/(doctor)');
      } else {
        router.replace('/(patient)/(tabs)');
      }
    }
  }, [token, role, isBootstrapping, bootstrapNetworkError, segments, router]);

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar style="dark" />
      {token && !user && bootstrapNetworkError ? (
        <View style={styles.offlineBar}>
          <Text style={styles.offlineText} numberOfLines={1}>
            {t('common.offlineBanner', { msg: bootstrapNetworkError })}
          </Text>
          <TouchableOpacity onPress={bootstrap} style={styles.retryBtn}>
            <Text style={styles.retryText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.cream },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(patient)" options={{ headerShown: false }} />
        <Stack.Screen name="(doctor)" options={{ headerShown: false }} />
        <Stack.Screen name="consultation/[bookingId]" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  offlineBar: {
    paddingTop: Platform.OS === 'android' ? 32 : 48,
    paddingBottom: 8,
    paddingHorizontal: 14,
    backgroundColor: Colors.warningBg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.warning,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  offlineText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkStrong,
  },
  retryBtn: {
    backgroundColor: Colors.oliveAction,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  retryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
});
