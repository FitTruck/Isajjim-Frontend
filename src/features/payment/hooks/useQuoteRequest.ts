import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../../shared/api/axiosInstance';
import type { EstimateData } from '../../../domain/estimate/estimate';
import { getQuoteRequest } from '../../estimate/api/quoteApi';
import { useLoad } from '../../../shared/hooks/useLoad';
import type { QuoteRequest } from '../../../domain/quote/quote';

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
  const { data, loading, failed, reload: load, start, update } = useLoad(useCallback(async () => {
    const request = await getQuoteRequest(quoteRequestId);
    return { request, estimate: withEstimate ? await findEstimate(request.estimateId) : null };
  }, [quoteRequestId, withEstimate]));
  useFocusEffect(start);

  const reload = useCallback(async () => (await load())?.request ?? null, [load]);
  const setRequest = useCallback((request: QuoteRequest) => {
    update(prev => ({ estimate: prev?.estimate ?? null, request }));
  }, [update]);

  const missing = !data || (withEstimate && !data.estimate);
  const status = failed ? 'error' : loading && missing ? 'loading' : 'loaded';
  return { request: data?.request, estimate: data?.estimate ?? null, status, reload, setRequest };
}
