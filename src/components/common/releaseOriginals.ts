import { Platform } from 'react-native';
import { Image } from 'expo-image';

export function releaseOriginals() {
  if (Platform.OS !== 'ios') return;
  Image.clearMemoryCache().catch(e => console.warn('Could not clear the image cache:', e));
}
