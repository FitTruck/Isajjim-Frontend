import { AISLE_CM, CARGO_GAP_CM, DOOR_GAP_CM, REAR_REACH_CM, TOLERANCE, TRUCK_PRESETS, WORK_CLEARANCE_CM } from './constants';
import { checkBoundary, checkOverlap } from './support';
import type { CarryMode, ExtremePoint, OBBItem, PlacedBox, TruckPreset } from './types';

export function needsAisle(carry: CarryMode | undefined, reach: number) {
  return carry === 'panel' && reach > REAR_REACH_CM + TOLERANCE;
}

export function aisleForPlacement(box: PlacedBox, truckDepth: number) {
  return needsAisle(box.carry, truckDepth / 2 - box.z + box.depth / 2);
}

export function aisleForEstimate(box: PlacedBox, truckType: string) {
  return aisleForPlacement(box, TRUCK_PRESETS[truckType].depth - WORK_CLEARANCE_CM);
}

export function requiredWidth(carry: CarryMode | undefined, width: number, depth: number) {
  if (!carry) return width;
  return width + DOOR_GAP_CM + (needsAisle(carry, depth) ? AISLE_CM : DOOR_GAP_CM);
}

export function entryPath(box: PlacedBox, space: TruckPreset) {
  const { width } = space;
  const left = box.x - box.width / 2, right = box.x + box.width / 2;
  const roomLeft = left + width / 2, roomRight = width / 2 - right;
  const aisle = aisleForPlacement(box, space.depth) ? AISLE_CM : 0;
  const gap = box.carry ? CARGO_GAP_CM : 0;
  const frame = Math.min(roomLeft, roomRight) - (box.carry ? DOOR_GAP_CM : 0);
  return {
    left, right, inner: box.z - box.depth / 2, gap, aisle, roomLeft, roomRight,
    spare: Math.min(frame, Math.max(roomLeft, roomRight) - aisle),
  };
}

type EntryPath = ReturnType<typeof entryPath>;

export function clearance(path: EntryPath, other: PlacedBox, commit: boolean) {
  if (other.z + other.depth / 2 <= path.inner + TOLERANCE) return path.spare;
  const left = path.left - other.x - other.width / 2;
  const right = other.x - other.width / 2 - path.right;
  const roomLeft = left > right ? Math.min(path.roomLeft, left) : path.roomLeft;
  const roomRight = right >= left ? Math.min(path.roomRight, right) : path.roomRight;
  const spare = Math.min(path.spare, Math.max(left, right) - path.gap, Math.max(roomLeft, roomRight) - path.aisle);
  if (commit) {
    path.roomLeft = roomLeft;
    path.roomRight = roomRight;
    path.spare = spare;
  }
  return spare;
}

export function loadingRoom(placements: readonly PlacedBox[], space: TruckPreset) {
  const loaded: PlacedBox[] = [];
  let room = Infinity;
  for (const box of placements) {
    const { x, y, z, width, depth, height } = box;
    if (!checkBoundary(x, y, z, width, depth, height, space.width, space.depth, space.height)) return -Infinity;
    if (box.loadLast && (box.stackable || y !== 0)) return -Infinity;
    if (!box.loadLast && loaded.at(-1)?.loadLast) return -Infinity;
    if (box.carry) {
      if (!box.loadLast) return -Infinity;
      const path = entryPath(box, space);
      for (const other of loaded) clearance(path, other, true);
      room = Math.min(room, path.spare);
    } else if (checkOverlap(x, y, z, width, depth, height, loaded, true)) return -Infinity;
    loaded.push(box);
  }
  return room;
}

export function canLoadInOrder(placements: readonly PlacedBox[], space: TruckPreset) {
  return loadingRoom(placements, space) >= -TOLERANCE;
}

type Candidate = { item: OBBItem; poses: TruckPreset[] };

export type LaneLayout = 'lane' | 'parallel' | 'inline';

export function rearLanes<T extends Candidate>(candidates: T[], truck: TruckPreset, layout: LaneLayout, extra: number) {
  const lanes: (T & { point?: ExtremePoint })[][] = [[]];
  let edge = truck.width / 2 - DOOR_GAP_CM - extra;
  let used = 0, width = 0;
  let kind: OBBItem['carry'];
  for (const candidate of candidates) {
    const { item, poses } = candidate;
    const pose = poses[0];
    if (!pose) {
      lanes.at(-1)!.push(candidate);
      continue;
    }
    if (used && ((layout !== 'inline' && kind !== item.carry) || used + pose.depth > truck.depth + TOLERANCE
      || (layout === 'parallel' && item.carry === 'panel'))) {
      edge -= width + CARGO_GAP_CM + extra;
      width = used = 0;
      lanes.push([]);
    }
    let x = edge - pose.width;
    if (needsAisle(item.carry, used + pose.depth) && x + truck.width / 2 < AISLE_CM) {
      x = -truck.width / 2 + DOOR_GAP_CM;
    }
    const point = { x, y: 0, z: -truck.depth / 2 + used };
    lanes.at(-1)!.push({ ...candidate, point });
    kind = item.carry;
    width = Math.max(width, pose.width);
    used += pose.depth;
  }
  return lanes.reverse().flat();
}
