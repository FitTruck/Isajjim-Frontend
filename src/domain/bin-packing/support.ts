import { PlacedBox } from './types';
import { DEFAULT_SUPPORT_RATIO, FLOOR_THRESHOLD, TOLERANCE } from './constants';

export function calculate2DOverlap(
  x1: number,
  z1: number,
  w1: number,
  d1: number,
  box: PlacedBox
): number {
  const xMin1 = x1 - w1 / 2;
  const xMax1 = x1 + w1 / 2;
  const zMin1 = z1 - d1 / 2;
  const zMax1 = z1 + d1 / 2;

  const xMin2 = box.x - box.width / 2;
  const xMax2 = box.x + box.width / 2;
  const zMin2 = box.z - box.depth / 2;
  const zMax2 = box.z + box.depth / 2;

  const xOverlap = Math.max(0, Math.min(xMax1, xMax2) - Math.max(xMin1, xMin2));
  const zOverlap = Math.max(0, Math.min(zMax1, zMax2) - Math.max(zMin1, zMin2));

  return xOverlap > TOLERANCE && zOverlap > TOLERANCE ? xOverlap * zOverlap : 0;
}

export function checkSupport(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  placedBoxes: PlacedBox[],
  minRatio: number = DEFAULT_SUPPORT_RATIO
): boolean {
  return findSupports(x, y, z, w, d, placedBoxes, minRatio) !== null;
}

export function findSupports(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  placedBoxes: PlacedBox[],
  minRatio: number = DEFAULT_SUPPORT_RATIO
): PlacedBox[] | null {
  if (y < FLOOR_THRESHOLD) return [];
  const baseArea = w * d;
  if (baseArea <= 0) return null;

  const supports: PlacedBox[] = [];
  let supportedArea = 0;

  for (const box of placedBoxes) {
    const boxTopY = box.y + box.height;
    if (Math.abs(boxTopY - y) < TOLERANCE) {
      const overlap = calculate2DOverlap(x, z, w, d, box);
      if (!overlap) continue;
      if (box.stackable === false) return null;
      supports.push(box);
      supportedArea += overlap;
    }
  }

  return supports.length && supportedArea + TOLERANCE >= baseArea * minRatio ? supports : null;
}

export function checkOverlap(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  placedBoxes: PlacedBox[],
  fromDoor = false
): boolean {
  const front = z - d / 2;
  const back = fromDoor ? Infinity : z + d / 2;
  for (const box of placedBoxes) {
    if (
      front < box.z + box.depth / 2 - TOLERANCE &&
      Math.abs(x - box.x) < (w + box.width) / 2 - TOLERANCE &&
      y < box.y + box.height - TOLERANCE &&
      y + h > box.y + TOLERANCE &&
      back > box.z - box.depth / 2 + TOLERANCE
    ) {
      return true;
    }
  }

  return false;
}

export function checkBoundary(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  truckW: number,
  truckD: number,
  truckH: number
): boolean {
  return Math.abs(x) + w / 2 <= truckW / 2 + TOLERANCE
    && Math.abs(z) + d / 2 <= truckD / 2 + TOLERANCE
    && y >= 0 && y + h <= truckH + TOLERANCE;
}
