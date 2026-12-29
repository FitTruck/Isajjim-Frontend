import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { QuoteRequest } from '../../types/quote';
import { loadMove, type MoveTarget } from './moveApi';
import type { Move } from './moves';

export function useMove(target: MoveTarget) {
  const [move, setMove] = useState<Move>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const estimateId = 'estimateId' in target ? target.estimateId : undefined;
  const quoteRequestId = 'quoteRequestId' in target ? target.quoteRequestId : undefined;

  const reload = useCallback(async () => {
    const id = ++turn.current;
    setLoading(true);
    setFailed(false);
    try {
      const next = await loadMove(quoteRequestId != null ? { quoteRequestId } : { estimateId: estimateId! });
      if (id === turn.current) setMove(next);
    } catch {
      if (id === turn.current) setFailed(true);
    } finally {
      if (id === turn.current) setLoading(false);
    }
  }, [estimateId, quoteRequestId]);

  useFocusEffect(useCallback(() => {
    reload();
    return () => { turn.current++; };
  }, [reload]));

  const update = (request: QuoteRequest) => {
    turn.current++;
    setLoading(false);
    setMove(prev => prev && { ...prev, request });
  };

  return { move, loading, failed, reload, update, dismissFailure: () => setFailed(false) };
}
