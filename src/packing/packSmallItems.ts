import type { BoxCapacity, SizeMm } from './boxSpecs';

export const PACKING_RULE_VERSION = 1;

export interface SmallItem {
  sourceId: string | number;
  quantity: number;
  group: string;
  sizeMm: SizeMm; // 한 개를 접거나 감싼 뒤의 치수
  weightG: number;
  rotation?: 'any' | 'upright' | 'fixed';
}

export type PackingFailure = 'TOO_LARGE' | 'OVERWEIGHT' | 'UNMEASURED';
interface Space extends SizeMm {
  x: number; // 왼쪽에서 오른쪽
  y: number; // 바닥에서 위
  z: number; // 뒤에서 앞
}

interface PackedBox {
  group: string;
  weightG: number;
  contents: (Space & { sourceId: SmallItem['sourceId']; copyIndex: number })[];
}

interface OpenBox extends PackedBox {
  spaces: Space[];
}

export function measured(size: Partial<SizeMm>): size is SizeMm {
  return [size.width, size.depth, size.height].every(n => n != null && Number.isFinite(n) && n > 0);
}

function orientations({ sizeMm, rotation }: SmallItem): SizeMm[] {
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

// 빈 공간에 같은 크기의 짐이 가장 많이 들어가는 방향을 우선한다.
function bestOrientation(sizes: SizeMm[], space: SizeMm) {
  let best: SizeMm | undefined;
  let most = 0;
  for (const size of sizes) {
    const count = Math.floor(space.width / size.width) * Math.floor(space.depth / size.depth)
      * Math.floor(space.height / size.height);
    if (count > most) {
      best = size;
      most = count;
    }
  }
  return best;
}

function findSpace(boxes: OpenBox[], item: SmallItem, sizes: SizeMm[], maxWeightG: number) {
  for (const box of boxes) {
    if (box.group !== item.group || box.weightG + item.weightG > maxWeightG) continue;
    for (let index = 0; index < box.spaces.length; index++) {
      const size = bestOrientation(sizes, box.spaces[index]);
      if (size) return { box, index, size };
    }
  }
}

// 물건 오른쪽, 앞쪽, 위쪽을 겹치지 않게 분할한다. 위에는 받침이 있는 면적만 남긴다.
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

/** 같은 그룹의 짐을 큰 것부터 기존 박스의 빈 공간에 담는다. 원본 목록은 변경하지 않는다. */
export function packSmallItems(items: readonly SmallItem[], { innerMm, maxWeightG }: BoxCapacity) {
  if (!measured(innerMm) || !Number.isFinite(maxWeightG) || maxWeightG <= 0) {
    throw new RangeError('박스 내경과 허용 중량은 양수여야 합니다.');
  }
  const boxes: OpenBox[] = [];
  const separate: { sourceId: SmallItem['sourceId']; reason: PackingFailure }[] = [];
  const candidates = [];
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
    const sizes = orientations(item);
    const first = bestOrientation(sizes, innerMm);
    if (!first || weightG > maxWeightG) {
      separate.push({ sourceId, reason: first ? 'OVERWEIGHT' : 'TOO_LARGE' });
      continue;
    }
    candidates.push({ item, sizes, first });
  }

  candidates.sort((a, b) => volume(b.item.sizeMm) - volume(a.item.sizeMm));
  for (const { item, sizes, first } of candidates) {
    const { sourceId, group, weightG, quantity } = item;
    for (let copyIndex = 0; copyIndex < quantity; copyIndex++) {
      let slot = findSpace(boxes, item, sizes, maxWeightG);
      if (!slot) {
        const box: OpenBox = { group, weightG: 0, contents: [], spaces: [{ ...innerMm, x: 0, y: 0, z: 0 }] };
        boxes.push(box);
        slot = { box, index: 0, size: first };
      }
      const { box, index, size } = slot;
      const space = box.spaces[index];
      box.contents.push({ ...size, sourceId, copyIndex, x: space.x, y: space.y, z: space.z });
      box.weightG += weightG;
      box.spaces.splice(index, 1, ...remaining(space, size));
    }
  }
  return { boxes: boxes.map(({ spaces, ...box }) => box), separate };
}
