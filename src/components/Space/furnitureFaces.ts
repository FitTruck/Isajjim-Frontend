import { BOX_KINDS, FURNITURE_KINDS, type FurnitureKind, type ImageFace } from './furnitureKinds';
import { type Bounds, buildParts, type ModelSize, placedAxes, type Placement } from './furnitureShapes';
import { boxBody } from './boxSize';
import { buildRoundParts, isRound, POT_RIM_BASE, type Point, type RoundFace } from './roundShapes';

export interface Face {
  corners: readonly Point[];
  uvs: readonly (readonly [u: number, v: number])[];
  /** 이 면에 입힐 이미지와, 이미지의 왼쪽 위·오른쪽 위·왼쪽 아래가 놓일 자리 */
  image?: ImageFace;
  frame: readonly [Point, Point, Point];
  /** 면이 바라보는 쪽. 양쪽에서 다 보이는 면에는 없다. */
  normal?: Point;
  /** 가구 색 대신 칠하는 색. 밝기까지 들어 있다. */
  color?: string;
  /** 테두리를 그리는 변. 없으면 모든 변에 그린다. */
  edges?: number[];
}

export interface FacePart extends Bounds {
  faces: Face[];
}

const BOX_WALL_CM = 2;

/** 뚜껑을 연 규격 크기 박스와, 그 안에 담겨 화분 테두리와 잎이 위로 나온 식물 */
function plantBoxFaces(kind: FurnitureKind, placement: Placement & ModelSize, body: number): FacePart[] {
  // x와 z는 짐의 가운데 자리다.
  const { x, y, z, width, depth, height } = placement;
  const [box] = furnitureFaces(kind, { ...placement, height: body });
  const inset = (at: number, center: number) => at + Math.sign(center - at) * BOX_WALL_CM;
  const faces = box.faces.flatMap(face => {
    if (face.image !== 'top') return face;
    const corners = face.corners.map(([cx, cy, cz]): Point => [inset(cx, x), cy + 0.1, inset(cz, z)]);
    return [{ ...face, image: undefined }, { ...face, image: undefined, corners, color: FURNITURE_KINDS[kind].line }];
  });
  const above = height - body;
  // 잎이 조금만 나와도 납작하게 퍼지지 않도록 나온 높이에 맞춰 폭을 정한다.
  const spread = Math.min(width * 0.8, depth * 0.8, above * 3);
  const plantHeight = above / (1 - POT_RIM_BASE);
  const plant = furnitureFaces('plant', {
    ...placement,
    y: y + height - plantHeight,
    width: spread,
    depth: spread,
    height: plantHeight,
  });
  return [{ ...box, faces }, ...plant.slice(-2)];
}

/** 짐 하나를 이미지를 입힐 면으로 나눈다. 단위는 cm이고 좌표는 트럭 기준이다. */
export function furnitureFaces(kind: FurnitureKind, placement: Placement & ModelSize, loaded = false): FacePart[] {
  const body = Object.values<FurnitureKind>(BOX_KINDS).includes(kind) && boxBody(placement);
  if (body) return plantBoxFaces(kind, placement, body);
  const { shape, sameBack } = FURNITURE_KINDS[kind];
  const {
    size: [w, h, d],
    axes,
    reversed,
    start,
  } = placedAxes(placement);
  const toTruck = ([x, y, z]: Point): Point => {
    const moved = { ...start };
    moved[axes[0]] += reversed ? w - x : x;
    moved[axes[1]] += y;
    moved[axes[2]] += z;
    return [moved.x, moved.y, moved.z];
  };
  const turn = ([x, y, z]: Point): Point => {
    const turned = { x: 0, y: 0, z: 0 };
    turned[axes[0]] += reversed ? -x : x;
    turned[axes[1]] += y;
    turned[axes[2]] += z;
    return [turned.x, turned.y, turned.z];
  };
  const face = (
    corners: Point[],
    frame: [Point, Point, Point],
    uv: (p: Point) => [number, number],
    normal: Point | undefined,
    image?: ImageFace,
  ): Face => ({
    corners: corners.map(toTruck),
    uvs: corners.map(uv),
    image,
    frame: [toTruck(frame[0]), toTruck(frame[1]), toTruck(frame[2])],
    normal: normal && turn(normal),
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
      [0, 0, sign],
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
      [sign, 0, 0],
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
      [0, sign, 0],
      image,
    );

  const round = ({ corners, normal, image, color, edges }: RoundFace): Face => ({
    ...face(corners, [[0, h, corners[0][2]], [w, h, corners[0][2]], [0, 0, corners[0][2]]], ([x, y]) => [x / w, 1 - y / h], normal, image),
    color: image ? undefined : color,
    edges,
  });

  const parts = isRound(shape)
    ? buildRoundParts(shape, w, h, d).map(p => ({ ...p, faces: p.faces.map(round) }))
    : buildParts(shape, w, h, d, loaded).map(p => ({
        ...p,
        faces: [
          alongFront(p, p.z1, 1, 'front'),
          alongFront(p, p.z0, -1, sameBack ? 'front' : undefined),
          alongSide(p, p.x1, 1),
          alongSide(p, p.x0, -1),
          alongTop(p, p.y1, 1, 'top'),
          alongTop(p, p.y0, -1),
        ],
      }));
  return parts.map(p => {
    const a = toTruck([p.x0, p.y0, p.z0]), b = toTruck([p.x1, p.y1, p.z1]);
    const [x0, y0, z0] = a.map((n, i) => Math.min(n, b[i])), [x1, y1, z1] = a.map((n, i) => Math.max(n, b[i]));
    return { x0, x1, y0, y1, z0, z1, faces: p.faces };
  });
}
