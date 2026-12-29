import type { BoxCapacity, SizeMm } from './boxSpecs';

export const PACKING_RULE_VERSION = 2;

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

type Order = 'volume' | 'base';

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

function remaining(space: Space, { width, depth, height }: SizeMm): Space[] {
  return [
    { ...space, x: space.x + width, width: space.width - width },
    { ...space, z: space.z + depth, width, depth: space.depth - depth },
    { ...space, y: space.y + height, width, depth, height: space.height - height },
  ].filter(measured);
}

function volume({ width, depth, height }: SizeMm) {
  return width * depth * height;
}

function packGroup(candidates: Candidate[], { innerMm, maxWeightG }: BoxCapacity, order: Order) {
  const boxes: OpenBox[] = [];
  for (const { item, sizes } of candidates) {
    const { group, weightG, quantity, sourceId } = item;
    let copyIndex = 0;
    for (let i = 0; copyIndex < quantity; i++) {
      const box = boxes[i] ??= { group, weightG: 0, contents: [], spaces: [{ ...innerMm, x: 0, y: 0, z: 0 }] };
      let index = 0;
      while (index < box.spaces.length && copyIndex < quantity && box.weightG + weightG <= maxWeightG) {
        const space = box.spaces[index];
        const size = bestOrientation(sizes, space, order);
        if (!size) {
          index++;
          continue;
        }
        box.contents.push({ ...size, sourceId, copyIndex, x: space.x, y: space.y, z: space.z });
        copyIndex++;
        box.weightG += weightG;
        box.spaces.splice(index, 1, ...remaining(space, size));
      }
    }
  }
  return boxes.map(({ spaces, ...box }) => box);
}

export function packSmallItems(items: readonly SmallItem[], capacity: BoxCapacity) {
  const { innerMm, maxWeightG } = capacity;
  if (!measured(innerMm) || !Number.isFinite(maxWeightG) || maxWeightG <= 0) {
    throw new RangeError('박스 내경과 허용 중량은 양수여야 합니다.');
  }
  const boxes: PackedBox[] = [];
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
    const totalVolume = group.reduce((sum, { item }) => sum + volume(item.sizeMm) * item.quantity, 0);
    const totalWeight = group.reduce((sum, { item }) => sum + item.weightG * item.quantity, 0);
    const minimum = Math.ceil(Math.max(totalVolume / volume(innerMm), totalWeight / maxWeightG));
    if (best.length > minimum) {
      group.sort((a, b) => b.baseArea - a.baseArea);
      const flat = packGroup(group, capacity, 'base');
      if (flat.length < best.length) best = flat;
    }
    for (const box of best) boxes.push(box);
  }
  return { boxes, separate };
}
