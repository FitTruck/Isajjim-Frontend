import { TOLERANCE } from './constants';
import { loadingKey, posesFor } from './loadTruck';
import type { OBBItem, PackingOptions, PlacedBox, TruckPreset } from './types';

type Pose = ReturnType<typeof posesFor>[number];
type Truck = { space: TruckPreset; rules: PackingOptions; capacity: number };

function countAlong(span: number, size: number) {
  return Math.floor((span + TOLERANCE) / size);
}

interface Area {
  x: number;
  z: number;
  width: number;
  depth: number;
}

function grid(pose: Pose, { x, z, width, depth }: Area) {
  const columns = countAlong(width, pose.width);
  const rows = countAlong(depth, pose.depth);
  return { pose, x, z, columns, slots: columns * rows };
}

type Grid = ReturnType<typeof grid>;

// 한쪽 격자의 행 또는 열 경계에서 자르면 나머지 공간에 직교하는 격자를 채울 수 있다. 나머지 공간도 cuts번까지 이어서 자른다.
function* layouts(pose: Pose, turned: Pose, area: Area, cuts: number, limit: number): Generator<Grid[]> {
  if (!cuts) {
    yield [grid(pose, area)];
    return;
  }
  for (const [axis, origin] of [['depth', 'z'], ['width', 'x']] as const) {
    const end = Math.min(limit, countAlong(area[axis], pose[axis]));
    for (let n = 0; n <= end; n++) {
      const split = n * pose[axis];
      const first = grid(pose, { ...area, [axis]: split });
      const rest = { ...area, [axis]: area[axis] - split, [origin]: area[origin] + split };
      for (const grids of layouts(turned, pose, rest, cuts - 1, limit)) yield [first, ...grids];
    }
  }
}

function uniformLimit(items: OBBItem[], { space, capacity }: Truck) {
  const first = items[0];
  if (items.length < 2 || first.loadLast || first.carry) return 0;
  const key = loadingKey(first);
  const volumeLimit = countAlong(capacity, first.width * first.depth * first.height);
  let limit = Math.min(items.length, volumeLimit);
  let totalG = 0;
  for (const [i, item] of items.entries()) {
    if ((item.weightG == null) !== (first.weightG == null)) return 0;
    if (loadingKey({ ...item, weightG: first.weightG }) !== key) return 0;
    const weightG = item.weightG ?? 0;
    if (!Number.isFinite(weightG) || weightG < 0) return 0;
    totalG += weightG;
    if (totalG > (space.payloadG ?? Infinity)) limit = Math.min(limit, i);
  }
  return limit;
}

function stackEnds(items: OBBItem[], limit: number, pose: Pose, { space, rules }: Truck) {
  const { weightG, maxTopLoadG } = items[0];
  const single =
    pose.floorOnly || !pose.stackable || (rules.supportRatio ?? 1) > 1 || (maxTopLoadG != null && weightG == null);
  const levels = single ? 1 : countAlong(space.height, pose.height);
  const ends = [0];
  for (let count = 0; count < limit;) {
    const end = Math.min(limit, count + levels);
    let topLoadG = 0;
    count++;
    while (count < end) {
      topLoadG += items[count].weightG ?? 0;
      if (topLoadG > (maxTopLoadG ?? Infinity)) break;
      count++;
    }
    ends.push(count);
  }
  return ends;
}

export function uniformPattern(items: OBBItem[], truck: Truck, placedCount: number) {
  const limit = uniformLimit(items, truck);
  if (limit <= placedCount) return;

  const { space, rules } = truck;
  const poses = posesFor(items[0], space, rules);
  const floor = { x: 0, z: 0, width: space.width, depth: space.depth };
  let best: { grids: Grid[]; ends: number[]; count: number } | undefined;
  for (const [i, a] of poses.entries()) {
    const b = poses.find(
      (p, j) =>
        j > i &&
        a.width !== a.depth &&
        p.width === a.depth &&
        p.depth === a.width &&
        p.height === a.height &&
        p.stackable === a.stackable &&
        p.floorOnly === a.floorOnly,
    );
    if (!b) continue;
    const ends = stackEnds(items, limit, a, truck);
    // 두 구역으로 모자랄 때만 세 구역까지 나눈다.
    for (const [first, second, cuts] of [[a, b, 1], [a, b, 2], [b, a, 2]] as const) {
      if (best?.count === limit) break;
      for (const grids of layouts(first, second, floor, cuts, limit)) {
        const count = ends[grids.reduce((sum, { slots }) => sum + slots, 0)] ?? limit;
        if (count > (best?.count ?? placedCount)) best = { grids, ends, count };
        if (count === limit) break;
      }
    }
  }
  if (!best) return;
  const placed: PlacedBox[] = [];
  let stack = 0;
  for (const { pose, x, z, slots, columns } of best.grids) {
    const { width, depth, height, orientation, stackable } = pose;
    for (let slot = 0; slot < slots && placed.length < best.count; slot++, stack++) {
      const start = best.ends[stack];
      for (let i = start; i < best.ends[stack + 1]; i++) {
        const { id, weightG, loadLast, carry } = items[i];
        placed.push({
          itemId: id,
          weightG,
          loadLast,
          carry,
          x: x + ((slot % columns) + 0.5) * width - space.width / 2,
          y: (i - start) * height,
          z: z + (Math.floor(slot / columns) + 0.5) * depth - space.depth / 2,
          width,
          depth,
          height,
          orientation,
          stackable,
        });
      }
    }
  }
  return placed;
}
