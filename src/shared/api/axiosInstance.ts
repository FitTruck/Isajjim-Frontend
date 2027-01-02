import axios, {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from 'axios';
import { getAccessToken } from '../session/tokenStorage';
import { renewAccessToken, SessionChangedError } from '../session/renewAccessToken';
import { BACKEND_DOMAIN } from '../config/Server';

const api: AxiosInstance = axios.create({
  baseURL: BACKEND_DOMAIN,
  timeout: 10000,
});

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

    let accessToken: string;
    try {
      accessToken = await renewAccessToken(rejectedToken);
    } catch (refreshError) {
      if (refreshError instanceof SessionChangedError) return Promise.reject(error);
      return Promise.reject(refreshError);
    }
    originalRequest.headers.Authorization = `Bearer ${accessToken}`;
    return api(originalRequest);
  },
);

export default api;
