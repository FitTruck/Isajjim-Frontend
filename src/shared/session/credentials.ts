export interface Session {
  accessToken: string;
  refreshToken: string;
}

/** 앱 안에서 카카오톡이나 Apple로 로그인하고 받은 값 */
export interface AppLogin {
  provider: 'KAKAO' | 'APPLE';
  idToken: string;
  /** 탈퇴할 때 Apple 연결을 끊는 데 필요하다. */
  authCode?: string;
  /** Apple은 첫 로그인 때만 이름을 알려 준다. */
  name?: string;
}
