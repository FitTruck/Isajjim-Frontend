import { TRUCK_PRESETS } from '../binPacking/constants';
import type { TransportChoice } from '../packing/transport';
import type { MultiTruckResult } from '../binPacking/types';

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

export interface SimulationTruckResult {
  type: TruckType;
  quantity: number;
}

export interface Space3DProps {
  furniture?: SimulationFurniture[];
  truckType?: TruckType;
  packing?: MultiTruckResult;
  autoPlay?: boolean;
  instantResult?: boolean;
  highlightedItemIds?: Set<string> | null;
  pins?: Map<string, string>;
  onAnimationComplete?: () => void;
  onTrucksChange?: (trucks: SimulationTruckResult[]) => void;
}

export interface TruckDimensions {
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
