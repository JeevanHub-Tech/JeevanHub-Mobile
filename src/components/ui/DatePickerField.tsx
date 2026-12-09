// src/components/ui/DatePickerField.tsx
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Calendar, X } from 'lucide-react-native';
import { Colors } from '../../constants/theme';

interface DatePickerFieldProps {
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (yyyyMmDd: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
  rightBadge?: React.ReactNode;
  defaultFallbackDate?: Date;
}

const YYYY_MM_DD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseYyyyMmDd(str?: string): Date | null {
  if (!str) return null;
  const m = str.trim().match(YYYY_MM_DD_RE);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime()) || dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

function formatYyyyMmDd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  minimumDate = new Date(1900, 0, 1),
  maximumDate,
  rightBadge,
  defaultFallbackDate,
}) => {
  const [open, setOpen] = useState(false);

  const initialDate = useMemo(() => {
    const parsed = parseYyyyMmDd(value);
    if (parsed) return parsed;
    if (defaultFallbackDate) return defaultFallbackDate;
    return new Date(1995, 0, 1, 12, 0, 0);
  }, [value, defaultFallbackDate]);

  const [iosTempDate, setIosTempDate] = useState<Date>(initialDate);

  const handleOpen = () => {
    if (disabled) return;
    setIosTempDate(initialDate);
    setOpen(true);
  };

  const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
    setOpen(false);
    if (event.type === 'set' && selected) {
      onChange(formatYyyyMmDd(selected));
    }
  };

  const handleIosChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (selected) {
      setIosTempDate(selected);
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        {(label || rightBadge) ? (
          <View style={styles.labelRow}>
            {label ? <Text style={styles.label}>{label}</Text> : <View />}
            {rightBadge}
          </View>
        ) : null}
        <View style={[styles.fieldBox, disabled && styles.fieldDisabled]}>
          <Calendar size={16} color={Colors.inkMuted} />
          <TextInput
            style={styles.webInput}
            value={value}
            onChangeText={onChange}
            editable={!disabled}
            placeholder={placeholder}
            placeholderTextColor={Colors.inkLight}
            maxLength={10}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {(label || rightBadge) ? (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {rightBadge}
        </View>
      ) : null}

      <TouchableOpacity
        onPress={handleOpen}
        disabled={disabled}
        activeOpacity={0.75}
        style={[styles.fieldBox, disabled && styles.fieldDisabled]}
      >
        <Calendar size={16} color={Colors.inkMuted} />
        <Text
          style={[styles.valueText, !value && styles.placeholderText]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        {value && !disabled ? (
          <TouchableOpacity
            onPress={() => onChange('')}
            hitSlop={8}
            style={styles.clearBtn}
          >
            <X size={14} color={Colors.inkMuted} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={initialDate}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleAndroidChange}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <Modal
          visible={open}
          transparent
          animationType="slide"
          onRequestClose={() => setOpen(false)}
        >
          <View style={styles.iosBackdrop}>
            <View style={styles.iosSheet}>
              <View style={styles.iosHeader}>
                <TouchableOpacity onPress={() => setOpen(false)}>
                  <Text style={styles.iosCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.iosTitle}>{label || 'Select Date'}</Text>
                <TouchableOpacity
                  onPress={() => {
                    onChange(formatYyyyMmDd(iosTempDate));
                    setOpen(false);
                  }}
                >
                  <Text style={styles.iosDone}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={iosTempDate}
                mode="date"
                display="spinner"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={handleIosChange}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
    letterSpacing: 0.2,
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 10,
  },
  fieldDisabled: {
    backgroundColor: '#f5f2eb',
    opacity: 0.85,
  },
  valueText: {
    flex: 1,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: '500',
  },
  placeholderText: {
    color: Colors.inkLight,
    fontWeight: '400',
  },
  clearBtn: {
    padding: 4,
  },
  webInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.ink,
    paddingVertical: 10,
  },
  iosBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  iosSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 24,
  },
  iosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  iosTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  iosCancel: {
    fontSize: 15,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  iosDone: {
    fontSize: 15,
    color: Colors.oliveAction,
    fontWeight: '700',
  },
});
