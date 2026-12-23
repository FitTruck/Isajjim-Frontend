import {
  OBBItem,
  PlacedBox,
  PackingResult,
  ExtremePoint,
  TruckPreset,
  Orientation,
  PackingOptions,
  MultiTruckResult,
  TruckPlacement,
} from './types';
import { TRUCK_PRESETS, TRUCK_ORDER, DEFAULT_SUPPORT_RATIO, TOLERANCE } from './constants';
import { calculate2DOverlap, checkSupport, checkOverlap, checkBoundary } from './support';

function getRotatedDims(
  width: number,
  depth: number,
  height: number,
  orientation: Orientation
): [number, number, number] {
  if (orientation === Orientation.WLH) {
    return [depth, width, height];
  }
  return [width, depth, height];
}

function calculateVolume(item: OBBItem): number {
  return item.width * item.depth * item.height;
}

function placementPriority(item: OBBItem) {
  if (item.floorOnly) return 0;
  return item.stackable === false ? 2 : 1;
}

function compareExtremePoints(a: ExtremePoint, b: ExtremePoint): number {
  if (a.z !== b.z) return a.z - b.z;
  if (a.x !== b.x) return a.x - b.x;
  return a.y - b.y;
}

function isEPValid(ep: ExtremePoint, placed: PlacedBox[], start: number): boolean {
  for (let i = start; i < placed.length; i++) {
    const box = placed[i];
    const boxXMin = box.x - box.width / 2 + TOLERANCE;
    const boxXMax = box.x + box.width / 2 - TOLERANCE;
    const boxYMin = box.y + TOLERANCE;
    const boxYMax = box.y + box.height - TOLERANCE;
    const boxZMin = box.z - box.depth / 2 + TOLERANCE;
    const boxZMax = box.z + box.depth / 2 - TOLERANCE;

    if (
      ep.x > boxXMin &&
      ep.x < boxXMax &&
      ep.y > boxYMin &&
      ep.y < boxYMax &&
      ep.z > boxZMin &&
      ep.z < boxZMax
    ) {
      return false;
    }
  }
  return true;
}

function generateNewExtremePoints(
  box: PlacedBox,
  truckW: number,
  truckD: number,
  truckH: number
): ExtremePoint[] {
  const newEPs: ExtremePoint[] = [];

  const epX = box.x + box.width / 2;
  if (epX < truckW / 2) {
    newEPs.push({
      x: epX,
      y: box.y,
      z: box.z - box.depth / 2,
    });
  }

  const epZ = box.z + box.depth / 2;
  if (epZ < truckD / 2) {
    newEPs.push({
      x: box.x - box.width / 2,
      y: box.y,
      z: epZ,
    });
  }

  const epY = box.y + box.height;
  if (epY < truckH) {
    newEPs.push({
      x: box.x - box.width / 2,
      y: epY,
      z: box.z - box.depth / 2,
    });
  }

  return newEPs;
}

function tryCornerPlacement(
  item: OBBItem,
  placed: PlacedBox[],
  truckW: number,
  truckD: number,
  truckH: number
): {
  orientation: Orientation;
  dims: [number, number, number];
  position: [number, number, number];
} | null {
  const orientations = [Orientation.LWH, Orientation.WLH];

  for (const orientation of orientations) {
    const [w, d, h] = getRotatedDims(item.width, item.depth, item.height, orientation);

    const cx = -truckW / 2 + w / 2;
    const cy = 0;
    const cz = -truckD / 2 + d / 2;

    if (!checkBoundary(cx, cy, cz, w, d, h, truckW, truckD, truckH)) {
      continue;
    }

    if (checkOverlap(cx, cy, cz, w, d, h, placed)) {
      continue;
    }

    if (d >= w) {
      return {
        orientation,
        dims: [w, d, h],
        position: [cx, cy, cz],
      };
    }
  }

  for (const orientation of orientations) {
    const [w, d, h] = getRotatedDims(item.width, item.depth, item.height, orientation);
    const cx = -truckW / 2 + w / 2;
    const cy = 0;
    const cz = -truckD / 2 + d / 2;

    if (checkBoundary(cx, cy, cz, w, d, h, truckW, truckD, truckH)) {
      if (!checkOverlap(cx, cy, cz, w, d, h, placed)) {
        return {
          orientation,
          dims: [w, d, h],
          position: [cx, cy, cz],
        };
      }
    }
  }

  return null;
}

function findBestPlacement(
  item: OBBItem,
  extremePoints: ExtremePoint[],
  placed: PlacedBox[],
  truckW: number,
  truckD: number,
  truckH: number,
  supportRatio: number,
  blocked: Set<ExtremePoint>
): {
  ep: ExtremePoint;
  orientation: Orientation;
  dims: [number, number, number];
} | null {
  let bestPlacement: {
    ep: ExtremePoint;
    orientation: Orientation;
    dims: [number, number, number];
  } | null = null;
  let bestScore: [number, number, number, number] = [Infinity, Infinity, Infinity, 1];

  const minHalfDepth = Math.min(item.width, item.depth) / 2;
  const orientations = item.width === item.depth ? [Orientation.LWH] : [Orientation.LWH, Orientation.WLH];

  for (const ep of extremePoints) {
    if (item.floorOnly && ep.y > 0) continue;
    if (ep.z + minHalfDepth > bestScore[0]) break;
    if (blocked.has(ep)) continue;
    let fits = false;
    for (const orientation of orientations) {
      const w = orientation === Orientation.LWH ? item.width : item.depth;
      const d = orientation === Orientation.LWH ? item.depth : item.width;
      const h = item.height;

      const cx = ep.x + w / 2;
      const cy = ep.y;
      const cz = ep.z + d / 2;

      if (!checkBoundary(cx, cy, cz, w, d, h, truckW, truckD, truckH)) {
        continue;
      }

      if (checkOverlap(cx, cy, cz, w, d, h, placed)) {
        continue;
      }

      fits = true;
      if (item.stackable === false && placed.some(box =>
        Math.abs(box.y - (cy + h)) < TOLERANCE && calculate2DOverlap(cx, cz, w, d, box) > TOLERANCE ** 2)) {
        continue;
      }
      if (!checkSupport(cx, cy, cz, w, d, placed, supportRatio)) {
        continue;
      }

      const natural = d >= w ? 0 : 1;
      const score: [number, number, number, number] = [cz, cx, cy, natural];

      if (
        score[0] < bestScore[0] ||
        (score[0] === bestScore[0] && score[1] < bestScore[1]) ||
        (score[0] === bestScore[0] && score[1] === bestScore[1] && score[2] < bestScore[2]) ||
        (score[0] === bestScore[0] &&
          score[1] === bestScore[1] &&
          score[2] === bestScore[2] &&
          score[3] < bestScore[3])
      ) {
        bestScore = score;
        bestPlacement = { ep, orientation, dims: [w, d, h] };
      }
    }
    if (!fits) blocked.add(ep);
  }

  return bestPlacement;
}

export function extremePointsPack(
  items: OBBItem[],
  truckDims: TruckPreset,
  options: PackingOptions = {}
): PackingResult {
  return packItems(items, truckDims, options, false);
}

function packItems(
  items: OBBItem[],
  truckDims: TruckPreset,
  options: PackingOptions,
  stopOnFailure: boolean
): PackingResult {
  const { supportRatio = DEFAULT_SUPPORT_RATIO, cornerFirst = true } = options;

  const truckW = truckDims.width;
  const truckD = truckDims.depth;
  const truckH = truckDims.height;
  const truckVolume = truckW * truckD * truckH;

  const sortedItems = [...items].sort((a, b) =>
    placementPriority(a) - placementPriority(b) || calculateVolume(b) - calculateVolume(a));

  let extremePoints: ExtremePoint[] = [{ x: -truckW / 2, y: 0, z: -truckD / 2 }];

  const placed: PlacedBox[] = [];
  const unplaced: string[] = [];
  let placedVolume = 0;
  let cornerPhaseDone = !cornerFirst;

  function updateExtremePoints(box: PlacedBox) {
    const oldCount = extremePoints.length;
    extremePoints.push(...generateNewExtremePoints(box, truckW, truckD, truckH));
    extremePoints = extremePoints.filter((ep, i) => isEPValid(ep, placed, i < oldCount ? placed.length - 1 : 0));
    extremePoints.sort(compareExtremePoints);
    extremePoints = extremePoints.filter((ep, i) => !i || compareExtremePoints(ep, extremePoints[i - 1]) !== 0);
  }

  const blocked = new Set<ExtremePoint>();
  let previous: OBBItem | undefined;
  for (const item of sortedItems) {
    if (!previous || item.width !== previous.width || item.depth !== previous.depth || item.height !== previous.height) {
      blocked.clear();
      previous = item;
    }
    let box: PlacedBox | null = null;

    if (!cornerPhaseDone) {
      const cornerResult = tryCornerPlacement(item, placed, truckW, truckD, truckH);

      if (cornerResult) {
        const { orientation, dims, position } = cornerResult;
        const [w, d, h] = dims;
        const [cx, cy, cz] = position;

        box = {
          itemId: item.id,
          stackable: item.stackable,
          x: cx,
          y: cy,
          z: cz,
          width: w,
          depth: d,
          height: h,
          orientation,
        };

        placed.push(box);
        placedVolume += w * d * h;

        updateExtremePoints(box);

        cornerPhaseDone = true;
        continue;
      }
    }

    const placement = findBestPlacement(
      item,
      extremePoints,
      placed,
      truckW,
      truckD,
      truckH,
      supportRatio,
      blocked
    );

    if (!placement) {
      unplaced.push(item.id);
      if (stopOnFailure) break;
      continue;
    }

    const { ep, orientation, dims } = placement;
    const [w, d, h] = dims;
    const cx = ep.x + w / 2;
    const cy = ep.y;
    const cz = ep.z + d / 2;

    box = {
      itemId: item.id,
      stackable: item.stackable,
      x: cx,
      y: cy,
      z: cz,
      width: w,
      depth: d,
      height: h,
      orientation,
    };

    placed.push(box);
    placedVolume += w * d * h;

    updateExtremePoints(box);
  }

  const volumeUtilization = truckVolume > 0 ? (placedVolume / truckVolume) * 100 : 0;

  return {
    success: unplaced.length === 0,
    truckType: '',
    placedItems: placed,
    unplacedItems: unplaced,
    volumeUtilization: Math.round(volumeUtilization * 10) / 10,
    message: `${placed.length}개 배치, ${unplaced.length}개 미배치`,
  };
}

export function selectSmallestFittingTruck(
  items: OBBItem[],
  options: PackingOptions = {}
): { truckType: string; result: PackingResult } {
  for (const truckType of TRUCK_ORDER) {
    if (truckType === '5ton') break;
    const result = packItems(items, TRUCK_PRESETS[truckType], options, true);
    result.truckType = truckType;

    if (result.success) {
      return { truckType, result };
    }
  }

  const result = extremePointsPack(items, TRUCK_PRESETS['5ton'], options);
  result.truckType = '5ton';

  return { truckType: '5ton', result };
}

export function optimizeOBB(
  items: OBBItem[],
  truckType?: string,
  options: PackingOptions = {}
): PackingResult {
  if (truckType && TRUCK_PRESETS[truckType]) {
    const result = extremePointsPack(items, TRUCK_PRESETS[truckType], options);
    result.truckType = truckType;
    return result;
  }

  const { result } = selectSmallestFittingTruck(items, options);
  return result;
}

export function packMultiTruck(
  items: OBBItem[],
  options: PackingOptions = {}
): MultiTruckResult {
  if (items.length === 0) {
    return {
      success: true,
      trucks: [],
      totalTrucks: 0,
      unplacedItems: [],
      message: '배치할 아이템 없음',
    };
  }

  const trucks: TruckPlacement[] = [];
  let remainingItems = items;
  while (remainingItems.length > 0) {
    const { truckType, result } = selectSmallestFittingTruck(remainingItems, options);
    const placements = result.placedItems;
    if (!placements.length) {
      return {
        success: false,
        trucks,
        totalTrucks: trucks.length,
        unplacedItems: remainingItems.map(item => item.id),
        message: `배치 불가: ${remainingItems.length}개 아이템이 트럭 크기 초과`,
      };
    }

    const dims = TRUCK_PRESETS[truckType];
    const truckVolume = dims.width * dims.depth * dims.height;
    const placedVolume = placements.reduce((sum, b) => sum + b.width * b.depth * b.height, 0);
    const utilization = Math.round((placedVolume / truckVolume) * 1000) / 10;
    trucks.push({ type: truckType, placements, utilization });

    if (result.success) {
      if (trucks.length === 1) {
        return {
          success: true,
          trucks,
          totalTrucks: 1,
          unplacedItems: [],
          message: `${truckType} 트럭 1대로 모두 배치 (적재율 ${utilization}%)`,
        };
      }
      break;
    }

    const placedIds = new Set(placements.map(p => p.itemId));
    remainingItems = remainingItems.filter(item => !placedIds.has(item.id));
  }

  const totalTrucks = trucks.length;
  const truckSummary = trucks.map((t) => `${t.type}(${t.utilization}%)`).join(' + ');

  return {
    success: true,
    trucks,
    totalTrucks,
    unplacedItems: [],
    message: `${totalTrucks}대 필요: ${truckSummary}`,
  };
}
