import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
jest.mock('../../utils/Server', () => ({ BACKEND_DOMAIN: 'https://api.test' }));
jest.mock('text-encoding', () => ({}));
jest.mock('../../auth/renewAccessToken', () => ({ renewAccessToken: jest.fn() }));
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

const jwt = (userId: number, issue: number) =>
  ['h', Buffer.from(JSON.stringify({ sub: userId, issue })).toString('base64url'), 's'].join('.');

describe('chatSocket', () => {
  let chatSocket: any;
  let tokens: any;
  let clients: any[];
  let renewAccessToken: any;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetModules();
    for (const level of ['log', 'warn', 'error'] as const) jest.spyOn(console, level).mockImplementation(() => {});
    tokens = require('../../auth/tokenStorage');
    tokens.setTokens(jwt(1, 1), 'r1');
    ({ chatSocket } = require('../chatSocket'));
    ({ renewAccessToken } = require('../../auth/renewAccessToken'));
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
});
