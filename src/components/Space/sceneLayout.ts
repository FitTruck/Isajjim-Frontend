import type { OBBItem, TruckPlacement } from '../../binPacking/types';
import { SimulationFurniture, SimulationTruckResult, TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import type { Pin } from './BoxPins';
import { appearanceOf } from './furnitureShapes';

export interface LoadedFurniture extends ReturnType<typeof appearanceOf> {
  width: number;
  depth: number;
  height: number;
}

const TRUCK_SPACING_GAP = 1.5;

export const truckOffset = (trucks: TruckPlacement[], index: number): number => {
  let offset = 0;
  for (let i = 0; i < index; i++) {
    const dims = TRUCK_DIMENSIONS[trucks[i].type as TruckType];
    offset += dims.width + TRUCK_SPACING_GAP;
  }
  return offset;
};

export const baseIdOf = (instanceId: string): string => {
  const lastUnderscoreIdx = instanceId.lastIndexOf('_');
  if (lastUnderscoreIdx === -1) return instanceId;

  const suffix = instanceId.substring(lastUnderscoreIdx + 1);
  if (/^\d+$/.test(suffix)) {
    return instanceId.substring(0, lastUnderscoreIdx);
  }

  return instanceId;
};

export function furnitureSizes(furniture: SimulationFurniture[]) {
  const loaded = new Map<string, LoadedFurniture>();
  furniture.forEach((f) => {
    const id = String(f.furnitureId);
    const w = Math.max(f.width / 1000, 0.001);
    const d = Math.max(f.depth / 1000, 0.001);
    const h = Math.max(f.height / 1000, 0.001);
    loaded.set(id, { ...appearanceOf(f), width: w, depth: d, height: h });
  });
  return loaded;
}

export function packingItems(furniture: SimulationFurniture[], loadedFurniture: Map<string, LoadedFurniture>) {
  const items: OBBItem[] = [];
  furniture.forEach((f) => {
    const baseId = String(f.furnitureId);
    const loadedItem = loadedFurniture.get(baseId);
    if (!loadedItem) return;

    const qty = f.quantity ?? 1;
    if (qty <= 0) return;
    for (let copyIndex = 0; copyIndex < qty; copyIndex++) {
      items.push({
        id: `${baseId}_${copyIndex}`,
        width: loadedItem.width * 100,
        depth: loadedItem.depth * 100,
        height: loadedItem.height * 100,
      });
    }
  });
  return items;
}

export function truckCounts(trucks: TruckPlacement[]): SimulationTruckResult[] {
  const counts = trucks.reduce((acc, truck) => {
    const type = truck.type as TruckType;
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<TruckType, number>);

  return Object.entries(counts).map(([type, quantity]) => ({ type: type as TruckType, quantity }));
}

export function viewCenter(trucks: TruckPlacement[], index: number, type: string, completed: boolean): [number, number, number] {
  const dims = TRUCK_DIMENSIONS[type as keyof typeof TRUCK_DIMENSIONS] || TRUCK_DIMENSIONS['2.5ton'];

  if (completed && trucks.length > 1) {
    const firstTruckX = 0;
    const lastTruckX = truckOffset(trucks, trucks.length - 1);
    const centerX = (firstTruckX + lastTruckX) / 2;
    return [centerX, dims.height / 2, 0];
  }

  const xOffset = truckOffset(trucks, index);
  return [xOffset, dims.height / 2, 0];
}

export const pinsFor = (trucks: TruckPlacement[], pins: Map<string, string> | undefined, visible: Set<string>): Pin[] =>
  trucks.flatMap((truck, truckIdx) => truck.placements.flatMap(item => {
    const label = visible.has(item.itemId) && pins?.get(item.itemId);
    if (!label) return [];
    const x = truckOffset(trucks, truckIdx) + item.x / 100;
    return [{ id: item.itemId, label, position: [x, (item.y + item.height) / 100, item.z / 100] }];
  }));
