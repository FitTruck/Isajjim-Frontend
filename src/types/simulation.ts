import { TRUCK_PRESETS } from '../binPacking/constants';
import type { TransportChoice } from '../packing/transport';

export interface SimulationFurniture {
  furnitureId: string | number;
  label: string;
  type?: string | null;
  quantity: number;
  width: number;
  depth: number;
  height: number;
  transportChoice?: TransportChoice;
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
