import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
jest.mock('../../utils/Server', () => ({ BACKEND_DOMAIN: 'https://api.test' }));
jest.mock('../navigationRef', () => ({ resetToLogin: jest.fn() }));

const jwt = (issue: number) =>
  ['h', Buffer.from(JSON.stringify({ sub: 1, issue })).toString('base64url'), 's'].join('.');

function setup() {
  jest.resetModules();
  (globalThis as any).__DEV__ = false;
  const axios = require('axios').default ?? require('axios');
  const tokens = require('../tokenStorage');
  const api = require('../../api/axiosInstance').default;
  const { signOut } = require('../signOut');
  const reissue = jest.spyOn(axios, 'post') as any;
  return { tokens, api, signOut, reissue };
}

describe('signOut', () => {
  let ctx: ReturnType<typeof setup>;
  let sent: string[];
  const old = jwt(1);
  const fresh = jwt(2);

  // Accept only the given token, as the backend does after the old one expires.
  function serve(valid: string) {
    ctx.api.defaults.adapter = async (config: any) => {
      sent.push(`${config.method} ${config.url} ${config.headers.Authorization}`);
      if (config.headers.Authorization === `Bearer ${valid}`) {
        return { data: 'ok', status: 200, statusText: '', headers: {}, config };
      }
      throw Object.assign(new Error('401'), { config, response: { status: 401 } });
    };
  }
  const signedOut = () => {
    expect(ctx.tokens.getAccessToken()).toBeNull();
    expect(ctx.tokens.getRefreshToken()).toBeNull();
  };

  beforeEach(() => {
    ctx = setup();
    sent = [];
    ctx.tokens.setTokens(old, 'r1');
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('ends the session on the server before removing the tokens', async () => {
    serve(old);
    await ctx.signOut();
    expect(sent).toEqual([`post /api/v1/auth/logout Bearer ${old}`]);
    signedOut();
  });

  it('renews an expired access token so the server session still ends', async () => {
    ctx.reissue.mockResolvedValue({ data: { data: { accessToken: fresh, refreshToken: 'r2' } } });
    serve(fresh);
    await ctx.signOut();
    expect(sent.at(-1)).toBe(`post /api/v1/auth/logout Bearer ${fresh}`);
    signedOut();
  });

  it('signs out on this device when the session has already expired', async () => {
    ctx.reissue.mockRejectedValue(new Error('expired'));
    serve(fresh);
    await ctx.signOut();
    signedOut();
  });

  it('signs out on this device when the server cannot be reached', async () => {
    ctx.api.defaults.adapter = async (config: any) => { throw Object.assign(new Error('Network Error'), { config }); };
    await ctx.signOut();
    expect(ctx.reissue).not.toHaveBeenCalled();
    signedOut();
  });
});
