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

  return xOverlap * zOverlap;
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
  if (y < FLOOR_THRESHOLD) {
    return true;
  }

  const baseArea = w * d;
  if (baseArea <= 0) {
    return false;
  }

  let supportedArea = 0;

  for (const box of placedBoxes) {
    const boxTopY = box.y + box.height;
    if (Math.abs(boxTopY - y) < TOLERANCE) {
      const overlap = calculate2DOverlap(x, z, w, d, box);
      if (box.stackable === false && overlap > TOLERANCE ** 2) return false;
      supportedArea += overlap;
    }
  }

  const supportRatio = supportedArea / baseArea;
  return supportRatio >= minRatio;
}

export function checkOverlap(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  placedBoxes: PlacedBox[]
): boolean {
  const newXMin = x - w / 2 + TOLERANCE;
  const newXMax = x + w / 2 - TOLERANCE;
  const newYMin = y + TOLERANCE;
  const newYMax = y + h - TOLERANCE;
  const newZMin = z - d / 2 + TOLERANCE;
  const newZMax = z + d / 2 - TOLERANCE;

  for (const box of placedBoxes) {
    const boxXMin = box.x - box.width / 2 + TOLERANCE;
    const boxXMax = box.x + box.width / 2 - TOLERANCE;
    const boxYMin = box.y + TOLERANCE;
    const boxYMax = box.y + box.height - TOLERANCE;
    const boxZMin = box.z - box.depth / 2 + TOLERANCE;
    const boxZMax = box.z + box.depth / 2 - TOLERANCE;

    if (
      newXMin < boxXMax &&
      newXMax > boxXMin &&
      newYMin < boxYMax &&
      newYMax > boxYMin &&
      newZMin < boxZMax &&
      newZMax > boxZMin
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
  const halfW = w / 2;
  const halfD = d / 2;

  if (x - halfW < -truckW / 2) return false;
  if (x + halfW > truckW / 2) return false;

  if (z - halfD < -truckD / 2) return false;
  if (z + halfD > truckD / 2) return false;

  if (y < 0) return false;
  if (y + h > truckH) return false;

  return true;
}
