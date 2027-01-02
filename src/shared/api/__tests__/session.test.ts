import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
jest.mock('../../config/Server', () => ({ BACKEND_DOMAIN: 'https://api.test' }));
jest.mock('../../navigation/navigationRef', () => ({ resetToLogin: jest.fn() }));

const jwt = (userId: number, issue: number) =>
  ['h', Buffer.from(JSON.stringify({ sub: userId, issue })).toString('base64url'), 's'].join('.');

function setup() {
  jest.resetModules();
  (globalThis as any).__DEV__ = false;
  const axios = require('axios').default ?? require('axios');
  const tokens = require('../../session/tokenStorage');
  const { renewAccessToken } = require('../../session/renewAccessToken');
  const api = require('../axiosInstance').default;
  const { resetToLogin } = require('../../navigation/navigationRef');
  const reissue = jest.spyOn(axios, 'post') as any;
  return { axios, tokens, renewAccessToken, api, resetToLogin, reissue };
}

const reissued = (accessToken: string, refreshToken: string) => ({ data: { data: { accessToken, refreshToken } } });

function serve(ctx: ReturnType<typeof setup>, valid: string) {
  const sent: string[] = [];
  ctx.api.defaults.adapter = async (config: any) => {
    sent.push(config.headers.Authorization);
    if (config.headers.Authorization === `Bearer ${valid}`) {
      return { data: 'ok', status: 200, statusText: '', headers: {}, config };
    }
    throw Object.assign(new Error('401'), { config, response: { status: 401 } });
  };
  return sent;
}

describe('session renewal', () => {
  let ctx: ReturnType<typeof setup>;
  const old = jwt(1, 1);
  const fresh = jwt(1, 2);
  beforeEach(() => {
    ctx = setup();
    ctx.tokens.setTokens(old, 'r1');
  });

  it('uses a refresh token once when HTTP and chat renew at the same time', async () => {
    ctx.reissue.mockResolvedValue(reissued(fresh, 'r2'));
    serve(ctx, fresh);
    const results = await Promise.all([ctx.api.get('/a'), ctx.api.get('/b'), ctx.renewAccessToken(old)]);
    expect(ctx.reissue).toHaveBeenCalledTimes(1);
    expect(results[0].data).toBe('ok');
    expect(results[1].data).toBe('ok');
    expect(results[2]).toBe(fresh);
    expect(ctx.tokens.getRefreshToken()).toBe('r2');
  });

  it('retries a late 401 with a token that was already renewed', async () => {
    ctx.tokens.setTokens(fresh, 'r2');
    await expect(ctx.renewAccessToken(old)).resolves.toBe(fresh);
    expect(ctx.reissue).not.toHaveBeenCalled();
  });

  it('never resends a request as another user', async () => {
    const other = jwt(2, 1);
    ctx.api.defaults.adapter = async (config: any) => {
      ctx.tokens.setTokens(other, 'other');
      throw Object.assign(new Error('401'), { config, response: { status: 401 } });
    };
    await expect(ctx.api.get('/a')).rejects.toThrow('401');
    expect(ctx.reissue).not.toHaveBeenCalled();
    expect(ctx.tokens.getAccessToken()).toBe(other);
  });

  it('does not overwrite a login that happened during renewal', async () => {
    const other = jwt(2, 1);
    ctx.reissue.mockImplementation(async () => {
      ctx.tokens.setTokens(other, 'other');
      return reissued(fresh, 'r2');
    });
    serve(ctx, fresh);
    await expect(ctx.api.get('/a')).rejects.toThrow();
    expect(ctx.tokens.getAccessToken()).toBe(other);
    expect(ctx.resetToLogin).not.toHaveBeenCalled();
  });

  it.each([503, 429, undefined])('keeps the session on temporary refresh failure (%s)', async status => {
    const failure = new ctx.axios.AxiosError('temporary');
    if (status) failure.response = { status };
    ctx.reissue.mockRejectedValue(failure);
    serve(ctx, fresh);
    await expect(ctx.api.get('/a')).rejects.toBe(failure);
    expect(ctx.tokens.getAccessToken()).toBe(old);
    expect(ctx.tokens.getRefreshToken()).toBe('r1');
    expect(ctx.resetToLogin).not.toHaveBeenCalled();
    expect(ctx.reissue).toHaveBeenCalledWith('https://api.test/api/v1/users/reissue', { refreshToken: 'r1' }, { timeout: 10000 });
  });

  it('logs out once when renewal is rejected', async () => {
    const expired = new ctx.axios.AxiosError('expired');
    expired.response = { status: 401 };
    ctx.reissue.mockRejectedValue(expired);
    serve(ctx, fresh);
    const results = await Promise.allSettled([ctx.api.get('/a'), ctx.api.get('/b')]);
    expect(results.map(r => r.status)).toEqual(['rejected', 'rejected']);
    expect(ctx.tokens.getAccessToken()).toBeNull();
    expect(ctx.resetToLogin).toHaveBeenCalledTimes(1);
  });

  it('clears the session if the chat connection alone discovers an invalid refresh token', async () => {
    const invalid = new ctx.axios.AxiosError('invalid refresh token');
    invalid.response = { status: 401 };
    ctx.reissue.mockRejectedValue(invalid);
    await expect(ctx.renewAccessToken(old)).rejects.toBe(invalid);
    expect(ctx.tokens.getRefreshToken()).toBeNull();
    expect(ctx.resetToLogin).toHaveBeenCalledTimes(1);
  });

  it('does not renew again when the retried request also gets 401', async () => {
    ctx.reissue.mockResolvedValue(reissued(fresh, 'r2'));
    const sent = serve(ctx, 'never valid');
    await expect(ctx.api.get('/a')).rejects.toThrow('401');
    expect(ctx.reissue).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2);
  });

  it('sends a signed-out 401 to login', async () => {
    ctx.tokens.clearTokens();
    serve(ctx, fresh);
    await expect(ctx.api.get('/a')).rejects.toThrow();
    expect(ctx.resetToLogin).toHaveBeenCalledTimes(1);
    expect(ctx.reissue).not.toHaveBeenCalled();
  });
});
