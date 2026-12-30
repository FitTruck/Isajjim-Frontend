import { needsAisle } from './access';
import { AISLE_CM, CARGO_GAP_CM, DOOR_GAP_CM, TOLERANCE } from './constants';
import { loadingKey, posesFor } from './loadTruck';
import type { OBBItem, PackingOptions, PlacedBox, TruckPreset } from './types';

type Pose = ReturnType<typeof posesFor>[number];

interface Bundle {
  key: string;
  items: OBBItem[];
  poses: Pose[];
  minArea: number;
}

interface Choice {
  bundle: Bundle;
  box: PlacedBox;
}

function bundlesFor(items: OBBItem[], space: TruckPreset, rules: PackingOptions) {
  const groups = new Map<string, OBBItem[]>();
  for (const item of items) {
    const key = loadingKey(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  const bundles: Bundle[] = [];
  for (const [key, group] of groups) {
    const item = group[0];
    const poses = posesFor(item, space, rules);
    if (!poses.length) return [];
    let limit = 1;
    if (!item.floorOnly && !item.loadLast && item.weightG && item.maxTopLoadG && poses.every(p => p.stackable)) {
      limit = Math.min(1 + Math.floor(item.maxTopLoadG / item.weightG), Math.floor(space.height / item.height));
    }
    const minArea = Math.min(...poses.map(p => p.width * p.depth));
    for (let i = 0; i < group.length; i += limit) {
      bundles.push({ key, items: group.slice(i, i + limit), poses, minArea });
    }
  }
  return bundles.sort((a, b) => Number(!!b.items[0].loadLast) - Number(!!a.items[0].loadLast)
    || b.minArea - a.minArea);
}

interface Strip {
  left: number;
  right: number;
  end: number;
}

function narrow(strips: Strip[], from: number, to: number, stop: number) {
  const next: Strip[] = [];
  for (const strip of strips) {
    const { left, right, end } = strip;
    if (end <= stop || left >= to || right <= from) {
      next.push(strip);
      continue;
    }
    if (left < from) next.push({ left, right: from, end });
    next.push({ left: Math.max(from, left), right: Math.min(to, right), end: stop });
    if (right > to) next.push({ left: to, right, end });
  }
  return next;
}

function placements(bundle: Bundle, strips: Strip[], space: TruckPreset, need: number) {
  const item = bundle.items[0];
  const frame = item.carry ? DOOR_GAP_CM : 0;
  const gap = item.carry ? CARGO_GAP_CM : 0;
  const wall = space.width / 2;
  const candidates = [];
  for (const { width, depth, height, stackable, orientation } of bundle.poses) {
    const sides = item.carry === 'panel' ? (needsAisle(item.carry, depth) ? [-1, 1] : [0, -1, 1]) : [0];
    for (const side of sides) {
      const lo = -wall + (side < 0 ? AISLE_CM : frame);
      const hi = wall - (side > 0 ? AISLE_CM : frame) - width;
      if (hi < lo - TOLERANCE) continue;
      const starts = new Set([lo]);
      if (strips.length > 1) {
        starts.add(hi);
        for (const { left, right } of strips) {
          if (left > lo && left < hi) starts.add(left);
          if (right - width > lo && right - width < hi) starts.add(right - width);
        }
      }
      for (const l of starts) {
        const r = l + width;
        let stop = space.depth / 2;
        for (const s of strips) {
          if (l < s.right - TOLERANCE && r > s.left + TOLERANCE) stop = Math.min(stop, s.end);
        }
        if (stop - depth < -space.depth / 2 - TOLERANCE) continue;
        if (needsAisle(item.carry, space.depth / 2 - stop + depth) !== (side !== 0)) continue;
        const next = narrow(strips, l - (side < 0 ? AISLE_CM : gap), r + (side > 0 ? AISLE_CM : gap), stop - depth);
        const free = next.reduce((a, s) => a + (s.right - s.left) * (s.end + space.depth / 2), 0);
        if (free + TOLERANCE < need) continue;
        const box = {
          itemId: item.id, weightG: item.weightG, loadLast: item.loadLast, carry: item.carry,
          x: l + width / 2, y: 0, z: stop - depth / 2, width, depth, height, stackable, orientation,
        };
        candidates.push({ box, next, score: free - need });
      }
    }
  }
  return candidates.sort((a, b) => b.score - a.score || b.box.z - a.box.z);
}

export function retryFloor(items: OBBItem[], space: TruckPreset, rules: PackingOptions, budget = 1200) {
  const bundles = bundlesFor(items, space, rules);
  if (!bundles.length || bundles.length > 12) return;
  const chosen: Choice[] = [];
  function visit(left: Bundle[], strips: Strip[], area: number): boolean {
    if (!left.length) return true;
    if (budget-- <= 0) return false;
    const options = [];
    const seen = new Set<string>();
    for (const bundle of left) {
      if (seen.has(bundle.key)) continue;
      seen.add(bundle.key);
      const choices = placements(bundle, strips, space, area - bundle.minArea);
      if (!choices.length) return false;
      if (!!bundle.items[0].loadLast === !!left[0].items[0].loadLast) options.push({ bundle, choices });
    }
    for (const { bundle, choices } of options) {
      const rest = left.filter(b => b !== bundle);
      for (const { box, next } of choices) {
        if (budget <= 0 && rest.length) return false;
        chosen.push({ bundle, box });
        if (visit(rest, next, area - bundle.minArea)) return true;
        chosen.pop();
      }
    }
    return false;
  }
  const start = [{ left: -space.width / 2, right: space.width / 2, end: space.depth / 2 }];
  if (!visit(bundles, start, bundles.reduce((a, b) => a + b.minArea, 0))) return;
  const placed: PlacedBox[] = [];
  for (const { bundle, box } of chosen.reverse()) {
    if (!box.loadLast) {
      let front = -space.depth / 2;
      for (const other of placed) {
        if (Math.abs(other.x - box.x) < (box.width + other.width) / 2 - TOLERANCE) {
          front = Math.max(front, other.z + other.depth / 2);
        }
      }
      box.z = front + box.depth / 2;
    }
    for (const [i, item] of bundle.items.entries()) {
      placed.push({ ...box, itemId: item.id, y: i * box.height });
    }
  }
  return placed;
}
