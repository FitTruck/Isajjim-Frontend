import { clearance, entryPath, type LaneLayout, rearLanes, requiredWidth } from './access';
import { CARGO_GAP_CM, DEFAULT_SUPPORT_RATIO, DOOR_GAP_CM, TOLERANCE } from './constants';
import { rotatedSize, UPRIGHT } from './orientation';
import { calculate2DOverlap, checkBoundary, checkOverlap, findSupports } from './support';
import {
  type ExtremePoint, type OBBItem, Orientation, type PackingOptions,
  type PackingResult, type PlacedBox, type TruckPreset,
} from './types';

interface LoadLimit {
  remainingG: number;
}

interface Placement {
  box: PlacedBox;
  limits: Set<LoadLimit>;
  preference: number;
}

export type LoadOptions = PackingOptions & {
  sequence?: ReadonlyMap<string, number>;
  projectPoints?: boolean;
  alongDepth?: boolean;
  preferWall?: boolean;
  rear?: LaneLayout;
  wideFirst?: boolean;
  normalFirst?: boolean;
  extraRoom?: number;
};

interface LoadingSpace {
  truck: TruckPreset;
  options: LoadOptions;
  points: ExtremePoint[];
  placed: PlacedBox[];
  paths: ReturnType<typeof entryPath>[];
  reverse: boolean;
  previousLoad?: PlacedBox[];
  limitsByBox: Map<PlacedBox, Set<LoadLimit>>;
  blocked: Set<ExtremePoint>;
  highestBase: number;
}

function volume(item: TruckPreset): number {
  return item.width * item.depth * item.height;
}

function priority(item: OBBItem) {
  if (item.floorOnly) return 0;
  return item.stackable === false ? 2 : 1;
}

function orderSize(item: OBBItem, order: PackingOptions['order'], preferred?: TruckPreset) {
  if (order === 'footprint') return preferred ? preferred.width * preferred.depth : 0;
  if (order === 'longest') return Math.max(item.width, item.depth, item.height);
  return volume(item);
}

export function fittingPoses(item: OBBItem, truck: TruckPreset) {
  const poses = [];
  const orientations = item.orientations ?? (item.width === item.depth ? [Orientation.LWH] : UPRIGHT);
  for (const orientation of orientations) {
    const { width, depth, height } = rotatedSize(item, orientation);
    if (!(width > 0 && width <= truck.width && depth > 0 && depth <= truck.depth
      && height > 0 && height <= truck.height)) continue;
    poses.push({ orientation, width, depth, height });
  }
  return poses;
}

export function sideWallPose({ orientation, width, depth, height }: Pick<PlacedBox, 'orientation' | 'width' | 'depth' | 'height'>) {
  return !UPRIGHT.includes(orientation) && width < Math.min(depth, height);
}

export function posesFor(item: OBBItem, truck: TruckPreset, options: PackingOptions) {
  const unknownWeight = options.practical && item.weightG == null;
  const preferHeight = options.practical && item.loadLast;
  const fitting = fittingPoses(item, truck).filter(p => !preferHeight ||
    requiredWidth(item.carry, p.width, p.depth) <= truck.width + TOLERANCE);
  const poses = fitting.map(({ orientation, width, depth, height }) => {
    const tilted = !UPRIGHT.includes(orientation);
    const floorOnly = item.floorOnly || tilted || item.loadLast || unknownWeight;
    const stackable = !tilted && !item.loadLast && !unknownWeight && item.stackable !== false
      && (item.maxTopLoadG ?? (options.practical ? 0 : Infinity)) > 0;
    let preference = tilted && options.practical ? height : Number(tilted);
    if (preferHeight) preference = item.carry === 'panel' ? height : -height;
    if (options.order === 'footprint') {
      const across = preferHeight && item.carry
        ? Math.floor((truck.width - requiredWidth(item.carry, width, depth) + TOLERANCE) / (width + CARGO_GAP_CM)) + 1
        : Math.floor(truck.width / width);
      preference = -across * Math.floor(truck.depth / depth);
    }
    return { orientation, width, depth, height, floorOnly, stackable, preference };
  });
  return poses.sort((a, b) => a.preference - b.preference || (preferHeight ? b.height - a.height : 0)
    || Number(a.width > a.depth) - Number(b.width > b.depth));
}

function comparePoints(a: ExtremePoint, b: ExtremePoint) {
  return a.z - b.z || a.x - b.x || a.y - b.y;
}

function project(
  points: ExtremePoint[], from: ExtremePoint, axis: keyof ExtremePoint, wall: number, placed: PlacedBox[],
) {
  if (from[axis] <= wall + TOLERANCE) return;
  let stop = wall;
  for (const b of placed) {
    const right = b.x + b.width / 2, top = b.y + b.height, back = b.z + b.depth / 2;
    if (axis !== 'x' && (from.x < b.x - b.width / 2 - TOLERANCE || from.x >= right - TOLERANCE)) continue;
    if (axis !== 'y' && (from.y < b.y - TOLERANCE || from.y >= top - TOLERANCE)) continue;
    if (axis !== 'z' && (from.z < b.z - b.depth / 2 - TOLERANCE || from.z >= back - TOLERANCE)) continue;
    const face = axis === 'x' ? right : axis === 'y' ? top : back;
    if (face <= from[axis] + TOLERANCE) stop = Math.max(stop, face);
  }
  if (stop < from[axis] - TOLERANCE) points.push({ ...from, [axis]: stop });
}

function updatePoints({ points, truck, placed, options }: LoadingSpace, box: PlacedBox) {
  const left = box.x - box.width / 2;
  const right = box.x + box.width / 2;
  const front = box.z - box.depth / 2;
  const back = box.z + box.depth / 2;
  const top = box.y + box.height;
  const next = points.filter(p =>
    p.x < left - TOLERANCE || p.x >= right - TOLERANCE ||
    p.y < box.y - TOLERANCE || p.y >= top - TOLERANCE ||
    p.z < front - TOLERANCE || p.z >= back - TOLERANCE
  );
  if (right < truck.width / 2) {
    const side = { x: right, y: box.y, z: front };
    next.push(side);
    if (options.projectPoints) {
      project(next, side, 'y', 0, placed);
      project(next, side, 'z', -truck.depth / 2, placed);
    }
  }
  if (back < truck.depth / 2) {
    const rear = { x: left, y: box.y, z: back };
    next.push(rear);
    if (options.projectPoints) {
      project(next, rear, 'x', -truck.width / 2, placed);
      project(next, rear, 'y', 0, placed);
    }
  }
  if (top < truck.height && (box.stackable || options.projectPoints)) {
    const above = { x: left, y: top, z: front };
    if (box.stackable) next.push(above);
    if (options.projectPoints) {
      project(next, above, 'x', -truck.width / 2, placed);
      project(next, above, 'z', -truck.depth / 2, placed);
    }
  }
  next.sort(comparePoints);
  return next.filter((p, i) => !i || comparePoints(p, next[i - 1]) !== 0);
}

// 각 받침에 짐 전체 무게를 전달한다. 여러 경로가 만나는 하단 받침에는 한 번만 더한다.
function supportingLimits(
  weightG: number | undefined,
  supports: PlacedBox[],
  limitsByBox: Map<PlacedBox, Set<LoadLimit>>
): Set<LoadLimit> | null {
  const limits = new Set<LoadLimit>();
  for (const support of supports) {
    for (const limit of limitsByBox.get(support)!) {
      if (weightG == null || weightG > limit.remainingG) return null;
      limits.add(limit);
    }
  }
  return limits;
}

function atSideWall(box: PlacedBox, truck: TruckPreset) {
  return Math.abs(box.x) + box.width / 2 >= truck.width / 2 - (box.carry ? DOOR_GAP_CM : 0) - TOLERANCE;
}

function findPlacement(item: OBBItem, poses: ReturnType<typeof posesFor>, space: LoadingSpace): Placement | undefined {
  const { truck, options, points, placed, limitsByBox, blocked } = space;
  if (!poses.length) return;
  const corner = !placed.length && options.cornerFirst !== false;
  const alongDepth = options.alongDepth && !item.loadLast;
  const minHalfDepth = Math.min(...poses.map(p => p.depth)) / 2;
  let best: Placement | undefined;

  for (const point of points) {
    if (!alongDepth && best && best.preference === poses[0].preference && point.z + minHalfDepth > best.box.z) break;
    if (blocked.has(point)) continue;
    let retry = false;
    for (const pose of poses) {
      const { orientation, width, depth, height, stackable, preference } = pose;
      if (pose.floorOnly && point.y > 0) continue;
      const x = point.x + width / 2;
      const y = point.y;
      const z = point.z + depth / 2;
      if (!checkBoundary(x, y, z, width, depth, height, truck.width, truck.depth, truck.height)) continue;
      if (checkOverlap(x, y, z, width, depth, height, placed, options.practical || item.loadLast)) continue;

      const box = {
        itemId: item.id, weightG: item.weightG, loadLast: item.loadLast,
        carry: options.practical && item.loadLast ? item.carry : undefined,
        x, y, z, width, depth, height, orientation, stackable,
      };
      if (box.carry) {
        const path = entryPath({ ...box, z: -z }, truck);
        if (path.spare < -TOLERANCE || space.previousLoad?.some(b => clearance(path, b, true) < -TOLERANCE)) continue;
      }
      if (space.paths.length) {
        const actual = space.reverse ? { ...box, z: -z } : box;
        if (space.paths.some(path => clearance(path, actual, false) < -TOLERANCE)) continue;
      }
      if (best) {
        const other = best.box;
        const preferWall = item.loadLast || (options.preferWall && sideWallPose(pose));
        const wall = preferWall ? Number(atSideWall(other, truck)) - Number(atSideWall(box, truck)) : 0;
        const tie = options.practical ? y - other.y || x - other.x : x - other.x || y - other.y;
        if ((preference - best.preference || (alongDepth ? x - other.x : 0) || z - other.z || wall || tie) >= 0) {
          retry = true;
          continue;
        }
      }

      // 이미 실은 짐 밑에 받침을 나중에 끼우면 하중과 반입 순서가 달라진다.
      if (space.highestBase >= y + height - TOLERANCE &&
        (options.practical || !stackable || item.maxTopLoadG != null) && placed.some(b =>
        Math.abs(b.y - (y + height)) < TOLERANCE && calculate2DOverlap(x, z, width, depth, b) > 0
      )) continue;
      const supports = findSupports(x, y, z, width, depth, placed, options.supportRatio ?? DEFAULT_SUPPORT_RATIO);
      if (!supports) {
        retry = true;
        continue;
      }
      const limits = supportingLimits(item.weightG, supports, limitsByBox);
      if (!limits) continue;
      retry = true;
      best = { box, limits, preference };
      if (corner && point === points[0]) return best;
    }
    // 지지 면적은 늘어날 수 있지만 남는 공간과 받침의 허용 하중은 늘어나지 않는다.
    if (!retry) blocked.add(point);
  }
  return best;
}

export function loadingKey(item: OBBItem) {
  return [
    item.width, item.depth, item.height, item.orientations ?? UPRIGHT,
    item.floorOnly, item.stackable, item.weightG, item.maxTopLoadG, item.loadLast, item.carry,
  ].join('|');
}

export function extremePointsPack(
  items: OBBItem[],
  truckDims: TruckPreset,
  options: LoadOptions = {}
): PackingResult {
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('중복된 짐 ID는 한 번만 입력해야 합니다.');
  }
  const truckVolume = volume(truckDims);
  const volumeLimit = truckVolume * (options.maxUtilization ?? 1);
  const payload = truckDims.payloadG ?? Infinity;
  const unplaced: string[] = [];
  let placedVolume = 0;
  let weightG = 0;

  const paths: LoadingSpace['paths'] = [];

  function packGroup(group: OBBItem[], previousLoad?: PlacedBox[]) {
    const byShape = new Map<string, ReturnType<typeof posesFor>>();
    const candidates = group.map(item => {
      const key = loadingKey(item);
      let poses = byShape.get(key);
      if (!poses) {
        poses = posesFor(item, truckDims, options);
        byShape.set(key, poses);
      }
      return { item, key, poses, size: orderSize(item, options.order, poses[0]) };
    });
    const last = group[0]?.loadLast;
    const carry = last && options.practical && group.some(item => item.carry);
    const inset = carry ? DOOR_GAP_CM + (options.extraRoom ?? 0) : 0;
    const edges = new Set([-truckDims.width / 2 + inset]);
    for (const path of paths) {
      edges.add(path.right + path.gap);
      if (path.aisle) edges.add(path.right + path.aisle);
    }
    if (last || options.preferWall) {
      for (const poses of byShape.values()) {
        for (const pose of poses) {
          if (last || sideWallPose(pose)) edges.add(truckDims.width / 2 - pose.width - inset);
        }
      }
    }
    const space: LoadingSpace = {
      truck: truckDims, options, paths, previousLoad, reverse: !!last, placed: [], limitsByBox: new Map(), blocked: new Set(), highestBase: 0,
      points: Array.from(edges, x => ({ x, y: 0, z: -truckDims.depth / 2 })).sort(comparePoints),
    };
    let previous = '';
    let exhausted = false;
    if (!last && options.wideFirst) {
      for (const candidate of candidates) candidate.size = Math.max(...candidate.poses.map(p => p.width));
    }
    const panelOrder = options.rear === 'inline' ? -1 : 1;
    const { sequence } = options;
    candidates.sort((a, b) => (sequence ? 0 : priority(a.item) - priority(b.item))
      || (options.rear ? panelOrder * (Number(b.item.carry === 'panel') - Number(a.item.carry === 'panel')) : 0)
      || (sequence ? sequence.get(a.item.id)! - sequence.get(b.item.id)! : b.size - a.size));
    const ordered: (typeof candidates[number] & { point?: ExtremePoint })[] = carry && options.rear
      ? rearLanes(candidates, truckDims, options.rear, options.extraRoom ?? 0) : candidates;

    for (const { item, key, poses, point } of ordered) {
      const itemVolume = volume(item);
      const weight = item.weightG ?? 0;
      if (!Number.isFinite(weight) || weight < 0 || weightG + weight > payload
        || placedVolume + itemVolume > volumeLimit + TOLERANCE) {
        unplaced.push(item.id);
        continue;
      }
      if (key !== previous) {
        previous = key;
        space.blocked.clear();
        exhausted = false;
      }
      const placement = point ? findPlacement(item, poses.slice(0, 1), { ...space, points: [point] })
        : exhausted ? undefined : findPlacement(item, poses, space);
      if (!placement) {
        exhausted = true;
        unplaced.push(item.id);
        continue;
      }
      const { box, limits } = placement;
      for (const limit of limits) limit.remainingG -= weight;
      if (box.stackable && item.maxTopLoadG != null) limits.add({ remainingG: item.maxTopLoadG });
      space.limitsByBox.set(box, limits);
      space.placed.push(box);
      space.highestBase = Math.max(space.highestBase, box.y);
      placedVolume += itemVolume;
      weightG += weight;
      if (last || paths.length) {
        const actual = last ? { ...box, z: -box.z } : box;
        for (const path of paths) clearance(path, actual, true);
        if (last) paths.push(entryPath(actual, truckDims));
      }
      if (!point) space.points = updatePoints(space, box);
    }
    return space.placed;
  }

  // 후문을 원점으로 자리를 먼저 비운 뒤 좌표와 순서를 뒤집어 안쪽 짐부터 싣는다.
  const regular = items.filter(item => !item.loadLast);
  const first = options.normalFirst ? packGroup(regular) : undefined;
  const reserved = packGroup(items.filter(item => item.loadLast), first).reverse();
  for (const box of reserved) box.z = -box.z;
  const normal = first ?? packGroup(regular);
  const placed = normal.concat(reserved);
  return {
    success: unplaced.length === 0,
    truckType: '',
    placedItems: placed,
    unplacedItems: unplaced,
    volumeUtilization: truckVolume > 0 ? Math.round(placedVolume / truckVolume * 1000) / 10 : 0,
    message: `${placed.length}개 배치, ${unplaced.length}개 미배치`,
  };
}
