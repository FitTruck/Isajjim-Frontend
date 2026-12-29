import { describe, expect, it } from '@jest/globals';
import { isExpired, photoKey } from '../photoUrl';

const plain = 'https://b.s3.ap-northeast-2.amazonaws.com/room/1/a.jpg';
const signed = `${plain}?X-Amz-Date=20261229T100000Z&X-Amz-Expires=600&X-Amz-Signature=abc`;

describe('사진 주소', () => {
  it('서명이 달라도 같은 사진으로 본다', () => {
    expect(photoKey(signed)).toBe(plain);
    expect(photoKey(signed.replace('abc', 'def'))).toBe(photoKey(signed));
    expect(photoKey('content://media/1?token=2')).toBe('content://media/1?token=2');
  });

  it('유효 시간이 끝난 서명 주소만 만료로 본다', () => {
    const issued = Date.UTC(2026, 11, 29, 10);
    expect(isExpired(signed, issued + 599_000)).toBe(false);
    expect(isExpired(signed, issued + 600_000)).toBe(true);
    expect(isExpired(plain, Infinity)).toBe(false);
  });
});
