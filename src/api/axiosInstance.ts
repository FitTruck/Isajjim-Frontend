import axios, {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from 'axios';
import {
  getAccessToken,
  getRefreshToken,
  clearTokens,
} from '../auth/tokenStorage';
import { renewAccessToken, SessionChangedError } from '../auth/renewAccessToken';
import { resetToLogin } from '../auth/navigationRef';
import { BACKEND_DOMAIN } from '../utils/Server';

const api: AxiosInstance = axios.create({
  baseURL: BACKEND_DOMAIN,
  timeout: 10000,
});

// 요청 인터셉터: 모든 요청에 Authorization 헤더 추가
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (__DEV__) {
      (config as any).__startedAt = Date.now();
      console.log(`[API] → ${config.method?.toUpperCase()} ${config.baseURL ?? ''}${config.url}`);
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// 개발용 로깅 인터셉터: API 호출 결과를 logcat(ReactNativeJS 태그)에서 확인 가능
if (__DEV__) {
  api.interceptors.response.use(
    (response: AxiosResponse) => {
      const config = response.config as any;
      const duration = config.__startedAt ? Date.now() - config.__startedAt : '?';
      console.log(
        `[API] ← ${response.status} ${config.method?.toUpperCase()} ${config.baseURL ?? ''}${config.url} (${duration}ms)`,
      );
      return response;
    },
    (error) => {
      const config = error.config as any;
      const duration = config?.__startedAt ? Date.now() - config.__startedAt : '?';
      console.log(
        `[API] ✗ ${error.response?.status ?? 'ERR'} ${config?.method?.toUpperCase()} ${config?.baseURL ?? ''}${config?.url} (${duration}ms) - ${error.message}`,
      );
      return Promise.reject(error);
    },
  );
}

// 응답 인터셉터: 401 발생 시 토큰 재발급 및 원래 요청 재시도
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const header = originalRequest.headers.Authorization;
    const rejectedToken = header ? String(header).replace(/^Bearer /, '') : null;
    const refreshToken = getRefreshToken();

    let accessToken: string;
    try {
      accessToken = await renewAccessToken(rejectedToken);
    } catch (refreshError) {
      if (refreshError instanceof SessionChangedError) return Promise.reject(error);
      if (getRefreshToken() === refreshToken) {
        clearTokens();
        resetToLogin();
      }
      return Promise.reject(refreshError);
    }
    originalRequest.headers.Authorization = `Bearer ${accessToken}`;
    return api(originalRequest);
  },
);

export default api;
