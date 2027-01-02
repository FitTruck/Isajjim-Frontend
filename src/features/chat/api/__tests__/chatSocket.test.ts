import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
jest.mock('../../../../shared/config/Server', () => ({ BACKEND_DOMAIN: 'https://api.test' }));
jest.mock('text-encoding', () => ({}));
jest.mock('../../../../shared/session/renewAccessToken', () => ({ renewAccessToken: jest.fn() }));
jest.mock('@stomp/stompjs', () => {
  class Client {
    static all: Client[] = [];
    connected = false;
    connectHeaders: Record<string, string> = {};
    reconnectDelay = 0;
    publish = jest.fn();
    subscribe = jest.fn(() => ({ unsubscribe: jest.fn() }));
    activate = jest.fn();
    deactivate = jest.fn(() => { this.connected = false; });
    beforeConnect?: (client: Client) => void;
    onConnect?: () => void;
    onStompError?: (frame: unknown) => Promise<void>;
    constructor(config: object) {
      Object.assign(this, config);
      Client.all.push(this);
    }
    connect() {
      this.beforeConnect?.(this);
      this.connected = true;
      this.onConnect?.();
    }
  }
  return { Client };
});

const jwt = (userId: number, issue: number, exp?: number) =>
  ['h', Buffer.from(JSON.stringify({ sub: userId, issue, exp })).toString('base64url'), 's'].join('.');
const inSeconds = (seconds: number) => Math.floor(Date.now() / 1000) + seconds;

describe('chatSocket', () => {
  let chatSocket: any;
  let tokens: any;
  let clients: any[];
  let renewAccessToken: any;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetModules();
    for (const level of ['log', 'warn', 'error'] as const) jest.spyOn(console, level).mockImplementation(() => {});
    tokens = require('../../../../shared/session/tokenStorage');
    tokens.setTokens(jwt(1, 1), 'r1');
    ({ chatSocket } = require('../chatSocket'));
    ({ renewAccessToken } = require('../../../../shared/session/renewAccessToken'));
    clients = require('@stomp/stompjs').Client.all;
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('reconnects with the current token', () => {
    chatSocket.subscribe('/room', jest.fn());
    clients[0].connect();
    expect(clients[0].connectHeaders.Authorization).toBe(`Bearer ${jwt(1, 1)}`);
    tokens.setTokens(jwt(1, 2), 'r2');
    clients[0].connect();
    expect(clients[0].connectHeaders.Authorization).toBe(`Bearer ${jwt(1, 2)}`);
  });

  it('reports every new subscription so that missed messages can be fetched', () => {
    const subscribed = jest.fn();
    const leave = chatSocket.subscribe('/room', jest.fn(), subscribed);
    expect(subscribed).not.toHaveBeenCalled();
    clients[0].connect();
    expect(clients[0].subscribe).toHaveBeenCalledTimes(1);
    expect(subscribed).toHaveBeenCalledTimes(1);
    clients[0].connect();
    expect(subscribed).toHaveBeenCalledTimes(2);
    leave();
    clients[0].connect();
    expect(subscribed).toHaveBeenCalledTimes(2);
  });

  it('subscribes before reporting it when the connection is already open', () => {
    chatSocket.subscribe('/user', jest.fn());
    expect(chatSocket.connected).toBe(false);
    clients[0].connect();
    expect(chatSocket.connected).toBe(true);
    const calls = clients[0].subscribe.mock.calls;
    const subscribed = jest.fn(() => { expect(calls.at(-1)[0]).toBe('/room'); });
    chatSocket.subscribe('/room', jest.fn(), subscribed);
    expect(subscribed).toHaveBeenCalledTimes(1);
  });

  it('renews the token it connected with after a 401', async () => {
    chatSocket.subscribe('/room', jest.fn());
    clients[0].connect();
    renewAccessToken.mockResolvedValue(jwt(1, 2));
    await clients[0].onStompError({ headers: { message: '401 expired' } });
    expect(renewAccessToken).toHaveBeenCalledWith(jwt(1, 1));
    expect(clients).toHaveLength(2);
    expect(clients[1].activate).toHaveBeenCalled();
  });

  it('delivers a queued message after the room is closed, then disconnects', () => {
    const leave = chatSocket.subscribe('/room', jest.fn());
    const failed = jest.fn();
    chatSocket.send(7, 'hello', 'TEXT', failed);
    leave();
    expect(clients[0].deactivate).not.toHaveBeenCalled();
    clients[0].connect();
    expect(clients[0].publish).toHaveBeenCalledTimes(1);
    expect(clients[0].deactivate).toHaveBeenCalled();
    jest.advanceTimersByTime(8000);
    expect(failed).not.toHaveBeenCalled();
  });

  it('reports a queued message that times out after the room is closed', () => {
    const leave = chatSocket.subscribe('/room', jest.fn());
    const failed = jest.fn();
    chatSocket.send(7, 'hello', 'TEXT', failed);
    leave();
    jest.advanceTimersByTime(8000);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(clients[0].deactivate).toHaveBeenCalled();
    expect(clients[0].publish).not.toHaveBeenCalled();
  });

  it('never sends a queued message as the next user', () => {
    chatSocket.subscribe('/room', jest.fn());
    const failed = jest.fn();
    chatSocket.send(7, 'private', 'TEXT', failed);
    tokens.clearTokens();
    tokens.setTokens(jwt(2, 1), 'other');
    chatSocket.subscribe('/room', jest.fn());
    clients.at(-1).connect();
    jest.advanceTimersByTime(8000);
    expect(clients.flatMap(client => client.publish.mock.calls)).toEqual([]);
    expect(failed).not.toHaveBeenCalled();
  });

  it('keeps the queue and connection when the same user renews a token', () => {
    chatSocket.subscribe('/room', jest.fn());
    chatSocket.send(7, 'hello');
    tokens.setTokens(jwt(1, 2), 'r2');
    clients[0].connect();
    expect(clients).toHaveLength(1);
    expect(clients[0].publish).toHaveBeenCalledTimes(1);
  });

  describe('when the token of an open connection has expired', () => {
    let leave: () => void;
    let renewed: string;
    let finishRenewal: () => void;
    let failRenewal: (error: Error) => void;
    const settle = () => jest.advanceTimersByTimeAsync(0);
    const published = () => clients.map(client => client.publish.mock.calls.map(([frame]: any) => JSON.parse(frame.body).content));

    beforeEach(() => {
      tokens.setTokens(jwt(1, 1, inSeconds(60)), 'r1');
      leave = chatSocket.subscribe('/room', jest.fn());
      clients[0].connect();
      jest.advanceTimersByTime(60_000);
      renewed = jwt(1, 2, inSeconds(3600));
      const renewal = new Promise<string>((resolve, reject) => {
        finishRenewal = () => { tokens.setTokens(renewed, 'r2'); resolve(renewed); };
        failRenewal = reject;
      });
      renewAccessToken.mockReturnValue(renewal);
    });

    it('sends the message once, on a new connection with the renewed token', async () => {
      const failed = jest.fn();
      chatSocket.send(7, 'hello', 'TEXT', failed);
      finishRenewal();
      await settle();
      expect(clients).toHaveLength(2);
      expect(clients[0].deactivate).toHaveBeenCalled();
      clients[1].connect();
      expect(clients[1].connectHeaders.Authorization).toBe(`Bearer ${renewed}`);
      expect(clients[1].subscribe).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(8000);
      expect(published()).toEqual([[], ['hello']]);
      expect(failed).not.toHaveBeenCalled();
      chatSocket.send(7, 'next');
      expect(published()).toEqual([[], ['hello', 'next']]);
    });

    it('sends messages written during one renewal once each, in order', async () => {
      chatSocket.send(7, 'first');
      chatSocket.send(7, 'second');
      finishRenewal();
      await settle();
      chatSocket.send(7, 'third');
      expect(clients).toHaveLength(2);
      clients[1].connect();
      await jest.advanceTimersByTimeAsync(8000);
      expect(published()).toEqual([[], ['first', 'second', 'third']]);
    });

    it('checks the token of the connection, not one renewed since', async () => {
      tokens.setTokens(renewed, 'r2');
      renewAccessToken.mockResolvedValue(renewed);
      chatSocket.send(7, 'hello');
      await settle();
      clients.at(-1).connect();
      expect(published()).toEqual([[], ['hello']]);
    });

    it('replaces a connection whose token was renewed even if the device clock is behind', async () => {
      jest.setSystemTime(Date.now() - 60_000);
      tokens.setTokens(renewed, 'r2');
      renewAccessToken.mockResolvedValue(renewed);
      chatSocket.send(7, 'hello');
      await settle();
      clients.at(-1).connect();
      expect(published()).toEqual([[], ['hello']]);
    });

    it('reports the message once when the renewal fails', async () => {
      const failed = jest.fn();
      chatSocket.send(7, 'hello', 'TEXT', failed);
      failRenewal(new Error('offline'));
      await jest.advanceTimersByTimeAsync(7999);
      expect(failed).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(8000);
      expect(failed).toHaveBeenCalledTimes(1);
      expect(published().flat()).toEqual([]);
    });

    it('does not send a message already reported as failed when the renewal finishes late', async () => {
      const failed = jest.fn();
      chatSocket.send(7, 'hello', 'TEXT', failed);
      await jest.advanceTimersByTimeAsync(8000);
      finishRenewal();
      await settle();
      clients.at(-1).connect();
      expect(failed).toHaveBeenCalledTimes(1);
      expect(published().flat()).toEqual([]);
    });

    it('still delivers after the room is closed, then disconnects', async () => {
      chatSocket.send(7, 'hello');
      leave();
      finishRenewal();
      await settle();
      clients[1].connect();
      expect(published()).toEqual([[], ['hello']]);
      expect(clients[1].deactivate).toHaveBeenCalled();
    });

    it('never sends the message as the next user', async () => {
      chatSocket.send(7, 'private');
      tokens.clearTokens();
      tokens.setTokens(jwt(2, 1, inSeconds(3600)), 'other');
      chatSocket.subscribe('/room', jest.fn());
      failRenewal(new Error('Session changed'));
      await settle();
      clients.at(-1).connect();
      await jest.advanceTimersByTimeAsync(8000);
      expect(published().flat()).toEqual([]);
    });
  });

  it.each([
    ['is about to expire', 3, []],
    ['is still valid', 60, ['hello']],
  ])('sends at once only on a token with time left: %s', (_, seconds, sent) => {
    tokens.setTokens(jwt(1, 1, inSeconds(seconds)), 'r1');
    renewAccessToken.mockReturnValue(new Promise(() => {}));
    chatSocket.subscribe('/room', jest.fn());
    clients[0].connect();
    chatSocket.send(7, 'hello');
    expect(clients[0].publish.mock.calls.map(([frame]: any) => JSON.parse(frame.body).content)).toEqual(sent);
  });
});
