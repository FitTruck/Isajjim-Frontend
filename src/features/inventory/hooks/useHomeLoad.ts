import { useMemo } from 'react';
import { useIsFocused } from '@react-navigation/native';
import type { RequestData } from '../../../domain/estimate/request';
import type { Move } from '../../estimate/lib/moves';
import type { InventoryImage, LoadPlan } from '../../../domain/inventory/inventory';
import { carriedBy } from '../model/planStore';
import { useTruckEstimate } from './useTruckEstimate';
import { sentTrucks } from '../../../domain/moving/moveDetails';

export interface HomeLoad {
  plan: LoadPlan | null;
  calculating: boolean;
}

/** 홈 카드에 그릴 적재 모습. 작성 중인 견적, 방금 요청한 견적, 서버에 저장된 짐 순으로 쓴다. */
export function useHomeLoad(draft: RequestData | null, submitted: RequestData | null, move?: Move): HomeLoad {
  const justSent = !draft && submitted?.estimateId === move?.estimate.estimateId ? submitted : null;
  const source = draft ?? justSent;
  const images: InventoryImage[] | undefined = source?.analysisResult?.data.images ?? move?.estimate.images;
  const modelVersion = source?.analysisResult?.data.modelVersion;
  const boxType = source?.boxType;

  const entries = useMemo(() => (images ?? []).flatMap(image => image.furnitureList ?? []), [images]);
  // 적재 규칙이 바뀌면 추천 차량도 달라진다. 이미 보낸 견적은 보낸 차량에 싣는다.
  const requested = !source && move?.request ? move.estimate.items : undefined;
  const sent = useMemo(() => requested && sentTrucks(requested), [requested]);
  // 홈은 이삿짐을 고치는 화면 뒤에도 떠 있다. 고칠 때마다 뒤에서 계산하지 않게 한다.
  const focused = useIsFocused();
  const { estimate, calculating } = useTruckEstimate({
    enabled: entries.some(entry => entry.quantity > 0), saved: source?.loadPlan, paused: !focused, entries, boxType, modelVersion, sentTrucks: sent?.length ? sent : undefined,
  });

  // 업체에 보낸 차량과 다르게 그려지면 잘못된 정보이므로 쓰지 않는다. 직접 추가한 박스는 서버에 없어 대수가 달라질 수 있다.
  const usable = !!estimate && (!sent || carriedBy(estimate, sent));
  return { plan: usable ? estimate : null, calculating };
}
