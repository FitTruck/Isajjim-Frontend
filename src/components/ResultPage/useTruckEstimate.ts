import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoxType } from '../../packing/boxSpecs';
import { type Entry, type LoadPlan, truckEstimate } from './inventory';

interface Source {
  enabled: boolean;
  saved?: LoadPlan;
  entries: readonly Entry[];
  boxType?: BoxType;
  modelVersion?: string;
}

/** 짐이 많으면 계산이 몇 초 동안 화면을 멈춘다. 계산 중 안내를 먼저 그리고, 그동안에는 직전 견적을 돌려준다. */
export function useTruckEstimate({ enabled, saved, entries, boxType, modelVersion }: Source) {
  const input = useMemo(() => ({ entries, boxType, modelVersion }), [entries, boxType, modelVersion]);
  const [result, setResult] = useState<{ input: typeof input; plan: LoadPlan } | null>(null);
  const calculating = enabled && !saved && result?.input !== input;

  useEffect(() => {
    if (!calculating) return;
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setResult({
        input, plan: truckEstimate(input.entries, input.boxType, input.modelVersion),
      }));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [calculating, input]);

  const shown = useRef<LoadPlan | null>(null);
  if (!calculating) shown.current = saved ?? result?.plan ?? null;
  return { estimate: enabled ? shown.current : null, calculating };
}
