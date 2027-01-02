/**
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import type { TruckPlacement } from '../../../domain/bin-packing/types';
import { useLoadingMotion } from '../useLoadingMotion';

const truck = (...ids: string[]) =>
  ({ type: '5ton', utilization: 0, placements: ids.map(itemId => ({ itemId })) }) as unknown as TruckPlacement;
const pass = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('짐을 싣는 장면 넘기기', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const start = (trucks: TruckPlacement[], instant = false) =>
    renderHook(props => useLoadingMotion(props.trucks, instant), { initialProps: { trucks } });

  it('빈 트럭에서 시작해 순서대로 싣고 끝난다', () => {
    const { result } = start([truck('a', 'b')]);
    expect([...result.current.visibleItemIds]).toEqual([]);
    pass(340);
    expect([...result.current.visibleItemIds]).toEqual(['a']);
    pass(240);
    expect(result.current).toMatchObject({ completed: false, visibleItemIds: new Set(['a', 'b']) });
    pass(240);
    expect(result.current.completed).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('바로 보기에서는 기다리지 않고 다 실은 모습을 보여 준다', () => {
    const { result } = start([truck('a'), truck('b')], true);
    expect(result.current).toEqual({ truckIdx: 0, completed: true, visibleItemIds: new Set(['a', 'b']) });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('싣는 중에 계획이 바뀌면 이전 짐을 비우고 처음부터 싣는다', () => {
    const { result, rerender } = start([truck('a', 'b')]);
    pass(340);
    rerender({ trucks: [truck('c')] });
    expect([...result.current.visibleItemIds]).toEqual([]);
    pass(340);
    expect([...result.current.visibleItemIds]).toEqual(['c']);
    pass(240);
    expect(result.current.completed).toBe(true);
  });

  it('화면을 닫으면 남은 장면을 넘기지 않는다', () => {
    const { unmount } = start([truck('a', 'b')]);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
