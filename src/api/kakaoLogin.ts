import axios from 'axios';
import { BACKEND_DOMAIN } from '../utils/Server';

const url = BACKEND_DOMAIN + '/api/v1/auth/oauth/register';
const NEED_AGREEMENT = 'AUTH-005';

export interface Session {
  accessToken: string;
  refreshToken: string;
}

/** 아직 약관에 동의하지 않은 회원이면 null을 돌려준다. */
export async function postKakaoLogin(idToken: string, termsAgreed: boolean): Promise<Session | null> {
  try {
    const { data } = await axios.post(url, { idToken, termsAgreed }, { params: { provider: 'KAKAO' }, timeout: 10000 });
    return data.data;
  } catch (error) {
    if (!termsAgreed && axios.isAxiosError(error) && error.response?.data?.code === NEED_AGREEMENT) return null;
    throw error;
  }
}
