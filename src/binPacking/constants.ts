import { TruckPreset } from './types';

export const TRUCK_PRESETS: Record<string, TruckPreset> = {
  '1ton': { width: 170, depth: 280, height: 170, payloadG: 1_000_000 },
  '2.5ton': { width: 200, depth: 430, height: 190, payloadG: 2_500_000 },
  '5ton': { width: 230, depth: 620, height: 240, payloadG: 5_000_000 },
};

export const TRUCK_ORDER: string[] = ['1ton', '2.5ton', '5ton'];

export const DEFAULT_TRUCK_COSTS: Readonly<Record<string, number>> = {
  '1ton': 100, '2.5ton': 160, '5ton': 250,
};

export const WORK_CLEARANCE_CM = 2;
export const WORK_VOLUME_RATIO = 0.8;
export const WORK_SUPPORT_RATIO = 0.9;

export const DOOR_GAP_CM = 2;
export const CARGO_GAP_CM = 5;
export const AISLE_CM = 40;
export const REAR_REACH_CM = 50;
export const EXTRA_ROOM_CM = 3;

export const DEFAULT_SUPPORT_RATIO = 0.7;

// cm 단위 좌표의 부동소수점 연산 오차만 허용한다.
export const TOLERANCE = 1e-8;

export const FLOOR_THRESHOLD = 0.001;
