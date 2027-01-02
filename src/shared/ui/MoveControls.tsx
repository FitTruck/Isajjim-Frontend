import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Image } from 'expo-image';

interface ChipProps {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, disabled, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected, disabled }}
      onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.chip, selected && styles.active, (pressed || disabled) && styles.faded]}
    >
      <Text style={[styles.label, selected && styles.activeText]}>{label}</Text>
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  onSearch?: () => void;
  suffix?: string;
}

export function Field({ onSearch, suffix, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      {onSearch && (
        <Pressable accessibilityRole="button" accessibilityLabel="검색" onPress={onSearch} hitSlop={8}>
          <Image source={require('../../../assets/figma/17d05443e65d8dda.svg')} style={styles.search} />
        </Pressable>
      )}
      <TextInput
        style={styles.input} selectionColor="#ff480e" placeholderTextColor="#888"
        accessibilityLabel={props.placeholder} {...props}
      />
      {suffix ? <Text style={styles.suffix}>{suffix}</Text> : !!props.value && (
        <Pressable
          style={styles.remove} accessibilityRole="button" accessibilityLabel="입력 지우기"
          onPress={() => props.onChangeText?.('')} hitSlop={8}
        >
          <Image source={require('../../../assets/figma/ec8b67029ed63005.svg')} style={styles.removeIcon} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 10,
    borderWidth: 1, borderColor: '#eee', alignItems: 'center', justifyContent: 'center',
  },
  active: { backgroundColor: '#000', borderColor: '#000' },
  label: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#444' },
  activeText: { fontFamily: 'Pretendard-SemiBold', color: '#fff' },
  faded: { opacity: 0.45 },
  field: {
    flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: 10, paddingHorizontal: 11,
    borderColor: '#0000000d', borderWidth: 1, borderRadius: 12, backgroundColor: '#fff',
  },
  search: { width: 24, height: 24 },
  input: {
    flex: 1, minWidth: 0, padding: 0, minHeight: 46, fontFamily: 'Pretendard-Regular',
    color: '#000', fontSize: 17, letterSpacing: -0.17, outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent',
  },
  suffix: { color: '#888', fontFamily: 'Pretendard-Regular', fontSize: 17 },
  remove: { borderRadius: 12, padding: 4, backgroundColor: '#0000000d' },
  removeIcon: { width: 16, height: 16 },
});
