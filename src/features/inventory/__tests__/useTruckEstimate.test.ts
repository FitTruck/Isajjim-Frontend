/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Entry, LoadPlan } from '../../../domain/inventory/inventory';

const mockStorage = new Map<string, string>();
let mockStarted: Entry[][] = [];
let mockHeld = false;
let mockBroken = false;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStorage.get(key) ?? null,
    setItem: async (key: string, value: string) => { mockStorage.set(key, value); },
    removeItem: async (key: string) => { mockStorage.delete(key); },
  },
}));
jest.mock('../../../domain/inventory/inventory', () => ({
  *truckEstimateSteps(entries: Entry[]) {
    mockStarted.push(entries);
    if (mockBroken) throw new Error('계산 오류');
    while (mockHeld) yield;
    return { belongings: entries };
  },
}));

const { useTruckEstimate } = require('../hooks/useTruckEstimate') as typeof import('../hooks/useTruckEstimate');
const store = require('../model/planStore') as typeof import('../model/planStore');

type Source = Parameters<typeof useTruckEstimate>[0];
const first: Entry[] = [{ furnitureId: 1, label: 'SOFA', quantity: 1 }];
const second: Entry[] = [{ furnitureId: 1, label: 'SOFA', quantity: 2 }];
const open = (source: Source) => renderHook((props: Source) => useTruckEstimate(props), { initialProps: source });
const settled = (view: ReturnType<typeof open>) => waitFor(() => expect(view.result.current.calculating).toBe(false));
const wait = (ms = 30) => act(() => new Promise<void>(resolve => setTimeout(resolve, ms)));

describe('트럭 계산과 저장', () => {
  beforeEach(async () => {
    mockHeld = mockBroken = false;
    await store.clearPlans();
    mockStarted = [];
  });

  it('계산하는 동안 안내를 띄우고 끝나면 견적을 보여 준다', async () => {
    const view = open({ enabled: true, entries: first });
    expect(view.result.current).toEqual({ estimate: null, calculating: true, failed: false });
    await settled(view);
    expect(view.result.current.estimate).toEqual({ belongings: first });
  });

  it('화면을 나갔다 들어와도 짐이 그대로면 저장된 견적을 바로 쓴다', async () => {
    const before = open({ enabled: true, entries: first });
    await settled(before);
    before.unmount();
    // 서버에서 다시 받으면 필드 순서와 빈 값이 달라질 수 있다.
    const again = open({ enabled: true, entries: [{ quantity: 1, label: 'SOFA', furnitureId: 1, displayName: undefined }] });
    expect(again.result.current).toEqual({ estimate: { belongings: first }, calculating: false, failed: false });
    expect(mockStarted).toHaveLength(1);
  });

  it('앱을 다시 켜도 기기에 저장된 견적을 쓰고, 이전 규칙으로 계산한 견적은 쓰지 않는다', async () => {
    const key = store.planKey({ entries: first });
    const old = key.replace(/^\[\[\d+,/, '[[0,');
    expect(old).not.toBe(key);
    mockStorage.set('loadPlans', JSON.stringify([[key, { belongings: first }], [old, { belongings: second }]]));
    await jest.isolateModulesAsync(async () => {
      const fresh = require('../model/planStore') as typeof import('../model/planStore');
      expect(await fresh.requestPlan(key, { entries: first }).plan).toEqual({ belongings: first });
      expect(fresh.storedPlan(old)).toBeUndefined();
    });
    expect(mockStarted).toHaveLength(0);
  });

  it('짐을 고치면 직전 견적을 보여 주면서 다시 계산하고, 되돌리면 저장된 견적을 쓴다', async () => {
    const view = open({ enabled: true, entries: first });
    await settled(view);
    view.rerender({ enabled: true, entries: second });
    expect(view.result.current).toEqual({ estimate: { belongings: first }, calculating: true, failed: false });
    await settled(view);
    expect(view.result.current.estimate).toEqual({ belongings: second });
    view.rerender({ enabled: true, entries: [...first] });
    expect(view.result.current).toEqual({ estimate: { belongings: first }, calculating: false, failed: false });
    expect(mockStarted).toEqual([first, second]);
  });

  it('여러 화면이 같은 짐을 계산하면 한 번만 계산한다', async () => {
    const views = [open({ enabled: true, entries: first }), open({ enabled: true, entries: [...first] })];
    await Promise.all(views.map(settled));
    expect(mockStarted).toHaveLength(1);
  });

  it('계산 중에 나갔다 들어오면 이어서 계산하고, 짐을 바꾸면 이전 계산을 멈춘다', async () => {
    mockHeld = true;
    const before = open({ enabled: true, entries: first });
    await wait();
    before.unmount();
    const again = open({ enabled: true, entries: [...first] });
    await wait();
    expect(mockStarted).toHaveLength(1);
    again.rerender({ enabled: true, entries: second });
    await wait();
    mockHeld = false;
    await settled(again);
    expect(again.result.current.estimate).toEqual({ belongings: second });
    expect(store.storedPlan(store.planKey({ entries: first }))).toBeUndefined();
  });

  it('저장한 견적이 있거나, 검토 화면이 아니거나, 가려진 화면이면 계산하지 않는다', async () => {
    const saved = { belongings: first } as unknown as LoadPlan;
    expect(open({ enabled: true, saved, entries: second }).result.current)
      .toEqual({ estimate: saved, calculating: false, failed: false });
    expect(open({ enabled: false, entries: first }).result.current)
      .toEqual({ estimate: null, calculating: false, failed: false });
    expect(open({ enabled: true, paused: true, entries: first }).result.current.calculating).toBe(true);
    await wait();
    expect(mockStarted).toHaveLength(0);
  });

  it('계산이 실패하면 기다리게 두지 않고 알린다', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockBroken = true;
    const view = open({ enabled: true, entries: first });
    await settled(view);
    expect(view.result.current).toEqual({ estimate: null, calculating: false, failed: true });
    log.mockRestore();
  });

  it('탈퇴하면 기기에 저장된 견적을 지운다', async () => {
    await settled(open({ enabled: true, entries: first }));
    await waitFor(() => expect(mockStorage.has('loadPlans')).toBe(true));
    await store.clearPlans();
    expect(mockStorage.has('loadPlans')).toBe(false);
    expect(store.storedPlan(store.planKey({ entries: first }))).toBeUndefined();
  });
});
