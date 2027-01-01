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

// 배치 계산이나 저장하는 결과의 모양을 바꾸면 올린다. 기기에 저장된 이전 결과를 쓰지 않게 된다.
export const LOADING_RULE_VERSION = 3;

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

// 더 싼 차를 찾으려고 싣는 순서를 바꿔 보는 최대 횟수. 늘리면 정확해지지만 느려진다.
export const REORDER_TRIES = 600;
// 여러 대로 나뉜 짐을 큰 차 한 대에 모두 싣는 순서를 차종마다 찾는 최대 횟수.
export const MERGE_TRIES = 1200;
// 짐이 많으면 한 번 싣는 데 오래 걸리므로, 시도 횟수와 짐 개수의 곱도 제한한다.
export const MERGE_ITEMS = 48_000;
// 바닥을 이보다 더 채워야 하는 조합은 성공할 가능성이 낮아 시도하지 않는다.
export const REORDER_FLOOR_RATIO = 0.95;
// 바닥에 놓을 짐이 이 수 이하면 한 대로 합칠 때 바닥을 100%까지 채워 본다. 더 많으면 거의 성공하지 못하고 시간만 든다.
export const TIGHT_FLOOR_ITEMS = 12;
