// src/app/(patient)/(tabs)/_layout.tsx
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  FolderHeart,
  Home,
  Sparkles,
  Stethoscope,
} from 'lucide-react-native';
import { Colors } from '../../../constants/theme';

export default function PatientTabsLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.oliveAction,
        tabBarInactiveTintColor: Colors.inkMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,
      }}
    >
      {/* 1. Home / Dashboard */}
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ color, size }) => <Home size={size || 22} color={color} />,
        }}
      />

      {/* 2. Doctor Directory & Discovery */}
      <Tabs.Screen
        name="doctors"
        options={{
          title: t('tabs.consult'),
          tabBarIcon: ({ color, size }) => <Stethoscope size={size || 22} color={color} />,
        }}
      />

      {/* 3. Appointments */}
      <Tabs.Screen
        name="appointments"
        options={{
          title: t('tabs.bookings'),
          tabBarIcon: ({ color, size }) => <Calendar size={size || 22} color={color} />,
        }}
      />

      {/* 4. Prescription & Wellness Hub */}
      <Tabs.Screen
        name="wellness"
        options={{
          title: t('tabs.wellness'),
          tabBarIcon: ({ color, size }) => <Sparkles size={size || 22} color={color} />,
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/(patient)/prescription-wellness' as any);
          },
        }}
      />

      {/* 5. Medical Vault & OCR Prescriptions */}
      <Tabs.Screen
        name="records"
        options={{
          title: t('tabs.records'),
          tabBarIcon: ({ color, size }) => <FolderHeart size={size || 22} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    height: Platform.OS === 'ios' ? 88 : 64,
    paddingBottom: Platform.OS === 'ios' ? 26 : 8,
    paddingTop: 8,
    elevation: 8,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  tabBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  tabBarItem: {
    paddingVertical: 2,
  },
});

