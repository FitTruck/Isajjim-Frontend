import { useCallback, useEffect, useRef, useState } from 'react';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { useEstimate } from '../../estimate/model/EstimateContext';
import { type MoveDraft, saveMoveDraft } from '../model/moveDraft';

/** 입력값을 견적과 이 기기에 저장하는 함수를 돌려준다. 단계를 옮기거나 화면을 떠날 때(밀어서 뒤로 가기 포함)도 저장한다. */
export function useRememberMove(estimateId: number, linked: boolean, step: string, values: MoveDraft) {
  const { setRequestData } = useEstimate();
  // 작성 중에 로그인이 풀려도 원래 계정의 입력값으로 남긴다.
  const [owner] = useState(() => getMyUserId());
  const latest = useRef(values);
  latest.current = values;

  const remember = useCallback(async () => {
    if (!linked) return;
    const draft = latest.current;
    setRequestData(prev => prev?.estimateId === estimateId ? { ...prev, ...draft } : prev);
    await saveMoveDraft(owner, estimateId, draft);
  }, [linked, owner, estimateId, setRequestData]);

  // 실패해도 메모리에는 남고, 작성을 종료할 때 다시 저장하며 알린다.
  useEffect(() => () => { remember().catch(() => {}); }, [step, remember]);
  return remember;
}
