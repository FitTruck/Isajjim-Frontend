import { Platform } from 'react-native';
import { Image } from 'expo-image';

/**
 * Drops the full-size photos that expo-image keeps in memory on iOS.
 *
 * SDWebImage 5.21 copies every photo read from disk into its memory cache, whatever the
 * cachePolicy and with no limit: about 48MB for 12MP. Each view already holds its own scaled
 * copy, so call this once a photo has loaded.
 */
export function releaseOriginals() {
  if (Platform.OS !== 'ios') return;
  Image.clearMemoryCache().catch(e => console.warn('Could not clear the image cache:', e));
}
