import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockLogin = jest.fn<() => Promise<{ idToken: string | null }>>();
const mockPost = jest.fn<(url: string, body: object, options: object) => Promise<unknown>>();
jest.mock('@react-native-seoul/kakao-login', () => ({ login: mockLogin }));
jest.mock('../../../../shared/config/Server', () => ({ BACKEND_DOMAIN: 'https://api.test' }));
jest.mock('axios', () => ({
  __esModule: true,
  default: { post: mockPost, isAxiosError: (error: object) => 'response' in error },
}));

const { loginWithKakaoApp } = require('../kakaoApp') as typeof import('../kakaoApp');
const { postAppLogin } = require('../../api/appLogin') as typeof import('../../api/appLogin');

const kakao = { provider: 'KAKAO', idToken: 'id' } as const;
const needAgreement = { response: { data: { code: 'AUTH-005' } } };

beforeEach(() => {
  [mockLogin, mockPost].forEach(mock => mock.mockReset());
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('카카오톡 앱 로그인', () => {
  it('로그인하면 ID 토큰을 돌려준다', async () => {
    mockLogin.mockResolvedValue({ idToken: 'id' });
    await expect(loginWithKakaoApp()).resolves.toEqual(kakao);
  });

  it.each([
    'user cancelled.',
    'ClientFailed(Cancelled): user cancelled',
    'AuthFailed(AccessDenied): User denied access',
  ])('사용자가 그만두면 취소로 본다: %s', async message => {
    mockLogin.mockRejectedValue(new Error(message));
    await expect(loginWithKakaoApp()).resolves.toBe('canceled');
  });

  it('카카오 설정이 맞지 않으면 웹 로그인으로 넘길 수 있게 알린다', async () => {
    mockLogin.mockRejectedValue(new Error('invalid android_key_hash'));
    await expect(loginWithKakaoApp()).resolves.toBe('unavailable');
    mockLogin.mockResolvedValue({ idToken: null });
    await expect(loginWithKakaoApp()).resolves.toBe('unavailable');
  });
});

describe('앱에서 받은 ID 토큰으로 로그인', () => {
  const session = { accessToken: 'access', refreshToken: 'refresh' };

  it('이미 동의한 회원은 바로 로그인한다', async () => {
    mockPost.mockResolvedValue({ data: { data: session } });
    await expect(postAppLogin(kakao, false)).resolves.toEqual(session);
    expect(mockPost).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/oauth/register',
      { idToken: 'id', termsAgreed: false },
      expect.objectContaining({ params: { provider: 'KAKAO' } }),
    );
  });

  it('Apple로 로그인하면 인증 코드와 이름도 보낸다', async () => {
    mockPost.mockResolvedValue({ data: { data: session } });
    await postAppLogin({ provider: 'APPLE', idToken: 'id', authCode: 'code', name: '홍길동' }, true);
    expect(mockPost).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/oauth/register',
      { idToken: 'id', authCode: 'code', name: '홍길동', termsAgreed: true },
      expect.objectContaining({ params: { provider: 'APPLE' } }),
    );
  });

  it('약관에 동의하지 않은 회원이면 null을 돌려준다', async () => {
    mockPost.mockRejectedValue(needAgreement);
    await expect(postAppLogin(kakao, false)).resolves.toBeNull();
  });

  it('동의한 뒤에도 실패하거나 다른 오류가 나면 오류를 알린다', async () => {
    mockPost.mockRejectedValue(needAgreement);
    await expect(postAppLogin(kakao, true)).rejects.toBe(needAgreement);
    const invalid = { response: { data: { code: 'AUTH-003' } } };
    mockPost.mockRejectedValue(invalid);
    await expect(postAppLogin(kakao, false)).rejects.toBe(invalid);
  });
});
