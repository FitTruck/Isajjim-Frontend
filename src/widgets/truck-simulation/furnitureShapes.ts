import { rotatedSize } from '../../domain/bin-packing/orientation';
import type { PlacedBox } from '../../domain/bin-packing/types';

export const SHAPES = ['block', 'sofa', 'chair', 'table', 'bed', 'bunkBed', 'tv', 'piano'] as const;
export type Shape = typeof SHAPES[number];

export interface Bounds { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

const CONTACT = 0.1;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

function part(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Bounds {
  return { x0, x1, y0, y1, z0, z1 };
}

function legs(w: number, h: number, d: number, size: number) {
  const x = Math.min(size, w * 0.15), z = Math.min(size, d * 0.15);
  return [0, w - x].flatMap(x0 => [0, d - z].map(z0 => part(x0, x0 + x, 0, h, z0, z0 + z)));
}

function mattress(x0: number, x1: number, y0: number, y1: number, d: number) {
  const top = y0 + (y1 - y0) * 0.7, width = x1 - x0;
  const pillows = d > 120 ? [[0.08, 0.47], [0.53, 0.92]] : [[0.15, 0.85]];
  return [
    part(x0, x1, y0, top, d * 0.03, d * 0.97),
    ...pillows.map(([a, b]) => part(x0 + width * 0.03, x0 + width * 0.2, top, y1, d * a, d * b)),
  ];
}

const builders: Record<Shape, (w: number, h: number, d: number) => Bounds[]> = {
  block: (w, h, d) => [part(0, w, 0, h, 0, d)],
  sofa: (w, h, d) => {
    const arm = Math.min(22, w * 0.14), back = d * 0.27, inner = w - arm * 2;
    const seats = w > 170 ? 3 : w > 110 ? 2 : 1, seat = inner / seats;
    return [
      part(0, w, 0, h, 0, back),
      part(0, arm, 0, h * 0.7, back, d), part(w - arm, w, 0, h * 0.7, back, d),
      part(arm, w - arm, 0, h * 0.34, back, d * 0.97),
      ...range(seats).map(i => part(arm + seat * i, arm + seat * (i + 1), h * 0.34, h * 0.54, back, d)),
    ];
  },
  chair: (w, h, d) => [
    ...legs(w, h * 0.46, d, 4), part(0, w, h * 0.46, h * 0.52, 0, d), part(0, w, h * 0.52, h, 0, Math.min(6, d * 0.12)),
  ],
  table: (w, h, d) => {
    const top = h - Math.min(5, h * 0.12);
    return [...legs(w, top, d, 6), part(0, w, top, h, 0, d)];
  },
  bed: (w, h, d) => {
    const head = Math.min(6, w * 0.05);
    return [part(0, head, 0, h, 0, d), part(head, w, 0, h * 0.4, 0, d), ...mattress(head, w * 0.985, h * 0.4, h * 0.88, d)];
  },
  bunkBed: (w, h, d) => {
    const post = Math.min(6, w * 0.05);
    const level = (y: number) => [
      part(post, w - post, h * y, h * (y + 0.07), 0, d), ...mattress(post, w - post, h * (y + 0.07), h * (y + 0.18), d),
    ];
    return [...[0, w - post].map(x => part(x, x + post, 0, h, 0, d)), ...level(0.12), ...level(0.6)];
  },
  tv: (w, h, d) => [
    part(w * 0.3, w * 0.7, 0, h * 0.03, 0, d), part(w * 0.46, w * 0.54, h * 0.03, h * 0.1, d * 0.3, d * 0.6),
    part(0, w, h * 0.1, h, d * 0.2, d * 0.65), part(w * 0.02, w * 0.98, h * 0.14, h * 0.97, d * 0.65, d * 0.75),
  ],
  piano: (w, h, d) => {
    const body = d * 0.5, leg = w * 0.05;
    return [
      part(0, w, 0, h, 0, body), part(0, w, h * 0.5, h * 0.6, body, d),
      part(0, leg, 0, h * 0.5, d * 0.85, d), part(w - leg, w, 0, h * 0.5, d * 0.85, d),
      part(w * 0.04, w * 0.96, h * 0.6, h * 0.63, d * 0.62, d * 0.94),
    ];
  },
};

const covers: Partial<Record<Shape, (w: number, h: number, d: number) => Bounds>> = {
  bed: (w, h, d) => part(Math.min(6, w * 0.05), w, h * 0.736, h, 0, d),
  bunkBed: (w, h, d) => {
    const post = Math.min(6, w * 0.05);
    return part(post, w - post, h * 0.747, h, 0, d);
  },
  sofa: (w, h, d) => part(0, w, h * 0.7, h, d * 0.27, d),
  chair: (w, h, d) => part(0, w, h * 0.52, h, Math.min(6, d * 0.12), d),
  piano: (w, h, d) => part(0, w, h * 0.63, h, d * 0.5, d),
};

const overlaps = (a: Bounds, b: Bounds) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;

export function buildParts(shape: Shape, width: number, height: number, depth: number, loaded = false): Bounds[] {
  const parts = builders[shape](width, height, depth);
  const cover = loaded && covers[shape]?.(width, height, depth);
  return cover ? [...parts.filter(p => !overlaps(p, cover)), cover] : parts;
}

export interface Placement { x: number; y: number; z: number; width: number; height: number; depth: number }

export function loadedItems(placements: readonly (Placement & { itemId: string })[]): Set<string> {
  return new Set(placements.filter(below => placements.some(above =>
    Math.abs(below.y + below.height - above.y) < CONTACT
    && Math.abs(below.x - above.x) < (below.width + above.width) / 2 - CONTACT
    && Math.abs(below.z - above.z) < (below.depth + above.depth) / 2 - CONTACT)).map(item => item.itemId));
}

export type ModelSize = Pick<PlacedBox, 'width' | 'depth' | 'height' | 'orientation'>;

const TURNS = ['xyz', 'yzx', 'zxy'];

/** 가구의 가로(across), 세로(y), 앞뒤(front) 축이 트럭의 어느 축에 놓이는지 구한다. */
export function placedAxes({ x, y, z, width, height, depth, orientation }: Placement & ModelSize) {
  const axes = rotatedSize({ width: 'x', depth: 'z', height: 'y' } as const, orientation);
  const original = { [axes.width]: width, [axes.depth]: depth, [axes.height]: height };
  const [across, front] = original.x >= original.z ? ['x', 'z'] : ['z', 'x'];
  const start = { x: x - width / 2, y, z: z - depth / 2 };
  const world = { [axes.width]: 'x', [axes.height]: 'y', [axes.depth]: 'z' } as Record<string, 'x' | 'y' | 'z'>;
  const placed = [world[across], world.y, world[front]] as const;
  return {
    size: [original[across], original.y, original[front]] as const,
    axes: placed,
    /** 가로를 반대로 놓아야 앞면 그림의 좌우가 뒤집히지 않는다. */
    reversed: !TURNS.includes(placed.join('')),
    start,
  };
}
