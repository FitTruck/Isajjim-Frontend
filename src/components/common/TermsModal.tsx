import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { MobileHeader, PrimaryButton, brand } from './MobileUI';

const terms = 'https://www.notion.so/35842810fb17802896e5cb20c8596218';
const privacy = 'https://www.notion.so/35842810fb1780239b8cf7769880d809';
const items = [
  { key: 'age', label: '[필수] 만 14세 이상입니다', url: null },
  { key: 'terms', label: '[필수] 서비스 이용약관 동의', url: terms },
  { key: 'privacy', label: '[선택] 개인정보 수집 및 이용 동의', url: privacy },
  { key: 'marketing', label: '[선택] 이벤트 및 혜택 정보 수신 동의', url: privacy },
] as const;

interface Props {
  visible: boolean;
  onBack: () => void;
  onConfirm: (options: {privacy: boolean; marketing: boolean}) => Promise<void>;
}

export default function TermsModal({ visible, onConfirm, onBack }: Props) {
  const [checked, setChecked] = useState({ age: false, terms: false, privacy: false, marketing: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ready = checked.age && checked.terms && !loading;

  const partial = checked.privacy !== checked.marketing;
  const confirm = async (includeOptions: boolean) => {
    if (!ready) return;
    setLoading(true);
    setError('');
    try {
      await onConfirm({
        privacy: includeOptions && (!partial || checked.privacy),
        marketing: includeOptions && (!partial || checked.marketing),
      });
    } catch {
      setError('동의 내역을 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const viewDocument = (url: string) => {
    if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer');
    else WebBrowser.openBrowserAsync(url).catch(() => setError('문서를 열 수 없어요. 다시 시도해 주세요.'));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => !loading && onBack()}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SafeAreaView style={styles.screen}>
          <MobileHeader title="약관 동의" onBack={() => !loading && onBack()} />
          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.title}>이사찜 이용을 위해{'\n'}약관에 동의해 주세요</Text>
            <Text style={styles.subtitle}>서비스를 시작하기 전에 필요한 내용을 확인해 주세요</Text>
            {items.map(({key, label, url}) => (
              <View style={styles.row} key={key}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: checked[key] }}
                  style={styles.option} disabled={loading}
                  onPress={() => setChecked(prev => ({ ...prev, [key]: !prev[key] }))}>
                  <View style={[styles.box, checked[key] && styles.active]}>
                    <Image source={require('../../../assets/figma/5aad3c7962cb8ed5.svg')} style={{width: 16, height: 16}} />
                  </View>
                  <Text style={styles.label}>{label}</Text>
                </Pressable>
                {!!url && (
                  <Pressable hitSlop={8} accessibilityRole="link" accessibilityLabel={label + ' 내용 보기'} onPress={() => viewDocument(url)}>
                    <Image source={require('../../../assets/figma/9399fd0eca84a93a.svg')} style={{width: 24, height: 24}} />
                  </Pressable>
                )}
              </View>
            ))}
            {error !== '' && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          </ScrollView>
          <View style={styles.actions}>
            <PrimaryButton label={loading ? '처리 중…' : partial ? '선택한 항목에 동의하고 시작하기' : '모두 동의하고 시작하기'} disabled={!ready} onPress={() => confirm(true)} />
            <Pressable disabled={!ready} accessibilityRole="button" style={styles.required} onPress={() => confirm(false)}>
              <Text style={styles.requiredLabel}>필수 항목만 동의하고 시작하기</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: 'white', width: '100%', maxWidth: 560, alignSelf: 'center'},
  body: {paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24},
  title: {fontFamily: 'Pretendard-Bold', fontSize: 28, lineHeight: 36, letterSpacing: -0.28},
  subtitle: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#888', marginTop: 8, marginBottom: 28},
  row: {flexDirection: 'row', alignItems: 'center', gap: 4},
  option: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48},
  box: {backgroundColor: '#ddd', borderRadius: 8, width: 24, height: 24, alignItems: 'center', justifyContent: 'center'},
  active: {backgroundColor: brand},
  label: {fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#444', flexShrink: 1},
  actions: {paddingHorizontal: 16, paddingVertical: 8, gap: 8},
  required: {alignItems: 'center', justifyContent: 'center', minHeight: 52},
  requiredLabel: {fontFamily: 'Pretendard-Medium', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666'},
  error: {fontFamily: 'Pretendard-Medium', fontSize: 15, color: '#c12416', marginTop: 16},
});
