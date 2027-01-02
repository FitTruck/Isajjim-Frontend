import api from '../../../shared/api/axiosInstance';
import { clearTokens } from '../../../shared/session/tokenStorage';

const LOGOUT_TIMEOUT_MS = 5_000;

export async function signOut(): Promise<void> {
  try {
    await api.post('/api/v1/auth/logout', undefined, { timeout: LOGOUT_TIMEOUT_MS });
  } catch {
    console.warn('[Auth] 서버 로그아웃 실패');
  } finally {
    clearTokens();
  }
}
