import { subscribeUserChange } from '../../../shared/session/tokenStorage';
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { RequestData } from '../../../domain/estimate/request';
export type { LocationInfo, TruckInfo, RequestData } from '../../../domain/estimate/request';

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

  useEffect(
    () =>
      subscribeUserChange(() => {
        setRequestData(null);
        setSubmitted(null);
      }),
    [],
  );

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
