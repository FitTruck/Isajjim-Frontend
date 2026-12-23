export interface TruckPreset {
  width: number;
  depth: number;
  height: number;
}

export interface OBBItem {
  id: string;
  stackable?: boolean;
  floorOnly?: boolean;
  width: number;
  depth: number;
  height: number;
}

export enum Orientation {
  LWH = 0,
  WLH = 2,
}

export interface PlacedBox {
  itemId: string;
  stackable?: boolean;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  orientation: Orientation;
}

export interface ExtremePoint {
  x: number;
  y: number;
  z: number;
}

export interface PackingResult {
  success: boolean;
  truckType: string;
  placedItems: PlacedBox[];
  unplacedItems: string[];
  volumeUtilization: number;
  message: string;
}

export interface TruckPlacement {
  type: string;
  placements: PlacedBox[];
  utilization: number;
}

export interface MultiTruckResult {
  success: boolean;
  trucks: TruckPlacement[];
  totalTrucks: number;
  unplacedItems: string[];
  message: string;
}

export interface PackingOptions {
  supportRatio?: number;
  cornerFirst?: boolean;
}
