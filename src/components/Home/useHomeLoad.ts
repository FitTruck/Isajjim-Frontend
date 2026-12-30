import { useEffect, useMemo } from 'react';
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

// 홈은 열 때마다 견적을 새로 받는다. 짐이 그대로면 몇 초 걸릴 수 있는 계산을 되풀이하지 않는다.
let last: { key: string; plan: LoadPlan } | undefined;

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

  const found = (images ?? []).flatMap(image => image.furnitureList ?? []);
  const key = JSON.stringify([found, boxType, modelVersion]);
  // 사진 주소만 바뀌면 같은 짐으로 본다.
  const entries = useMemo(() => found, [key]);
  const saved = source?.loadPlan ?? (last?.key === key ? last.plan : undefined);
  const { estimate, calculating } = useTruckEstimate({
    enabled: entries.some(entry => entry.quantity > 0), saved, entries, boxType, modelVersion,
  });

  useEffect(() => {
    if (estimate && !calculating) last = { key, plan: estimate };
  }, [estimate, calculating, key]);

  const usable = !!estimate && (!!source || !move?.request || matchesRequest(estimate, move));
  return { plan: usable ? estimate : null, calculating };
}
