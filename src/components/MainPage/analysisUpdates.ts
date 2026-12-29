import type { EstimateData } from '../../api/estimateApi';
import type { RequestData } from '../../context/EstimateContext';
import { translateLabel } from '../../utils/Translator';
import { watchAnalysis } from './estimatePhotos';

export function analysisUpdate(analysisResult: { data: EstimateData }): Pick<RequestData, 'items' | 'analysisResult'> {
  const items = analysisResult.data.images.flatMap(image => (image.furnitureList ?? [])
    .filter(item => item.quantity > 0)
    .map(item => ({ name: translateLabel(item.label), quantity: item.quantity })));
  return { items, analysisResult };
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
