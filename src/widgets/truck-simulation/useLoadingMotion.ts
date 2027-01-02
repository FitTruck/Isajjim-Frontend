import { useEffect, useMemo, useState } from 'react';
import type { TruckPlacement } from '../../domain/bin-packing/types';
import { loadingFrames, loadingSequence } from './loadingMotion';

/** 짐을 싣는 장면을 차례로 넘긴다. instant면 다 실은 모습부터 보여 주고, 적재 계획이 바뀌면 처음부터 다시 싣는다. */
export function useLoadingMotion(trucks: readonly TruckPlacement[], instant: boolean) {
  const steps = useMemo(() => loadingSequence(trucks), [trucks]);
  const frames = useMemo(() => loadingFrames(steps), [steps]);
  const [shown, setShown] = useState({ frames, index: 0 });

  useEffect(() => {
    if (instant) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = (index: number) => {
      if (index === frames.length) return;
      timer = setTimeout(() => {
        setShown({ frames, index });
        next(index + 1);
      }, frames[index].wait);
    };
    next(1);
    return () => clearTimeout(timer);
  }, [frames, instant]);

  const { truckIdx, loaded, completed } = instant
    ? { truckIdx: 0, loaded: steps.length, completed: true }
    : frames[shown.frames === frames ? shown.index : 0];
  const visibleItemIds = useMemo(() => new Set(steps.slice(0, loaded).map(step => step.itemId)), [steps, loaded]);
  return { truckIdx, visibleItemIds, completed };
}
