import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { getBusinessRegistrationPresignedUrl } from '../api/partnerApi';
import { uploadFile } from '../../../shared/api/uploadFile';
import { Icon } from '../../../shared/ui/Icon';
import { font } from '../../../shared/theme/typography';

interface Props {
  url: string;
  disabled: boolean;
  onUploading: (uploading: boolean) => void;
  onChange: (url: string) => void;
  onError: (message: string) => void;
}

async function allowed() {
  if (Platform.OS === 'web') return true;
  return (await ImagePicker.requestMediaLibraryPermissionsAsync()).granted;
}

export function RegistrationPhoto({ url, disabled, onUploading, onChange, onError }: Props) {
  // 올리는 중이거나 방금 올린 사진은 서버에서 다시 받지 않고 기기의 파일로 보여 준다.
  const [local, setLocal] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const picking = useRef(false);
  const upload = useRef<AbortController | null>(null);
  useEffect(() => () => upload.current?.abort(), []);

  const send = async (asset: ImagePicker.ImagePickerAsset) => {
    const controller = new AbortController();
    const { signal } = controller;
    const previous = local;
    upload.current = controller;
    setLocal(asset.uri);
    setUploading(true);
    onUploading(true);
    try {
      const fileName = asset.fileName?.slice(-100) ?? `business_${Date.now()}.jpg`;
      const { presignedUrl, fileUrl } = await getBusinessRegistrationPresignedUrl(fileName);
      await uploadFile(presignedUrl, asset.uri, asset.mimeType, signal);
      if (!signal.aborted) onChange(fileUrl);
    } catch {
      if (signal.aborted) return;
      setLocal(previous);
      onError('사진을 올리지 못했어요. 다시 시도해 주세요.');
    } finally {
      if (!signal.aborted) {
        setUploading(false);
        onUploading(false);
      }
    }
  };

  const pick = async () => {
    if (picking.current || uploading) return;
    picking.current = true;
    try {
      if (!await allowed()) {
        onError('기기 설정에서 사진 접근을 허용해 주세요.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (!result.canceled && result.assets[0]) await send(result.assets[0]);
    } catch {
      onError('사진을 불러오지 못했어요. 다시 시도해 주세요.');
    } finally {
      picking.current = false;
    }
  };

  const uri = local ?? url;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={uri ? '사업자등록증 사진 바꾸기' : '사업자등록증 사진 올리기'}
      accessibilityState={{ busy: uploading, disabled }} disabled={disabled || uploading} onPress={pick}
      style={({ pressed }) => [styles.box, pressed && { opacity: 0.68 }]}>
      {uri ? <Image source={{ uri }} style={styles.preview} contentFit="contain" /> : (
        <>
          <Icon name="imageAdd24" />
          <Text style={font(15, 22, 'Medium', '#666')}>사진 올리기</Text>
        </>
      )}
      {uploading && <View style={styles.overlay}><ActivityIndicator color="#FFF" /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 118, borderRadius: 12, backgroundColor: '#F6F6F6', overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  preview: { width: '100%', height: 200 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' },
});
