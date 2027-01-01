import React, { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { ActionSheet } from '../common/AccountUI';
import { brand } from '../common/MobileUI';
import { font } from '../common/typography';

const DETAIL_LIMIT = 1000;

interface Props {
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (detail: string) => void;
}

export function IssueSheet({ busy, error, onClose, onConfirm }: Props) {
  const [detail, setDetail] = useState('');
  const text = detail.trim();
  return (
    <ActionSheet
      title="어떤 문제가 있나요?"
      description={'알려 주시면 관리자가 확인하고\n그동안 이사는 자동으로 완료되지 않아요'}
      confirm="문제 알리기"
      cancel="닫기"
      disabled={!text}
      busy={busy}
      onClose={onClose}
      onConfirm={() => onConfirm(text)}
    >
      <TextInput
        style={styles.input}
        value={detail}
        onChangeText={setDetail}
        editable={!busy}
        multiline
        maxLength={DETAIL_LIMIT}
        accessibilityLabel="문제 내용"
        placeholder="예: 냉장고 문이 찌그러졌어요"
        placeholderTextColor="#888"
        selectionColor={brand}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  error: { ...font(14, 20), marginTop: 8, color: '#D92D20' },
  input: {
    ...font(17, 24),
    minHeight: 120,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#0000000D',
    textAlignVertical: 'top',
  },
});
