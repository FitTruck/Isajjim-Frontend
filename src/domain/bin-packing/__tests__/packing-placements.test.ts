import { describe, expect, it } from '@jest/globals';
import { extremePointsPack, packMultiTruck } from '../packer';
import { Orientation } from '../types';

const box = (id: string) => ({ id, width: 50, depth: 30, height: 35 });
const cargo = { width: 100, depth: 90, height: 70 };
const fullTruck = { id: 'full', width: 230, depth: 620, height: 240 };

describe('적재 후보 재사용', () => {
  it('같은 규격을 쌓을 때 새 받침이 생긴 위치를 다시 검사한다', () => {
    const items = Array.from({ length: 6 }, (_, i) => box(String(i)));
    const result = extremePointsPack(items, cargo);
    expect(result.placedItems.map(({ itemId, x, y, z, orientation }) =>
      [itemId, x, y, z, orientation]
    )).toEqual([
      ['0', -35, 0, -20, Orientation.WLH],
      ['1', 5, 0, -30, Orientation.LWH],
      ['2', -25, 35, -30, Orientation.LWH],
      ['3', 5, 0, 0, Orientation.LWH],
      ['4', 15, 35, -20, Orientation.WLH],
      ['5', -25, 35, 0, Orientation.LWH],
    ]);
  });

  it('더 작은 짐이 들어올 때 막혀 있던 위치에 다시 배치할 수 있다', () => {
    const items = Array.from({ length: 8 }, (_, i) => box(String(i)));
    items.push({ ...box('small'), width: 25 }, { ...box('extra'), width: 25 });
    const result = extremePointsPack(items, cargo);
    expect(result.unplacedItems).toEqual(['extra']);
    expect(result.placedItems[8]).toMatchObject({ itemId: 'small', x: -35, y: 0, z: 17.5 });
  });

  it('5톤 트럭을 채운 뒤 남은 짐에는 가장 작은 트럭을 배정한다', () => {
    const result = packMultiTruck([box('small'), fullTruck]);
    expect(result.success).toBe(true);
    expect(result.trucks.map(t => [t.type, t.utilization, t.placements.map(p => p.itemId)]))
      .toEqual([['5ton', 100, ['full']], ['1ton', 0.6, ['small']]]);
  });

  it('초과 규격이 있어도 최대 트럭의 나머지 짐을 모두 검사한다', () => {
    const oversize = { ...box('oversize'), width: 700, depth: 300, height: 100 };
    const result = packMultiTruck([oversize, fullTruck, box('small')]);
    expect(result.success).toBe(false);
    expect(result.unplacedItems).toEqual(['oversize']);
    expect(result.trucks.map(t => t.placements.map(p => p.itemId))).toEqual([['full'], ['small']]);
  });
});
