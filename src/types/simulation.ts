import { TRUCK_PRESETS } from '../binPacking/constants';
import type { MultiTruckResult } from '../binPacking/types';

/**
 * 시뮬레이션 관련 타입 정의
 */

export interface SimulationFurniture {
  furnitureId: string | number;
  label: string;
  type?: string | null;
  quantity: number;
  width: number;      // mm
  depth: number;      // mm
  height: number;     // mm
  volume?: number;    // m³ (optional)
  transportChoice?: string; // 접거나 분해해 싣는 방법
}

export type TruckType = '1ton' | '2.5ton' | '5ton';

// 시뮬레이션 트럭 결과 (타입별 수량)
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
  highlightedItemIds?: Set<string> | null; // 배치 결과의 itemId
  pins?: Map<string, string>; // itemId → 이름표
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

// 트럭 치수 (m 단위). 적재 계산에 쓰는 cm 규격에서 변환한다.
export const TRUCK_DIMENSIONS: Record<TruckType, TruckDimensions> = {
  '1ton': inMeters(TRUCK_PRESETS['1ton']),
  '2.5ton': inMeters(TRUCK_PRESETS['2.5ton']),
  '5ton': inMeters(TRUCK_PRESETS['5ton']),
};
