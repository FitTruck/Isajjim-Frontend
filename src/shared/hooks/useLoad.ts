import { useCallback, useRef, useState } from 'react';

/**
 * 데이터를 불러온다. 다시 불러오는 동안과 실패했을 때도 앞서 받은 데이터를 유지한다.
 * 언제 불러올지는 화면이 정한다. 화면이 보일 때마다 불러오려면 useFocusEffect(start)를 쓴다.
 * load는 useCallback으로 감싼다.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // 화면을 떠났거나 더 새로운 요청이 있으면 이전 응답은 버린다.
  const turn = useRef(0);

  /** 받은 데이터를 돌려준다. 실패하면 null이다. */
  const reload = useCallback(async (): Promise<T | null> => {
    const mine = ++turn.current;
    setLoading(true);
    setFailed(false);
    try {
      const next = await load();
      if (mine === turn.current) setData(next);
      return next;
    } catch {
      if (mine === turn.current) setFailed(true);
      return null;
    } finally {
      if (mine === turn.current) setLoading(false);
    }
  }, [load]);

  const start = useCallback(() => {
    void reload();
    return () => {
      turn.current++;
    };
  }, [reload]);

  /** 서버가 알려 준 최신 값으로 바꾸고, 아직 오지 않은 응답은 버린다. */
  const update = useCallback((change: (current: T | undefined) => T | undefined) => {
    turn.current++;
    setLoading(false);
    setData(change);
  }, []);

  const dismissFailure = useCallback(() => setFailed(false), []);

  return { data, loading, failed, reload, start, update, dismissFailure };
}
