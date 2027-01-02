import { useEffect, useState } from 'react';
import { type RequestData, useEstimate } from '../../estimate/model/EstimateContext';
import { watchWhileTyping } from '../../estimate/lib/analysisUpdates';

// iOS는 다른 모달이 닫히는 동안 새 모달을 띄우지 못한다.
const MODAL_CLOSE_MS = 500;

/** 분석이 끝나기 전에 주소를 입력하는 동안 분석을 지켜본다. blocked이면 실패 안내를 미룬다. */
export function useAnalysisFailure(saved: RequestData | null, blocked: boolean) {
  const { setRequestData } = useEstimate();
  const [failure, setFailure] = useState<'none' | 'waiting' | 'shown' | 'dismissed'>('none');
  const estimateId = saved?.estimateId;
  const photoCount = saved?.images?.length ?? 0;
  const analyzing = !!saved && !saved.analysisResult && !saved.analysisFailed;

  useEffect(() => {
    if (!analyzing || !estimateId) return;
    return watchWhileTyping(estimateId, photoCount, update => {
      setRequestData(prev => prev?.estimateId === estimateId ? { ...prev, ...update } : prev);
    }, () => setFailure('waiting'));
  }, [analyzing, estimateId, photoCount, setRequestData]);

  useEffect(() => {
    if (failure !== 'waiting' || blocked) return;
    const timer = setTimeout(() => setFailure('shown'), MODAL_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [failure, blocked]);

  return { failed: failure === 'shown' && !blocked, dismissFailure: () => setFailure('dismissed') };
}
