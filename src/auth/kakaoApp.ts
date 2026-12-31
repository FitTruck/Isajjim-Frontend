import { login } from '@react-native-seoul/kakao-login';
import type { AppLogin } from '../api/appLogin';

/** 카카오톡 앱으로 로그인한다. 카카오톡이 없으면 카카오 SDK가 카카오계정 로그인 화면을 연다. */
export async function loginWithKakaoApp(): Promise<AppLogin | 'canceled' | 'unavailable'> {
  try {
    const { idToken } = await login();
    // 카카오 설정에서 OpenID Connect가 꺼져 있으면 토큰이 비어 있다.
    return idToken ? { provider: 'KAKAO', idToken } : 'unavailable';
  } catch (error) {
    // SDK는 오류 코드 없이 문구로만 이유를 알려 준다.
    const message = error instanceof Error ? error.message : '';
    if (/cancel|denied/i.test(message)) return 'canceled';
    console.warn('[Auth] 카카오 앱 로그인 실패');
    return 'unavailable';
  }
}
