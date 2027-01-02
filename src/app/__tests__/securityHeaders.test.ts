import { describe, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo/virtual/env', () => ({ env: process.env }));

const { BACKEND_DOMAIN } = require('../../shared/config/Server') as typeof import('../../shared/config/Server');

interface Rule { source: string; headers: { key: string; value: string }[] }
const config = JSON.parse(readFileSync(join(__dirname, '../../../vercel.json'), 'utf8')) as { headers?: Rule[] };

const pageHeaders = () => {
  const rule = config.headers?.find(r => r.source === '/(.*)');
  return new Map(rule?.headers.map(h => [h.key.toLowerCase(), h.value]));
};

const policy = () => new Map((pageHeaders().get('content-security-policy') ?? '')
  .split(';').map(part => part.trim().split(/\s+/)).filter(([name]) => name)
  .map(([name, ...sources]) => [name, sources]));

describe('웹 보안 헤더', () => {
  it('모든 페이지에 보안 헤더를 붙인다', () => {
    const headers = pageHeaders();
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(headers.get('permissions-policy')).toContain('camera=(self)');
    expect(headers.get('content-security-policy')).toBeTruthy();
  });

  it('운영 API에 HTTPS와 채팅용 WebSocket으로 연결할 수 있다', () => {
    const domain = new URL(BACKEND_DOMAIN);
    expect(policy().get('connect-src')).toEqual(expect.arrayContaining([
      domain.origin, `wss://${domain.host}`,
    ]));
  });

  it('경로 배경에 필요한 지도 타일을 허용한다', () => {
    expect(policy().get('connect-src')).toContain('https://tiles.openfreemap.org');
  });

  it('주소 검색 스크립트와 화면을 허용한다', () => {
    expect(policy().get('script-src')).toContain('https://t1.kakaocdn.net');
    expect(policy().get('frame-src')).toContain('https://postcode.map.kakao.com');
  });

  it('플러그인과 다른 사이트에 끼워 넣기를 막는다', () => {
    expect(policy().get('object-src')).toEqual(["'none'"]);
    expect(policy().get('frame-ancestors')).toEqual(["'none'"]);
  });
});
