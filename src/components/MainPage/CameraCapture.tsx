import React, { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Camera, CameraType, CameraView, PermissionResponse } from './cameraDevice';
import { Image } from 'expo-image';
import { useIsFocused } from '@react-navigation/native';
import { UploadedImage } from '../../types/common';
import { PrimaryButton } from '../common/MobileUI';

interface Props {
  photos: UploadedImage[];
  onCapture: (photo: UploadedImage) => void;
  onReview: () => void;
  onPick: () => void;
  onError: (message: string) => void;
}

export default function CameraCapture({ photos, onCapture, onReview, onPick, onError }: Props) {
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, setPermission] = useState<PermissionResponse>();
  const [webRequested, setWebRequested] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const focused = useIsFocused();
  const preview = (permission?.granted || webRequested) && !failed;
  const settings = Platform.OS !== 'web' && permission?.canAskAgain === false && !permission.granted;

  useEffect(() => {
    const refresh = () => Camera.getCameraPermissionsAsync().then(setPermission).catch(() => setFailed(true));
    void refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => listener.remove();
  }, []);

  async function allowCamera() {
    try {
      if (settings) return await Linking.openSettings();
      // Browsers display the permission prompt when the video stream starts.
      if (Platform.OS === 'web') setWebRequested(true);
      else setPermission(await Camera.requestCameraPermissionsAsync());
      setFailed(false);
    } catch {
      onError('카메라를 사용할 수 없어요. + 버튼으로 사진을 선택해 주세요.');
    }
  }

  async function takePhoto() {
    if (!preview) return allowCamera();
    if (!ready || !camera.current || busy) return;
    setBusy(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 1 });
      if (!photo) throw new Error('No picture');
      onCapture({
        fileName: `room-${Date.now()}.jpg`, mimeType: 'image/jpeg',
        localUri: photo.uri, width: photo.width, height: photo.height,
      });
    } catch {
      onError('촬영에 실패했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <View style={styles.preview}>
        {preview && focused ? (
          <>
            <CameraView
              key={facing}
              ref={camera}
              facing={facing}
              style={StyleSheet.absoluteFill}
              onCameraReady={() => setReady(true)}
              onMountError={() => { setReady(false); setFailed(true); }}
            />
            {ready && photos.length === 0 && (
              <View style={styles.hint}>
                <Text style={styles.hintText}>이삿짐 전체가 보이게 맞춰 주세요</Text>
              </View>
            )}
          </>
        ) : (
          <>
            <Image source={require('../../../assets/figma/94e27b8e52076033.png')} style={StyleSheet.absoluteFill} blurRadius={40} />
            <ScrollView style={styles.overlay} contentContainerStyle={styles.permission}>
              <Image source={require('../../../assets/figma/510db8327f629290.svg')} style={{ width: 28, height: 28 }} />
              <View style={{ gap: 4 }}>
                <Text style={styles.title}>{failed ? '카메라를 사용할 수 없어요' : '카메라 접근 권한이 필요해요'}</Text>
                <Text style={styles.body}>
                  {failed ? '+ 버튼으로 사진을 선택해 주세요.' : '이삿짐을 촬영하고 견적을 알아볼 수 있도록\n설정에서 카메라 접근을 허용해 주세요'}
                </Text>
              </View>
              <View style={{ width: settings ? 92 : 130 }}>
                <PrimaryButton label={settings ? '설정 열기' : failed ? '다시 시도' : '카메라 허용'} onPress={allowCamera} height={44} />
              </View>
            </ScrollView>
          </>
        )}
        {photos.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`사진 ${photos.length}장 확인`} style={styles.stack} onPress={onReview}>
            <Image source={{ uri: photos[photos.length - 1].localUri }} style={styles.thumbnail} />
            <View style={styles.count}><Text style={styles.countText}>{photos.length}</Text></View>
          </Pressable>
        )}
      </View>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel="앨범에서 사진 추가" onPress={onPick} style={styles.circle}>
          <Image source={require('../../../assets/figma/ce72e16e0cbae949.svg')} style={styles.icon} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="촬영" onPress={takePhoto} disabled={busy || (preview && !ready)} style={{ opacity: busy || (preview && !ready) ? 0.5 : 1 }}>
          <Image source={require('../../../assets/figma/88765ceb13935187.svg')} style={{ width: 72, height: 72 }} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="카메라 전환"
          style={styles.circle}
          disabled={busy}
          onPress={() => {
            if (!preview) return allowCamera();
            setReady(false);
            setFacing(facing === 'back' ? 'front' : 'back');
          }}
        >
          <Image source={require('../../../assets/figma/19956220fe4d758a.svg')} style={styles.icon} />
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  preview: { margin: 8, flex: 1, borderRadius: 24, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0009' },
  permission: { flexGrow: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { color: 'white', fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2, textAlign: 'center' },
  body: { color: '#FFFFFFB3', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 22, letterSpacing: -0.15, textAlign: 'center' },
  hint: { backgroundColor: '#0005', margin: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12 },
  hintText: { color: 'white', fontSize: 17, fontFamily: 'Pretendard-SemiBold', lineHeight: 24, textAlign: 'center', letterSpacing: -0.17 },
  stack: { position: 'absolute', bottom: 12, left: 12 },
  thumbnail: { width: 60, height: 80, borderRadius: 8 },
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 6, backgroundColor: '#0007', position: 'absolute', right: -8, top: -8, alignItems: 'center', justifyContent: 'center' },
  countText: { color: 'white', fontFamily: 'Pretendard-SemiBold', fontSize: 14 },
  controls: { height: 88, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF24', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 24, height: 24 },
});
