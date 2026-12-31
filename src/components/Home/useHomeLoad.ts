import { useMemo } from 'react';
import { useIsFocused } from '@react-navigation/native';
import type { RequestData } from '../../context/EstimateContext';
import { vehicleText } from '../../utils/moveText';
import type { Move } from '../EstimatePage/moves';
import type { InventoryImage, LoadPlan } from '../ResultPage/inventory';
import { useTruckEstimate } from '../ResultPage/useTruckEstimate';
import { estimateItems } from '../UserSelectPage/moveDetails';

export interface HomeLoad {
  plan: LoadPlan | null;
  calculating: boolean;
}

const trucksOf = (items: Parameters<typeof vehicleText>[0]) => vehicleText(items).split(' · ').sort().join();

/** 업체에 보낸 차량과 다르게 그려지면 잘못된 정보이므로 쓰지 않는다. 직접 추가한 박스는 서버에 없어 달라질 수 있다. */
export function matchesRequest(plan: LoadPlan, move: Move) {
  const planned = estimateItems(plan).map(({ category, type, quantity }) => ({ category, itemType: type, quantity }));
  return trucksOf(planned as Move['estimate']['items']) === trucksOf(move.estimate.items ?? []);
}

/** 홈 카드에 그릴 적재 모습. 작성 중인 견적, 방금 요청한 견적, 서버에 저장된 짐 순으로 쓴다. */
export function useHomeLoad(draft: RequestData | null, submitted: RequestData | null, move?: Move): HomeLoad {
  const sent = !draft && submitted?.estimateId === move?.estimate.estimateId ? submitted : null;
  const source = draft ?? sent;
  const images: InventoryImage[] | undefined = source?.analysisResult?.data.images ?? move?.estimate.images;
  const modelVersion = source?.analysisResult?.data.modelVersion;
  const boxType = source?.boxType;

  const entries = useMemo(() => (images ?? []).flatMap(image => image.furnitureList ?? []), [images]);
  // 홈은 이삿짐을 고치는 화면 뒤에도 떠 있다. 고칠 때마다 뒤에서 계산하지 않게 한다.
  const focused = useIsFocused();
  const { estimate, calculating } = useTruckEstimate({
    enabled: entries.some(entry => entry.quantity > 0), saved: source?.loadPlan, paused: !focused, entries, boxType, modelVersion,
  });

  const usable = !!estimate && (!!source || !move?.request || matchesRequest(estimate, move));
  return { plan: usable ? estimate : null, calculating };
}
