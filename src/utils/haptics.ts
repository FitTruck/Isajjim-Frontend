import { Platform } from 'react-native';
import { AndroidHaptics, performAndroidHapticsAsync, selectionAsync } from 'expo-haptics';

/** 메뉴를 바꿀 때 한 번 가볍게 울린다. 진동하지 못해도 화면은 그대로 넘어간다. */
export function tabHaptic() {
  if (Platform.OS === 'web') return;
  const played = Platform.OS === 'android' ? performAndroidHapticsAsync(AndroidHaptics.Virtual_Key) : selectionAsync();
  played.catch(() => {});
}
