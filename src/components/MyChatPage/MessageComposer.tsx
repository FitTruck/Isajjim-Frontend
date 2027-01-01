import React, { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUp } from 'lucide-react-native';
import { brand } from '../common/MobileUI';
import { font } from '../common/typography';

interface Props {
  enabled?: boolean;
  isSendingImages?: boolean;
  /** 보낸 뒤에도 쓰던 글을 남긴다. */
  keepDraft?: boolean;
  paddingBottom: number;
  onSend: (text: string) => void;
  onPickImages: () => void;
  onVoiceHelp: () => void;
}

export default function MessageComposer({
  enabled = true, isSendingImages = false, keepDraft = false, paddingBottom, onSend, onPickImages, onVoiceHelp,
}: Props) {
  const [draft, setDraft] = useState('');
  const text = draft.trim();
  return (
    <View style={[styles.bar, { paddingBottom }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 보내기" disabled={!enabled || isSendingImages}
        style={styles.add} onPress={onPickImages}>
        {isSendingImages ? <ActivityIndicator color={brand} /> : (
          <Image source={require('../../../assets/figma/20618733bb0ca94c.svg')} style={{ width: 24, height: 24 }} />
        )}
      </TouchableOpacity>
      <View style={styles.field}>
        <TextInput
          style={styles.input} value={draft} editable={enabled} onChangeText={setDraft}
          accessibilityLabel="메시지 입력" placeholder="메시지 입력" placeholderTextColor="#888"
          selectionColor={brand} multiline numberOfLines={Platform.OS === 'web' ? 1 : undefined} maxLength={2000}
        />
        {text ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="메시지 보내기" style={styles.send}
            disabled={!enabled} onPress={() => { onSend(text); if (!keepDraft) setDraft(''); }}>
            <ArrowUp size={22} color="#FFF" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="음성 입력 안내" style={styles.mic}
            onPress={onVoiceHelp}>
            <Image source={require('../../../assets/figma/5f59d59766e52f2d.svg')} style={{ width: 24, height: 24 }} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const glass = {
  backgroundColor: '#F9F9F9', borderWidth: 0.5, borderColor: '#DDD', borderRadius: 24,
  boxShadow: '0 8px 15px #00000005',
};
const styles = StyleSheet.create({
  bar: { padding: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  add: { ...glass, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  field: { ...glass, flex: 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: 44 },
  input: {
    ...font(17, 24), flex: 1, paddingLeft: 16, paddingRight: 8, paddingVertical: 10, minHeight: 44, maxHeight: 120,
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent',
  },
  mic: { padding: 10 },
  send: { margin: 5, width: 34, height: 34, borderRadius: 17, backgroundColor: brand, alignItems: 'center', justifyContent: 'center' },
});
