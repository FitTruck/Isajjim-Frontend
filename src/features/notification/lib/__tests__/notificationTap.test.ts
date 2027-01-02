import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

type Listener = (response: any) => void;

const mockNative = {
  last: null as any,
  listeners: new Set<Listener>(),
  token: 'token' as string | null,
};

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo', () => ({ requireNativeModule: jest.fn() }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  getLastNotificationResponse: () => mockNative.last,
  clearLastNotificationResponse: () => { mockNative.last = null; },
  addNotificationResponseReceivedListener: (listener: Listener) => {
    mockNative.listeners.add(listener);
    return { remove: () => mockNative.listeners.delete(listener) };
  },
}));
jest.mock('../notificationPreferences', () => ({}));
const mockApi = { get: jest.fn<(url: string, config: any) => Promise<any>>(), put: jest.fn<(url: string) => Promise<any>>() };
jest.mock('../../../../shared/api/axiosInstance', () => mockApi);
jest.mock('../../../../shared/session/tokenStorage', () => ({
  getAccessToken: () => mockNative.token,
  setRedirectPath: () => {},
}));

const HOME = { index: 0, routes: [{ name: 'Main' }] };
const chatOverHome = (roomId: number, targetName = '이사 업체') => ({
  index: 1,
  routes: [{ name: 'Main' }, { name: 'ChatRoom', params: { roomId, targetName } }],
});

const detailOverHome = (quoteRequestId: number) => ({
  index: 1,
  routes: [{ name: 'Main' }, { name: 'EstimateDetail', params: { quoteRequestId } }],
});

const response = (data: Record<string, unknown> | null, date = 1, identifier = 'a') => ({
  notification: { date, request: { identifier, content: { title: '이사 업체', data } } },
});
const tapped = (roomId: unknown, date = 1) => response({ roomId }, date);
const quoteTapped = (quoteRequestId: unknown, target = 'CUSTOMER') =>
  response({ type: 'QUOTE_SENT', target, quoteRequestId });

function launch(last: any = null) {
  jest.resetModules();
  mockNative.last = last;
  mockNative.listeners.clear();
  const { setupNotificationTapHandler } = require('../fcm');
  const { navigationRef, takeStartState, resetToLogin } = require('../../../../shared/navigation/navigationRef');
  const navigate = jest.fn();
  const show = (name: string) => {
    navigationRef.current = { isReady: () => true, getCurrentRoute: () => ({ name }), navigate, reset: () => {} };
  };
  return { setup: setupNotificationTapHandler as () => () => void, takeStartState, resetToLogin, navigate, show };
}

const tap = (response: any) => {
  mockNative.last = response;
  mockNative.listeners.forEach(listener => listener(response));
};

const stored = (notificationId: number, fields: Record<string, unknown> = {}) => ({
  notificationId, type: 'QUOTE_SENT', title: '견적 도착', body: '가 이사에서 견적을 보냈습니다.', quoteRequestId: 12, read: false, createdDate: '', ...fields,
});
const list = (...notifications: unknown[]) => { mockApi.get.mockResolvedValue({ data: { data: { notifications, hasNext: false } } }); };
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

beforeEach(() => {
  mockNative.token = 'token';
  mockApi.get.mockReset();
  mockApi.put.mockReset().mockResolvedValue({});
  list();
});

describe('종료된 앱을 알림으로 열 때', () => {
  it('리스너 등록 전에 누른 알림이면 홈 위에 채팅방을 연다', () => {
    const app = launch(tapped(7));
    app.setup();
    expect(app.takeStartState()).toEqual(chatOverHome(7));
  });

  it('내비게이션이 준비되기 전에 도착한 알림도 버리지 않는다', () => {
    const app = launch();
    app.setup();
    tap(tapped(7));
    expect(app.takeStartState()).toEqual(chatOverHome(7));
  });

  it('스플래시 화면에서 도착한 알림은 스플래시가 끝날 때 연다', () => {
    const app = launch();
    app.setup();
    app.show('Splash');
    tap(tapped(7));
    expect(app.navigate).not.toHaveBeenCalled();
    expect(app.takeStartState()).toEqual(chatOverHome(7));
  });

  it('같은 알림이 저장된 응답과 이벤트로 모두 와도 한 번만 연다', () => {
    const chat = tapped(7);
    const app = launch(chat);
    app.setup();
    expect(app.takeStartState()).toEqual(chatOverHome(7));
    app.show('Main');
    tap(chat);
    expect(app.navigate).not.toHaveBeenCalled();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('처리한 알림은 핸들러를 다시 등록해도 열지 않는다', () => {
    const app = launch(tapped(7));
    app.setup()();
    app.takeStartState();
    app.setup();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('로그아웃 상태면 홈만 연다', () => {
    mockNative.token = null;
    const app = launch(tapped(7));
    app.setup();
    mockNative.token = 'token';
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('스플래시가 끝나기 전에 로그아웃되면 홈만 연다', () => {
    const app = launch(tapped(7));
    app.setup();
    mockNative.token = null;
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('스플래시 중에 로그인 화면으로 돌아가면 나중에 로그인해도 열지 않는다', () => {
    const app = launch(tapped(7));
    app.setup();
    app.show('Splash');
    app.resetToLogin();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it.each([undefined, 0, -1, 1.5, 'abc'])('roomId가 %s이면 홈만 연다', roomId => {
    const app = launch(tapped(roomId));
    app.setup();
    expect(app.takeStartState()).toEqual(HOME);
  });
});

describe('종료된 앱을 견적 알림으로 열 때', () => {
  it('홈 위에 견적 상세를 연다', () => {
    const app = launch(quoteTapped('12'));
    app.setup();
    expect(app.takeStartState()).toEqual(detailOverHome(12));
  });

  it('로그인 화면으로 돌아가면 나중에 로그인해도 열지 않는다', () => {
    const app = launch(quoteTapped('12'));
    app.setup();
    app.show('Splash');
    app.resetToLogin();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('업체로서 받은 알림이면 홈만 연다', () => {
    const app = launch(quoteTapped('12', 'PARTNER'));
    app.setup();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it.each([undefined, 0, 'abc'])('quoteRequestId가 %s이면 홈만 연다', id => {
    const app = launch(quoteTapped(id));
    app.setup();
    expect(app.takeStartState()).toEqual(HOME);
  });

  it('data가 없는 알림이면 홈만 연다', () => {
    const app = launch(response(null));
    app.setup();
    expect(app.takeStartState()).toEqual(HOME);
  });
});

describe('실행 중인 앱에서 알림을 누를 때', () => {
  it('견적 알림이면 보던 화면 위에 견적 상세를 연다', () => {
    const app = launch();
    app.setup();
    app.show('Settings');
    tap(quoteTapped('12'));
    expect(app.navigate.mock.calls).toEqual([['EstimateDetail', { quoteRequestId: 12 }]]);
  });

  it('업체로서 받은 견적 알림은 열지 않는다', () => {
    const app = launch();
    app.setup();
    app.show('Main');
    tap(quoteTapped('12', 'PARTNER'));
    expect(app.navigate).not.toHaveBeenCalled();
  });

  it('업체 채팅 알림은 고객용 채팅방으로 열지 않는다', () => {
    const app = launch();
    app.setup();
    app.show('Main');
    tap(response({ roomId: '7', target: 'PARTNER' }));
    expect(app.navigate).not.toHaveBeenCalled();
  });

  it('보던 화면 위에 채팅방을 연다', () => {
    const app = launch();
    app.setup();
    app.show('Settings');
    tap(tapped('7'));
    expect(app.navigate.mock.calls).toEqual([['ChatRoom', { roomId: 7, targetName: '이사 업체' }]]);
  });

  it('다른 알림이면 식별자가 같아도 다시 연다', () => {
    const app = launch();
    app.setup();
    app.show('Main');
    tap(tapped(7, 1));
    tap(tapped(7, 2));
    expect(app.navigate).toHaveBeenCalledTimes(2);
  });

  it('로그아웃 상태면 열지 않는다', () => {
    mockNative.token = null;
    const app = launch();
    app.setup();
    app.show('Main');
    tap(tapped(7));
    expect(app.navigate).not.toHaveBeenCalled();
  });
});

describe('누른 알림을 읽음으로 바꿀 때', () => {
  const quote = (body: string | null = '가 이사에서 견적을 보냈습니다.', data: Record<string, unknown> = {}) => {
    const push = response({ type: 'QUOTE_SENT', target: 'CUSTOMER', quoteRequestId: '12', ...data });
    const { request } = push.notification;
    return { notification: { ...push.notification, request: { ...request, content: { ...request.content, body } } } };
  };
  const readIds = () => mockApi.put.mock.calls.map(([url]) => url);
  const open = () => {
    const app = launch();
    app.setup();
    app.show('Main');
    return app;
  };
  let warn: ReturnType<typeof jest.spyOn>;
  beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { warn.mockRestore(); });

  it('종류, 견적 요청, 내용이 같은 안 읽은 알림을 모두 바꾼다', async () => {
    list(
      stored(9), stored(8), stored(7, { read: true }), stored(6, { body: '나 이사에서 견적을 보냈습니다.' }),
      stored(5, { type: 'PRICE_CHANGE_PROPOSED' }), stored(4, { quoteRequestId: 13 }), stored(3, { quoteRequestId: null }),
    );
    open();
    tap(quote());
    await settle();
    expect(readIds()).toEqual(['/api/v1/notifications/9/read', '/api/v1/notifications/8/read']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('앱을 켠 알림도 바꾼다', async () => {
    list(stored(9));
    launch(quote()).setup();
    await settle();
    expect(readIds()).toEqual(['/api/v1/notifications/9/read']);
  });

  it('내용이 없는 푸시면 가장 최근 알림 하나만 바꾼다', async () => {
    list(stored(9, { body: '나 이사에서 견적을 보냈습니다.' }), stored(8));
    open();
    tap(quote(null));
    await settle();
    expect(readIds()).toEqual(['/api/v1/notifications/9/read']);
  });

  it('목록을 기다리지 않고 화면을 연다', () => {
    mockApi.get.mockReturnValue(new Promise(() => {}));
    const app = open();
    tap(quote());
    expect(app.navigate).toHaveBeenCalledTimes(1);
  });

  it.each(['get', 'put'] as const)('%s 요청이 실패해도 화면은 열고 기록만 남긴다', async method => {
    list(stored(9));
    mockApi[method].mockRejectedValue(new Error('offline'));
    const app = open();
    tap(quote());
    await settle();
    expect(app.navigate).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('같은 응답이 두 번 와도 한 번만 바꾼다', async () => {
    list(stored(9));
    open();
    tap(quote());
    tap(quote());
    await settle();
    expect(readIds()).toHaveLength(1);
  });

  it.each([
    ['업체로서 받은 알림', quote(undefined, { target: 'PARTNER' }), 'token'],
    ['채팅 알림', quote(undefined, { roomId: '7' }), 'token'],
    ['로그아웃 상태에서 누른 알림', quote(), null],
  ])('%s이면 아무것도 바꾸지 않는다', async (_, push, token) => {
    list(stored(9));
    mockNative.token = token;
    open();
    tap(push);
    await settle();
    expect(mockApi.get).not.toHaveBeenCalled();
    expect(readIds()).toEqual([]);
  });
});
