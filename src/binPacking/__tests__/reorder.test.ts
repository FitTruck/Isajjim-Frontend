import { describe, expect, it } from '@jest/globals';
import { canLoadInOrder } from '../access';
import { packMultiTruck } from '../packer';
import { reorderLoad } from '../reorder';
import type { OBBItem } from '../types';

const furniture = (id: string, width: number, depth: number, height: number): OBBItem =>
  ({ id, width, depth, height, weightG: 50000, floorOnly: true, stackable: false });
const oneTon = { width: 168, depth: 278, height: 168, payloadG: 1_000_000 };
const cargo = [furniture('sofa', 170, 110, 75), furniture('desk', 105, 75, 73), furniture('bed', 105, 90, 95)];

describe('싣는 순서를 바꿔 다시 싣기', () => {
  it('정해진 순서로는 놓치던 짐도 더 싼 차 한 대에 싣는다', () => {
    const result = packMultiTruck(cargo, { practical: true });
    expect(result.trucks.map(t => t.type)).toEqual(['1ton']);
    expect(result.cost).toBe(100);
    expect(result.trucks[0].placements.map(p => p.itemId).sort()).toEqual(['bed', 'desk', 'sofa']);
    expect(canLoadInOrder(result.trucks[0].placements, oneTon)).toBe(true);
  });

  it('같은 짐은 항상 같은 결과를 낸다', () => {
    expect(packMultiTruck(cargo, { practical: true })).toEqual(packMultiTruck(cargo, { practical: true }));
  });

  it('들어갈 수 없으면 정한 횟수만 시도하고 원래 견적을 유지한다', () => {
    const large = [...cargo, furniture('closet', 100, 100, 160)];
    let complete = false;
    const tries = reorderLoad(large, oneTon, { practical: true }, 50, r => (complete ||= r.success));
    expect(tries).toBe(50);
    expect(complete).toBe(false);
    const result = packMultiTruck(large, { practical: true });
    expect(result.success).toBe(true);
    expect(result.cost).toBeGreaterThan(100);
  });
});
