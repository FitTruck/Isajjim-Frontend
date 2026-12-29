// TestFlight 의견을 GitHub 이슈로 옮긴다. 저장소와 실행 로그가 공개되므로
// 테스터 정보와 화면 캡처는 애플에 요청하지 않고, 의견 내용은 로그에 남기지 않는다.
const { sign } = require('node:crypto');

const BUNDLE_ID = 'com.isajjim';
const LABEL = 'testflight';
const MAX_ISSUES_PER_RUN = 20;
const MAX_COMMENT_LENGTH = 2000;
const KINDS = [
  { type: 'betaFeedbackScreenshotSubmissions', name: '의견' },
  { type: 'betaFeedbackCrashSubmissions', name: '앱 꺼짐' },
];

function appleToken({ issuerId, keyId, privateKey }, now = Math.floor(Date.now() / 1000)) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${encode({ alg: 'ES256', kid: keyId, typ: 'JWT' })}.${encode({
    iss: issuerId, iat: now, exp: now + 600, aud: 'appstoreconnect-v1',
  })}`;
  const signature = sign('sha256', Buffer.from(input), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${input}.${signature.toString('base64url')}`;
}

function redact(text) {
  return text
    .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu, '[이메일 가림]')
    // 전화번호, 계좌번호처럼 구분 기호를 포함해 숫자가 8개 이상 이어지는 값
    .replace(/\+?\d(?:[ \t().-]{0,2}\d){7,}/g, '[번호 가림]');
}

function toIssue(item, kind, build) {
  const { comment, createdDate, deviceModel, osVersion } = item.attributes ?? {};
  const text = redact((comment ?? '').trim()).slice(0, MAX_COMMENT_LENGTH);
  const summary = text.replace(/\s+/g, ' ').slice(0, 60) || '내용 없음';
  // 의견 속 문법이나 @이름이 동작하지 않도록 본문보다 긴 울타리로 감싼다.
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map(run => run.length));
  const fence = '`'.repeat(longest + 1);
  return {
    title: `[TestFlight] ${kind.name}: ${summary}`,
    labels: [LABEL],
    body: [
      `<!-- testflight:${item.id} -->`,
      `${fence}text`, text || '(내용 없음)', fence,
      '',
      `- 빌드 번호: ${build ?? '알 수 없음'}`,
      `- 기기: ${deviceModel ?? '알 수 없음'}, iOS ${osVersion ?? '알 수 없음'}`,
      `- 보낸 시각: ${createdDate ?? '알 수 없음'}`,
      '',
      '화면 캡처와 앱 꺼짐 기록은 App Store Connect의 TestFlight → 피드백에서 확인하세요. 집 사진이나 개인정보가 있을 수 있으니 이 공개 이슈에 올리지 마세요.',
    ].join('\n'),
  };
}

async function request(service, url, options) {
  const response = await fetch(url, options);
  if (response.ok) return response.json();
  // 응답 본문에는 의견 내용이 섞일 수 있어 오류 코드만 남긴다.
  const body = await response.json().catch(() => ({}));
  const codes = (body.errors ?? []).map(error => error.code).filter(Boolean).join(', ');
  throw new Error(`${service} 요청 실패: HTTP ${response.status}${codes ? ` (${codes})` : ''}`);
}

async function fetchFeedback(credentials) {
  const headers = { Authorization: `Bearer ${appleToken(credentials)}` };
  const get = (path, query) => request('App Store Connect',
    `https://api.appstoreconnect.apple.com/v1/${path}?${new URLSearchParams(query)}`, { headers });

  const apps = await get('apps', { 'filter[bundleId]': BUNDLE_ID, 'fields[apps]': 'bundleId' });
  const app = apps.data.find(({ attributes }) => attributes.bundleId === BUNDLE_ID);
  if (!app) throw new Error(`App Store Connect에서 ${BUNDLE_ID} 앱을 찾지 못했습니다`);

  const lists = await Promise.all(KINDS.map(async kind => {
    const { data, included = [] } = await get(`apps/${app.id}/${kind.type}`, {
      [`fields[${kind.type}]`]: 'createdDate,comment,deviceModel,osVersion,build',
      'fields[builds]': 'version',
      include: 'build',
      sort: '-createdDate',
      limit: '200',
    });
    const builds = new Map(included.filter(({ type }) => type === 'builds')
      .map(({ id, attributes }) => [id, attributes?.version]));
    return data.map(item => ({
      id: item.id,
      createdDate: item.attributes?.createdDate ?? '',
      issue: toIssue(item, kind, builds.get(item.relationships?.build?.data?.id)),
    }));
  }));
  return lists.flat().sort((a, b) => a.createdDate.localeCompare(b.createdDate));
}

async function main(env = process.env) {
  const missing = ['ASC_ISSUER_ID', 'ASC_KEY_ID', 'ASC_PRIVATE_KEY', 'GITHUB_TOKEN', 'GITHUB_REPOSITORY']
    .filter(name => !env[name]);
  if (missing.length) throw new Error(`필요한 값이 없습니다: ${missing.join(', ')}`);

  const issuesUrl = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}/issues`;
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  const feedback = await fetchFeedback({
    issuerId: env.ASC_ISSUER_ID, keyId: env.ASC_KEY_ID, privateKey: env.ASC_PRIVATE_KEY,
  });

  const known = new Set();
  for (let page = 1; ; page += 1) {
    const issues = await request('GitHub',
      `${issuesUrl}?labels=${LABEL}&state=all&per_page=100&page=${page}`, { headers });
    for (const { user, body } of issues) {
      // 다른 사람이 같은 표시를 적어 의견을 숨기지 못하게 이 작업이 만든 이슈만 본다.
      const id = user?.login === 'github-actions[bot]' && body?.match(/^<!-- testflight:(\S+) -->/)?.[1];
      if (id) known.add(id);
    }
    if (issues.length < 100) break;
  }

  const fresh = feedback.filter(({ id }) => !known.has(id));
  const batch = fresh.slice(0, MAX_ISSUES_PER_RUN);
  for (const { issue } of batch) {
    await request('GitHub', issuesUrl, { method: 'POST', headers, body: JSON.stringify(issue) });
  }
  console.log(`전체 ${feedback.length}개, 새 이슈 ${batch.length}개, 다음 실행으로 넘김 ${fresh.length - batch.length}개`);
}

module.exports = { appleToken, main, redact, toIssue };

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
