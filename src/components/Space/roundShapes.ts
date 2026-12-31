import { mixColor } from './furnitureColors';
import type { Bounds } from './furnitureShapes';

export type RoundShape = 'fan' | 'plant' | 'lamp' | 'bedding' | 'plain';

/** 화분 테두리가 시작하는 높이의 비율 */
export const POT_RIM_BASE = 0.3;

export type Point = readonly [x: number, y: number, z: number];

export interface RoundFace {
  corners: Point[];
  color: string;
  /** 바깥쪽을 향하는 방향. 양쪽에서 다 보이는 잎에는 없다. */
  normal?: Point;
  /** 정면 이미지를 입히는 면 */
  image?: 'front';
  /** 테두리를 그리는 변. 숫자 i는 i번째와 다음 꼭짓점을 잇는 변이다. */
  edges: number[];
}

interface RoundPart extends Bounds {
  faces: RoundFace[];
}

type Pair = readonly [number, number];

const SIDES = 16;
const LIGHT: Point = [-0.5, 0.65, 0.57];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function boundsOf(faces: RoundFace[]): Bounds {
  const corners = faces.flatMap(face => face.corners);
  const edge = (axis: 0 | 1 | 2) => {
    const values = corners.map(corner => corner[axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [[x0, x1], [y0, y1], [z0, z1]] = [edge(0), edge(1), edge(2)];
  return { x0, x1, y0, y1, z0, z1 };
}

function lit(color: string, [x, y, z]: Point) {
  const facing = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
  return mixColor(color, '#3A2E28', (1 - facing) * 0.13);
}

/** 네 꼭짓점이 이루는 면에 수직이고 away 쪽을 향하는 방향 */
function outward([a, b, c, d]: Point[], away: Point): Point {
  const [px, py, pz] = [0, 1, 2].map(i => c[i] - a[i]),
    [qx, qy, qz] = [0, 1, 2].map(i => d[i] - b[i]);
  const cross = [py * qz - pz * qy, pz * qx - px * qz, px * qy - py * qx];
  const toward = cross[0] * away[0] + cross[1] * away[1] + cross[2] * away[2];
  const length = Math.hypot(...cross) * Math.sign(toward);
  return [cross[0] / length, cross[1] / length, cross[2] / length];
}

interface Drum {
  /** 원의 중심을 잇는 축. y는 세운 원기둥, z는 앞을 보는 원기둥이다. */
  axis: 'y' | 'z';
  center: Pair;
  /** 축 방향의 시작과 끝, 그 자리의 가로·세로 반지름 */
  from: number;
  to: number;
  start: Pair;
  end: Pair;
  color: string;
  image?: 'front';
}

/** 양 끝의 굵기가 다를 수 있는 둥근 기둥 */
function drum({ axis, center, from, to, start, end, color, image }: Drum): RoundPart {
  const at = (i: number, along: number, [a, b]: Pair): Point => {
    const angle = ((i % SIDES) * 2 * Math.PI) / SIDES;
    const u = center[0] + a * Math.cos(angle),
      v = center[1] + b * Math.sin(angle);
    return axis === 'y' ? [u, along, v] : [u, v, along];
  };
  const faces: RoundFace[] = [];
  for (let i = 0; i < SIDES; i++) {
    const corners = [at(i, to, end), at(i + 1, to, end), at(i + 1, from, start), at(i, from, start)];
    const middle = ((i + 0.5) * 2 * Math.PI) / SIDES;
    const normal = outward(
      corners,
      axis === 'y' ? [Math.cos(middle), 0, Math.sin(middle)] : [Math.cos(middle), Math.sin(middle), 0],
    );
    faces.push({ corners, normal, color: lit(color, normal), edges: [0, 2] });
  }
  const ring = [...Array(SIDES).keys()];
  for (const [along, radius, sign] of [
    [from, start, -1],
    [to, end, 1],
  ] as const) {
    const normal: Point = axis === 'y' ? [0, sign, 0] : [0, 0, sign];
    faces.push({ corners: ring.map(i => at(i, along, radius)), normal, color: lit(color, normal), image, edges: [] });
  }
  return { ...boundsOf(faces), faces };
}

/** 세운 기둥을 아래부터 차례로 쌓는다. 높이와 반지름은 전체 크기에 대한 비율이다. */
function stack(
  w: number,
  h: number,
  d: number,
  layers: [y0: number, y1: number, r0: number, r1: number, color: string][],
) {
  return layers.map(([y0, y1, r0, r1, color]) =>
    drum({
      axis: 'y',
      center: [w / 2, d / 2],
      from: h * y0,
      to: h * y1,
      start: [w * r0, d * r0],
      end: [w * r1, d * r1],
      color,
    }),
  );
}

/** 잎의 왼쪽 절반과 오른쪽 절반 색 */
const LEAF = {
  light: ['#82B27C', '#6FA06C'],
  middle: ['#72A26F', '#5E9262'],
  dark: ['#5F9465', '#4F8058'],
} as const;

/** 가운데 잎맥을 따라 접힌 잎 한 장. 거리와 높이는 전체 크기에 대한 비율이다. */
function leaf(
  w: number,
  h: number,
  d: number,
  angle: number,
  tip: Pair,
  base: number,
  colors: readonly [string, string],
): RoundFace[] {
  const place = (reach: number, side: number, y: number): Point => [
    w * (0.5 + (Math.cos(angle) * reach - Math.sin(angle) * side) / 2),
    h * y,
    d * (0.5 + (Math.sin(angle) * reach + Math.cos(angle) * side) / 2),
  ];
  const [reach, top] = tip;
  const rib = (t: number, side = 0) => place(mix(0.06, reach, t), side, mix(base, top, 1 - (1 - t) ** 1.6));
  return ([-1, 1] as const).map((side, i) => ({
    corners: [rib(0), rib(0.35, side * 0.2), rib(0.7, side * 0.17), rib(1), rib(0.55)],
    color: colors[i],
    edges: [0, 1, 2],
  }));
}

const FABRIC = ['#E8D9C5', '#C9D3DF'];
const FOLD_CM = 13, MAX_FOLDS = 5;

/** 모서리가 둥근 덩어리. 앞뒤로 길게 뻗은 팔각기둥이다. */
function fold(w: number, d: number, y0: number, y1: number, color: string, maxRadius = Infinity): RoundPart {
  const r = Math.min((y1 - y0) * 0.36, w * 0.12, maxRadius), slope = r * 0.9;
  const outline: Pair[] = [
    [r, y0], [w - r, y0], [w, y0 + slope], [w, y1 - slope], [w - r, y1], [r, y1], [0, y1 - slope], [0, y0 + slope],
  ];
  const middle = (y0 + y1) / 2;
  const sides = outline.map(([ax, ay], i): RoundFace => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const corners: Point[] = [[ax, ay, 0], [bx, by, 0], [bx, by, d], [ax, ay, d]];
    const normal = outward(corners, [(ax + bx) / 2 - w / 2, (ay + by) / 2 - middle, 0]);
    return { corners, normal, color: lit(color, normal), edges: [] };
  });
  const ends = ([[0, -1], [d, 1]] as const).map(([z, sign]): RoundFace => {
    const normal: Point = [0, 0, sign];
    return { corners: outline.map(([x, y]): Point => [x, y, z]), normal, color: lit(color, normal), edges: outline.map((_, i) => i) };
  });
  const faces = [...sides, ...ends];
  return { ...boundsOf(faces), faces };
}

const PLAIN = '#D3D7DB', PLAIN_RADIUS_CM = 6;

const builders: Record<RoundShape, (w: number, h: number, d: number) => RoundPart[]> = {
  bedding: (w, h, d) => {
    const count = Math.min(MAX_FOLDS, Math.max(1, Math.round(h / FOLD_CM)));
    return Array.from({ length: count }, (_, i) =>
      fold(w, d, (h * i) / count, (h * (i + 1)) / count, FABRIC[i % FABRIC.length]));
  },
  plain: (w, h, d) => [fold(w, d, 0, h, PLAIN, PLAIN_RADIUS_CM)],
  lamp: (w, h, d) =>
    stack(w, h, d, [
      [0, 0.03, 0.3, 0.3, '#6B4F33'],
      [0.03, 0.09, 0.3, 0.12, '#8A6944'],
      [0.09, 0.27, 0.035, 0.035, '#8A6944'],
      [0.27, 0.33, 0.05, 0.11, '#A67F52'],
      [0.33, 0.39, 0.11, 0.05, '#A67F52'],
      [0.39, 0.6, 0.035, 0.035, '#8A6944'],
      [0.6, 1, 0.5, 0.24, '#F4E1B5'],
    ]),
  plant: (w, h, d) => {
    const base = 0.38;
    const around = (count: number, turn: number, reach: number, top: number, colors: readonly [string, string]) =>
      Array.from({ length: count }, (_, i) =>
        leaf(w, h, d, ((i + turn) * 2 * Math.PI) / count, [reach, top], base, colors),
      );
    const leaves = [
      ...around(8, 0, 1, 0.62, LEAF.dark),
      ...around(6, 0.5, 0.72, 0.84, LEAF.middle),
      ...around(3, 0.25, 0.22, 1, LEAF.light),
    ].flat();
    return [
      ...stack(w, h, d, [
        [0, POT_RIM_BASE, 0.19, 0.27, '#D68B62'],
        [POT_RIM_BASE, base, 0.3, 0.3, '#E09A72'],
      ]).map(p => ({ ...p, faces: p.faces.map(face => ({ ...face, edges: [] })) })),
      { ...boundsOf(leaves), faces: leaves },
    ];
  },
  fan: (w, h, d) => {
    const cage = { axis: 'z', center: [w / 2, h * 0.755], start: [w / 2, h * 0.245], end: [w / 2, h * 0.245] } as const;
    const motor = [w * 0.16, h * 0.075] as const;
    return [
      ...stack(w, h, d, [
        [0, 0.025, 0.5, 0.5, '#A3AFB8'],
        [0.025, 0.06, 0.5, 0.2, '#E4E8EB'],
        [0.06, 0.24, 0.035, 0.035, '#CFD4D8'],
        [0.24, 0.33, 0.065, 0.065, '#E4E8EB'],
        [0.33, 0.51, 0.035, 0.035, '#CFD4D8'],
      ]),
      drum({
        ...cage,
        from: d * 0.2,
        to: d * 0.45,
        start: [motor[0] * 0.7, motor[1] * 0.7],
        end: motor,
        color: '#E4E8EB',
      }),
      drum({ ...cage, from: d * 0.45, to: d * 0.7, color: '#B5C2CB', image: 'front' }),
    ];
  },
};

export const isRound = (shape: string): shape is RoundShape => shape in builders;

export function buildRoundParts(shape: RoundShape, width: number, height: number, depth: number): RoundPart[] {
  return builders[shape](width, height, depth);
}
