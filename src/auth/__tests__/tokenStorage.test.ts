import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

// Stands in for the iOS Keychain / Android Keystore: it outlives the app, and each write takes time.
const mockKeychain = {
  saved: new Map<string, string>(),
  delay: { set: 0, delete: 0 },
  unreadable: false,
  failNextWrite: false,
};
jest.mock('expo-secure-store', () => {
  const later = (ms: number, apply: () => void) =>
    new Promise<void>((resolve, reject) => setTimeout(() => {
      if (mockKeychain.failNextWrite) {
        mockKeychain.failNextWrite = false;
        reject(new Error('Could not save the value'));
        return;
      }
      apply();
      resolve();
    }, ms));
  return {
    getItem: (key: string) => {
      if (mockKeychain.unreadable) throw new Error('Could not read the value');
      return mockKeychain.saved.get(key) ?? null;
    },
    setItemAsync: (key: string, value: string) =>
      later(mockKeychain.delay.set, () => { mockKeychain.saved.set(key, value); }),
    deleteItemAsync: (key: string) =>
      later(mockKeychain.delay.delete, () => { mockKeychain.saved.delete(key); }),
  };
});

// Restarting the app clears everything in JS memory; only the keychain survives.
function launchApp(): typeof import('../tokenStorage') {
  jest.resetModules();
  return require('../tokenStorage');
}

const settle = () => jest.runAllTimersAsync();

describe('tokenStorage on a phone', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockKeychain.saved.clear();
    mockKeychain.delay = { set: 0, delete: 0 };
    mockKeychain.unreadable = false;
    mockKeychain.failNextWrite = false;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('keeps the user signed in after the app restarts', async () => {
    launchApp().setTokens('access-A', 'refresh-A');
    await settle();

    const app = launchApp();
    expect(app.getAccessToken()).toBe('access-A');
    expect(app.getRefreshToken()).toBe('refresh-A');
  });

  it('stays signed out after logging out and restarting', async () => {
    const app = launchApp();
    app.setTokens('access-A', 'refresh-A');
    await settle();
    app.clearTokens();
    await settle();

    const next = launchApp();
    expect(next.getAccessToken()).toBeNull();
    expect(next.getRefreshToken()).toBeNull();
  });

  it('keeps only the next account when the previous logout finishes saving last', async () => {
    mockKeychain.delay = { set: 1, delete: 50 };
    const app = launchApp();
    app.setTokens('access-A', 'refresh-A');
    app.clearTokens();
    app.setTokens('access-B', 'refresh-B');
    await settle();

    const next = launchApp();
    expect(next.getAccessToken()).toBe('access-B');
    expect(next.getRefreshToken()).toBe('refresh-B');
  });

  it('signs out at once after a restart, before the keychain finishes deleting', async () => {
    launchApp().setTokens('access-A', 'refresh-A');
    await settle();
    mockKeychain.delay.delete = 50;

    const app = launchApp();
    app.clearTokens();
    expect(app.getAccessToken()).toBeNull();
    expect(app.getRefreshToken()).toBeNull();
  });

  it('keeps a login made right after a restart instead of the saved account', async () => {
    launchApp().setTokens('access-A', 'refresh-A');
    await settle();

    const app = launchApp();
    app.setTokens('access-B', 'refresh-B');
    expect(app.getAccessToken()).toBe('access-B');
    expect(app.getRefreshToken()).toBe('refresh-B');
  });

  it('starts signed out instead of crashing when the keychain cannot be read', async () => {
    launchApp().setTokens('access-A', 'refresh-A');
    await settle();
    mockKeychain.unreadable = true;

    const app = launchApp();
    expect(app.getAccessToken()).toBeNull();
    expect(app.getRefreshToken()).toBeNull();
  });

  it('keeps saving later logins after one keychain write fails', async () => {
    mockKeychain.failNextWrite = true;
    const app = launchApp();
    app.setTokens('access-A', 'refresh-A');
    await settle();
    app.setTokens('access-B', 'refresh-B');
    await settle();

    const next = launchApp();
    expect(next.getAccessToken()).toBe('access-B');
    expect(next.getRefreshToken()).toBe('refresh-B');
  });
});
