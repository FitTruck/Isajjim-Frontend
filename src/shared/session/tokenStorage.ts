import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const REDIRECT_PATH_KEY = 'redirectPath';
const LAST_PROVIDER_KEY = 'lastProvider';

const memoryStore: Record<string, string> = {};

const SAVED_KEYS = [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY];
let restored = false;

function restore() {
  if (restored) return;
  restored = true;
  try {
    for (const key of SAVED_KEYS) {
      const value = SecureStore.getItem(key);
      if (value !== null) memoryStore[key] = value;
    }
  } catch {
    console.warn('[Auth] 저장된 로그인 정보를 읽지 못함');
  }
}

let writes: Promise<void> = Promise.resolve();

function save(key: string, value: string | null) {
  writes = writes
    .then(() => value === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, value))
    .catch(() => console.warn('[Auth] 로그인 정보 저장 실패'));
}

const store = {
  get: (key: string): string | null => {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    restore();
    return memoryStore[key] ?? null;
  },
  set: (key: string, value: string): void => {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
    } else {
      restore();
      memoryStore[key] = value;
      if (SAVED_KEYS.includes(key)) save(key, value);
    }
  },
  remove: (key: string): void => {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
    } else {
      restore();
      delete memoryStore[key];
      if (SAVED_KEYS.includes(key)) save(key, null);
    }
  },
};

export const getAccessToken = (): string | null => store.get(ACCESS_TOKEN_KEY);
export const getRefreshToken = (): string | null => store.get(REFRESH_TOKEN_KEY);

const sessionListeners = new Set<() => void>();

export function subscribeSession(listener: () => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

export const setTokens = (accessToken: string, refreshToken: string): void => {
  store.set(ACCESS_TOKEN_KEY, accessToken);
  store.set(REFRESH_TOKEN_KEY, refreshToken);
  sessionListeners.forEach(listener => listener());
};

export const clearTokens = (): void => {
  store.remove(ACCESS_TOKEN_KEY);
  store.remove(REFRESH_TOKEN_KEY);
  sessionListeners.forEach(listener => listener());
};

export const setRedirectPath = (path: string): void => store.set(REDIRECT_PATH_KEY, path);
export const getRedirectPath = (): string | null => store.get(REDIRECT_PATH_KEY);
export const clearRedirectPath = (): void => store.remove(REDIRECT_PATH_KEY);

export const setLastProvider = (provider: string): void => store.set(LAST_PROVIDER_KEY, provider);
export const getLastProvider = (): string | null => store.get(LAST_PROVIDER_KEY);

export function subscribeUserChange(listener: () => void) {
  let owner = getMyUserId();
  return subscribeSession(() => {
    const next = getMyUserId();
    if (next === owner && getAccessToken()) return;
    owner = next;
    listener();
  });
}

function readPayload(token: string | null): { sub?: unknown; exp?: unknown } | null {
  if (!token) return null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      Array.from(atob(base64))
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export const getMyUserId = (token = getAccessToken()): number | null => {
  const sub = readPayload(token)?.sub;
  return sub != null ? Number(sub) : null;
};

/** 만료 시각을 읽을 수 없으면 남은 것으로 본다. */
export const expiresWithin = (token: string | null, ms: number): boolean => {
  const exp = readPayload(token)?.exp;
  return typeof exp === 'number' && exp * 1000 <= Date.now() + ms;
};
