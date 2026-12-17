/**
 * 서버 상수 정의
 */

import { TRUCK_PRESETS } from '../constants';

export type TruckType = '1ton' | '2.5ton' | '5ton';

function truckSpec(type: TruckType, name: string) {
  const { width, depth, height } = TRUCK_PRESETS[type];
  return { name, width: width / 100, depth: depth / 100, height: height / 100 };
}

/** 트럭 프리셋 (m 단위) - 시뮬레이터용 */
export const TRUCK_SPECS_M = {
  '1ton': truckSpec('1ton', '1톤'),
  '2.5ton': truckSpec('2.5ton', '2.5톤'),
  '5ton': truckSpec('5ton', '5톤'),
};
