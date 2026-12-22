import api from '../api/axiosInstance';
import { clearTokens } from './tokenStorage';

const LOGOUT_TIMEOUT_MS = 5_000;

/**
 * Ends the session on the server, so copied tokens stop working, and then on this device.
 * The user is signed out here even when the server cannot be reached.
 */
export async function signOut(): Promise<void> {
  try {
    await api.post('/api/v1/auth/logout', undefined, { timeout: LOGOUT_TIMEOUT_MS });
  } catch {
    console.warn('[Auth] 서버 로그아웃 실패');
  } finally {
    clearTokens();
  }
}
