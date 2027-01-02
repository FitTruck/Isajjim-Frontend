/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import { renderHook, waitFor } from '@testing-library/react';

const sofa = { furnitureId: 11, label: 'SOFA', quantity: 1, width: 2000, depth: 900, height: 850 };
const images = (furnitureList: object[], imageUrl = 'a.jpg') => [{ imageId: 1, imageUrl, furnitureList }];
const move = (furnitureList: object[], more: object = {}, url?: string) =>
  ({ estimate: { estimateId: 7, aiStatus: 'COMPLETED', images: images(furnitureList, url), items: [] }, ...more }) as any;
const draft = (furnitureList: object[], more: object = {}) =>
  ({ estimateId: 7, analysisResult: { data: { images: images(furnitureList) } }, ...more }) as any;

const calculate = jest.fn();
let focused = true;
let useHomeLoad: typeof import('../hooks/useHomeLoad').useHomeLoad;

const placed = (plan: any) => plan.packing.trucks.flatMap((truck: any) => truck.placements).map((item: any) => item.itemId);

async function load(...args: Parameters<typeof useHomeLoad>) {
  const { result } = renderHook(() => useHomeLoad(...args));
  await waitFor(() => expect(result.current.calculating).toBe(false));
  return result.current.plan;
}

describe('홈 카드의 적재 모습', () => {
  beforeEach(() => {
    jest.resetModules();
    calculate.mockClear();
    focused = true;
    jest.doMock('react', () => React);
    jest.doMock('@react-navigation/native', () => ({ useIsFocused: () => focused }));
    jest.doMock('@react-native-async-storage/async-storage', () => ({
      __esModule: true, default: { getItem: async () => null, setItem: async () => {} },
    }));
    jest.doMock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: {} }));
    jest.doMock('../../../domain/inventory/inventory', () => {
      const actual = jest.requireActual<typeof import('../../../domain/inventory/inventory')>('../../../domain/inventory/inventory');
      return { ...actual, truckEstimateSteps: (...args: Parameters<typeof actual.truckEstimateSteps>) => {
        calculate();
        return actual.truckEstimateSteps(...args);
      } };
    });
    useHomeLoad = require('../hooks/useHomeLoad').useHomeLoad;
  });

  it('작성 중인 견적의 짐과 수량으로 그린다', async () => {
    const plan = await load(draft([{ ...sofa, quantity: 2 }]), null);
    expect(placed(plan)).toHaveLength(2);
  });

  it('견적 결과에서 계산한 적재 모습이 있으면 그대로 쓴다', async () => {
    const saved = await load(draft([sofa]), null);
    calculate.mockClear();
    expect(await load(draft([sofa], { loadPlan: saved }), null)).toBe(saved);
    expect(calculate).not.toHaveBeenCalled();
  });

  it('홈을 다시 열어 사진 주소만 바뀌면 다시 계산하지 않는다', async () => {
    const first = await load(null, null, move([sofa]));
    expect(await load(null, null, move([sofa], {}, 'b.jpg'))).toBe(first);
    expect(calculate).toHaveBeenCalledTimes(1);
  });

  it('다른 화면에 가려진 동안에는 짐이 바뀌어도 계산하지 않는다', async () => {
    focused = false;
    const { result, rerender } = renderHook(() => useHomeLoad(draft([sofa]), null));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(calculate).not.toHaveBeenCalled();
    focused = true;
    rerender();
    await waitFor(() => expect(result.current.plan).not.toBeNull());
    expect(calculate).toHaveBeenCalledTimes(1);
  });

  it('짐이 없으면 그리지 않는다', async () => {
    expect(await load(draft([{ ...sofa, quantity: 0 }]), null)).toBeNull();
  });

  describe('업체에 보낸 견적', () => {
    const sent = (itemType: string, quantity = 1) => {
      const value = move([sofa], { request: { quoteRequestId: 1, status: 'OPEN' } });
      value.estimate.items = [{ category: 'TRUCK', itemType, quantity }];
      return value;
    };

    it.each([
      ['TRUCK_1_TON', '1ton'],
      ['TRUCK_2_5_TON', '2.5ton'],
      ['TRUCK_5_TON', '5ton'],
    ])('지금 추천하는 차량과 달라도 보낸 차량에 실어 그린다: %s', async (itemType, type) => {
      expect((await load(null, null, sent(itemType)))?.trucks).toEqual([{ type, quantity: 1 }]);
    });

    it('규칙이 바뀌어 5톤 한 대를 추천해도 보낸 2.5톤 두 대에 나눠 싣는다', async () => {
      const sofas = [{ ...sofa, quantity: 5 }];
      expect((await load(null, null, move(sofas)))?.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
      const value = move(sofas, { request: { quoteRequestId: 1, status: 'OPEN' } });
      value.estimate.items = [{ category: 'TRUCK', itemType: 'TRUCK_2_5_TON', quantity: 2 }];
      const plan = await load(null, null, value);
      expect(plan?.trucks).toEqual([{ type: '2.5ton', quantity: 2 }]);
      expect(placed(plan)).toHaveLength(5);
    });

    it('보낸 차량을 바꾸면 앞서 저장한 적재 모습을 쓰지 않는다', async () => {
      await load(null, null, move([sofa]));
      expect((await load(null, null, sent('TRUCK_5_TON')))?.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
    });

    it('보낸 대수만큼 싣지 못하면 그리지 않는다', async () => {
      expect(await load(null, null, sent('TRUCK_1_TON', 2))).toBeNull();
    });
  });
});
