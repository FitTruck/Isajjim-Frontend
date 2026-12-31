import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';

type Navigation = Pick<NativeStackNavigationProp<RootStackParamList>, 'canGoBack' | 'goBack' | 'replace'>;
type Fallback = 'Main' | 'MyChat' | 'MyEstimate' | 'Notices' | 'Settings' | 'Terms';

/** 이전 화면으로 간다. 링크나 알림으로 바로 열려 이전 화면이 없으면 fallback으로 바꾼다. */
export function goBackOr(navigation: Navigation, fallback: Fallback) {
  if (navigation.canGoBack()) navigation.goBack();
  else navigation.replace(fallback);
}
