import type { Bounds, Placement } from '../truck-simulation/furnitureShapes';

export type { Bounds };

const cos30 = Math.sqrt(3) / 2;
const EPSILON = 0.02;

export const project = (x: number, y: number, z: number): [number, number] => [(x - z) * cos30, (x + z) / 2 - y];

/** 그림은 (1, 1, 1) 방향에서 본 모습이다. */
export const facesViewer = ([x, y, z]: readonly [number, number, number]) => x + y + z > EPSILON;

export const boundsOf = ({ x, y, z, width, height, depth }: Placement): Bounds => ({
  x0: x - width / 2, x1: x + width / 2, y0: y, y1: y + height, z0: z - depth / 2, z1: z + depth / 2,
});

function outline(b: Bounds) {
  return {
    left: project(b.x0, 0, b.z1)[0], right: project(b.x1, 0, b.z0)[0],
    top: project(b.x0, b.y1, b.z0)[1], bottom: project(b.x1, b.y0, b.z1)[1],
  };
}

const behind = (a: Bounds, b: Bounds) =>
  a.x1 <= b.x0 + EPSILON || a.y1 <= b.y0 + EPSILON || a.z1 <= b.z0 + EPSILON;

export function paintOrder(boxes: readonly Bounds[]): number[] {
  const outlines = boxes.map(outline);
  const depth = boxes.map(b => b.x0 + b.y0 + b.z0);
  const waiting = boxes.map((front, j) => new Set(boxes.flatMap((back, i) => {
    if (i === j) return [];
    const a = outlines[i], b = outlines[j];
    const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    return !apart && behind(back, front) && !behind(front, back) ? [i] : [];
  })));
  const remaining = new Set(boxes.map((_, i) => i).sort((i, j) => depth[i] - depth[j]));
  const order: number[] = [];
  while (remaining.size) {
    const candidates = [...remaining];
    const next = candidates.find(i => !waiting[i].size) ?? candidates[0];
    remaining.delete(next);
    waiting.forEach(blockers => blockers.delete(next));
    order.push(next);
  }
  return order;
}
