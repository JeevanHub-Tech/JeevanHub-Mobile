// src/components/ui/LanguageToggle.tsx
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../../constants/theme';
import { setAppLanguage, type AppLanguage } from '../../i18n';

interface LanguageToggleProps {
  compact?: boolean;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ compact = false }) => {
  const { i18n } = useTranslation();
  const current: AppLanguage = i18n.language?.startsWith('hi') ? 'hi' : 'en';

  const select = (next: AppLanguage) => {
    if (next !== current) {
      setAppLanguage(next);
    }
  };

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]} accessibilityLabel="Language switcher">
      <TouchableOpacity
        onPress={() => select('en')}
        style={[styles.btn, compact && styles.btnCompact, current === 'en' && styles.btnActive]}
        activeOpacity={0.8}
      >
        <Text style={[styles.text, compact && styles.textCompact, current === 'en' && styles.textActive]}>
          EN
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => select('hi')}
        style={[styles.btn, compact && styles.btnCompact, current === 'hi' && styles.btnActive]}
        activeOpacity={0.8}
      >
        <Text style={[styles.text, compact && styles.textCompact, current === 'hi' && styles.textActive]}>
          हि
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: Colors.sagePale,
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  wrapCompact: {
    padding: 2,
  },
  btn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  btnActive: {
    backgroundColor: Colors.oliveAction,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  textCompact: {
    fontSize: 11,
  },
  textActive: {
    color: '#ffffff',
  },
});
