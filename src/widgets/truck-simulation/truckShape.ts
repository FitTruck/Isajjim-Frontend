import { TRUCK_PRESETS } from '../../domain/bin-packing/constants';
import { mixColor, type Paint, TRUCK_BODY } from './furnitureColors';

export type Point = readonly [x: number, y: number, z: number];

/** 볼록한 면 하나. normal은 바깥쪽을 향한다. */
export interface Face {
  points: Point[];
  normal: Point;
  color: string;
  /** 둥근 면을 매끄럽게 칠할 때 쓰는 꼭짓점별 색 */
  shades?: string[];
}

/** 적재함 바닥이 y=0, 뒷문이 +z, 운전석이 -z다. 단위는 cm이고 적재함 크기는 견적 계산과 같다. */
export interface TruckShape {
  faces: Face[];
  /** 적재함 바닥에서 땅까지의 높이 */
  ground: number;
  /** 적재함 앞으로 나온 길이 */
  front: number;
  /** 적재함 옆으로 나온 거울의 폭 */
  side: number;
  /** 그림에서 보이는 쪽(+x) 바퀴의 바깥면 가운데 */
  wheels: { center: Point; radius: number }[];
  /** 뒤쪽 등의 테두리 */
  lamps: Point[][];
}

const BODY: Record<string, { ground: number; wheel: number; cab: number; roof: number }> = {
  '1ton': { ground: 74, wheel: 31, cab: 142, roof: 124 },
  '2.5ton': { ground: 88, wheel: 37, cab: 162, roof: 144 },
  '5ton': { ground: 102, wheel: 44, cab: 188, roof: 172 },
};
const GAP = 14, BUMPER = 9, MIRROR = 18;
const TAPER = 0.08;
const ARC = 4;
const TONES = 14;

interface RimPoint { z: number; y: number; nz: number; ny: number }
type Corner = readonly [z: number, y: number, radius: number];

const paintFor = ({ dark, light }: Paint, [x, y, z]: Point) => {
  const light01 = Math.min(1, Math.max(0, 0.5 + 0.5 * y + 0.12 * x - 0.1 * Math.max(0, z)));
  return mixColor(dark, light, Math.round(light01 * TONES) / TONES);
};

/** 볼록한 다각형의 모서리를 둥글린다. */
function rounded(corners: readonly Corner[]): RimPoint[] {
  const area = corners.reduce((sum, [z, y], i) => {
    const [nextZ, nextY] = corners[(i + 1) % corners.length];
    return sum + z * nextY - nextZ * y;
  }, 0);
  const normalOf = (a: Corner, b: Corner) => Math.atan2(-Math.sign(area) * (b[0] - a[0]), Math.sign(area) * (b[1] - a[1]));
  return corners.flatMap((corner, i) => {
    const before = corners[(i + corners.length - 1) % corners.length], after = corners[(i + 1) % corners.length];
    const start = normalOf(before, corner);
    let turn = normalOf(corner, after) - start;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const [z, y, radius] = corner;
    const middle = start + turn / 2, reach = radius / Math.cos(turn / 2);
    const cz = z - reach * Math.cos(middle), cy = y - reach * Math.sin(middle);
    return Array.from({ length: ARC + 1 }, (_, k) => {
      const nz = Math.cos(start + turn * k / ARC), ny = Math.sin(start + turn * k / ARC);
      return { z: cz + radius * nz, y: cy + radius * ny, nz, ny };
    });
  });
}

const circle = (z: number, y: number, radius: number, steps = 28): RimPoint[] => Array.from({ length: steps }, (_, i) => {
  const nz = Math.cos(i * 2 * Math.PI / steps), ny = Math.sin(i * 2 * Math.PI / steps);
  return { z: z + radius * nz, y: y + radius * ny, nz, ny };
});

/** 옆모습을 x 방향으로 늘리고 양쪽 모서리를 둥글린 입체 */
function solid(rim: readonly RimPoint[], x0: number, x1: number, bevel: number, paint: Paint): Face[] {
  const ring = (step: number, sign: 1 | -1) => {
    const angle = step * Math.PI / 2 / ARC, across = Math.sin(angle), along = Math.cos(angle);
    const x = (sign > 0 ? x1 : x0) - sign * bevel * (1 - across), inset = bevel * (1 - along);
    return rim.map(({ z, y, nz, ny }) => ({
      point: [x, y - ny * inset, z - nz * inset] as Point, normal: [sign * across, ny * along, nz * along] as Point,
    }));
  };
  const steps = Array.from({ length: ARC + 1 }, (_, i) => i);
  const rings = [...steps.map(i => ring(ARC - i, -1)), ...steps.map(i => ring(i, 1))];
  const faces = rings.slice(1).flatMap((next, r) => rim.map((_, i): Face => {
    const j = (i + 1) % rim.length;
    const corners = [rings[r][i], rings[r][j], next[j], next[i]];
    const normal = [0, 1, 2].map(axis => corners.reduce((sum, c) => sum + c.normal[axis], 0) / 4) as unknown as Point;
    return { points: corners.map(c => c.point), normal, color: paintFor(paint, normal), shades: corners.map(c => paintFor(paint, c.normal)) };
  }));
  const cap = (points: { point: Point }[], normal: Point): Face =>
    ({ points: points.map(p => p.point), normal, color: paintFor(paint, normal) });
  return [...faces, cap(rings[0], [-1, 0, 0]), cap(rings[rings.length - 1], [1, 0, 0])]
    .sort((a, b) => a.color < b.color ? -1 : a.color > b.color ? 1 : 0);
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, radius: number, paint: Paint) =>
  solid(rounded([[z0, y0, radius], [z0, y1, radius], [z1, y1, radius], [z1, y0, radius]]), x0, x1, radius, paint);

function build(type: string): TruckShape {
  const { width, depth } = TRUCK_PRESETS[type];
  const { ground, wheel, cab, roof } = BODY[type];
  const { body, dark, tire, glass, glare, seam, rim, lamp, signal, tail, shadow } = TRUCK_BODY;
  const half = width / 2, rear = depth / 2;
  const back = -rear - GAP, nose = back - cab;
  const axle = -ground + wheel, sill = axle + wheel * 0.15;
  const tall = roof - sill;
  const belt = sill + tall * 0.5, chin = sill + tall * 0.2;
  const hood = nose + cab * 0.05, brow = nose + cab * 0.27;

  /** 운전석은 위로 갈수록 살짝 좁아진다. */
  const taper = ([x, y, z]: Point): Point => [x * (1 - TAPER * (y - sill) / tall), y, z];
  const tapered = (faces: Face[]) => faces.map(face => ({ ...face, points: face.points.map(taper) }));

  const onSide = (sign: 1 | -1, rimPoints: readonly { z: number; y: number }[], color: string, lift = 1): Face => ({
    points: rimPoints.map(({ z, y }) => { const [x] = taper([half, y, z]); return [sign * (x + lift), y, z]; }),
    normal: [sign, 0, 0], color,
  });
  /** 운전석 앞면 위의 (가로 비율, 세로 비율) 좌표에 그린다. */
  const onFront = (low: readonly [number, number], high: readonly [number, number], corners: readonly Corner[], color: string, lift = 1): Face => {
    const [z0, y0] = low, [z1, y1] = high;
    const length = Math.hypot(z1 - z0, y1 - y0);
    const ny = (z1 - z0) / length, nz = -(y1 - y0) / length;
    const points = rounded(corners.map(([x, t, r]) => [x * half, t * length, r])).map(({ z: x, y: up }): Point => {
      const t = up / length;
      const [px, py, pz] = taper([x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]);
      return [px, py + ny * lift, pz + nz * lift];
    });
    return { points, normal: [0, ny, nz], color };
  };
  const stripe = (sign: 1 | -1, from: readonly [number, number], to: readonly [number, number], thick: number, color: string) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const dz = -(to[1] - from[1]) / length * thick / 2, dy = (to[0] - from[0]) / length * thick / 2;
    return onSide(sign, [
      { z: from[0] + dz, y: from[1] + dy }, { z: to[0] + dz, y: to[1] + dy }, { z: to[0] - dz, y: to[1] - dy }, { z: from[0] - dz, y: from[1] - dy },
    ], color);
  };

  const frontAxle = nose + cab * 0.45, rearAxle = rear - depth * 0.2;
  const hub = (sign: 1 | -1, z: number, x: number) => ([[0.6, rim.dark], [0.54, rim.light], [0.3, rim.dark], [0.22, rim.light], [0.12, dark.dark]] as const)
    .map(([scale, color], i): Face => ({
      points: circle(z, axle, wheel * scale, 24).map(p => [sign * (x + 0.6 * (i + 1)), p.y, p.z]), normal: [sign, 0, 0], color,
    }));
  const tyre = (sign: 1 | -1, z: number, inner: number, outer: number) =>
    solid(circle(z, axle, wheel), Math.min(sign * inner, sign * outer), Math.max(sign * inner, sign * outer), Math.min(7, (outer - inner) / 2), tire);

  const shell = tapered(solid(rounded([
    [nose + cab * 0.02, sill, 12], [nose, chin, 14], [hood, belt, 16], [brow, roof, 24], [back, roof, 18], [back, sill, 12],
  ]), -half, half, 12, body));

  const pillar = back - cab * 0.13, doorFront = nose + cab * 0.3;
  const windowLow = belt + tall * 0.02, windowHigh = roof - tall * 0.12;
  const window = rounded([
    [nose + cab * 0.2, windowLow, 6], [brow + cab * 0.07, windowHigh, 9], [pillar, windowHigh, 9], [pillar, windowLow, 9],
  ]);
  const shine = [
    { z: pillar - cab * 0.34, y: windowLow + 3 }, { z: pillar - cab * 0.2, y: windowHigh - 3 },
    { z: pillar - cab * 0.08, y: windowHigh - 3 }, { z: pillar - cab * 0.22, y: windowLow + 3 },
  ];
  const archRadius = wheel * 1.26, archStart = Math.asin((sill - axle) / archRadius);
  const arch = Array.from({ length: 17 }, (_, i) => {
    const angle = archStart + (Math.PI - 2 * archStart) * i / 16;
    return { z: frontAxle + archRadius * Math.cos(angle), y: axle + archRadius * Math.sin(angle) };
  });
  const lampLow = chin + tall * 0.05, lampHigh = chin + tall * 0.17;
  const bumperLow = sill - wheel * 0.35, bumperHigh = chin - tall * 0.02;

  const cabSide = (sign: 1 | -1) => [
    onSide(sign, rounded([[nose, bumperLow + 2, 5], [nose, bumperHigh - 2, 5], [frontAxle - archRadius * 0.8, bumperHigh, 3], [frontAxle - archRadius * 0.8, bumperLow, 3]]), paintFor(dark, [1, 0, 0])),
    onSide(sign, arch, dark.dark, 1.2),
    stripe(sign, [doorFront, belt], [doorFront, axle + archRadius * 0.95], 1.6, seam),
    stripe(sign, [back - cab * 0.07, windowHigh + 3], [back - cab * 0.07, sill + 5], 1.6, seam),
    onSide(sign, window, glass, 1.2),
    onSide(sign, shine, glare, 1.6),
    onSide(sign, rounded([[back - cab * 0.31, belt - tall * 0.13, 2.4], [back - cab * 0.31, belt - tall * 0.09, 2.4], [back - cab * 0.13, belt - tall * 0.09, 2.4], [back - cab * 0.13, belt - tall * 0.13, 2.4]]), dark.dark, 1.4),
    onSide(sign, rounded([[nose + 15, lampLow, 4], [nose + 16, lampHigh, 4], [nose + 15 + cab * 0.1, lampHigh, 4], [nose + 15 + cab * 0.1, lampLow, 4]]), signal, 1.4),
  ];
  const mirror = (sign: 1 | -1) => {
    const z = nose + cab * 0.17, x = half * (1 - TAPER * 0.55);
    const across = (from: number, to: number) => [Math.min(sign * from, sign * to), Math.max(sign * from, sign * to)] as const;
    return [
      ...box(...across(x - 4, x + 9), belt + 6, belt + 11, z + 1, z + 6, 2, dark),
      ...box(...across(x + 5, half + MIRROR), belt - 2, belt + tall * 0.24, z - 4, z + 9, 5, dark),
    ];
  };

  const front: Face[] = [
    onFront([hood, belt], [brow, roof], [[-0.86, 0.06, 9], [-0.8, 0.88, 11], [0.8, 0.88, 11], [0.86, 0.06, 9]], glass),
    onFront([hood, belt], [brow, roof], [[-0.62, 0.14, 1], [-0.36, 0.8, 1], [-0.04, 0.8, 1], [-0.3, 0.14, 1]], glare, 1.4),
    onFront([nose, chin], [hood, belt], [[-0.5, 0.12, 6], [-0.5, 0.62, 6], [0.5, 0.62, 6], [0.5, 0.12, 6]], dark.dark),
    ...[0.27, 0.42].map(t => onFront([nose, chin], [hood, belt], [[-0.44, t, 1], [-0.44, t + 0.06, 1], [0.44, t + 0.06, 1], [0.44, t, 1]], dark.light, 1.4)),
    ...([-1, 1] as const).flatMap(sign => [
      onFront([nose, chin], [hood, belt], [[sign * 0.58, 0.16, 5], [sign * 0.58, 0.56, 5], [sign * 0.78, 0.56, 5], [sign * 0.78, 0.16, 5]], lamp),
      onFront([nose, chin], [hood, belt], [[sign * 0.79, 0.16, 4], [sign * 0.79, 0.56, 4], [sign * 0.93, 0.56, 4], [sign * 0.93, 0.16, 4]], signal),
    ]),
  ];

  const railLow = axle, boxes = (sign: 1 | -1) => {
    const start = -rear + depth * 0.04, end = rearAxle - wheel * 1.35;
    const split = start + (end - start) * 0.58;
    const x0 = sign > 0 ? half * 0.62 : -half * 0.96, x1 = sign > 0 ? half * 0.96 : -half * 0.62;
    return [...box(x0, x1, railLow, -15, start, split - 4, 6, dark), ...box(x0, x1, railLow + 8, -15, split + 4, end, 6, dark)];
  };
  const shadows = shadow.map((color, i): Face => {
    const spread = 26 - i * 8;
    return {
      points: rounded([
        [nose - spread, -half - spread, 40], [nose - spread, half + spread, 40], [rear + spread, half + spread, 40], [rear + spread, -half - spread, 40],
      ]).map(({ z, y: x }): Point => [x, -ground - 0.5 + i * 0.1, z]),
      normal: [0, 1, 0], color,
    };
  });
  const rearLamp = (sign: 1 | -1): Face => ({
    points: rounded([[sign * half * 0.62, -31, 3], [sign * half * 0.62, -21, 3], [sign * half * 0.9, -21, 3], [sign * half * 0.9, -31, 3]])
      .map(({ z: x, y }): Point => [x, y, rear + 1]),
    normal: [0, 0, 1], color: tail,
  });

  const lamps = [rearLamp(-1), rearLamp(1)];

  return {
    ground, front: GAP + cab + BUMPER, side: MIRROR,
    wheels: [[half + 6, frontAxle], [half + 2, rearAxle]].map(([x, z]) => ({ center: [x, axle, z] as Point, radius: wheel })),
    lamps: lamps.map(lamp => lamp.points),
    // 그림은 이 순서대로 덧칠하므로 뒤에 있는 것부터 적는다.
    faces: [
      ...shadows,
      ...mirror(-1), ...tyre(-1, frontAxle, half - 34, half + 2), ...hub(-1, frontAxle, half + 2),
      ...tyre(1, frontAxle, half - 34, half - 4),
      ...box(-half - 1, half + 1, bumperLow, bumperHigh, nose - BUMPER, nose + 24, 8, dark),
      ...shell, ...front, ...cabSide(-1), ...cabSide(1),
      ...tyre(1, frontAxle, half - 6, half + 3), ...hub(1, frontAxle, half + 3), ...mirror(1),
      ...tyre(-1, rearAxle, half - 40, half - 1), ...hub(-1, rearAxle, half - 1),
      ...box(-half * 0.6, half * 0.6, railLow + 6, -12, back - 4, rear - 8, 4, dark),
      ...boxes(-1), ...boxes(1),
      ...tyre(1, rearAxle, half - 40, half - 1), ...hub(1, rearAxle, half - 1),
      ...box(-half * 0.98, half * 0.98, -36, -16, rear - 14, rear, 5, dark), ...lamps,
      ...box(-half, half, -14, -0.5, -rear, rear, 4, body),
    ],
  };
}

const shapes = new Map<string, TruckShape>();

export function truckShape(type: string): TruckShape {
  let shape = shapes.get(type);
  if (!shape) shapes.set(type, shape = build(type));
  return shape;
}
