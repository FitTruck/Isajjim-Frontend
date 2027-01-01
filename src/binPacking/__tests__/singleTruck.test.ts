import { describe, expect, it } from '@jest/globals';
import { type Entry, truckEstimate } from '../../components/ResultPage/inventory';
import { toTruckItems } from '../../packing/transport';
import { canLoadInOrder } from '../access';
import { rotatedSize } from '../orientation';
import type { OBBItem, PlacedBox } from '../types';

const fiveTon = { width: 228, depth: 618, height: 238, payloadG: 5_000_000 };

const sofaBeds = [
  [1100, 1900],
  [1100, 1900],
  [1400, 2050],
  [800, 2050],
  [1400, 2200],
  [800, 2200],
].map(([width, depth], furnitureId): Entry => ({
  furnitureId,
  label: 'SOFA_BED',
  width,
  depth,
  height: 1000,
  quantity: 1,
}));

const drawers = (width: number): Entry[] => [
  { furnitureId: 'drawer', label: 'DRAWER', width, depth: 690, height: 1800, quantity: 21 },
];

type Plan = ReturnType<typeof truckEstimate>;
const cargoOf = (plan: Plan) => toTruckItems(plan.transport.units);

function expectValidFiveTon(items: OBBItem[], placed: PlacedBox[]) {
  expect(placed.map(p => p.itemId).sort()).toEqual(items.map(item => item.id).sort());
  expect(canLoadInOrder(placed, fiveTon)).toBe(true);
  expect(placed.every(p => p.y === 0)).toBe(true);
  expect(items.reduce((sum, item) => sum + item.weightG!, 0)).toBeLessThanOrEqual(fiveTon.payloadG);
  const volume = placed.reduce((sum, p) => sum + p.width * p.depth * p.height, 0);
  expect(volume).toBeLessThanOrEqual(230 * 620 * 240 * 0.8);
}

// [왼쪽, 안쪽, 폭, 깊이]로 직접 그린 배치. 계산과 별개로 한 대에 실린다는 근거가 된다.
function drawn(items: OBBItem[], layout: number[][]) {
  return layout.map(([left, front, width, depth], i): PlacedBox => {
    const item = items[i];
    const orientation = item.orientations!.find(o => {
      const size = rotatedSize(item, o);
      return size.width === width && size.depth === depth;
    })!;
    expect(orientation).toBeDefined();
    return {
      itemId: item.id,
      orientation,
      width,
      depth,
      height: item.height,
      x: left + width / 2 - fiveTon.width / 2,
      y: 0,
      z: front + depth / 2 - fiveTon.depth / 2,
    };
  });
}

describe('5톤 한 대에 실리는 짐을 2.5톤 두 대로 나누지 않는다', () => {
  const sofaLayout = [
    [0, 0, 110, 190],
    [110, 0, 110, 190],
    [0, 190, 140, 205],
    [140, 190, 80, 205],
    [0, 395, 140, 220],
    [140, 395, 80, 220],
  ];
  const drawerLayout = [
    ...Array.from({ length: 8 }, (_, i) => [0, i * 69, 90, 69]),
    ...Array.from({ length: 12 }, (_, i) => [90 + 69 * (i % 2), 90 * Math.floor(i / 2), 69, 90]),
    [90, 540, 90, 69],
  ];

  it.each([
    { name: '바닥을 96% 채우는 소파베드 6개', entries: sofaBeds, layout: sofaLayout },
    { name: '마지막 한 개를 돌려 놓아야 하는 서랍장 21개', entries: drawers(900), layout: drawerLayout },
  ])('$name', ({ entries, layout }) => {
    const plan = truckEstimate(entries);
    const items = cargoOf(plan);
    expectValidFiveTon(items, drawn(items, layout));

    expect(plan.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
    expectValidFiveTon(items, plan.packing.trucks[0].placements);
  });
});

describe('5톤 한 대에 실을 수 없으면 2.5톤 두 대를 유지한다', () => {
  it.each([
    // 90.1 + 69 + 69 > 228이라 어느 깊이에서도 폭을 207cm까지만 쓸 수 있어 21개가 들어가지 않는다.
    { name: '1mm 더 넓은 서랍장 21개', entries: drawers(901) },
    // 나란히 놓을 수 없는데 깊이 합이 618.2cm다.
    {
      name: '깊이 합이 2mm 넘치는 서로 다른 소파베드 2개',
      entries: [1750, 1700].map((height, i) => ({ ...sofaBeds[0], furnitureId: i, width: 1900, depth: 3091, height })),
    },
  ])('$name', ({ entries }) => {
    const plan = truckEstimate(entries);
    expect(plan.ready).toBe(true);
    expect(plan.trucks).toEqual([{ type: '2.5ton', quantity: 2 }]);
  });
});
