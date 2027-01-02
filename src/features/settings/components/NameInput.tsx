import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../../shared/ui/Icon';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';

interface Props {
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
}

export function NameInput({ value, editable, onChange }: Props) {
  return (
    <View style={styles.field}>
      <TextInput value={value} onChangeText={onChange} editable={editable} style={styles.input} autoFocus maxLength={50}
        accessibilityLabel="이름" placeholder="이름" placeholderTextColor="#888" selectionColor={brand} />
      {!!value && (
        <Pressable accessibilityRole="button" accessibilityLabel="이름 지우기" disabled={!editable} hitSlop={8}
          onPress={() => onChange('')} style={styles.clear}>
          <Icon name="dismiss20" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 48, marginTop: 12, paddingHorizontal: 12, gap: 8, flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, backgroundColor: '#0000000D',
  },
  input: {
    ...font(17, 24), lineHeight: undefined, flex: 1, minWidth: 0, minHeight: 48, padding: 0,
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent',
  },
  clear: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0000000D' },
});
