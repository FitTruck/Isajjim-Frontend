import type { EstimateData } from '../../../domain/estimate/estimate';
import type { RequestData } from '../../../domain/estimate/request';
import { watchAnalysis } from './estimatePhotos';

export function analysisUpdate(analysisResult: { data: EstimateData }): Pick<RequestData, 'analysisResult'> {
  return { analysisResult };
}

/** 주소를 입력하는 동안의 감시. 연결 문제는 알리지 않는다. 분석 화면으로 돌아가면 다시 확인한다. */
export function watchWhileTyping(
  estimateId: number,
  expectedPhotos: number,
  onComplete: (update: ReturnType<typeof analysisUpdate>) => void,
  onFailed: () => void,
) {
  return watchAnalysis(
    estimateId,
    analysis => onComplete(analysisUpdate(analysis)),
    reason => { if (reason === 'failed') onFailed(); },
    expectedPhotos,
  );
}
