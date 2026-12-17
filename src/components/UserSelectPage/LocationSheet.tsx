import React, { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import type { WebView as NativeWebView } from 'react-native-webview';
import { PrimaryButton, RoundButton } from '../common/MobileUI';
import { Field } from './MoveControls';

const WebView: typeof NativeWebView = Platform.OS === 'web' ? null : require('react-native-webview').WebView;

interface Props {
  label: string;
  onClose: () => void;
  onSelect: (address: string) => void;
}

function LocationMap({ coords }: { coords: Location.LocationObjectCoords }) {
  const { longitude: x, latitude: y } = coords;
  const box = [x - 0.002, y - 0.003, x + 0.002, y + 0.003].map(n => n.toFixed(4)).join(',');
  const uri = `https://www.openstreetmap.org/export/embed.html?bbox=${box}&layer=mapnik`;
  return (
    <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {Platform.OS === 'web'
          ? <iframe title="현재 위치" src={uri} tabIndex={-1} style={{ width: '100%', height: '100%', border: 0 }} />
          : <WebView source={{ uri }} style={styles.fill} />}
      </View>
      <View style={styles.pin} pointerEvents="none">
        <View style={styles.callout}>
          <Text style={styles.message}>이 위치가 맞나요?</Text>
        </View>
        <Image source={require('../../../assets/figma/9be45076fda23c66.svg')} style={styles.pointer} />
        <Image source={require('../../../assets/figma/ffddcd38baa88624.svg')} style={styles.marker} />
      </View>
    </>
  );
}

export default function LocationSheet({ label, onClose, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const [coords, setCoords] = useState<Location.LocationObjectCoords>();
  const [address, setAddress] = useState('');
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
      setCoords(result.coords);
      if (Platform.OS !== 'web') {
        const [place] = await Location.reverseGeocodeAsync(result.coords);
        if (place) {
          const formatted = [place.region, place.city, place.district, place.street, place.streetNumber]
            .filter(Boolean).join(' ');
          setAddress(place.formattedAddress || (place.street && formatted) || '');
        }
      }
    } catch {
      setError('현재 위치를 확인하지 못했어요. 다시 시도하거나 주소를 검색해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const found = !!coords && !loading;
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, { paddingTop: Math.max(insets.top, 12) }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {coords && <LocationMap coords={coords} />}
          <View style={styles.handle} />
          <View style={styles.header}>
            <RoundButton label="닫기" icon="close" onPress={onClose} />
            <Text style={styles.heading}>지도에서 위치 확인</Text>
            <View style={styles.spacer} />
          </View>
          <View style={styles.fill} />
          {found && (
            <View style={styles.controls}>
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}>
                <Text style={styles.attribution}>© OpenStreetMap contributors</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="현재 위치 다시 찾기"
                onPress={locate} style={styles.refresh}>
                <Image source={require('../../../assets/figma/713f1f2e8df1ab09.svg')} style={styles.refreshIcon} />
              </Pressable>
            </View>
          )}
          <View style={styles.card}>
            {loading ? <ActivityIndicator color="#ff480e" /> : found ? (
              <>
                <Text style={styles.title}>{address || '지도에서 주소를 확인해 주세요'}</Text>
                <Field placeholder="도로명 또는 지번 주소" value={address} onChangeText={setAddress} maxLength={100} />
                <PrimaryButton label={`이 위치로 ${label} 선택`} disabled={!address.trim()} onPress={() => onSelect(address.trim())} />
              </>
            ) : (
              <>
                <Text style={styles.title}>현재 위치로 찾기</Text>
                <Text style={styles.description}>
                  {error || '내 주변 지도를 표시하기 위해 현재 위치 주변의 좌표를 OpenStreetMap에 전송해요.'}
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
  heading: { fontSize: 18, fontFamily: 'Pretendard-SemiBold', lineHeight: 26, letterSpacing: -0.18 },
  spacer: { width: 48 },
  controls: { marginHorizontal: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  refresh: { backgroundColor: '#ffffffef', padding: 12, borderRadius: 24 },
  refreshIcon: { width: 24, height: 24 },
  attribution: { fontSize: 12, backgroundColor: '#ffffffef', padding: 2, color: '#444' },
  pin: { position: 'absolute', alignSelf: 'center', alignItems: 'center', bottom: '50%' },
  callout: { backgroundColor: '#000c', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 10 },
  message: { fontFamily: 'Pretendard-SemiBold', color: '#fff', fontSize: 13, lineHeight: 18 },
  pointer: { width: 18, height: 11, marginBottom: 6 },
  marker: { width: 45, height: 55 },
  card: { backgroundColor: '#ffffffef', borderRadius: 40, padding: 16, marginHorizontal: 10, marginTop: 16, gap: 12 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.24, fontFamily: 'Pretendard-SemiBold' },
  description: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24 },
});
