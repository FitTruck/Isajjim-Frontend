import type { TruckPlacement } from '../../domain/bin-packing/types';
import { TruckType, TRUCK_DIMENSIONS } from '../../domain/truck/simulation';
import type { Pin } from './BoxPins';
import { truckShape } from './truckShape';

type Point = [x: number, y: number, z: number];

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

/** 모든 트럭을 한 화면에 담는 상자의 가운데와 크기 */
export function sceneBounds(trucks: TruckPlacement[]) {
  const types = trucks.map(truck => truck.type as TruckType);
  const left = -TRUCK_DIMENSIONS[types[0]].width / 2;
  const right = truckOffset(trucks, trucks.length - 1) + TRUCK_DIMENSIONS[types[types.length - 1]].width / 2;
  const { height, depth, y, z } = sceneBox(types);
  const center: Point = [(left + right) / 2, y, z];
  const size: Point = [right - left, height, depth];
  return { center, size };
}

/** 싣는 동안에는 지금 트럭을, 다 실은 뒤에는 모든 트럭의 가운데를 바라본다. */
export function viewCenter(trucks: TruckPlacement[], index: number, completed: boolean): Point {
  const all = completed && trucks.length > 1;
  const x = all ? truckOffset(trucks, trucks.length - 1) / 2 : truckOffset(trucks, index);
  const { y, z } = sceneBox((all ? trucks : [trucks[index]]).map(truck => truck.type as TruckType));
  return [x, y, z];
}

export const pinsFor = (trucks: TruckPlacement[], pins: Map<string, string> | undefined, visible: Set<string>): Pin[] =>
  trucks.flatMap((truck, truckIdx) => truck.placements.flatMap(item => {
    const label = visible.has(item.itemId) && pins?.get(item.itemId);
    if (!label) return [];
    const x = truckOffset(trucks, truckIdx) + item.x / 100;
    return [{ id: item.itemId, label, position: [x, (item.y + item.height) / 100, item.z / 100] }];
  }));
