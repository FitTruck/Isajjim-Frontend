import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockInit = jest.fn<(options: Record<string, any>) => void>();
jest.mock('@sentry/react-native', () => ({ init: mockInit, wrap: (component: unknown) => component }));
jest.mock('expo/virtual/env', () => ({ env: process.env }));

const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI3In0.c2lnbmF0dXJl';

function load(dsn?: string) {
  jest.resetModules();
  if (dsn) process.env.EXPO_PUBLIC_SENTRY_DSN = dsn;
  else delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  return require('../errorReporting') as typeof import('../errorReporting');
}

describe('오류 보고에서 개인정보 지우기', () => {
  it('로그인 토큰을 지운다', () => {
    const { scrubEvent } = load();
    const event = scrubEvent({
      message: `요청 실패 Bearer ${token}`,
      exception: { values: [{ type: 'Error', value: `token=${token}` }] },
    });
    expect(JSON.stringify(event)).not.toContain(token);
    expect(event.message).toBe('요청 실패 Bearer [token]');
  });

  it('사진 주소는 통째로 가린다', () => {
    const { scrubEvent } = load();
    const event = scrubEvent({
      breadcrumbs: [
        { category: 'fetch', data: { url: 'https://isajjim.s3.ap-northeast-2.amazonaws.com/room/7/a1b2.jpg?X-Amz-Signature=abc' } },
        { message: 'loaded https://storage.googleapis.com/bucket/room/1.jpg' },
        { message: 'picked blob:https://isajjim.kro.kr/1f4a and file:///var/mobile/photo.jpg' },
      ],
    });
    expect(event.breadcrumbs?.map(b => b.data?.url ?? b.message)).toEqual([
      '[photo]', 'loaded [photo]', 'picked [photo] and [photo]',
    ]);
  });

  it('다른 주소는 경로만 남기고 쿼리와 # 뒷부분을 뗀다', () => {
    const { scrubEvent } = load();
    const event = scrubEvent({
      request: { url: 'https://isajjim.kro.kr/oauth2/callback?code=1#accessToken=abc&refreshToken=def', query_string: 'code=1' },
    });
    expect(event.request).toEqual({ url: 'https://isajjim.kro.kr/oauth2/callback' });
  });

  it('인증 헤더와 토큰 이름의 값은 보내지 않는다', () => {
    const { scrubEvent } = load();
    const event = scrubEvent({
      request: { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Cookie: 'a=b' } },
      extra: { accessToken: 'abc', refreshToken: 'def', estimateId: 7 },
    });
    expect(event.request?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(event.extra).toEqual({ estimateId: 7 });
  });

  it('서로를 가리키는 객체가 들어와도 멈추지 않고 지운다', () => {
    const { scrubEvent } = load();
    const error: Record<string, unknown> = { message: `Bearer ${token}` };
    error.request = { owner: error };
    const { data } = scrubEvent({ data: { arguments: [error] } });
    expect(data.arguments[0].message).toBe('Bearer [token]');
    expect((data.arguments[0].request as { owner: unknown }).owner).toBe(data.arguments[0]);
  });

  it('사용자 이메일과 IP를 보내지 않는다', () => {
    const { scrubEvent } = load();
    expect(scrubEvent({ user: { id: '7', email: 'a@b.c', ip_address: '1.2.3.4', username: '홍길동' } }).user).toEqual({ id: '7' });
  });
});

describe('오류 보고 시작', () => {
  beforeEach(() => { mockInit.mockReset(); });

  it('보고 주소가 없으면 시작하지 않는다', () => {
    load().initErrorReporting();
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('보고 주소가 있으면 개인정보를 빼고 시작한다', () => {
    const { initErrorReporting, scrubEvent } = load('https://key@o1.ingest.sentry.io/1');
    initErrorReporting();
    expect(mockInit).toHaveBeenCalledWith(expect.objectContaining({
      dsn: 'https://key@o1.ingest.sentry.io/1', sendDefaultPii: false, beforeSend: scrubEvent,
    }));
  });

  it('앱이 직접 남기는 요청 기록은 끈다', () => {
    load('https://key@o1.ingest.sentry.io/1').initErrorReporting();
    expect(mockInit).toHaveBeenCalledWith(expect.objectContaining({ enableNetworkBreadcrumbs: false }));
  });
});
