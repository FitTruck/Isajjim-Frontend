export interface TruckPreset {
  payloadG?: number;
  width: number;
  depth: number;
  height: number;
}

export type CarryMode = 'panel' | 'fragile';

export interface OBBItem {
  id: string;
  stackable?: boolean;
  floorOnly?: boolean;
  orientations?: readonly Orientation[];
  weightG?: number;
  maxTopLoadG?: number;
  loadLast?: boolean;
  carry?: CarryMode;
  width: number;
  depth: number;
  height: number;
}

export enum Orientation {
  LWH = 0,
  LHW = 1,
  WLH = 2,
  WHL = 3,
  HLW = 4,
  HWL = 5,
}

export interface PlacedBox {
  itemId: string;
  stackable?: boolean;
  loadLast?: boolean;
  carry?: CarryMode;
  weightG?: number;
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
  tightFit?: string;
  cost: number;
  trucks: TruckPlacement[];
  totalTrucks: number;
  unplacedItems: string[];
  message: string;
}

export interface PackingOptions {
  supportRatio?: number;
  cornerFirst?: boolean;
  practical?: boolean;
  maxUtilization?: number;
  order?: 'volume' | 'footprint' | 'longest';
  truckCosts?: Readonly<Record<string, number>>;
  rearDoors?: Readonly<Record<string, Pick<TruckPreset, 'width' | 'height'>>>;
}
