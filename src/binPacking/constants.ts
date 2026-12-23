import { TruckPreset } from './types';

export const TRUCK_PRESETS: Record<string, TruckPreset> = {
  '1ton': { width: 170, depth: 280, height: 170 },
  '2.5ton': { width: 200, depth: 430, height: 190 },
  '5ton': { width: 230, depth: 620, height: 240 },
};

export const TRUCK_ORDER: string[] = ['1ton', '2.5ton', '5ton'];

export const DEFAULT_SUPPORT_RATIO = 0.7;

export const TOLERANCE = 0.01;

export const FLOOR_THRESHOLD = 0.001;
