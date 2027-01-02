import { useEffect, useMemo, useRef, useState } from 'react';
import type { LoadPlan } from '../../../domain/inventory/inventory';
import { planKey, requestPlan, storedPlan, type PlanInput } from '../model/planStore';

interface Source extends PlanInput {
  enabled: boolean;
  saved?: LoadPlan;
  /** 다른 화면에 가려진 동안에는 계산을 시작하지 않는다. */
  paused?: boolean;
}

/** 짐이 그대로면 저장된 견적을 쓰고, 바뀌었으면 나눠서 계산한다. 계산하는 동안에는 직전 견적을 돌려준다. */
export function useTruckEstimate({ enabled, saved, paused = false, entries, boxType, modelVersion, sentTrucks }: Source) {
  const input = useMemo(() => ({ entries, boxType, modelVersion, sentTrucks }), [entries, boxType, modelVersion, sentTrucks]);
  const key = useMemo(() => planKey(input), [input]);
  const [result, setResult] = useState<{ key: string; plan: LoadPlan | null } | null>(null);
  const finished = result?.key === key;
  const plan = saved ?? (finished ? result.plan : storedPlan(key)) ?? null;
  const failed = enabled && !plan && finished;
  const calculating = enabled && !plan && !finished;

  useEffect(() => {
    if (!calculating || paused) return;
    let left = false;
    const request = requestPlan(key, input);
    request.plan.then(done => {
      if (!left && done) setResult({ key, plan: done });
    }, error => {
      console.error('[LoadPlan] 적재 계산 실패', error);
      if (!left) setResult({ key, plan: null });
    });
    return () => {
      left = true;
      request.release();
    };
  }, [calculating, paused, key, input]);

  const shown = useRef<LoadPlan | null>(null);
  if (!calculating) shown.current = plan;
  return { estimate: enabled ? shown.current : null, calculating, failed };
}
