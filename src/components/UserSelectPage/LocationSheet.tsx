import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { PrimaryButton, RoundButton } from '../common/MobileUI';
import KakaoMap from './KakaoMap';
import { Field } from './MoveControls';

const MAP_TIMEOUT_MS = 10_000;

interface Props {
  label: string;
  onClose: () => void;
  onSelect: (address: string) => void;
}

function CenterPin() {
  return (
    <View style={styles.pin} pointerEvents="none">
      <View style={styles.callout}>
        <Text style={styles.message}>지도를 움직여 맞춰 주세요</Text>
      </View>
      <Image source={require('../../../assets/figma/9be45076fda23c66.svg')} style={styles.pointer} />
      <Image source={require('../../../assets/figma/ffddcd38baa88624.svg')} style={styles.marker} />
    </View>
  );
}

export default function LocationSheet({ label, onClose, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const [coords, setCoords] = useState<Location.LocationObjectCoords>();
  const [address, setAddress] = useState('');
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const locate = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    setCoords(undefined);
    setAddress('');
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setError('현재 위치를 확인하려면 설정에서 위치 권한을 허용하거나 주소를 검색해 주세요.');
        return;
      }
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setSearching(true);
      setCoords(result.coords);
    } catch {
      setError('현재 위치를 확인하지 못했어요. 다시 시도하거나 주소를 검색해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const showAddress = (found: string) => {
    responded.current = true;
    setAddress(found);
    setSearching(false);
  };
  const fail = () => {
    setCoords(undefined);
    setError('지도를 불러오지 못했어요. 다시 시도하거나 주소를 검색해 주세요.');
  };

  const responded = useRef(false);
  useEffect(() => {
    if (!coords) return;
    responded.current = false;
    const timer = setTimeout(() => { if (!responded.current) fail(); }, MAP_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [coords]);

  const found = !!coords && !loading;
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, { paddingTop: Math.max(insets.top, 12) }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.fill}>
            {coords && (
              <View style={StyleSheet.absoluteFill}>
                <KakaoMap latitude={coords.latitude} longitude={coords.longitude}
                  onMove={() => setSearching(true)} onAddress={showAddress} onError={fail} />
              </View>
            )}
            {coords && <CenterPin />}
            <View style={styles.handle} />
            <View style={styles.header}>
              <RoundButton label="닫기" icon="close" onPress={onClose} />
              <Text style={styles.heading}>지도에서 위치 확인</Text>
              <View style={styles.spacer} />
            </View>
            {found && (
              <Pressable accessibilityRole="button" accessibilityLabel="현재 위치 다시 찾기"
                onPress={locate} style={styles.refresh}>
                <Image source={require('../../../assets/figma/713f1f2e8df1ab09.svg')} style={styles.refreshIcon} />
              </Pressable>
            )}
          </View>
          <View style={styles.card}>
            {loading ? <ActivityIndicator color="#ff480e" /> : found ? (
              <>
                <Text aria-live="polite" numberOfLines={2} style={[styles.title, styles.address]}>
                  {searching ? '주소를 찾고 있어요' : address || '주소가 없는 곳이에요. 지도를 움직이거나 직접 입력해 주세요'}
                </Text>
                <Field placeholder="도로명 또는 지번 주소" value={address} onChangeText={showAddress} maxLength={100} />
                <PrimaryButton label={`이 위치로 ${label} 선택`} disabled={searching || !address.trim()} onPress={() => onSelect(address.trim())} />
              </>
            ) : (
              <>
                <Text style={styles.title}>현재 위치로 찾기</Text>
                <Text style={styles.description}>
                  {error || '지도와 주소를 보여드리기 위해 현재 위치와 지도에서 고른 위치를 카카오맵에 전송해요.'}
                </Text>
                <PrimaryButton label={error ? '다시 시도하기' : '위치 확인하기'} onPress={locate} />
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0003' },
  fill: { flex: 1 },
  sheet: { flex: 1, backgroundColor: '#efefef', borderTopLeftRadius: 40, borderTopRightRadius: 40, overflow: 'hidden' },
  handle: { height: 4, width: 58, marginTop: 4, backgroundColor: '#0003', borderRadius: 4, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 64 },
  heading: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 19, backgroundColor: '#ffffffef', overflow: 'hidden', fontSize: 18, fontFamily: 'Pretendard-SemiBold', lineHeight: 26, letterSpacing: -0.18 },
  spacer: { width: 48 },
  refresh: { position: 'absolute', right: 16, bottom: 16, backgroundColor: '#ffffffef', padding: 12, borderRadius: 24 },
  refreshIcon: { width: 24, height: 24 },
  pin: { position: 'absolute', alignSelf: 'center', alignItems: 'center', bottom: '50%' },
  callout: { backgroundColor: '#000c', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 10 },
  message: { fontFamily: 'Pretendard-SemiBold', color: '#fff', fontSize: 13, lineHeight: 18 },
  pointer: { width: 18, height: 11, marginBottom: 6 },
  marker: { width: 45, height: 55 },
  card: { backgroundColor: '#ffffffef', borderRadius: 40, padding: 16, marginHorizontal: 10, marginTop: 16, gap: 12 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.24, fontFamily: 'Pretendard-SemiBold' },
  address: { fontSize: 20, lineHeight: 28, minHeight: 56, letterSpacing: -0.2 },
  description: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24 },
});
