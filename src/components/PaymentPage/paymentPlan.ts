import type { QuoteRequest } from '../../types/quote';

export type PaymentPlan =
  | { kind: 'payable'; amount: number; needsBooking: boolean }
  | { kind: 'paid'; amount: number }
  | { kind: 'confirming' | 'otherCompany' | 'dayBooked' | 'closed' };

/** 이 견적을 지금 결제할 수 있는지. today는 "2026-11-24" 형식이다. */
export function paymentPlan(request: QuoteRequest, quoteId: number | undefined, today: string): PaymentPlan {
  const quote = request.quotes.find(item => item.quoteId === quoteId);
  if (request.status === 'OPEN') {
    // 서버는 이사 날짜가 지난 요청의 예약을 받지 않는다.
    if (quote?.status !== 'SENT' || request.movingDate < today) return { kind: 'closed' };
    return quote.dayBooked ? { kind: 'dayBooked' } : { kind: 'payable', amount: quote.price, needsBooking: true };
  }
  const paidAmount = request.payment?.paidAmount ?? 0;
  if (request.status === 'RESERVED') {
    if (quote?.status !== 'SELECTED') return { kind: 'otherCompany' };
    if (request.payment?.confirming) return { kind: 'confirming' };
    const unpaid = request.payment?.unpaidAmount ?? quote.price;
    return unpaid > 0 ? { kind: 'payable', amount: unpaid, needsBooking: false } : { kind: 'paid', amount: paidAmount };
  }
  return request.status === 'COMPLETED' && quote?.status === 'COMPLETED' && paidAmount > 0
    ? { kind: 'paid', amount: paidAmount } : { kind: 'closed' };
}

/** 고객은 이사 전날까지만 예약을 취소할 수 있다. */
export function cancelPlan(request: QuoteRequest, today: string) {
  const quote = request.quotes.find(item => item.status === 'SELECTED');
  if (request.status !== 'RESERVED' || request.movingDate <= today || !quote) return null;
  return { quote, refundAmount: request.payment?.paidAmount ?? 0, confirming: !!request.payment?.confirming };
}
