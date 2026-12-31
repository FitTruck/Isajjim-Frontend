import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '../common/MobileUI';

interface Props {
  /** 서버에 저장되지 않는 박스나 이름이 있어 앱을 끄면 사라진다. */
  hasLocalEdits: boolean;
  busy: boolean;
  onClose: () => void;
  onLeave: () => void;
}

/** 견적 작성을 끝낼지 묻는 창 */
export default function LeaveSheet({ hasLocalEdits, busy, onClose, onLeave }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { paddingBottom: Math.max(10, bottom) }]}>
        <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={{ gap: 8 }}>
            <Text style={styles.title}>견적 작성을 종료할까요?</Text>
            <Text style={styles.description}>
              {hasLocalEdits
                ? '분석 결과는 저장돼요. 견적을 요청하기 전에 앱을 종료하면 직접 추가한 박스와 수정한 이름은 사라져요.'
                : '이삿짐과 분석 결과는 저장돼요\n나중에 이어서 견적을 알아볼 수 있어요'}
            </Text>
          </View>
          <View style={{ gap: 8 }}>
            <PrimaryButton label="작성 종료" disabled={busy} onPress={onLeave} />
            <Pressable accessibilityRole="button" style={styles.cancel} onPress={onClose}>
              <Text style={[styles.label, { color: '#666' }]}>작성 화면으로 돌아가기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10, backgroundColor: '#0003' },
  // 안드로이드에서는 뒤 화면이 흐려지지 않아, 반투명하면 아래 '다음' 버튼이 비친다.
  sheet: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    padding: 16,
    paddingTop: 32,
    gap: 20,
    borderRadius: 40,
    backgroundColor: '#fff',
    boxShadow: '0 8px 48px #0004',
  },
  title: {
    color: '#000',
    fontSize: 24,
    lineHeight: 32,
    fontFamily: 'Pretendard-SemiBold',
    letterSpacing: -0.24,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Pretendard-Regular',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.17,
    color: '#666',
    textAlign: 'center',
  },
  cancel: { height: 52, justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#000' },
});
