import type { InventoryImage, LoadPlan, PhotoSource } from '../inventory/inventory';
import type { BoxType } from '../packing/boxSpecs';

/** 평수·엘리베이터·주차의 null은 '잘 모르겠어요', undefined는 아직 답하지 않음. */
export interface LocationInfo {
  address: string | null;
  detailAddress: string | null;
  buildingType: string | null;
  roomSize?: string | null;
  floor: string | null;
  elevator?: boolean | null;
  ladderTruck: string | null;
  roomType: string | null;
  duplex: boolean | null;
  groundStair: boolean | null;
  parking?: boolean | null;
}

export interface TruckInfo {
  type: string;
  quantity: number;
}

export interface RequestData {
  estimateId?: number | null;
  images?: PhotoSource[];

  movingDate?: string | null;
  movingTimes?: string[];
  startLocation?: LocationInfo;
  endLocation?: LocationInfo;
  boxType?: BoxType;
  loadPlan?: LoadPlan;
  truckInfo?: TruckInfo | null;
  analysisResult?: { data: { images: InventoryImage[]; modelVersion?: string } };
  /** 주소를 입력하다 분석 실패를 알고 사진으로 돌아가는 중. 사진 화면이 확인하고 지운다. */
  analysisFailed?: boolean;
}
