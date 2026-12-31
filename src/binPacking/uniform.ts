import { TOLERANCE } from './constants';
import { loadingKey, posesFor } from './loadTruck';
import type { OBBItem, PackingOptions, PlacedBox, TruckPreset } from './types';

type Pose = ReturnType<typeof posesFor>[number];
type Truck = { space: TruckPreset; rules: PackingOptions; capacity: number };

function countAlong(span: number, size: number) {
  return Math.floor((span + TOLERANCE) / size);
}

function grid(pose: Pose, width: number, depth: number, x = 0, z = 0) {
  const columns = countAlong(width, pose.width);
  const rows = countAlong(depth, pose.depth);
  return { pose, x, z, columns, slots: columns * rows };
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
  let best: { grids: ReturnType<typeof grid>[]; ends: number[]; count: number } | undefined;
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
    // 한쪽 격자의 행 또는 열 경계에서 자르면 나머지 공간에 직교하는 격자를 채울 수 있다.
    for (const axis of ['depth', 'width'] as const) {
      const end = Math.min(limit, countAlong(space[axis], a[axis]));
      for (let n = 0; n <= end; n++) {
        const split = n * a[axis];
        const x = axis === 'width' ? split : 0;
        const z = axis === 'depth' ? split : 0;
        const first = grid(a, axis === 'width' ? split : space.width, axis === 'depth' ? split : space.depth);
        const second = grid(b, space.width - x, space.depth - z, x, z);
        const count = ends[first.slots + second.slots] ?? limit;
        if (count > (best?.count ?? placedCount)) best = { grids: [first, second], ends, count };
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
