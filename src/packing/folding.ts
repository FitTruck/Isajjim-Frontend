import type { SizeMm } from './boxSpecs';
import { fitsInBox, measured, type SmallItem } from './packSmallItems';

interface TextilePlan {
  sizeMm: SizeMm;
  fits: boolean;
  folded: boolean;
  weightG: number;
}

export const textileWeightsG: ReadonlyMap<string, number> = new Map([
  ['BLANKET', 2000],
  ['BEDSPREAD', 1500],
  ['QUILT', 3000],
  ['CURTAIN', 2000],
]);

function curtainPanel(size: SizeMm): SizeMm | null {
  if (!measured(size)) return null;
  const width = Math.max(size.width, size.depth);
  const depth = size.height;
  const height = Math.min(size.width, size.depth);
  if (width < 800 || width > 4000 || depth < 900 || depth > 2800 || height < 10 || height > 120) return null;
  return { width, depth, height };
}

function compact({ width, depth, height }: SizeMm): SizeMm {
  while (Math.max(width, depth) > height * 2) {
    if (width >= depth) width = Math.ceil(width / 2);
    else depth = Math.ceil(depth / 2);
    height *= 2;
  }
  return { width, depth, height };
}

export function foldCurtain(size: SizeMm): SizeMm | null {
  const panel = curtainPanel(size);
  return panel && compact(panel);
}

function foldToFit(panel: SizeMm, inner: SizeMm, rotation?: SmallItem['rotation']): SizeMm | null {
  const limit = Math.max(inner.width, inner.depth, inner.height);
  let best: SizeMm | null = null;
  let width = panel.width;
  for (let thickness = panel.height; thickness <= limit; thickness *= 2) {
    let depth = panel.depth;
    let height = thickness;
    while (height <= limit && (!best || height < best.height)) {
      const candidate = { width, depth, height };
      if (fitsInBox(candidate, inner, rotation)) {
        best = candidate;
        break;
      }
      if (depth <= 1) break;
      depth = Math.ceil(depth / 2);
      height *= 2;
    }
    if (width <= 1) break;
    width = Math.ceil(width / 2);
  }
  return best;
}

export function textilePlan(label: string, size: SizeMm, inner: SizeMm, rotation?: SmallItem['rotation']): TextilePlan | null {
  const weightG = textileWeightsG.get(label);
  if (!weightG || !measured(size) || !measured(inner)) return null;
  const original = { width: size.width, depth: size.depth, height: size.height };
  if (fitsInBox(size, inner, rotation)) return { sizeMm: original, fits: true, folded: false, weightG };
  const [width, depth, height] = [size.width, size.depth, size.height].sort((a, b) => b - a);
  const panel = label === 'CURTAIN' ? curtainPanel(size) : { width, depth, height };
  if (!panel) return null;

  const boxed = foldToFit(panel, inner, rotation);
  if (boxed) return { sizeMm: boxed, fits: true, folded: true, weightG };
  const separate = compact(panel);
  const folded = separate.height > panel.height;
  return { sizeMm: folded ? separate : original, fits: false, folded, weightG };
}
