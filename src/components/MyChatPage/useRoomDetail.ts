import { useEffect, useState } from 'react';
import { getRoom } from '../../api/chatApi';
import type { EstimateData } from '../../api/estimateApi';
import { getQuoteRequest } from '../../api/quoteApi';
import type { ChatRoom } from '../../types/chat';
import type { QuoteRequest } from '../../types/quote';
import { findEstimate } from '../PaymentPage/useQuoteRequest';
import { roomRequestId } from './chatPayment';

interface MoveDetail {
  request: QuoteRequest;
  estimate: EstimateData | null;
}

/** 채팅방의 역할·차단·견적. 결제 화면에서 돌아오면 enabled가 다시 켜져 새로 읽는다. */
export function useRoomDetail(roomId: number | undefined, enabled: boolean, selectedId?: number) {
  const [room, setRoom] = useState<ChatRoom>();
  const [move, setMove] = useState<MoveDetail>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!roomId || !enabled) return;
    let active = true;
    const load = async () => {
      const latest = await getRoom(roomId);
      if (!active) return;
      setRoom(latest);
      const requestId = roomRequestId(latest, selectedId);
      if (!requestId) return;
      const request = await getQuoteRequest(requestId);
      if (!active) return;
      setMove({ request, estimate: null });
      const estimate = await findEstimate(request.estimateId);
      if (active) setMove({ request, estimate });
    };
    setMove(undefined);
    setFailed(false);
    load().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [roomId, enabled, selectedId, revision]);

  const quote = room?.quote;
  return {
    room, move, failed,
    summary: move?.request ?? (room && quote && quote.quoteRequestId === roomRequestId(room, selectedId) ? quote : null),
    retry: () => setRevision(n => n + 1),
    updateBlocked: (blockedByMe: boolean) => setRoom(current => current && { ...current, blockedByMe }),
  };
}
