import type { TruckPlacement } from '../../binPacking/types';

export const LOAD_STEP_MS = 240;

export interface LoadingStep {
  itemId: string;
  truckIdx: number;
}

export function loadingSequence(trucks: readonly TruckPlacement[]) {
  const normal: LoadingStep[] = [];
  const last: LoadingStep[] = [];
  for (const [truckIdx, truck] of trucks.entries()) {
    for (const { itemId, loadLast } of truck.placements) {
      (loadLast ? last : normal).push({ itemId, truckIdx });
    }
  }
  return normal.concat(last);
}

export function entryPosition(truckDepthM: number, depthCm: number, targetCm: number, progress: number) {
  const start = truckDepthM / 2 + depthCm / 200;
  const end = targetCm / 100;
  const t = Math.max(0, Math.min(1, progress));
  return end + (start - end) * (1 - t * t * (3 - 2 * t));
}
