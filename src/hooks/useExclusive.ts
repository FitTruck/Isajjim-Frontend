import { useRef } from 'react';

/** 앞선 작업이 끝나기 전에 다시 부르면 무시한다. 상태와 달리 다시 그리기 전에 연달아 눌러도 막는다. */
export function useExclusive() {
  const busy = useRef(false);
  return async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  };
}
