import { finish } from '../../utils/steps';
import { describe, expect, it } from '@jest/globals';
import { addedBox, truckEstimate } from '../../components/ResultPage/inventory';
import { canLoadInOrder } from '../access';
import { cheaperSingleTruck, optimizeOBB, packMultiTruck } from '../packer';
import { calculate2DOverlap, checkSupport } from '../support';
import { type OBBItem, Orientation, type PlacedBox } from '../types';

const oneTon = { width: 168, depth: 278, height: 168 };
const practical = { practical: true };
const boxes = (count: number, changes: Partial<OBBItem> = {}) =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i),
    width: 48,
    depth: 38,
    height: 34,
    weightG: 11000,
    maxTopLoadG: 22000,
    ...changes,
  }));

function expectValidBoxLoad(placed: PlacedBox[], topLoadG = 22000) {
  expect(canLoadInOrder(placed, oneTon)).toBe(true);
  for (const { x, y, z, width, depth } of placed) {
    const above = placed.filter(p => p.y > y && calculate2DOverlap(x, z, width, depth, p));
    expect(above.reduce((sum, p) => sum + p.weightG!, 0)).toBeLessThanOrEqual(topLoadG);
  }
}

describe('동일 규격 짐의 수평 회전', () => {
  it('우체국 5호 69개를 1톤에 싣고 각 박스의 지지와 상부 하중을 지킨다', () => {
    const plan = truckEstimate([{ ...addedBox(), quantity: 69 }], 'BOX_5');
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(169);
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(69);
    expect(canLoadInOrder(placed, oneTon)).toBe(true);
    expect(
      placed.every(
        ({ x, y, z, width, depth }, i) => y <= 102 && checkSupport(x, y, z, width, depth, placed.slice(0, i), 0.9),
      ),
    ).toBe(true);
  });

  it.each([64, 65, 66, 67, 68, 69])('박스 %i개를 자동 견적해도 1톤에 모두 싣는다', quantity => {
    const plan = truckEstimate([{ ...addedBox(), quantity }]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(plan.box).toEqual({ type: 'DAN_PLASTIC_BOX_5', quantity });
    expect(plan.unplaced).toBe(0);
  });

  it('직접 추가한 박스 67개와 주전자 포장 박스의 무게를 각각 유지해 1톤에 싣는다', () => {
    const plan = truckEstimate([
      { ...addedBox(), quantity: 67 },
      { furnitureId: 'kettle', label: 'KETTLE', width: 250, depth: 250, height: 220, quantity: 1 },
    ]);
    expect(plan.comparisonCost).toBe(168);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(68);
    expectValidBoxLoad(placed, 33000);
    expect(new Map(placed.map(p => [p.itemId, p.weightG]))).toEqual(
      new Map(plan.transport.units.map(u => [u.id, u.weightG])),
    );
    expect(placed.filter(p => p.weightG === 3500)).toHaveLength(1);
    expect(placed.filter(p => p.weightG === 11000)).toHaveLength(67);
  });

  it('15kg 박스가 첫 번째든 두 번째든 바닥 박스 위에 올린 무게만 상부 하중에 포함한다', () => {
    const items = boxes(69);
    items[0].weightG = 15000;
    const full = optimizeOBB(items, '1ton', practical);
    expect(full.placedItems).toHaveLength(69);
    expect(full.placedItems.find(p => p.itemId === '0')).toMatchObject({ weightG: 15000, y: 0 });
    expectValidBoxLoad(full.placedItems);

    items[0].weightG = 11000;
    items[1].weightG = 15000;
    const partial = optimizeOBB(items, '1ton', practical);
    expect(partial.placedItems.length).toBeGreaterThanOrEqual(68);
    expectValidBoxLoad(partial.placedItems);
  });

  it('무게가 다른 박스의 합이 1톤이면 모두 싣고 1g을 초과하면 마지막 박스를 남긴다', () => {
    const items = boxes(69, { weightG: 14500, maxTopLoadG: 29000 });
    items[0].weightG = 14000;
    expect(optimizeOBB(items, '1ton', practical).placedItems).toHaveLength(69);
    items[0].weightG++;
    expect(optimizeOBB(items, '1ton', practical).unplacedItems).toEqual(['68']);
  });

  it('첫 박스가 가벼워도 뒤따르는 박스의 무게로 적재 한도와 층수를 제한한다', () => {
    const items = boxes(69, { weightG: 15000, maxTopLoadG: 30000 });
    items[0].weightG = 11000;
    const result = optimizeOBB(items, '1ton', practical);
    expect(result.placedItems).toHaveLength(66);
    expect(result.placedItems.reduce((sum, p) => sum + p.weightG!, 0)).toBe(986000);
    expect(result.unplacedItems).toEqual(['66', '67', '68']);
    const heavier = boxes(69, { weightG: 11001 });
    heavier[0].weightG = 11000;
    expect(optimizeOBB(heavier, '1ton', practical).success).toBe(false);
  });

  it('뒤따르는 박스의 무게가 미상이거나 적재 제약이 다르면 첫 박스의 조건으로 쌓지 않는다', () => {
    for (const change of [
      { weightG: undefined },
      { orientations: [Orientation.LWH] },
      { maxTopLoadG: 21000 },
      { floorOnly: true },
      { stackable: false },
    ]) {
      const mixed = boxes(69).map((item, i) => (i ? { ...item, ...change } : item));
      expect(optimizeOBB(mixed, '1ton', practical).success).toBe(false);
    }
  });

  it('서랍장 5개는 눕히거나 겹치지 않고 한 대에 싣는다', () => {
    const plan = truckEstimate([
      {
        furnitureId: 1,
        label: 'DRAWER',
        width: 1050,
        depth: 650,
        height: 800,
        quantity: 5,
      },
    ]);
    expect(plan.comparisonCost).toBe(100);
    expect(plan.sideSuggestion).toBeNull();
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(5);
    expect(placed.every(p => p.y === 0 && p.height === 80)).toBe(true);
    expect(canLoadInOrder(placed, oneTon)).toBe(true);
  });

  it('폭을 나누면 각각 7개, 4개, 4개, 4개를 실을 수 있다', () => {
    const items = boxes(19, { width: 60, depth: 35, height: 70, floorOnly: true });
    const result = finish(cheaperSingleTruck(items, 160, practical));
    expect(result?.truckType).toBe('1ton');
    expect(result?.placedItems).toHaveLength(19);
  });

  it('소수점 치수가 경계에 닿는 배치는 허용하되 실제로 넘으면 제외한다', () => {
    const items = boxes(5, { width: 105.7, depth: 66.6, height: 80, floorOnly: true });
    const fit = optimizeOBB(items, '1ton', practical);
    expect(fit.success).toBe(true);
    expect(canLoadInOrder(fit.placedItems, oneTon)).toBe(true);
    const larger = items.map(item => ({ ...item, depth: 66.7 }));
    expect(optimizeOBB(larger, '1ton', practical).success).toBe(false);
  });

  it('두 대로 나누는 경우 각 박스를 한 번만 싣고 마지막 부분 적재의 순서를 지킨다', () => {
    const items = boxes(137);
    const result = packMultiTruck(items, { ...practical, truckCosts: { '2.5ton': 210 } });
    expect(result.trucks.map(t => t.type)).toEqual(['1ton', '1ton']);
    expect(result.trucks.flatMap(t => t.placements.map(p => p.itemId)).sort()).toEqual(items.map(i => i.id).sort());
    expect(result.trucks.every(t => canLoadInOrder(t.placements, oneTon))).toBe(true);
  });

  it('허용 자세, 지지 하중, 바닥 전용, 중량, 부피와 후문 높이를 넘지 않는다', () => {
    for (const limit of [
      { orientations: [Orientation.LWH] },
      { maxTopLoadG: 21000 },
      { floorOnly: true },
      { weightG: 15000, maxTopLoadG: 30000 },
    ]) {
      expect(optimizeOBB(boxes(69, limit), '1ton', practical).success).toBe(false);
    }
    expect(optimizeOBB(boxes(69), '1ton', { ...practical, maxUtilization: 0.5 }).success).toBe(false);
    const rearDoors = { '1ton': { width: 168, height: 101 } };
    expect(optimizeOBB(boxes(69), '1ton', { ...practical, rearDoors }).success).toBe(false);
  });
});
