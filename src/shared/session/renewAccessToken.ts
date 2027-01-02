import axios from 'axios';
import { BACKEND_DOMAIN } from '../config/Server';
import { clearTokens, getAccessToken, getMyUserId, getRefreshToken, setTokens } from './tokenStorage';
import { resetToLogin } from '../navigation/navigationRef';

export class SessionChangedError extends Error {
  constructor() {
    super('Session changed');
    this.name = 'SessionChangedError';
  }
}

let inFlight: { refreshToken: string; request: Promise<string> } | null = null;

async function reissue(refreshToken: string): Promise<string> {
  const response = await axios.post(`${BACKEND_DOMAIN}/api/v1/users/reissue`, { refreshToken }, { timeout: 10000 })
    .catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401 && getRefreshToken() === refreshToken) {
        clearTokens();
        resetToLogin();
      }
      throw error;
    });
  const { accessToken, refreshToken: nextRefreshToken } = response.data.data;
  if (getRefreshToken() !== refreshToken) throw new SessionChangedError();
  setTokens(accessToken, nextRefreshToken);
  return accessToken;
}

export async function renewAccessToken(rejectedToken: string | null): Promise<string> {
  const accessToken = getAccessToken();
  const refreshToken = getRefreshToken();
  if (!accessToken || !refreshToken) {
    clearTokens();
    resetToLogin();
    throw new Error('No session to renew');
  }

  if (rejectedToken !== accessToken) {
    const userId = getMyUserId(accessToken);
    if (rejectedToken && (userId == null || userId !== getMyUserId(rejectedToken))) throw new SessionChangedError();
    return accessToken;
  }

  if (inFlight?.refreshToken !== refreshToken) {
    const current = { refreshToken, request: reissue(refreshToken) };
    inFlight = current;
    const clear = () => { if (inFlight === current) inFlight = null; };
    current.request.then(clear, clear);
  }
  return inFlight!.request;
}
