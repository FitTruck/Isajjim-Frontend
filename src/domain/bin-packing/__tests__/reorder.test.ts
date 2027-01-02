import { finish } from '../../packing/steps';
import { describe, expect, it } from '@jest/globals';
import { canLoadInOrder } from '../access';
import { optimizeOBB, packMultiTruck } from '../packer';
import { reorderLoad } from '../reorder';
import { retryFloor } from '../retryFloor';
import { calculate2DOverlap, checkSupport } from '../support';
import { type OBBItem, Orientation } from '../types';

const furniture = (id: string, width: number, depth: number, height: number): OBBItem =>
  ({ id, width, depth, height, weightG: 50000, floorOnly: true, stackable: false });
const oneTon = { width: 168, depth: 278, height: 168, payloadG: 1_000_000 };
const cargo = [furniture('sofa', 170, 110, 75), furniture('desk', 105, 75, 73), furniture('bed', 105, 90, 95)];

describe('바닥 가구와 그 위에 얹는 짐의 배치', () => {
  const bed = {
    id: 'bed', width: 205, depth: 145, height: 45, weightG: 90000, maxTopLoadG: 22000, floorOnly: true,
  };
  const boxes = Array.from({ length: 14 }, (_, i) => ({
    id: String(i), width: 48, depth: 38, height: 34, weightG: 11000, maxTopLoadG: 22000,
  }));
  const tables = ['a', 'b'].map(id => ({
    id, width: 84, depth: 100, height: 50, weightG: 25000, maxTopLoadG: 10000, floorOnly: true,
  }));
  const cushion = { id: 'cushion', width: 90, depth: 200, height: 15, weightG: 1500, stackable: false };

  it.each([12, 13, 14])('상자 %i개를 수평 회전해 침대 위와 남는 바닥에 나눠 싣는다', count => {
    const result = packMultiTruck([bed, ...boxes.slice(0, count)], { practical: true });
    expect(result.trucks.map(t => t.type)).toEqual(['1ton']);
    const placed = result.trucks[0].placements;
    expect(placed).toHaveLength(count + 1);
    expect(canLoadInOrder(placed, oneTon)).toBe(true);
    const base = placed.find(p => p.itemId === bed.id)!;
    expect(base.y).toBe(0);
    const above = placed.filter(p => p.y > 0 && calculate2DOverlap(p.x, p.z, p.width, p.depth, base));
    expect(above.reduce((sum, p) => sum + p.weightG!, 0)).toBeLessThanOrEqual(bed.maxTopLoadG);
    if (count === 14) expect(above).toHaveLength(2);
  });

  it('수평 회전이 금지된 상자는 좁은 면을 앞으로 돌리지 않는다', () => {
    const fixed = boxes.map(box => ({ ...box, orientations: [Orientation.LWH] }));
    expect(optimizeOBB([bed, ...fixed], '1ton', { practical: true }).success).toBe(false);
  });

  it('앞뒤로 이은 두 탁자가 긴 쿠션을 함께 받친다', () => {
    const result = packMultiTruck([...tables, cushion], { practical: true });
    expect(result.trucks.map(t => t.type)).toEqual(['1ton']);
    const placed = result.trucks[0].placements;
    expect(canLoadInOrder(placed, oneTon)).toBe(true);
    const { x, y, z, width, depth } = placed.find(p => p.itemId === cushion.id)!;
    expect(y).toBe(50);
    expect(checkSupport(x, y, z, width, depth, placed, 0.9)).toBe(true);
    expect(checkSupport(x, y, z, width, depth, placed, 0.94)).toBe(false);
  });

  it('여러 받침을 합쳐도 개별 하중과 지지율, 바닥 전용 조건을 지킨다', () => {
    const weak = { ...tables[0], maxTopLoadG: cushion.weightG - 1 };
    const practical = { practical: true };
    expect(optimizeOBB([weak, tables[1], cushion], '1ton', practical).success).toBe(false);
    expect(optimizeOBB([...tables, cushion], '1ton', { ...practical, supportRatio: 0.94 }).success).toBe(false);
    expect(optimizeOBB([...tables, { ...cushion, floorOnly: true }], '1ton', practical).success).toBe(false);
  });
});

describe('싣는 순서를 바꿔 다시 싣기', () => {
  it('바닥 탐색의 마지막 상태에서도 남은 짐을 배치할 수 있다', () => {
    const items = [furniture('a', 100, 80, 90), furniture('b', 100, 80, 90)];
    expect(retryFloor(items, oneTon, { practical: true }, 1)).toBeUndefined();
    expect(retryFloor(items, oneTon, { practical: true }, 2)).toHaveLength(2);
  });

  it('긴 가구 옆의 좁은 공간까지 써서 바닥 전용 짐을 한 대에 싣는다', () => {
    const items = [
      furniture('table', 95, 55, 80), furniture('sofa', 170, 95, 80),
      furniture('fridge', 75, 75, 80), furniture('chair', 80, 100, 80),
    ];
    const result = optimizeOBB(items, '1ton', { practical: true });
    expect(result.success).toBe(true);
    expect(result.placedItems.map(p => p.itemId).sort()).toEqual(['chair', 'fridge', 'sofa', 'table']);
    expect(result.placedItems.every(p => p.y === 0)).toBe(true);
    expect(canLoadInOrder(result.placedItems, oneTon)).toBe(true);
  });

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
    const tries = finish(reorderLoad(large, oneTon, { practical: true }, 50, function* (r) { return (complete ||= r.success); }));
    expect(tries).toBe(50);
    expect(complete).toBe(false);
    const result = packMultiTruck(large, { practical: true });
    expect(result.success).toBe(true);
    expect(result.cost).toBeGreaterThan(100);
  });
});
