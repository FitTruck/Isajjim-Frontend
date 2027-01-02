import { beforeEach, expect, it, jest } from '@jest/globals';

const mockSignIn = jest.fn<() => Promise<object>>();
jest.mock('expo-apple-authentication', () => ({
  signInAsync: mockSignIn,
  formatFullName: (name: { familyName: string | null; givenName: string | null }) =>
    `${name.familyName ?? ''}${name.givenName ?? ''}`,
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

const { loginWithAppleApp } = require('../appleApp') as typeof import('../appleApp');

beforeEach(() => {
  mockSignIn.mockReset();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

it('처음 로그인하면 이름까지 돌려준다', async () => {
  mockSignIn.mockResolvedValue({
    identityToken: 'id',
    authorizationCode: 'code',
    fullName: { familyName: '홍', givenName: '길동' },
  });
  await expect(loginWithAppleApp()).resolves.toEqual({
    provider: 'APPLE',
    idToken: 'id',
    authCode: 'code',
    name: '홍길동',
  });
});

it('다시 로그인할 때처럼 이름이 비어 있으면 이름을 보내지 않는다', async () => {
  mockSignIn.mockResolvedValue({
    identityToken: 'id',
    authorizationCode: 'code',
    fullName: { familyName: null, givenName: null },
  });
  await expect(loginWithAppleApp()).resolves.toEqual({ provider: 'APPLE', idToken: 'id', authCode: 'code' });
});

it('사용자가 창을 닫으면 취소로 보고, 다른 오류는 사용할 수 없다고 알린다', async () => {
  mockSignIn.mockRejectedValue({ code: 'ERR_REQUEST_CANCELED' });
  await expect(loginWithAppleApp()).resolves.toBe('canceled');
  mockSignIn.mockRejectedValue({ code: 'ERR_REQUEST_FAILED' });
  await expect(loginWithAppleApp()).resolves.toBe('unavailable');
  mockSignIn.mockResolvedValue({ identityToken: null });
  await expect(loginWithAppleApp()).resolves.toBe('unavailable');
});
