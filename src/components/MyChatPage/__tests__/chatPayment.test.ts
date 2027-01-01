import { describe, expect, it } from '@jest/globals';
import type { ChatRoom } from '../../../types/chat';
import type { QuoteRequest } from '../../../types/quote';
import { chatPayment, partnerIdOf, roomRequestId } from '../chatPayment';

const today = '2026-11-20';
const base: QuoteRequest = {
  quoteRequestId: 1, estimateId: 1, status: 'OPEN', movingDate: '2026-11-24', movingScale: 'SMALL',
  startArea: '', endArea: '', partnerCount: 2, expiresAt: '', acceptingQuotes: true, createdDate: '',
  quotes: [
    { quoteId: 1, partnerId: 7, companyName: '가', status: 'SENT', price: 100 },
    { quoteId: 2, partnerId: 8, companyName: '나', status: 'SENT', price: 200 },
  ],
};
const reserved = (payment: Partial<NonNullable<QuoteRequest['payment']>>): QuoteRequest => ({
  ...base, status: 'RESERVED', quotes: [{ ...base.quotes[1], status: 'SELECTED' }],
  payment: { paidAmount: 0, unpaidAmount: 0, refundAmount: 0, confirming: false, ...payment },
});

describe('채팅방 결제 카드', () => {
  it('방을 누가 만들었든 상대 업체를 찾는다', () => {
    const room = { creatorId: 3, targetId: 7 } as ChatRoom;
    expect(partnerIdOf(room, 3)).toBe(7);
    expect(partnerIdOf(room, 7)).toBe(3);
    expect(partnerIdOf(room, 9)).toBeUndefined();
    expect(partnerIdOf(room, null)).toBeUndefined();
  });

  it('같은 업체의 다른 이사 예약이 있어도 선택한 요청으로 상세와 결제를 연다', () => {
    const room = { myRole: 'CUSTOMER', quote: { quoteRequestId: 41 } } as ChatRoom;
    expect(roomRequestId(room)).toBe(41);
    expect(roomRequestId(room, 52)).toBe(52);
    expect(roomRequestId({ ...room, quote: null }, 52)).toBe(52);
    expect(roomRequestId({ ...room, myRole: 'PARTNER' }, 52)).toBeUndefined();
  });

  it('이 방 업체의 견적으로만 결제를 요청한다', () => {
    expect(chatPayment(base, 8, today)).toEqual({ kind: 'request', quoteId: 2, amount: 200 });
    expect(chatPayment(base, 9, today)).toBeNull();
  });

  it('그날 예약할 수 없는 업체와의 채팅에서는 결제를 요청하지 않는다', () => {
    const quotes = [base.quotes[0], { ...base.quotes[1], dayBooked: true }];
    expect(chatPayment({ ...base, quotes }, 8, today)).toEqual({ kind: 'dayBooked', amount: 200 });
  });

  it('결제 상태에 맞는 카드를 고른다', () => {
    expect(chatPayment(reserved({ unpaidAmount: 200 }), 8, today)).toEqual({ kind: 'request', quoteId: 2, amount: 200 });
    expect(chatPayment(reserved({ unpaidAmount: 200, confirming: true }), 8, today)).toEqual({ kind: 'confirming', amount: 200 });
    expect(chatPayment(reserved({ paidAmount: 200 }), 8, today)).toEqual({ kind: 'paid', amount: 200 });
  });

  it('다른 업체가 예약됐거나 취소된 견적에는 카드가 없다', () => {
    expect(chatPayment(reserved({ unpaidAmount: 200 }), 7, today)).toBeNull();
    const canceled = { ...reserved({}), status: 'CANCELED' as const, quotes: [{ ...base.quotes[1], status: 'CANCELED' as const }] };
    expect(chatPayment(canceled, 8, today)).toBeNull();
  });
});
