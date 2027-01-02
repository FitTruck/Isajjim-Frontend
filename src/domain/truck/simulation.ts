import { TRUCK_PRESETS } from '../bin-packing/constants';
import type { TransportChoice } from '../packing/transport';

/** 박스 안에서 화분이 놓인 자리와 크기(mm) */
export interface PlantSpot {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface SimulationFurniture {
  furnitureId: string | number;
  label: string;
  type?: string | null;
  quantity: number;
  width: number;
  depth: number;
  height: number;
  transportChoice?: TransportChoice;
  /** 화분을 담은 박스의 순번과 담은 화분. 그림에서는 박스 대신 화분을 그린다. */
  plants?: Record<number, PlantSpot[]>;
}

export type TruckType = '1ton' | '2.5ton' | '5ton';

interface TruckDimensions {
  width: number;
  depth: number;
  height: number;
}

const inMeters = ({ width, depth, height }: TruckDimensions): TruckDimensions => ({
  width: width / 100, depth: depth / 100, height: height / 100,
});

export const TRUCK_DIMENSIONS: Record<TruckType, TruckDimensions> = {
  '1ton': inMeters(TRUCK_PRESETS['1ton']),
  '2.5ton': inMeters(TRUCK_PRESETS['2.5ton']),
  '5ton': inMeters(TRUCK_PRESETS['5ton']),
};
