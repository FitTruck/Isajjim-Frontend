import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

// iOS에서는 로그인 브라우저가 앱 화면을 덮고 있어, 결과를 보여주기 전에 닫아야 한다.
export async function closeLoginBrowser() {
  if (Platform.OS !== 'ios') return;
  try { await WebBrowser.dismissBrowser(); }
  catch { /* 사용자가 이미 닫았으면 닫을 브라우저가 없다. */ }
}
