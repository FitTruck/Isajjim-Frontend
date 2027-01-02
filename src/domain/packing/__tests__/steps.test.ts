import { describe, expect, it, jest } from '@jest/globals';
import { finish, runInSlices, type Steps } from '../steps';

function* sum(count: number, work = () => {}): Steps<number> {
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += i;
    work();
    yield;
  }
  return total;
}
const busy = () => {
  const end = Date.now() + 3;
  while (Date.now() < end);
};

describe('나눠서 계산하기', () => {
  it('한 번에 끝내도 나눠서 해도 결과가 같다', async () => {
    expect(finish(sum(100))).toBe(5050);
    expect(await runInSlices(sum(100), () => false)).toBe(5050);
  });

  it('계산하는 동안 다른 작업이 실행된다', async () => {
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
    }, 1);
    await runInSlices(sum(40, busy), () => false);
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(5);
  });

  it('취소하면 남은 계산을 하지 않는다', async () => {
    let cancelled = false;
    const work = jest.fn(() => {
      busy();
      cancelled = true;
    });
    expect(await runInSlices(sum(1000, work), () => cancelled)).toBeUndefined();
    expect(work.mock.calls.length).toBeLessThan(20);
  });

  it('계산 중 오류를 전달한다', async () => {
    const broken = () => {
      throw new Error('계산 오류');
    };
    await expect(runInSlices(sum(1, broken), () => false)).rejects.toThrow('계산 오류');
  });
});
