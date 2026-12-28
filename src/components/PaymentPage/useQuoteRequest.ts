import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../api/axiosInstance';
import type { EstimateData } from '../../api/estimateApi';
import { getQuoteRequest } from '../../api/quoteApi';
import type { QuoteRequest } from '../../types/quote';

/** 견적서. 이삿짐과 차량을 보여 줄 때만 쓰므로 불러오지 못하면 null을 돌려준다. */
export async function findEstimate(estimateId: number): Promise<EstimateData | null> {
  try {
    return (await api.get(`/api/v1/estimates/${estimateId}`)).data.data;
  } catch {
    return null;
  }
}

/** 화면에 들어올 때마다 견적 요청을 다시 읽는다. 다시 읽는 동안에는 앞서 읽은 내용을 유지한다. */
export function useQuoteRequest(quoteRequestId: number, withEstimate = false) {
  const [request, setRequest] = useState<QuoteRequest>();
  const [estimate, setEstimate] = useState<EstimateData | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const latest = await getQuoteRequest(quoteRequestId);
      const detail = withEstimate ? await findEstimate(latest.estimateId) : null;
      if (mine === turn.current) {
        setRequest(latest);
        setEstimate(detail);
        setStatus('loaded');
      }
      return latest;
    } catch {
      if (mine === turn.current) setStatus('error');
      return null;
    }
  }, [quoteRequestId, withEstimate]);

  useFocusEffect(useCallback(() => {
    reload();
    return () => { turn.current++; };
  }, [reload]));

  const retry = () => {
    setStatus('loading');
    reload();
  };

  return { request, estimate, status, reload, retry, setRequest };
}
