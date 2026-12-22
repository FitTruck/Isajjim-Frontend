import type { Bounds, Placement } from '../Space/furnitureShapes';

export type { Bounds };

const cos30 = Math.sqrt(3) / 2;
const EPSILON = 0.02; // 적재기의 좌표 오차(cm)

/** 적재기의 cm 좌표를 화면 좌표로 옮긴다. x와 z가 커질수록 화면에 가깝다. */
export const project = (x: number, y: number, z: number): [number, number] => [(x - z) * cos30, (x + z) / 2 - y];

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

/** 뒤에 있는 것부터 그릴 번호 순서. 크기가 다른 상자는 중심 거리만으로 앞뒤를 정할 수 없다. */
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
    // 서로 물고 물려 앞뒤를 정할 수 없으면 가장 뒤에 놓인 것부터 그린다.
    const next = candidates.find(i => !waiting[i].size) ?? candidates[0];
    remaining.delete(next);
    waiting.forEach(blockers => blockers.delete(next));
    order.push(next);
  }
  return order;
}
