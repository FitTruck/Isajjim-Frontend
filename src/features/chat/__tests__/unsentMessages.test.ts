import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));

const jwt = (userId: number, issue: number) =>
  ['h', Buffer.from(JSON.stringify({ sub: userId, issue })).toString('base64url'), 's'].join('.');

describe('unsentMessages', () => {
  let unsent: any;
  let tokens: any;
  beforeEach(() => {
    jest.resetModules();
    tokens = require('../../../shared/session/tokenStorage');
    tokens.setTokens(jwt(1, 1), 'r1');
    unsent = require('../model/unsentMessages');
  });

  it('keeps failures per room with unique ids until they are retried', () => {
    unsent.addUnsent(7, 'a', 'TEXT');
    unsent.addUnsent(7, 'b', 'TEXT');
    unsent.addUnsent(8, 'c', 'IMAGE');
    const [a, b] = unsent.getUnsent(7);
    expect(a).toMatchObject({ content: 'a', failed: true, senderId: 1, roomId: 7 });
    expect(a.messageId).not.toBe(b.messageId);
    unsent.removeUnsent(7, a.messageId);
    expect(unsent.getUnsent(7)).toEqual([b]);
    expect(unsent.getUnsent(8)).toHaveLength(1);
  });

  it('returns a stable snapshot and notifies subscribers of changes', () => {
    expect(unsent.getUnsent(7)).toBe(unsent.getUnsent(undefined));
    const listener = jest.fn();
    const stop = unsent.subscribeUnsent(listener);
    unsent.addUnsent(7, 'a', 'TEXT');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(unsent.getUnsent(7)).toBe(unsent.getUnsent(7));
    stop();
    unsent.addUnsent(7, 'b', 'TEXT');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('clears on logout but not on token renewal', () => {
    unsent.addUnsent(7, 'a', 'TEXT');
    tokens.setTokens(jwt(1, 2), 'r2');
    expect(unsent.getUnsent(7)).toHaveLength(1);
    tokens.clearTokens();
    expect(unsent.getUnsent(7)).toHaveLength(0);
  });
});
