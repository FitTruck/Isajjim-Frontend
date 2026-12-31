import type { BoxCapacity, SizeMm } from './boxSpecs';

export const PACKING_RULE_VERSION = 6;

export interface SmallItem {
  sourceId: string | number;
  quantity: number;
  group: string;
  sizeMm: SizeMm;
  weightG: number;
  rotation?: 'any' | 'upright' | 'fixed';
}

export type PackingFailure = 'TOO_LARGE' | 'OVERWEIGHT' | 'UNMEASURED';
interface Space extends SizeMm {
  x: number;
  y: number;
  z: number;
}

interface PackedBox {
  group: string;
  weightG: number;
  contents: (Space & { sourceId: SmallItem['sourceId']; copyIndex: number })[];
}

interface OpenBox extends PackedBox {
  spaces: Space[];
}

interface Candidate {
  item: SmallItem;
  sizes: SizeMm[];
  baseArea: number;
}

type Order = 'volume' | 'base' | 'lookAhead';

export function measured(size: Partial<SizeMm>): size is SizeMm {
  return [size.width, size.depth, size.height].every(n => n != null && Number.isFinite(n) && n > 0);
}

function orientations(sizeMm: SizeMm, rotation?: SmallItem['rotation']): SizeMm[] {
  const { width: w, depth: d, height: h } = sizeMm;
  if (rotation === 'fixed') return [sizeMm];
  const bases = [sizeMm, { width: d, depth: w, height: h }];
  if (rotation === 'upright') return bases;
  return [
    ...bases,
    { width: w, depth: h, height: d }, { width: h, depth: w, height: d },
    { width: d, depth: h, height: w }, { width: h, depth: d, height: w },
  ];
}

function fits(size: SizeMm, space: SizeMm) {
  return size.width <= space.width && size.depth <= space.depth && size.height <= space.height;
}

export function fitsInBox(size: SizeMm, inner: SizeMm, rotation?: SmallItem['rotation']): boolean {
  return measured(size) && measured(inner) && orientations(size, rotation).some(s => fits(s, inner));
}

function bestOrientation(sizes: SizeMm[], space: SizeMm, order: Order) {
  let best: SizeMm | undefined;
  let most = 0;
  for (const size of sizes) {
    if (!fits(size, space)) continue;
    if (order === 'base' && best && size.height > best.height) continue;
    const count = Math.floor(space.width / size.width) * Math.floor(space.depth / size.depth)
      * Math.floor(space.height / size.height);
    if (count > most || (order === 'base' && best && size.height < best.height)) {
      best = size;
      most = count;
    }
  }
  return best;
}

function remaining(space: Space, { width, depth, height }: SizeMm, depthFirst = false): Space[] {
  return [
    { ...space, x: space.x + width, width: space.width - width, depth: depthFirst ? depth : space.depth },
    { ...space, z: space.z + depth, width: depthFirst ? space.width : width, depth: space.depth - depth },
    { ...space, y: space.y + height, width, depth, height: space.height - height },
  ].filter(measured);
}

function* divisions(space: Space, sizes: SizeMm[]) {
  for (const size of sizes) {
    if (!fits(size, space)) continue;
    yield { size, spaces: remaining(space, size, true) };
    if (size.width < space.width && size.depth < space.depth) {
      yield { size, spaces: remaining(space, size) };
    }
  }
}

function leaveRoomFor(space: Space, sizes: SizeMm[], next: Candidate | undefined, freeWeightG: number) {
  if (!next || next.item.weightG > freeWeightG) return;
  for (const split of divisions(space, sizes)) {
    if (split.spaces.some(s => next.sizes.some(other => fits(other, s)))) return split;
  }
}

function volume({ width, depth, height }: SizeMm) {
  return width * depth * height;
}

function emptyBox(group: string, innerMm: SizeMm): OpenBox {
  return { group, weightG: 0, contents: [], spaces: [{ ...innerMm, x: 0, y: 0, z: 0 }] };
}

function packGroup(candidates: Candidate[], { innerMm, maxWeightG }: BoxCapacity, order: Order) {
  const boxes: OpenBox[] = [];
  for (const [position, candidate] of candidates.entries()) {
    const { item, sizes } = candidate;
    const { group, weightG, quantity, sourceId } = item;
    let copyIndex = 0;
    for (let i = 0; copyIndex < quantity; i++) {
      const box = boxes[i] ??= emptyBox(group, innerMm);
      let index = 0;
      while (index < box.spaces.length && copyIndex < quantity && box.weightG + weightG <= maxWeightG) {
        const space = box.spaces[index];
        const freeWeightG = maxWeightG - box.weightG - weightG;
        const repeat = copyIndex + 1 < quantity ? candidate : undefined;
        const pair = order === 'lookAhead'
          ? leaveRoomFor(space, sizes, repeat, freeWeightG)
            ?? leaveRoomFor(space, sizes, candidates[position + 1], freeWeightG)
          : undefined;
        const size = pair?.size ?? bestOrientation(sizes, space, order);
        if (!size) {
          index++;
          continue;
        }
        box.contents.push({ ...size, sourceId, copyIndex, x: space.x, y: space.y, z: space.z });
        copyIndex++;
        box.weightG += weightG;
        box.spaces.splice(index, 1, ...(pair?.spaces ?? remaining(space, size)));
      }
    }
  }
  return boxes.map(({ spaces, ...box }) => box);
}

function minimumBoxes(group: Candidate[], { innerMm, maxWeightG }: BoxCapacity) {
  let totalVolume = 0, totalWeight = 0, middleArea = 0;
  for (const { item, sizes } of group) {
    totalVolume += volume(item.sizeMm) * item.quantity;
    totalWeight += item.weightG * item.quantity;
    // 어느 자세로도 상자 높이의 절반을 넘는 물건은 모두 중간 단면을 지난다.
    let area = Infinity;
    for (const { width, depth, height } of sizes) {
      area = Math.min(area, height * 2 > innerMm.height ? width * depth : 0);
    }
    middleArea += area * item.quantity;
  }
  return Math.ceil(Math.max(totalVolume / volume(innerMm), totalWeight / maxWeightG,
    middleArea / (innerMm.width * innerMm.depth)));
}

function retryGroup(group: Candidate[], { innerMm, maxWeightG }: BoxCapacity, best: PackedBox[], minimum: number) {
  const copies = group.flatMap(({ item, sizes: poses }) => {
    const sizes = poses.filter((s, i) => poses.findIndex(p =>
      p.width === s.width && p.depth === s.depth && p.height === s.height) === i);
    const longSide = Math.max(...sizes.map(s => Math.max(s.width, s.depth)));
    return Array.from({ length: item.quantity }, (_, copyIndex) => ({ item, sizes, copyIndex, longSide }));
  });
  const empty = emptyBox(group[0].item.group, innerMm);
  type Copy = (typeof copies)[number];
  let budget = 256;

  function canPlace(c: Copy, spaces: Space[], weightG: number) {
    return weightG + c.item.weightG <= maxWeightG && c.sizes.some(size => spaces.some(s => fits(size, s)));
  }

  function visit(boxes: OpenBox[], index: number, order = copies) {
    if (index === order.length) {
      best = boxes.map(({ spaces, ...box }) => box);
      return;
    }
    if (!budget) return;
    const { item, sizes, copyIndex } = order[index];
    for (let i = 0; i <= boxes.length && i + 1 < best.length; i++) {
      const box = boxes[i] ?? empty;
      const weightG = box.weightG + item.weightG;
      if (weightG > maxWeightG) continue;
      for (const [j, space] of box.spaces.entries()) {
        const seen = new Set<Copy | undefined>();
        for (const split of divisions(space, sizes)) {
          // 남은 짐 중 이 공간에 들어갈 수 있는 것이 없거나 하나면, 같은 짐을 허용하는 분할은 동등하다.
          const eligible = order.filter((c, k) => k > index && canPlace(c, split.spaces, weightG));
          if (eligible.length <= 1) {
            if (seen.has(eligible[0])) continue;
            seen.add(eligible[0]);
          }
          const { x, y, z } = space;
          const contents = [...box.contents, { ...split.size, sourceId: item.sourceId, copyIndex, x, y, z }];
          const spaces = box.spaces.slice();
          spaces.splice(j, 1, ...split.spaces);
          const next = boxes.slice();
          next[i] = { group: box.group, weightG, contents, spaces };
          if (next.length === best.length - 1 && order.some((c, k) =>
            k > index && !next.some(b => canPlace(c, b.spaces, b.weightG)))) continue;
          budget--;
          visit(next, index + 1, order);
          if (!budget || best.length === minimum || next.length >= best.length) return;
        }
      }
    }
  }
  visit([], 0);
  if (budget && best.length > minimum && copies.some((c, i) => i > 0 && c.longSide > copies[i - 1].longSide)) {
    copies.sort((a, b) => b.longSide - a.longSide);
    visit([], 0);
  }
  if (!budget || best.length === minimum) return best;

  function onFloor(floor: Copy[]): OpenBox | undefined {
    let floorArea = 0, weightG = 0;
    for (const { item, sizes } of floor) {
      floorArea += Math.min(...sizes.map(s => s.width * s.depth));
      weightG += item.weightG;
    }
    if (floorArea > innerMm.width * innerMm.depth || weightG > maxWeightG) return;

    // 직선으로 나눌 수 없는 바닥 배치도 양쪽 벽과 앞서 놓은 물건의 끝선에서 찾는다.
    const contents: PackedBox['contents'] = [];
    function fillFloor(): boolean {
      if (contents.length === floor.length) return true;
      if (!budget) return false;
      const { item, sizes, copyIndex } = floor[contents.length];
      for (const size of sizes) {
        const xs = new Set([0]), zs = new Set([0]);
        if (contents.length) {
          xs.add(innerMm.width - size.width);
          zs.add(innerMm.depth - size.depth);
        }
        for (const c of contents) {
          if (c.x + c.width + size.width <= innerMm.width) xs.add(c.x + c.width);
          if (c.z + c.depth + size.depth <= innerMm.depth) zs.add(c.z + c.depth);
        }
        for (const x of xs) for (const z of zs) {
          if (contents.some(c => x < c.x + c.width && c.x < x + size.width
            && z < c.z + c.depth && c.z < z + size.depth)) continue;
          budget--;
          contents.push({ ...size, sourceId: item.sourceId, copyIndex, x, y: 0, z });
          if (fillFloor()) return true;
          contents.pop();
          if (!budget) return false;
        }
      }
      return false;
    }
    if (!fillFloor()) return;
    const spaces = contents.map(({ x, z, width, depth, height }) => ({
      x, y: height, z, width, depth, height: innerMm.height - height,
    })).filter(measured);
    return { group: empty.group, weightG, contents, spaces };
  }
  // 엇갈려 놓은 짐의 윗면과 다른 상자에 나머지를 배치한다.
  const all = (1 << copies.length) - 1;
  for (let mask = all; mask && budget && best.length > minimum; mask--) {
    if (mask !== all && copies.length <= 4) break;
    const floor = copies.filter((_, i) => mask & (1 << i));
    if (mask !== all && floor.length < 4) continue;
    const box = onFloor(floor);
    if (box) visit([box], 0, copies.filter((_, i) => !(mask & (1 << i))));
  }
  return best;
}

export function packSmallItems(items: readonly SmallItem[], capacity: BoxCapacity) {
  const { innerMm, maxWeightG } = capacity;
  if (!measured(innerMm) || !Number.isFinite(maxWeightG) || maxWeightG <= 0) {
    throw new RangeError('박스 내경과 허용 중량은 양수여야 합니다.');
  }
  const boxes: PackedBox[] = [];
  let previousBoxes: PackedBox[] | undefined;
  const separate: { sourceId: SmallItem['sourceId']; reason: PackingFailure }[] = [];
  const groups = new Map<string, Candidate[]>();
  for (const item of items) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 0) {
      throw new RangeError('포장 단위 수량은 0 이상의 정수여야 합니다.');
    }
    if (!item.quantity) continue;
    const { sourceId, sizeMm, weightG } = item;
    if (!measured(sizeMm) || !Number.isFinite(weightG) || weightG <= 0) {
      separate.push({ sourceId, reason: 'UNMEASURED' });
      continue;
    }
    const sizes = orientations(sizeMm, item.rotation).filter(s => fits(s, innerMm));
    if (!sizes.length || weightG > maxWeightG) {
      separate.push({ sourceId, reason: sizes.length ? 'OVERWEIGHT' : 'TOO_LARGE' });
      continue;
    }
    const group = groups.get(item.group) ?? [];
    group.push({ item, sizes, baseArea: Math.max(...sizes.map(s => s.width * s.depth)) });
    groups.set(item.group, group);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => volume(b.item.sizeMm) - volume(a.item.sizeMm));
    let best = packGroup(group, capacity, 'volume');
    const minimum = best.length === 1 ? 1 : minimumBoxes(group, capacity);
    if (best.length > minimum) {
      group.sort((a, b) => b.baseArea - a.baseArea);
      const flat = packGroup(group, capacity, 'base');
      if (flat.length < best.length) best = flat;
    }
    const original = best;
    if (best.length > minimum) {
      const paired = packGroup(group, capacity, 'lookAhead');
      if (paired.length < best.length) best = paired;
      if (best.length > minimum && group.reduce((n, { item }) => n + item.quantity, 0) <= 6) {
        best = retryGroup(group, capacity, best, minimum);
      }
    }
    if (best !== original) previousBoxes ??= boxes.slice();
    if (previousBoxes) for (const box of original) previousBoxes.push(box);
    for (const box of best) boxes.push(box);
  }
  return { boxes, separate, ...(previousBoxes && { previousBoxes }) };
}
