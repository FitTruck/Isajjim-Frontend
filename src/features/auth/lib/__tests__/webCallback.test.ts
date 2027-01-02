import { describe, expect, it } from '@jest/globals';
import { readWebCallbackTokens, stripWebCallbackQuery } from '../webCallback';

describe('web navigation', () => {
  it.each(['/oauth2/callback', '/oauth2/callback/'])('keeps credentials out of the route for %s', path => {
    expect(stripWebCallbackQuery(path + '?accessToken=a&refreshToken=b')).toBe(path);
  });

  it('preserves payment callback parameters', () => {
    const path = '/partner/credits/charge/success?orderId=123&amount=1000';
    expect(stripWebCallbackQuery(path)).toBe(path);
  });
});

describe('web OAuth callback', () => {
  const tokens = { accessToken: 'access', refreshToken: 'refresh' };
  const query = '?accessToken=old&refreshToken=old-refresh';

  it('reads both tokens from the fragment', () => {
    expect(readWebCallbackTokens({ hash: '#accessToken=access&refreshToken=refresh', search: '' })).toEqual(tokens);
  });

  it('accepts the legacy query when there is no fragment', () => {
    expect(readWebCallbackTokens({ hash: '', search: '?refreshToken=refresh&accessToken=access' })).toEqual(tokens);
  });

  it('prefers the complete fragment over the legacy query', () => {
    expect(readWebCallbackTokens({ hash: '#accessToken=access&refreshToken=refresh', search: query })).toEqual(tokens);
  });

  it.each([
    '#accessToken=access',
    '#refreshToken=refresh',
    '#accessToken=access&refreshToken=',
    '#accessToken=a&accessToken=b&refreshToken=refresh',
    '#error=oauth2_login_failed',
  ])('does not fall back to query tokens for an invalid fragment %s', hash => {
    expect(readWebCallbackTokens({ hash, search: query })).toBeNull();
  });

  it('rejects an incomplete legacy query', () => {
    expect(readWebCallbackTokens({ hash: '', search: '?accessToken=access' })).toBeNull();
  });
});
