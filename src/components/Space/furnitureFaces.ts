import { FURNITURE_KINDS, type FurnitureKind, type ImageFace } from './furnitureKinds';
import { type Bounds, buildParts, type ModelSize, placedAxes, type Placement } from './furnitureShapes';

export type Point = readonly [x: number, y: number, z: number];

export interface Face {
  corners: readonly Point[];
  uvs: readonly (readonly [u: number, v: number])[];
  /** 이 면에 입힐 이미지와, 이미지의 왼쪽 위·오른쪽 위·왼쪽 아래가 놓일 자리 */
  image?: ImageFace;
  frame: readonly [Point, Point, Point];
  /** 면이 바라보는 쪽. 트럭 좌표의 축과 방향 */
  axis: 'x' | 'y' | 'z';
  sign: 1 | -1;
}

export interface FacePart extends Bounds {
  faces: Face[];
}

/** 세워 둔 이미지 두 장이 서로 가리는 순서를 정할 수 있게 가운데에서 나눈다. */
const cutoutParts = (w: number, h: number, d: number): Bounds[] => [
  { x0: 0, x1: w / 2, y0: 0, y1: h, z0: d / 2, z1: d / 2 },
  { x0: w / 2, x1: w / 2, y0: 0, y1: h, z0: 0, z1: d / 2 },
  { x0: w / 2, x1: w, y0: 0, y1: h, z0: d / 2, z1: d / 2 },
  { x0: w / 2, x1: w / 2, y0: 0, y1: h, z0: d / 2, z1: d },
];

/** 짐 하나를 이미지를 입힐 면으로 나눈다. 단위는 cm이고 좌표는 트럭 기준이다. */
export function furnitureFaces(kind: FurnitureKind, placement: Placement & ModelSize, loaded = false): FacePart[] {
  const { shape, sameBack } = FURNITURE_KINDS[kind];
  const {
    size: [w, h, d],
    axes,
    start,
  } = placedAxes(placement);
  const toTruck = ([x, y, z]: Point): Point => {
    const moved = { ...start };
    moved[axes[0]] += x;
    moved[axes[1]] += y;
    moved[axes[2]] += z;
    return [moved.x, moved.y, moved.z];
  };
  const face = (
    corners: Point[],
    frame: [Point, Point, Point],
    uv: (p: Point) => [number, number],
    axis: 0 | 1 | 2,
    sign: 1 | -1,
    image?: ImageFace,
  ): Face => ({
    corners: corners.map(toTruck),
    uvs: corners.map(uv),
    image,
    frame: [toTruck(frame[0]), toTruck(frame[1]), toTruck(frame[2])],
    axis: axes[axis],
    sign,
  });
  const alongFront = (p: Bounds, z: number, sign: 1 | -1, image?: ImageFace) =>
    face(
      [
        [p.x0, p.y1, z],
        [p.x1, p.y1, z],
        [p.x1, p.y0, z],
        [p.x0, p.y0, z],
      ],
      [
        [0, h, z],
        [w, h, z],
        [0, 0, z],
      ],
      ([x, y]) => [x / w, 1 - y / h],
      2,
      sign,
      image,
    );
  const alongSide = (p: Bounds, x: number, sign: 1 | -1) =>
    face(
      [
        [x, p.y1, p.z1],
        [x, p.y1, p.z0],
        [x, p.y0, p.z0],
        [x, p.y0, p.z1],
      ],
      [
        [x, h, d],
        [x, h, 0],
        [x, 0, d],
      ],
      ([, y, z]) => [1 - z / d, 1 - y / h],
      0,
      sign,
      'side',
    );
  const alongTop = (p: Bounds, y: number, sign: 1 | -1, image?: ImageFace) =>
    face(
      [
        [p.x0, y, p.z0],
        [p.x1, y, p.z0],
        [p.x1, y, p.z1],
        [p.x0, y, p.z1],
      ],
      [
        [0, y, 0],
        [w, y, 0],
        [0, y, d],
      ],
      ([x, , z]) => [x / w, z / d],
      1,
      sign,
      image,
    );

  const parts = shape === 'cutout' ? cutoutParts(w, h, d) : buildParts(shape, w, h, d, loaded);
  return parts.map(p => {
    const [ax, ay, az] = toTruck([p.x0, p.y0, p.z0]);
    const [bx, by, bz] = toTruck([p.x1, p.y1, p.z1]);
    const faces =
      shape === 'cutout'
        ? [p.z0 === p.z1 ? alongFront(p, p.z0, 1, 'front') : alongSide(p, p.x0, 1)]
        : [
            alongFront(p, p.z1, 1, 'front'),
            alongFront(p, p.z0, -1, sameBack ? 'front' : undefined),
            alongSide(p, p.x1, 1),
            alongSide(p, p.x0, -1),
            alongTop(p, p.y1, 1, 'top'),
            alongTop(p, p.y0, -1),
          ];
    return { x0: ax, x1: bx, y0: ay, y1: by, z0: az, z1: bz, faces };
  });
}
