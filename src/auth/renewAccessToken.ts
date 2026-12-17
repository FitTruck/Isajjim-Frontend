import axios from 'axios';
import { BACKEND_DOMAIN } from '../utils/Server';
import { getAccessToken, getMyUserId, getRefreshToken, setTokens } from './tokenStorage';

export class SessionChangedError extends Error {
  constructor() {
    super('Session changed');
    this.name = 'SessionChangedError';
  }
}

let inFlight: { refreshToken: string; request: Promise<string> } | null = null;

async function reissue(refreshToken: string): Promise<string> {
  // Authorization 헤더 없이 refreshToken만 body로 전달
  const response = await axios.post(`${BACKEND_DOMAIN}/api/v1/users/reissue`, { refreshToken });
  const { accessToken, refreshToken: nextRefreshToken } = response.data.data;
  if (getRefreshToken() !== refreshToken) throw new SessionChangedError();
  setTokens(accessToken, nextRefreshToken);
  return accessToken;
}

/**
 * Returns a token to use in place of one the server rejected.
 * HTTP and chat share one request so a refresh token is never sent twice.
 */
export async function renewAccessToken(rejectedToken: string | null): Promise<string> {
  const accessToken = getAccessToken();
  const refreshToken = getRefreshToken();
  if (!accessToken || !refreshToken) throw new Error('No session to renew');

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
