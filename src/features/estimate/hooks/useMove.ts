import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useLoad } from '../../../shared/hooks/useLoad';
import type { QuoteRequest } from '../../../domain/quote/quote';
import { loadMove, type MoveTarget } from '../api/moveApi';

export function useMove(target: MoveTarget) {
  const estimateId = 'estimateId' in target ? target.estimateId : undefined;
  const quoteRequestId = 'quoteRequestId' in target ? target.quoteRequestId : undefined;
  const { data: move, start, update, ...rest } = useLoad(useCallback(
    () => loadMove(quoteRequestId != null ? { quoteRequestId } : { estimateId: estimateId! }),
    [estimateId, quoteRequestId],
  ));
  useFocusEffect(start);

  return { ...rest, move, update: (request: QuoteRequest) => update(prev => prev && { ...prev, request }) };
}
