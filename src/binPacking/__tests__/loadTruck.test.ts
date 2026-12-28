import { describe, expect, it } from '@jest/globals';
import { extremePointsPack } from '../loadTruck';
import { type OBBItem, Orientation, type PlacedBox } from '../types';

const practical = { practical: true };
const fixed = [Orientation.LWH];
const base = { width: 40, depth: 40, height: 10, weightG: 1000, maxTopLoadG: 5000 };
const truck = { width: 40, depth: 40, height: 30 };

function expectLoadingPath(boxes: PlacedBox[]) {
  for (const [i, box] of boxes.entries()) {
    for (const before of boxes.slice(0, i)) {
      const sameLane = Math.abs(box.x - before.x) < (box.width + before.width) / 2;
      const sameHeight = box.y < before.y + before.height && before.y < box.y + box.height;
      if (sameLane && sameHeight) {
        expect(before.z + before.depth / 2).toBeLessThanOrEqual(box.z - box.depth / 2);
      }
    }
  }
}

describe('품목별 적재 자세', () => {
  const item = { ...base, id: 'panel', width: 80, depth: 30, height: 110 };

  it.each<[Orientation, number, number, number]>([
    [Orientation.LWH, 80, 30, 110],
    [Orientation.WLH, 30, 80, 110],
    [Orientation.LHW, 80, 110, 30],
    [Orientation.HLW, 110, 80, 30],
    [Orientation.WHL, 30, 110, 80],
    [Orientation.HWL, 110, 30, 80],
  ])('허용한 자세 %i에서 실제 차지하는 공간과 적층 제한을 반환한다', (orientation, width, depth, height) => {
    const dims = { width, depth, height };
    const result = extremePointsPack([{ ...item, orientations: [orientation] }], dims, practical);
    const upright = orientation === Orientation.LWH || orientation === Orientation.WLH;
    expect(result.placedItems).toMatchObject([{ ...dims, orientation, y: 0, stackable: upright }]);
  });

  it('허용하지 않은 눕힘 자세를 자동으로 쓰지 않는다', () => {
    const dims = { width: 80, depth: 110, height: 30 };
    expect(extremePointsPack([item], dims).unplacedItems).toEqual(['panel']);
    expect(extremePointsPack([{ ...item, orientations: [] }], dims).unplacedItems).toEqual(['panel']);
  });

  it('기본 탐색은 세운 자세를, 바닥 면적 탐색은 가장 좁은 허용 자세를 먼저 고른다', () => {
    const panel = { ...item, height: 20, orientations: [Orientation.LWH, Orientation.WHL, Orientation.LHW] };
    const dims = { width: 100, depth: 100, height: 100 };
    expect(extremePointsPack([panel], dims, practical).placedItems[0].orientation).toBe(Orientation.LWH);
    const result = extremePointsPack([panel], dims, { ...practical, order: 'footprint' });
    expect(result.placedItems).toMatchObject([{ width: 30, depth: 20, height: 80, stackable: false }]);
  });

  it('같은 규격의 첫 짐이 막혀도 다른 자세가 허용된 다음 짐을 놓는다', () => {
    const items = [
      { ...item, id: 'fixed', orientations: fixed },
      { ...item, id: 'turn', orientations: [Orientation.WLH] },
    ];
    const result = extremePointsPack(items, { width: 30, depth: 80, height: 110 }, { cornerFirst: false });
    expect(result.unplacedItems).toEqual(['fixed']);
    expect(result.placedItems).toMatchObject([{ itemId: 'turn', orientation: Orientation.WLH }]);
  });

  it('눕힌 물건은 받침으로 쓰지도, 다른 받침 위에 놓지도 않는다', () => {
    const side = { ...item, orientations: [Orientation.LHW] };
    const dims = { width: 80, depth: 110, height: 60 };
    const other = { ...base, id: 'box', ...dims, height: 20, orientations: fixed };
    expect(extremePointsPack([side, other], dims, practical).unplacedItems).toEqual(['box']);
    expect(extremePointsPack([{ ...other, floorOnly: true }, side], dims, practical).unplacedItems)
      .toEqual(['panel']);
  });
});

describe('하중과 부피 한도', () => {
  it('첫 받침까지 무게를 더하고 한도 초과로 거절한 짐은 누적하지 않는다', () => {
    const items = [
      { ...base, id: 'floor', maxTopLoadG: 2000 },
      { ...base, id: 'middle' },
      { ...base, id: 'heavy', weightG: 1001 },
      { ...base, id: 'light' },
    ];
    const result = extremePointsPack(items, truck, practical);
    expect(result.unplacedItems).toEqual(['heavy']);
    expect(result.placedItems.map(b => [b.itemId, b.y, b.weightG])).toEqual([
      ['floor', 0, 1000], ['middle', 10, 1000], ['light', 20, 1000],
    ]);
    expectLoadingPath(result.placedItems);
  });

  it('받침마다 상단 전체 무게를 검사하고 공통 받침에는 한 번만 더한다', () => {
    const lower = { ...base, id: 'floor', width: 80, floorOnly: true, maxTopLoadG: 4000 };
    const upper = { ...base, id: 'bridge', width: 80, weightG: 2000, stackable: false };
    const items = [lower, { ...base, id: 'left' }, { ...base, id: 'right' }, upper];
    const dims = { ...truck, width: 80 };
    expect(extremePointsPack(items, dims, practical).placedItems.map(b => b.y)).toEqual([0, 10, 10, 20]);
    for (const id of ['left', 'right']) {
      const weak = items.map(b => b.id === id ? { ...b, maxTopLoadG: 1999 } : b);
      expect(extremePointsPack(weak, dims, practical).unplacedItems).toEqual(['bridge']);
    }
  });

  it('실무 모드에서 짐 무게나 받침 한도를 모르면 쌓지 않는다', () => {
    const bottom = { ...base, id: 'bottom' };
    const top = { ...base, id: 'top' };
    for (const items of [
      [{ ...bottom, maxTopLoadG: undefined }, top],
      [{ ...bottom, weightG: undefined }, top],
      [bottom, { ...top, weightG: undefined }],
    ]) {
      expect(extremePointsPack(items, truck, practical).unplacedItems).toEqual(['top']);
    }
  });

  it('동일한 규격을 반복해도 적재 한도까지 입력 순서를 보존하고 나머지를 빠짐없이 돌려준다', () => {
    const items = Array.from({ length: 500 }, (_, index) => ({
      ...base, width: 10, depth: 10, id: String(index), maxTopLoadG: 1000,
    }));
    const ids = items.map(item => item.id);
    const result = extremePointsPack(items, { width: 100, depth: 100, height: 30 }, practical);
    expect(result.placedItems.map(box => box.itemId)).toEqual(ids.slice(0, 200));
    expect(result.unplacedItems).toEqual(ids.slice(200));
    expect(items.map(item => item.id)).toEqual(ids);
  });

  it('잘못된 치수와 음수 중량은 차량 잔여량에 반영하지 않는다', () => {
    const items = [
      { ...base, id: 'invalid', height: Number.NaN },
      { ...base, id: 'negative', weightG: -1000 },
      { ...base, id: 'ok' },
      { ...base, id: 'over' },
    ];
    const result = extremePointsPack(items, { ...truck, payloadG: 1000 }, practical);
    expect(result.placedItems.map(box => box.itemId)).toEqual(['ok']);
    expect(result.unplacedItems).toEqual(['invalid', 'negative', 'over']);
  });

  it('차량의 잔여 중량과 부피에 맞는 다음 짐까지 검사한다', () => {
    const items = [
      { ...base, id: 'first' },
      { ...base, id: 'heavy', weightG: 1001 },
      { ...base, id: 'second' },
    ];
    const result = extremePointsPack(items, { ...truck, payloadG: 2000 }, practical);
    expect(result.unplacedItems).toEqual(['heavy']);
    expect(result.volumeUtilization).toBe(66.7);
    const limited = extremePointsPack(items, truck, { ...practical, maxUtilization: 2 / 3 });
    expect(limited.unplacedItems).toEqual(['second']);
    expect(extremePointsPack(items, truck, { maxUtilization: 0 }).placedItems).toEqual([]);
  });
});

describe('후문 직선 반입', () => {
  it('두 짐이 맞닿을 수 있지만 반입 경로가 0.01cm라도 겹치면 놓지 않는다', () => {
    const fixedBase = { ...base, orientations: fixed, floorOnly: true };
    const dims = { width: 100, depth: 100, height: 100 };
    const load = (depth: number) => extremePointsPack([
      { ...fixedBase, id: 'left', width: 40, depth: 60, height: 80 },
      { ...fixedBase, id: 'right', width: 60, depth, height: 40 },
      { ...fixedBase, id: 'wide', width: 100, depth: 40, height: 20 },
    ], dims, practical);
    expect(load(60).success).toBe(true);
    expect(load(60.01).unplacedItems).toEqual(['wide']);
  });

  it('후문을 가로막은 짐 앞에 생긴 빈틈으로 밀어 넣지 않는다', () => {
    const items = [
      { ...base, id: 'tall', width: 40, depth: 60, height: 30, orientations: fixed },
      { ...base, id: 'wide', width: 100, depth: 40, height: 15, orientations: fixed },
      { ...base, id: 'gap', width: 60, depth: 60, height: 15, orientations: fixed },
    ];
    const dims = { width: 100, depth: 100, height: 30 };
    expect(extremePointsPack(items, dims).success).toBe(true);
    const result = extremePointsPack(items, dims, practical);
    expect(result.unplacedItems).toEqual(['gap']);
    expectLoadingPath(result.placedItems);
  });

  it('여러 파손품의 바닥 자리를 먼저 비우고 짐을 실은 뒤 안쪽 파손품부터 싣는다', () => {
    const fragile = { ...base, width: 80, depth: 10, height: 50, loadLast: true, orientations: fixed };
    const items = [
      { ...fragile, id: 'tv' }, { ...fragile, id: 'mirror' },
      { ...base, id: 'normal', width: 90, depth: 80, height: 50, orientations: fixed },
    ];
    const result = extremePointsPack(items, { width: 90, depth: 100, height: 100 }, practical);
    expect(result.placedItems).toMatchObject([
      { itemId: 'normal', z: -10 },
      { loadLast: true, y: 0, z: 35, stackable: false },
      { loadLast: true, y: 0, z: 45, stackable: false },
    ]);
    expectLoadingPath(result.placedItems);
  });

  it('한쪽 벽의 파손품 옆으로 긴 짐을 싣고 파손품 위에 쌓지 않는다', () => {
    const items = [
      { ...base, id: 'glass', width: 20, depth: 90, height: 60, loadLast: true, orientations: fixed },
      { ...base, id: 'long', width: 80, depth: 100, height: 60, orientations: fixed, floorOnly: true, stackable: false },
      { ...base, id: 'small', width: 20, depth: 40, height: 10 },
    ];
    const result = extremePointsPack(items, { width: 100, depth: 100, height: 100 }, practical);
    expect(result.unplacedItems).toEqual(['small']);
    expect(result.placedItems.map(b => b.itemId)).toEqual(['long', 'glass']);
    expect(Math.abs(result.placedItems[1].x)).toBe(40);
    expectLoadingPath(result.placedItems);
  });

  it('폭이 좁은 파손품은 양쪽 벽을 먼저 쓰고 가운데에 반입 공간을 둔다', () => {
    const glass = { ...base, width: 20, depth: 90, height: 60, loadLast: true, orientations: fixed };
    const items = [
      { ...glass, id: 'a' }, { ...glass, id: 'b' },
      { ...base, id: 'table', width: 60, depth: 100, height: 60 },
    ];
    const result = extremePointsPack(items, { width: 100, depth: 100, height: 70 }, practical);
    expect(result.placedItems.map(box => Math.abs(box.x))).toEqual([0, 40, 40]);
    expectLoadingPath(result.placedItems);
  });

  it('긴 가구가 차량 폭을 채우면 TV를 후문과 평행하게 세우는 순서도 탐색한다', () => {
    const items = [
      { ...base, id: 'tv', width: 120, depth: 16, height: 85, loadLast: true },
      { ...base, id: 'bed', width: 160, depth: 250, height: 50, floorOnly: true },
    ];
    const dims = { width: 165, depth: 275, height: 165 };
    const result = extremePointsPack(items, dims, { ...practical, order: 'longest', cornerFirst: false });
    expect(result.placedItems).toMatchObject([
      { itemId: 'bed', y: 0 }, { itemId: 'tv', depth: 16, z: 129.5, y: 0 },
    ]);
    expectLoadingPath(result.placedItems);
  });

  it('입력을 변경하지 않고 중복 ID가 있는 배치를 거절한다', () => {
    const items: OBBItem[] = [{ ...base, id: 'a' }, { ...base, id: 'a' }];
    expect(() => extremePointsPack(items, truck, practical)).toThrow(/ID/);
    expect(items).toEqual([{ ...base, id: 'a' }, { ...base, id: 'a' }]);
  });
});
