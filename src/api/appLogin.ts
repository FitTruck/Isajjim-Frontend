import axios from 'axios';
import { BACKEND_DOMAIN } from '../utils/Server';

const url = BACKEND_DOMAIN + '/api/v1/auth/oauth/register';
const NEED_AGREEMENT = 'AUTH-005';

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

/** 아직 약관에 동의하지 않은 회원이면 null을 돌려준다. */
export async function postAppLogin(
  { provider, ...credential }: AppLogin,
  termsAgreed: boolean,
): Promise<Session | null> {
  try {
    const { data } = await axios.post(url, { ...credential, termsAgreed }, { params: { provider }, timeout: 10000 });
    return data.data;
  } catch (error) {
    if (!termsAgreed && axios.isAxiosError(error) && error.response?.data?.code === NEED_AGREEMENT) return null;
    throw error;
  }
}
