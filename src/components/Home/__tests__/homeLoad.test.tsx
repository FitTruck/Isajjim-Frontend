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
let useHomeLoad: typeof import('../useHomeLoad').useHomeLoad;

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
    jest.doMock('react', () => React);
    jest.doMock('../../../api/axiosInstance', () => ({ __esModule: true, default: {} }));
    jest.doMock('../../ResultPage/inventory', () => {
      const actual = jest.requireActual<typeof import('../../ResultPage/inventory')>('../../ResultPage/inventory');
      return { ...actual, truckEstimate: (...args: Parameters<typeof actual.truckEstimate>) => {
        calculate();
        return actual.truckEstimate(...args);
      } };
    });
    useHomeLoad = require('../useHomeLoad').useHomeLoad;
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

  it('짐이 없으면 그리지 않는다', async () => {
    expect(await load(draft([{ ...sofa, quantity: 0 }]), null)).toBeNull();
  });

  it('업체에 보낸 차량과 다르면 그리지 않는다', async () => {
    const request = { quoteRequestId: 1, status: 'OPEN' };
    const sent = (itemType: string) => {
      const value = move([sofa], { request });
      value.estimate.items = [{ category: 'TRUCK', itemType, quantity: 1 }];
      return value;
    };
    expect(await load(null, null, sent('TRUCK_1_TON'))).not.toBeNull();
    expect(await load(null, null, sent('TRUCK_5_TON'))).toBeNull();
  });
});
