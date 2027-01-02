/**
 * @jest-environment jsdom
 */
import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { useLoad } from '../useLoad';

function setup() {
  const requests: { resolve: (value: string) => void; reject: (reason: Error) => void }[] = [];
  const load = jest.fn(
    () =>
      new Promise<string>((resolve, reject) => {
        requests.push({ resolve, reject });
      }),
  );
  const { result } = renderHook(() => useLoad(load));
  return { requests, result };
}

describe('데이터 불러오기', () => {
  it('다시 불러오다 실패하면 받은 데이터를 유지하고 실패를 알린다', async () => {
    const { requests, result } = setup();
    act(() => {
      result.current.start();
    });
    expect(result.current).toMatchObject({ data: undefined, loading: true, failed: false });
    await act(async () => requests[0].resolve('처음'));
    expect(result.current).toMatchObject({ data: '처음', loading: false, failed: false });

    act(() => {
      result.current.start();
    });
    await act(async () => requests[1].reject(new Error('offline')));
    expect(result.current).toMatchObject({ data: '처음', loading: false, failed: true });
  });

  it('늦게 온 이전 응답은 최신 응답을 덮어쓰지 않는다', async () => {
    const { requests, result } = setup();
    act(() => {
      void result.current.reload();
      void result.current.reload();
    });
    await act(async () => requests[1].resolve('최신'));
    await act(async () => requests[0].resolve('이전'));
    expect(result.current.data).toBe('최신');
  });

  it('화면을 떠난 뒤 온 응답은 버린다', async () => {
    const { requests, result } = setup();
    let leave = () => {};
    act(() => {
      leave = result.current.start();
    });
    leave();
    await act(async () => requests[0].resolve('늦음'));
    expect(result.current.data).toBeUndefined();
  });

  it('직접 바꾼 값은 아직 오지 않은 응답이 덮어쓰지 않는다', async () => {
    const { requests, result } = setup();
    act(() => {
      result.current.start();
    });
    act(() => result.current.update(() => '바꾼 값'));
    await act(async () => requests[0].resolve('이전'));
    expect(result.current).toMatchObject({ data: '바꾼 값', loading: false });
  });
});
