import type { TruckPlacement } from '../../binPacking/types';
import { SimulationTruckResult, TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import type { Pin } from './BoxPins';
import type { appearanceOf } from './furnitureShapes';
import { truckShape } from './truckShape';

export type LoadedFurniture = ReturnType<typeof appearanceOf>;

const TRUCK_SPACING_GAP = 1.5;

export const truckOffset = (trucks: TruckPlacement[], index: number): number => {
  let offset = 0;
  for (let i = 0; i < index; i++) {
    const dims = TRUCK_DIMENSIONS[trucks[i].type as TruckType];
    offset += dims.width + TRUCK_SPACING_GAP;
  }
  return offset;
};

/** 적재함뿐 아니라 바퀴와 운전석까지 화면에 담을 범위. 단위는 m */
export function sceneBox(types: TruckType[]) {
  const sizes = types.map(type => TRUCK_DIMENSIONS[type]);
  const shapes = types.map(type => truckShape(type));
  const top = Math.max(...sizes.map(size => size.height));
  const bottom = -Math.max(...shapes.map(shape => shape.ground)) / 100;
  const rear = Math.max(...sizes.map(size => size.depth / 2));
  const nose = -Math.max(...sizes.map((size, i) => size.depth / 2 + shapes[i].front / 100));
  return { height: top - bottom, depth: rear - nose, y: (top + bottom) / 2, z: (rear + nose) / 2 };
}

export const baseIdOf = (instanceId: string): string => {
  const lastUnderscoreIdx = instanceId.lastIndexOf('_');
  if (lastUnderscoreIdx === -1) return instanceId;

  const suffix = instanceId.substring(lastUnderscoreIdx + 1);
  if (/^\d+$/.test(suffix)) {
    return instanceId.substring(0, lastUnderscoreIdx);
  }

  return instanceId;
};

export function truckCounts(trucks: TruckPlacement[]): SimulationTruckResult[] {
  const counts = trucks.reduce((acc, truck) => {
    const type = truck.type as TruckType;
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<TruckType, number>);

  return Object.entries(counts).map(([type, quantity]) => ({ type: type as TruckType, quantity }));
}

export function viewCenter(trucks: TruckPlacement[], index: number, type: string, completed: boolean): [number, number, number] {
  if (completed && trucks.length > 1) {
    const firstTruckX = 0;
    const lastTruckX = truckOffset(trucks, trucks.length - 1);
    const centerX = (firstTruckX + lastTruckX) / 2;
    const { y, z } = sceneBox(trucks.map(truck => truck.type as TruckType));
    return [centerX, y, z];
  }

  const xOffset = truckOffset(trucks, index);
  const { y, z } = sceneBox([type in TRUCK_DIMENSIONS ? type as TruckType : '2.5ton']);
  return [xOffset, y, z];
}

export const pinsFor = (trucks: TruckPlacement[], pins: Map<string, string> | undefined, visible: Set<string>): Pin[] =>
  trucks.flatMap((truck, truckIdx) => truck.placements.flatMap(item => {
    const label = visible.has(item.itemId) && pins?.get(item.itemId);
    if (!label) return [];
    const x = truckOffset(trucks, truckIdx) + item.x / 100;
    return [{ id: item.itemId, label, position: [x, (item.y + item.height) / 100, item.z / 100] }];
  }));
