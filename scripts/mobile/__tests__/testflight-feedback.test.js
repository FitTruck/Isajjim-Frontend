/** @jest-environment node */
const { generateKeyPairSync, verify } = require('node:crypto');
const { appleToken, main, redact, toIssue } = require('../testflight-feedback');

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const env = {
  ASC_ISSUER_ID: 'issuer', ASC_KEY_ID: 'key', ASC_PRIVATE_KEY: pem,
  GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'FitTruck/Isajjim-Frontend',
};
const kind = { name: '의견' };
const feedback = (id, comment, createdDate = '2026-12-30T00:00:00Z') => ({
  id,
  attributes: { comment, createdDate, deviceModel: 'iPhone16,1', osVersion: '26.5' },
  relationships: { build: { data: { type: 'builds', id: 'b1' } } },
});

function mockServices({ screenshots = [], crashes = [], issues = [], failure } = {}) {
  const created = [];
  const urls = [];
  global.fetch = jest.fn(async (input, options = {}) => {
    const url = new URL(input);
    urls.push(url);
    const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
    if (failure && url.pathname.includes(failure.path)) return reply(failure.body, failure.status);
    if (url.pathname === '/v1/apps') {
      return reply({ data: [
        { id: 'partner', attributes: { bundleId: 'com.isajjim.partner' } },
        { id: 'customer', attributes: { bundleId: 'com.isajjim' } },
      ] });
    }
    const included = [{ type: 'builds', id: 'b1', attributes: { version: '3' } }];
    if (url.pathname === '/v1/apps/customer/betaFeedbackScreenshotSubmissions') return reply({ data: screenshots, included });
    if (url.pathname === '/v1/apps/customer/betaFeedbackCrashSubmissions') return reply({ data: crashes, included });
    if (url.pathname === '/repos/FitTruck/Isajjim-Frontend/issues') {
      if (options.method === 'POST') {
        created.push(JSON.parse(options.body));
        return reply({}, 201);
      }
      const page = Number(url.searchParams.get('page'));
      return reply(issues.slice((page - 1) * 100, page * 100));
    }
    throw new Error(`예상하지 못한 요청: ${url}`);
  });
  return { created, urls };
}

const realFetch = global.fetch;
let log;
beforeEach(() => { log = jest.spyOn(console, 'log').mockImplementation(() => {}); });
afterEach(() => { log.mockRestore(); global.fetch = realFetch; });

test('애플이 요구하는 형식으로 서명한다', () => {
  const [header, payload, signature] = appleToken({ issuerId: 'issuer', keyId: 'key', privateKey: pem }, 1000).split('.');
  const decode = value => JSON.parse(Buffer.from(value, 'base64url').toString());
  expect(decode(header)).toEqual({ alg: 'ES256', kid: 'key', typ: 'JWT' });
  expect(decode(payload)).toEqual({ iss: 'issuer', iat: 1000, exp: 1600, aud: 'appstoreconnect-v1' });
  expect(verify('sha256', Buffer.from(`${header}.${payload}`),
    { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true);
});

test.each([
  ['010-1234-5678로 연락 주세요', '[번호 가림]로 연락 주세요'],
  ['+82 10 1234 5678', '[번호 가림]'],
  ['01012345678', '[번호 가림]'],
  ['tester.kim@example.com 입니다', '[이메일 가림] 입니다'],
  ['가구 3개 중 1개가 빠졌고 12월 30일이에요', '가구 3개 중 1개가 빠졌고 12월 30일이에요'],
])('연락처를 가린다: %s', (input, expected) => {
  expect(redact(input)).toBe(expected);
});

test('의견 속 문법이 동작하지 않게 감싸고 제목에서도 연락처를 가린다', () => {
  const { title, body } = toIssue(feedback('f1', '```\n@octocat <!-- testflight:x --> 010-1234-5678'), kind, '3');
  expect(body.startsWith('<!-- testflight:f1 -->\n````text\n```\n@octocat')).toBe(true);
  expect(body).toContain('\n````\n');
  expect(title + body).not.toContain('1234');
});

test('이미 옮긴 의견은 건너뛰고 새 의견과 앱 꺼짐을 오래된 순서로 만든다', async () => {
  const bot = { login: 'github-actions[bot]' };
  const { created, urls } = mockServices({
    screenshots: [feedback('new', '버튼이 안 눌려요', '2026-12-30T02:00:00Z'), feedback('old', '예전 의견')],
    crashes: [feedback('crash', null, '2026-12-30T01:00:00Z')],
    issues: [
      ...Array.from({ length: 100 }, () => ({ user: bot, body: '표시 없음' })),
      { user: bot, body: '<!-- testflight:old -->\n내용' },
      { user: { login: 'someone' }, body: '<!-- testflight:new -->' },
    ],
  });
  await main(env);
  expect(created.map(({ title }) => title)).toEqual([
    '[TestFlight] 앱 꺼짐: 내용 없음', '[TestFlight] 의견: 버튼이 안 눌려요',
  ]);
  expect(created[1].labels).toEqual(['testflight']);
  expect(created[1].body).toContain('- 빌드 번호: 3');
  const requested = urls.filter(({ pathname }) => pathname.includes('betaFeedback'))
    .map(({ searchParams }) => [...searchParams.values()].join());
  expect(requested).toHaveLength(2);
  requested.forEach(fields => expect(fields).not.toMatch(/email|tester|screenshots/));
});

test('한 번에 20개까지만 만든다', async () => {
  const { created } = mockServices({ screenshots: Array.from({ length: 25 }, (_, i) => feedback(`f${i}`, '의견')) });
  await main(env);
  expect(created).toHaveLength(20);
  expect(log).toHaveBeenCalledWith('전체 25개, 새 이슈 20개, 다음 실행으로 넘김 5개');
});

test('애플 요청이 실패하면 이슈를 만들지 않고 오류 코드만 알린다', async () => {
  const { created } = mockServices({
    screenshots: [feedback('f1', '의견')],
    failure: { path: 'betaFeedbackCrash', status: 403, body: { errors: [{ code: 'FORBIDDEN_ERROR', detail: '비공개 내용' }] } },
  });
  await expect(main(env)).rejects.toThrow(/^App Store Connect 요청 실패: HTTP 403 \(FORBIDDEN_ERROR\)$/);
  expect(created).toHaveLength(0);
});

test('비밀값이 없으면 이름만 알린다', async () => {
  await expect(main({ ...env, ASC_KEY_ID: '' })).rejects.toThrow('필요한 값이 없습니다: ASC_KEY_ID');
});
