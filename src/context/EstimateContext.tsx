import { subscribeUserChange } from '../auth/tokenStorage';
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { InventoryImage, LoadPlan, PhotoSource } from '../components/ResultPage/inventory';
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

export interface Item {
  name: string;
  quantity: number;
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
  items?: Item[];
  boxType?: BoxType;
  loadPlan?: LoadPlan;
  truckInfo?: TruckInfo | null;
  analysisResult?: { data: { images: InventoryImage[]; modelVersion?: string } };
  /** 주소를 입력하다 분석 실패를 알고 사진으로 돌아가는 중. 사진 화면이 확인하고 지운다. */
  analysisFailed?: boolean;
}

interface EstimateContextType {
  requestData: RequestData | null;
  setRequestData: React.Dispatch<React.SetStateAction<RequestData | null>>;
  /** 방금 견적을 요청한 이사. 서버에 없는 적재 모습과 희망 시간을 결과 화면에서 보여 준다. */
  submitted: RequestData | null;
  setSubmitted: (data: RequestData | null) => void;
}

const EstimateContext = createContext<EstimateContextType | undefined>(undefined);

export const EstimateProvider = ({ children }: { children: ReactNode }) => {
  const [requestData, setRequestData] = useState<RequestData | null>(null);
  const [submitted, setSubmitted] = useState<RequestData | null>(null);

  useEffect(() => subscribeUserChange(() => {
    setRequestData(null);
    setSubmitted(null);
  }), []);

  return (
    <EstimateContext.Provider value={{ requestData, setRequestData, submitted, setSubmitted }}>
      {children}
    </EstimateContext.Provider>
  );
};

export const useEstimate = () => {
  const context = useContext(EstimateContext);
  if (!context) {
    throw new Error('useEstimate must be used within an EstimateProvider');
  }
  return context;
};
