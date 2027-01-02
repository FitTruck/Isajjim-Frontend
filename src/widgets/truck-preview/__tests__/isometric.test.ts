import { describe, expect, it } from '@jest/globals';
import { packMultiTruck } from '../../../domain/bin-packing/packer';
import { Bounds, boundsOf, paintOrder } from '../isometric';
import { buildParts, SHAPES } from '../../truck-simulation/furnitureShapes';
import { buildRoundParts } from '../../truck-simulation/roundShapes';

function covers(front: Bounds, x: number, y: number, z: number) {
  const near = Math.max(front.x0 - x, front.y0 - y, front.z0 - z);
  const far = Math.min(front.x1 - x, front.y1 - y, front.z1 - z);
  return far - near > 0.05 && near > -0.03;
}

function expectVisible(boxes: Bounds[]) {
  const order = paintOrder(boxes);
  expect([...order].sort((a, b) => a - b)).toEqual(boxes.map((_, i) => i));
  const rank = new Map(order.map((index, position) => [index, position]));
  const steps = [0.05, 0.35, 0.65, 0.95];
  boxes.forEach((back, i) => boxes.forEach((front, j) => {
    if (i === j) return;
    const hidden = steps.some(a => steps.some(b => [
      [back.x0 + (back.x1 - back.x0) * a, back.y1, back.z0 + (back.z1 - back.z0) * b],
      [back.x1, back.y0 + (back.y1 - back.y0) * a, back.z0 + (back.z1 - back.z0) * b],
      [back.x0 + (back.x1 - back.x0) * a, back.y0 + (back.y1 - back.y0) * b, back.z1],
    ].some(([x, y, z]) => covers(front, x, y, z))));
    if (hidden) expect(rank.get(i)!).toBeLessThan(rank.get(j)!);
  }));
}

describe('그림에서 가구를 그리는 순서', () => {
  it('뒤에 있는 큰 가구를 앞에 있는 작은 가구보다 먼저 그린다', () => {
    const wardrobe = { x0: 0, x1: 60, y0: 0, y1: 200, z0: 0, z1: 200 };
    const stool = { x0: 60, x1: 100, y0: 0, y1: 40, z0: 0, z1: 40 };
    expect(paintOrder([stool, wardrobe])).toEqual([1, 0]);
  });

  it('모든 가구 모양에서 앞쪽 부품이 뒤쪽 부품을 가린다', () => {
    for (const shape of SHAPES) {
      expectVisible(buildParts(shape, 180, 90, 80));
    }
    for (const shape of ['fan', 'plant', 'lamp'] as const) {
      expectVisible(buildRoundParts(shape, 40, 80, 40));
    }
  });

  it('실제 적재 결과에서 앞에 있는 짐이 뒤에 있는 짐을 가린다', () => {
    const kinds = [[220, 85, 90], [77, 165, 70], [150, 57, 85], [55, 35, 40], [57, 95, 57], [132, 67, 10]];
    const items = Array.from({ length: 36 }, (_, i) => {
      const [width, height, depth] = kinds[i % kinds.length];
      return { id: `${i}_0`, width, height, depth };
    });
    const { trucks } = packMultiTruck(items);
    expect(trucks.length).toBeGreaterThan(0);
    for (const truck of trucks) expectVisible(truck.placements.map(boundsOf));
  });

  it('서로 물고 물리는 배치에서도 멈추지 않고 모두 그린다', () => {
    const loop = [
      { x0: 0, x1: 30, y0: 0, y1: 10, z0: 10, z1: 20 },
      { x0: 20, x1: 30, y0: 0, y1: 30, z0: 20, z1: 30 },
      { x0: 0, x1: 30, y0: 10, y1: 20, z0: 0, z1: 30 },
    ];
    expect(paintOrder(loop)).toHaveLength(3);
  });
});
