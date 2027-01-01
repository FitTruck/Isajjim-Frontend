import type { ChatRoom } from '../../types/chat';
import type { QuoteRequest } from '../../types/quote';
import { paymentPlan } from '../PaymentPage/paymentPlan';

export function partnerIdOf(room: ChatRoom, myUserId: number | null) {
  if (room.creatorId === myUserId) return room.targetId;
  if (room.targetId === myUserId) return room.creatorId;
}

/** 같은 업체와 여러 번 이사해도 견적에서 연 채팅은 그 요청을 유지한다. */
export function roomRequestId(room: ChatRoom, selectedId?: number) {
  if (room.myRole === 'CUSTOMER') return selectedId ?? room.quote?.quoteRequestId;
}

export type ChatPayment =
  | { kind: 'request'; quoteId: number; amount: number }
  | { kind: 'confirming' | 'dayBooked'; amount: number }
  | { kind: 'paid'; amount: number };

/** 대화 끝에 보여 줄 결제 카드. 결제할 수도, 결제한 적도 없으면 null */
export function chatPayment(request: QuoteRequest, partnerId: number, today: string): ChatPayment | null {
  const quote = request.quotes.find(item => item.partnerId === partnerId);
  if (!quote) return null;
  const plan = paymentPlan(request, quote.quoteId, today);
  switch (plan.kind) {
    case 'payable': return { kind: 'request', quoteId: quote.quoteId, amount: plan.amount };
    case 'confirming': return { kind: 'confirming', amount: request.payment?.unpaidAmount || quote.price };
    case 'dayBooked': return { kind: 'dayBooked', amount: quote.price };
    case 'paid': return { kind: 'paid', amount: plan.amount };
    default: return null;
  }
}
