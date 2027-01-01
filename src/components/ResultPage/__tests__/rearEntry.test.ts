import { describe, expect, it } from '@jest/globals';
import type { Entry } from '../inventory';
import { addedBox, truckEstimate } from '../inventory';
import { canLoadInOrder } from '../../../binPacking/access';
import { TRUCK_PRESETS, WORK_CLEARANCE_CM } from '../../../binPacking/constants';
import { estimateItems } from '../../UserSelectPage/moveDetails';

const bed = { furnitureId: 'b', label: 'BED', width: 1500, depth: 2000, height: 600, quantity: 1, transportChoice: 'WHOLE' as const };
const tv = { furnitureId: 't', label: 'TV', width: 1500, depth: 110, height: 850, quantity: 1 };
const mirror = { furnitureId: 'm', label: 'MIRROR', width: 600, depth: 40, height: 1850, quantity: 1 };
const oneTon = [{ type: '1ton', quantity: 1 }];

describe('후문을 통과하는 견적', () => {
  it('적재함보다 좁은 후문의 폭과 높이를 모든 직선 반입에 적용한다', () => {
    const fridge = { ...bed, label: 'REFRIGERATOR', width: 750, depth: 800, height: 1620 };
    const rearDoors = { '1ton': { width: 149, height: 161 } };
    for (const item of [bed, fridge]) {
      expect(truckEstimate([item]).trucks).toEqual(oneTon);
      const plan = truckEstimate([item], undefined, undefined, { rearDoors });
      expect(plan.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
      expect(plan.packing.tightFit).toBeUndefined();
      expect(estimateItems(plan)).toEqual([{ category: 'TRUCK', type: 'TRUCK_2_5_TON', quantity: 1 }]);
    }
  });

  it('좁은 문에서도 허용된 다른 방향이 통과하면 같은 차량을 유지한다', () => {
    const rearDoors = { '1ton': { width: 130, height: 120 } };
    const plan = truckEstimate([tv], undefined, undefined, { rearDoors });
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements[0]).toMatchObject({ depth: 154, width: 15, height: 89 });
  });

  it.each([0, -1, NaN, Infinity])('유효하지 않은 문 치수 %s를 거부한다', width => {
    const rearDoors = { '1ton': { width, height: 160 } };
    expect(() => truckEstimate([tv], undefined, undefined, { rearDoors })).toThrow(RangeError);
  });

  it('같은 짐이 여러 개여도 어느 후문에서도 작업 폭을 확보할 수 없으면 접수하지 않는다', () => {
    const rearDoors = Object.fromEntries(['1ton', '2.5ton', '5ton'].map(key => [key, { width: 49, height: 160 }]));
    const plan = truckEstimate([{ ...mirror, quantity: 2 }], undefined, undefined, { rearDoors });
    expect(plan.ready).toBe(false);
    expect(plan.unplaced).toBe(2);
    expect(estimateItems(plan)).toEqual([]);
  });
});

describe('후문에서 취급 주의 짐을 들고 들어갈 공간', () => {
  it('얕은 TV 두 대를 앞뒤로 놓을 때 안쪽 TV까지 들어갈 거리를 고려한다', () => {
    const cargo = [{ ...bed, depth: 1900 }, { ...tv, depth: 300, quantity: 2 }];
    const plan = truckEstimate(cargo);
    expect(plan.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(plan.packing.trucks[0].placements.slice(-2).every(p => p.carry === 'panel')).toBe(true);
    expect(truckEstimate([cargo[0], { ...cargo[1], quantity: 1 }]).trucks).toEqual(oneTon);
  });

  it('TV가 침대 옆에 끼이면 후문과 평행한 자세를 찾아 1톤으로 유지한다', () => {
    const plan = truckEstimate([tv, bed]);
    expect(plan.trucks).toEqual(oneTon);
    const [first, last] = plan.packing.trucks[0].placements;
    expect(first.itemId).toBe('b_0');
    expect(last).toMatchObject({ itemId: 't_0', width: 154, depth: 15, height: 89, y: 0, stackable: false });
    expect(last.z - last.depth / 2).toBeGreaterThanOrEqual(first.z + first.depth / 2);
  });

  it('좁은 틈에 거울을 끼우지 않고 같은 1톤에서 순서를 바꿔 통로를 확보한다', () => {
    const entries: Entry[] = [
      { ...bed, width: 1000, height: 650 },
      { furnitureId: 'd', label: 'DRAWER', width: 1300, depth: 400, height: 800, quantity: 1 },
      { furnitureId: 'p', label: 'PLANT', width: 400, depth: 500, height: 700, quantity: 2 },
      mirror,
    ];
    const plan = truckEstimate(entries);
    expect(plan.trucks).toEqual(oneTon);
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(5);
    expect(placed.map(p => p.itemId.split('_')[0])).toEqual(['d', 'b', 'm', 'p', 'p']);
    const index = placed.findIndex(b => b.itemId === 'm_0');
    const glass = placed[index];
    expect(glass).toMatchObject({ width: 8, depth: 189, height: 64, y: 0, loadLast: true });
    let left = glass.x - 4 + 84;
    let right = 84 - glass.x - 4;
    for (const p of placed.slice(0, index)) {
      if (p.z + p.depth / 2 <= glass.z - 94.5) continue;
      const gap = Math.abs(p.x - glass.x) - (p.width + 8) / 2;
      expect(gap).toBeGreaterThanOrEqual(5);
      if (p.x < glass.x) left = Math.min(left, gap);
      else right = Math.min(right, gap);
    }
    expect(Math.max(left, right)).toBeGreaterThanOrEqual(40);
    expect(placed.slice(index + 1).every(p => p.loadLast)).toBe(true);
  });

  it('긴 거울 열 장을 한쪽부터 실어도 마지막 한 장의 작업 통로가 남는다', () => {
    const plan = truckEstimate([{ ...mirror, quantity: 10 }]);
    expect(plan.trucks).toEqual(oneTon);
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(10);
    expect(canLoadInOrder(placed, { width: 168, depth: 278, height: 168 })).toBe(true);
    const last = placed.at(-1)!;
    // 벽 쪽이든 먼저 실은 거울 쪽이든 한쪽에는 통로가 남아야 한다.
    const others = placed.slice(0, -1);
    const left = last.x - Math.max(-84, ...others.filter(p => p.x < last.x).map(p => p.x + p.width / 2));
    const right = Math.min(84, ...others.filter(p => p.x > last.x).map(p => p.x - p.width / 2)) - last.x;
    expect(Math.max(left, right) - last.width / 2).toBeGreaterThanOrEqual(40);
  });

  it('화분의 방향을 바꿔 문틀과 손 간격을 제외한 폭에 세 줄을 놓는다', () => {
    const plant = { furnitureId: 'p', label: 'PLANT', width: 400, depth: 500, height: 700, quantity: 18 };
    const plan = truckEstimate([plant]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements).toHaveLength(18);
    expect(canLoadInOrder(plan.packing.trucks[0].placements, { width: 168, depth: 278, height: 168 })).toBe(true);
  });

  it('박스와 침대를 다시 놓고 전신거울을 먼저 들인 뒤 모니터를 후문과 평행하게 싣는다', () => {
    const plan = truckEstimate([
      { ...tv, label: 'COMPUTER_MONITOR', width: 1450, depth: 60, height: 856 },
      { ...mirror, depth: 75 }, { ...bed, width: 1100, depth: 2220, height: 500 }, addedBox(),
    ]);
    expect(plan.trucks).toEqual(oneTon);
    const items = plan.packing.trucks[0].placements;
    expect(items.slice(-2)).toMatchObject([
      { itemId: 'm_0', depth: 189, carry: 'panel' }, { itemId: 't_0', depth: 10, carry: 'panel' },
    ]);
    expect(canLoadInOrder(items, { width: 168, depth: 278, height: 168 })).toBe(true);
  });

  it('여러 대로 나누어도 트럭마다 실을 순서와 통로를 검증하고 수량을 보존한다', () => {
    const plan = truckEstimate([{ ...bed, quantity: 5 }, tv, mirror, { ...addedBox(), quantity: 4 }]);
    expect(plan.ready).toBe(true);
    expect(plan.packing.trucks.length).toBeGreaterThan(1);
    const ids = plan.packing.trucks.flatMap(t => t.placements.map(p => p.itemId));
    expect(ids.sort()).toEqual(plan.transport.units.map(u => u.id).sort());
    for (const { type, placements } of plan.packing.trucks) {
      const { width, depth, height } = TRUCK_PRESETS[type];
      expect(canLoadInOrder(placements, {
        width: width - WORK_CLEARANCE_CM, depth: depth - WORK_CLEARANCE_CM, height: height - WORK_CLEARANCE_CM,
      })).toBe(true);
    }
  });
});
