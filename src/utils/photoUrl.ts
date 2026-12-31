/** 서명은 조회할 때마다 바뀌므로 서명을 뺀 주소로 같은 사진인지 구분한다. */
export const photoKey = (url: string) => /^https?:/.test(url) ? url.split('?')[0] : url;

/** 서명한 주소의 유효 시간이 끝났는지. 서명이 없는 주소는 만료되지 않는다. */
export function isExpired(url: string, now = Date.now()) {
  const [, y, mo, d, h, mi, s] = url.match(/[?&]X-Amz-Date=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/) ?? [];
  const seconds = url.match(/[?&]X-Amz-Expires=(\d+)/)?.[1];
  if (!y || !seconds) return false;
  return now >= Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) + Number(seconds) * 1000;
}
