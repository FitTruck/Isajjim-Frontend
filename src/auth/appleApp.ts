import * as AppleAuthentication from 'expo-apple-authentication';
import type { AppLogin } from '../api/appLogin';

/** 아이폰의 Apple 로그인 창을 연다. */
export async function loginWithAppleApp(): Promise<AppLogin | 'canceled' | 'unavailable'> {
  try {
    const { identityToken, authorizationCode, fullName } = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!identityToken) return 'unavailable';
    const name = fullName ? AppleAuthentication.formatFullName(fullName).trim() : '';
    return {
      provider: 'APPLE',
      idToken: identityToken,
      ...(authorizationCode && { authCode: authorizationCode }),
      ...(name && { name }),
    };
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'canceled';
    console.warn('[Auth] Apple 로그인 실패');
    return 'unavailable';
  }
}
