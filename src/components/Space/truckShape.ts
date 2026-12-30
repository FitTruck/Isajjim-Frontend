import { TRUCK_PRESETS } from '../../binPacking/constants';
import { TRUCK_BODY } from './furnitureColors';

export type Point = readonly [x: number, y: number, z: number];

/** 볼록한 평면 하나. normal은 바깥쪽을 향한다. */
export interface Face {
  points: Point[];
  normal: Point;
  color: string;
  outlined: boolean;
}

/** 적재함 바닥이 y=0, 뒷문이 +z, 운전석이 -z다. 단위는 cm이고 적재함 크기는 견적 계산과 같다. */
export interface TruckShape {
  faces: Face[];
  /** 바닥에서 땅까지의 높이 */
  ground: number;
  /** 적재함 앞으로 나온 운전석 길이 */
  front: number;
}

const BODY: Record<string, { ground: number; wheel: number; cab: number; roof: number }> = {
  '1ton': { ground: 72, wheel: 33, cab: 150, roof: 122 },
  '2.5ton': { ground: 88, wheel: 41, cab: 170, roof: 142 },
  '5ton': { ground: 100, wheel: 48, cab: 195, roof: 170 },
};
const GAP = 14;
const DECAL = 1;
const WHEEL_SIDES = 20;

type Profile = readonly (readonly [z: number, y: number])[];

/** 옆모습을 x 방향으로 늘린 입체. 옆모습은 +x에서 볼 때 시계 반대 방향으로 적는다. */
function extrude(profile: Profile, x0: number, x1: number, colors: readonly [top: string, side: string, end: string], outlined = true): Face[] {
  const side = (x: number, sign: 1 | -1): Face => ({
    points: profile.map(([z, y]): Point => [x, y, z]), normal: [sign, 0, 0], color: colors[1], outlined,
  });
  const rim = profile.map(([z, y], i): Face => {
    const [nextZ, nextY] = profile[(i + 1) % profile.length];
    const length = Math.hypot(nextZ - z, nextY - y);
    const normal: Point = [0, (nextZ - z) / length, -(nextY - y) / length];
    return {
      points: [[x0, y, z], [x1, y, z], [x1, nextY, nextZ], [x0, nextY, nextZ]],
      normal, color: Math.abs(normal[1]) > 0.7 ? colors[0] : colors[2], outlined,
    };
  });
  return [side(x0, -1), ...rim, side(x1, 1)];
}

const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colors: readonly [string, string, string]) =>
  extrude([[z0, y0], [z0, y1], [z1, y1], [z1, y0]], x0, x1, colors);

const disc = (z: number, y: number, radius: number): Profile => Array.from({ length: WHEEL_SIDES }, (_, i) => {
  const angle = -i * 2 * Math.PI / WHEEL_SIDES;
  return [z + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
});

function build(type: string): TruckShape {
  const { width, depth } = TRUCK_PRESETS[type];
  const { ground, wheel, cab, roof } = BODY[type];
  const half = width / 2;
  const back = -depth / 2 - GAP, nose = back - cab;
  const axle = -ground + wheel;
  const belt = roof * 0.36, sill = -ground + wheel * 0.75;
  const slope = cab * 0.16;
  const { tire, hub, frame, body, glass, stripe, lamp, tail, shadow } = TRUCK_BODY;

  const sticker = (sign: 1 | -1, profile: Profile, color: string, offset = DECAL): Face => ({
    points: profile.map(([z, y]): Point => [sign * (half + offset), y, z]), normal: [sign, 0, 0], color, outlined: false,
  });
  const plate = (end: 'nose' | 'rear', x0: number, x1: number, y0: number, y1: number, color: string): Face => {
    const z = end === 'nose' ? nose - DECAL : depth / 2 + DECAL;
    return { points: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], normal: [0, 0, end === 'nose' ? -1 : 1], color, outlined: false };
  };
  const axles = [nose + cab * 0.42, depth / 2 - depth * 0.2];
  const wheels = (sign: 1 | -1) => axles.flatMap(z => {
    const outer = sign * (half + 2), inner = sign * (half - wheel * 0.65);
    const x0 = Math.min(outer, inner), x1 = Math.max(outer, inner);
    return [
      ...extrude(disc(z, axle, wheel), x0, x1, [tire, tire, tire], false),
      sticker(sign, disc(z, axle, wheel * 0.55), hub, 3),
    ];
  });
  const arch = (sign: 1 | -1) => sticker(sign, disc(axles[0], axle, wheel * 1.2).filter(([, y]) => y >= sill), frame[2]);

  const roofFront = nose + slope;
  const windowRear = back - cab * 0.2, windowFront = nose + slope * 0.6 + cab * 0.12;
  const window: Profile = [
    [windowFront, belt], [windowFront + slope * 0.7, roof * 0.86], [windowRear, roof * 0.86], [windowRear, belt],
  ];
  const band: Profile = [[nose + 1, belt * 0.2], [nose + 1, belt * 0.55], [back - 1, belt * 0.55], [back - 1, belt * 0.2]];
  const windshield: Face = {
    points: ([[-0.86, 0.06], [0.86, 0.06], [0.8, 0.88], [-0.8, 0.88]] as const).map(([x, t]): Point =>
      [x * half, belt + (roof - belt) * t, nose + slope * t - DECAL]),
    normal: [0, 0, -1], color: glass, outlined: false,
  };

  const rail = half * 0.8;
  return {
    ground, front: GAP + cab,
    // 그림은 이 순서대로 덧칠하므로 뒤에 있는 것부터 적는다.
    faces: [
      {
        points: [[-half, -ground, nose], [half, -ground, nose], [half, -ground, depth / 2], [-half, -ground, depth / 2]],
        normal: [0, 1, 0], color: shadow, outlined: false,
      },
      ...wheels(-1),
      ...block(-rail, rail, -ground + wheel * 1.1, -10, back, depth / 2 - 6, frame),
      ...block(-half, half, -10, -1, -depth / 2, depth / 2, body),
      plate('rear', -half * 0.94, -half * 0.66, -9, -2, tail), plate('rear', half * 0.66, half * 0.94, -9, -2, tail),
      ...extrude([[nose, sill], [nose, belt], [roofFront, roof], [back, roof], [back, sill]], -half, half, body),
      windshield,
      plate('nose', -half * 0.55, half * 0.55, sill + 12, belt * 0.1, frame[1]),
      plate('nose', -half * 0.92, -half * 0.64, sill + 14, belt * 0.05, lamp),
      plate('nose', half * 0.64, half * 0.92, sill + 14, belt * 0.05, lamp),
      ...([-1, 1] as const).flatMap(sign => [sticker(sign, window, glass), sticker(sign, band, stripe), arch(sign)]),
      ...wheels(1),
    ],
  };
}

const shapes = new Map<string, TruckShape>();

export function truckShape(type: string): TruckShape {
  let shape = shapes.get(type);
  if (!shape) shapes.set(type, shape = build(type));
  return shape;
}
