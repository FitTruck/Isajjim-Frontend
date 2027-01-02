import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Download } from 'lucide-react-native';
import ImageViewerModal from '../../../shared/ui/ImageViewerModal';
import { font } from '../../../shared/theme/typography';
import { savePhoto } from '../lib/savePhoto';

interface Props {
  uri: string;
  onClose: () => void;
  onNotice: (message: string) => void;
}

/** 채팅에서 받은 사진을 크게 보고 저장한다. */
export default function PhotoViewer({ uri, onClose, onNotice }: Props) {
  const save = async () => {
    const message = await savePhoto(uri);
    if (message) onNotice(message);
    onClose();
  };
  return (
    <ImageViewerModal
      visible
      onClose={onClose}
      count={1}
      renderImage={(_, width, height) => (
        <Image
          source={{ uri }}
          accessible
          accessibilityLabel="받은 사진"
          style={{ width, height: height * 0.85 }}
          contentFit="contain"
          cachePolicy="memory-disk"
        />
      )}
      bottomActions={
        <TouchableOpacity style={styles.save} onPress={save}>
          <Download size={20} color="#FFF" />
          <Text style={styles.saveText}>{Platform.OS === 'web' ? '원본 열기' : '저장'}</Text>
        </TouchableOpacity>
      }
    />
  );
}

const styles = StyleSheet.create({
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  saveText: font(14, 20, 'SemiBold', '#FFF'),
});
