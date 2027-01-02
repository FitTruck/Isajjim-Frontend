import type { TruckPlacement } from '../../domain/bin-packing/types';

export const LOAD_STEP_MS = 240;
const START_DELAY_MS = 100;
const LEAVE_TRUCK_MS = 500;
const NEXT_TRUCK_MS = 800;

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

export interface LoadingFrame {
  /** 앞 장면에서 이 장면으로 넘어오기까지 걸리는 시간 */
  wait: number;
  /** 지금 바라보는 트럭 */
  truckIdx: number;
  /** 지금까지 실은 짐의 수 */
  loaded: number;
  completed: boolean;
}

/** 짐을 하나씩 싣고, 다른 트럭 차례가 되면 그 트럭으로 옮겨 가는 장면들 */
export function loadingFrames(steps: readonly LoadingStep[]) {
  let truckIdx = steps[0]?.truckIdx ?? 0;
  const frames: LoadingFrame[] = [{ wait: 0, truckIdx, loaded: 0, completed: false }];
  let wait = START_DELAY_MS + LOAD_STEP_MS;
  steps.forEach((step, loaded) => {
    if (step.truckIdx !== truckIdx) {
      truckIdx = step.truckIdx;
      frames.push({ wait: wait + LEAVE_TRUCK_MS, truckIdx, loaded, completed: false });
      wait = NEXT_TRUCK_MS + LOAD_STEP_MS;
    }
    frames.push({ wait, truckIdx, loaded: loaded + 1, completed: false });
    wait = LOAD_STEP_MS;
  });
  frames.push({ wait, truckIdx, loaded: steps.length, completed: true });
  return frames;
}

export function entryPosition(truckDepthM: number, depthCm: number, targetCm: number, progress: number) {
  const start = truckDepthM / 2 + depthCm / 200;
  const end = targetCm / 100;
  const t = Math.max(0, Math.min(1, progress));
  return end + (start - end) * (1 - t * t * (3 - 2 * t));
}
