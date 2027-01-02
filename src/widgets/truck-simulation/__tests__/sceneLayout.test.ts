import { describe, expect, it } from '@jest/globals';
import type { TruckPlacement } from '../../../domain/bin-packing/types';
import { TRUCK_DIMENSIONS, type TruckType } from '../../../domain/truck/simulation';
import { baseIdOf, pinsFor, sceneBounds, sceneBox, truckOffset, viewCenter } from '../sceneLayout';
import { truckShape } from '../truckShape';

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

  it('적재 중에는 지금 트럭을, 다 실은 뒤에는 모든 트럭의 가운데를 본다', () => {
    const trucks = [truck('5ton'), truck('5ton')];
    const { y, z } = sceneBox(['5ton']);
    expect(viewCenter(trucks, 1, false)).toEqual([2.3 + 1.5, y, z]);
    expect(viewCenter(trucks, 1, true)).toEqual([(2.3 + 1.5) / 2, y, z]);
    expect(viewCenter([truck('1ton')], 0, true)).toEqual([0, sceneBox(['1ton']).y, sceneBox(['1ton']).z]);
  });

  it('여러 트럭의 적재함과 바퀴, 운전석을 모두 화면 범위에 담는다', () => {
    const types: TruckType[] = ['1ton', '5ton'];
    const { height, depth, y, z } = sceneBox(types);
    for (const type of types) {
      const { ground, front } = truckShape(type);
      const size = TRUCK_DIMENSIONS[type];
      expect(y + height / 2).toBeGreaterThanOrEqual(size.height - 1e-9);
      expect(y - height / 2).toBeLessThanOrEqual(-ground / 100 + 1e-9);
      expect(z + depth / 2).toBeGreaterThanOrEqual(size.depth / 2 - 1e-9);
      expect(z - depth / 2).toBeLessThanOrEqual(-size.depth / 2 - front / 100 + 1e-9);
    }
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

  it('폭이 다른 트럭을 나란히 놓아도 양 끝까지 화면 범위에 담는다', () => {
    const { center, size } = sceneBounds([truck('5ton'), truck('1ton')]);
    const left = -2.3 / 2, right = 2.3 + 1.5 + 1.7 / 2;
    expect(center[0]).toBeCloseTo((left + right) / 2);
    expect(size[0]).toBeCloseTo(right - left);
    const { height, depth, y, z } = sceneBox(['5ton', '1ton']);
    expect([center[1], center[2], size[1], size[2]]).toEqual([y, z, height, depth]);
  });
});
