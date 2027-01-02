import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';

/** 받은 사진을 앨범에 저장하고 사용자에게 알릴 말을 돌려준다. 웹에서는 원본을 새 창으로 연다. */
export async function savePhoto(uri: string): Promise<string | undefined> {
  try {
    if (!/^https?:\/\//i.test(uri)) throw new Error('Invalid image URL');
    if (Platform.OS === 'web') {
      await Linking.openURL(uri);
      return undefined;
    }
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) return '사진 저장 권한이 필요해요.';
    const extension = uri.match(/\.(png|webp|heic|jpe?g)(?=[?#]|$)/i)?.[1] ?? 'jpg';
    const localUri = FileSystem.cacheDirectory + `chat_${Date.now()}.${extension}`;
    try {
      const file = await FileSystem.downloadAsync(uri, localUri);
      if (file.status !== 200) throw new Error('Download failed');
      await MediaLibrary.saveToLibraryAsync(localUri);
      return '사진을 저장했어요.';
    } finally {
      await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
    }
  } catch {
    return '사진을 저장하지 못했어요.';
  }
}
