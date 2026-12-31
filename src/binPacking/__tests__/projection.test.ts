import { describe, expect, it } from '@jest/globals';
import { canLoadInOrder } from '../access';
import { packMultiTruck } from '../packer';
import { type OBBItem, Orientation } from '../types';

function cargo(sizes: number[][]): OBBItem[] {
  return sizes.map(([width, depth, height], index) => ({
    id: String(index),
    width,
    depth,
    height,
    weightG: 10000,
    floorOnly: true,
    stackable: false,
    orientations: [Orientation.LWH],
  }));
}

function expectOneTon(items: OBBItem[]) {
  const result = packMultiTruck(items, { practical: true });
  expect(result.cost).toBe(100);
  expect(result.trucks.map(t => t.type)).toEqual(['1ton']);
  const placed = result.trucks[0].placements;
  expect(placed.map(p => p.itemId).sort()).toEqual(items.map(item => item.id));
  expect(canLoadInOrder(placed, { width: 168, depth: 278, height: 168 })).toBe(true);
  return placed;
}

describe('서로 다른 높이와 깊이의 짐 사이에 남은 공간', () => {
  it('깊이가 다른 두 짐 뒤에서 긴 가구의 옆면까지 폭을 쓴다', () => {
    expectOneTon(
      cargo([
        [120, 278, 110],
        [25, 155, 168],
        [23, 160, 90],
        [48, 75, 70],
      ]),
    );
  });

  it('후문 쪽 짐의 옆에서 앞쪽의 짧은 짐까지 밀어 넣는다', () => {
    expectOneTon(
      cargo([
        [80, 180, 150],
        [88, 80, 100],
        [100, 98, 60],
        [68, 188, 40],
      ]),
    );
  });

  it('윗짐이 옆으로 5cm 나온 곳에서 남은 폭을 낮은 받침까지 쓴다', () => {
    const items = cargo([
      [110, 278, 55],
      [58, 278, 30],
      [115, 278, 65],
      [53, 278, 125],
    ]).map((item, i) => ({ ...item, floorOnly: i < 2, stackable: i < 2, maxTopLoadG: i < 2 ? 10000 : 0 }));
    const placed = expectOneTon(items);
    expect(placed.find(p => p.itemId === '3')?.y).toBe(30);

    const weak = items.map(item => (item.id === '1' ? { ...item, maxTopLoadG: 9999 } : item));
    expect(packMultiTruck(weak, { practical: true }).cost).toBeGreaterThan(100);
  });
});
