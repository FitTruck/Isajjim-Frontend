import { describe, expect, it } from '@jest/globals';
import type { TruckPlacement } from '../../../binPacking/types';
import { TRUCK_DIMENSIONS } from '../../../types/simulation';
import { baseIdOf, furnitureSizes, packingItems, pinsFor, truckCounts, truckOffset, viewCenter } from '../sceneLayout';

const truck = (type: string): TruckPlacement => ({ type, placements: [], utilization: 0 } as unknown as TruckPlacement);

describe('3D 화면 배치 계산', () => {
  it('트럭을 폭과 1.5m 간격만큼 옆으로 띄워 놓는다', () => {
    const trucks = [truck('5ton'), truck('2.5ton'), truck('1ton')];
    expect(trucks.map((_, i) => truckOffset(trucks, i))).toEqual([0, 2.3 + 1.5, 2.3 + 1.5 + 2 + 1.5]);
  });

  it('수량 번호를 떼어 원래 가구 ID를 찾는다', () => {
    expect(baseIdOf('11_0')).toBe('11');
    expect(baseIdOf('added-3_12')).toBe('added-3');
    expect(baseIdOf('box_a')).toBe('box_a');
    expect(baseIdOf('plain')).toBe('plain');
  });

  it('mm 치수를 m로 바꾸고 0 치수는 1mm로 본다', () => {
    const sizes = furnitureSizes([{ furnitureId: 7, label: 'SOFA', quantity: 1, width: 2000, depth: 0, height: 850 }]);
    expect(sizes.get('7')).toMatchObject({ width: 2, depth: 0.001, height: 0.85 });
  });

  it('수량만큼 cm 단위 적재 항목을 만들고 0개는 뺀다', () => {
    const furniture = [
      { furnitureId: 1, label: 'SOFA', quantity: 2, width: 2000, depth: 900, height: 850 },
      { furnitureId: 2, label: 'TABLE', quantity: 0, width: 1500, depth: 850, height: 575 },
    ];
    expect(packingItems(furniture, furnitureSizes(furniture))).toEqual([
      { id: '1_0', width: 200, depth: 90, height: 85 },
      { id: '1_1', width: 200, depth: 90, height: 85 },
    ]);
  });

  it('적재 중에는 지금 트럭을, 다 실은 뒤에는 모든 트럭의 가운데를 본다', () => {
    const trucks = [truck('5ton'), truck('5ton')];
    const half = TRUCK_DIMENSIONS['5ton'].height / 2;
    expect(viewCenter(trucks, 1, '5ton', false)).toEqual([2.3 + 1.5, half, 0]);
    expect(viewCenter(trucks, 1, '5ton', true)).toEqual([(2.3 + 1.5) / 2, half, 0]);
    expect(viewCenter([], 0, 'unknown', false)).toEqual([0, TRUCK_DIMENSIONS['2.5ton'].height / 2, 0]);
  });

  it('보이는 짐 중 이름표가 있는 짐 위에만 핀을 꽂는다', () => {
    const placed = (itemId: string) => ({ itemId, x: 50, y: 0, z: -20, width: 10, depth: 10, height: 40 });
    const trucks = [
      { ...truck('5ton'), placements: [placed('1_0'), placed('2_0')] },
      { ...truck('1ton'), placements: [placed('3_0')] },
    ] as unknown as TruckPlacement[];
    const pins = pinsFor(trucks, new Map([['1_0', 'A'], ['3_0', 'B'], ['2_0', 'C']]), new Set(['1_0', '3_0']));
    expect(pins).toEqual([
      { id: '1_0', label: 'A', position: [0.5, 0.4, -0.2] },
      { id: '3_0', label: 'B', position: [2.3 + 1.5 + 0.5, 0.4, -0.2] },
    ]);
  });

  it('트럭 종류별 대수를 센다', () => {
    expect(truckCounts([truck('5ton'), truck('1ton'), truck('5ton')]))
      .toEqual([{ type: '5ton', quantity: 2 }, { type: '1ton', quantity: 1 }]);
  });
});
