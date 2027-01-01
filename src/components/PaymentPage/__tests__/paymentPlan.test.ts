import { describe, expect, it } from '@jest/globals';
import type { Quote, QuotePayment, QuoteRequest } from '../../../types/quote';
import { cancelPlan, paymentPlan } from '../paymentPlan';

const today = '2026-11-20';
const quote = (status: Quote['status'], quoteId = 1): Quote =>
  ({ quoteId, partnerId: quoteId * 10, companyName: '업체', status, price: 1_000_000 });
const payment = (values: Partial<QuotePayment> = {}): QuotePayment =>
  ({ paidAmount: 0, unpaidAmount: 0, refundAmount: 0, confirming: false, ...values });
const request = (values: Partial<QuoteRequest>): QuoteRequest => ({
  quoteRequestId: 1, estimateId: 1, status: 'OPEN', movingDate: '2026-11-24', movingScale: 'SMALL',
  startArea: '서울 강남구 테헤란로', endArea: '서울 송파구 올림픽로', partnerCount: 1, expiresAt: '', acceptingQuotes: true,
  quotes: [quote('SENT')], payment: payment(), createdDate: '', ...values,
});

describe('결제할 수 있는지 판정', () => {
  it('고르기 전 견적은 견적 금액으로, 예약한 뒤 결제한다', () => {
    expect(paymentPlan(request({}), 1, today)).toEqual({ kind: 'payable', amount: 1_000_000, needsBooking: true });
  });

  it('이사 날짜가 지났거나 견적이 없으면 결제할 수 없다', () => {
    expect(paymentPlan(request({ movingDate: '2026-11-19' }), 1, today).kind).toBe('closed');
    expect(paymentPlan(request({}), 9, today).kind).toBe('closed');
    expect(paymentPlan(request({}), undefined, today).kind).toBe('closed');
  });

  it('그날 다른 이사가 예약된 업체의 견적은 결제할 수 없다', () => {
    const quotes = [{ ...quote('SENT'), dayBooked: true }, quote('SENT', 2)];
    expect(paymentPlan(request({ quotes }), 1, today).kind).toBe('dayBooked');
    expect(paymentPlan(request({ quotes }), 2, today).kind).toBe('payable');
  });

  it('예약된 견적은 서버의 미결제 금액만 결제한다', () => {
    const reserved = request({
      status: 'RESERVED', quotes: [quote('SELECTED')], payment: payment({ paidAmount: 900_000, unpaidAmount: 100_000 }),
    });
    expect(paymentPlan(reserved, 1, today)).toEqual({ kind: 'payable', amount: 100_000, needsBooking: false });
  });

  it('다른 업체가 예약됐거나 앞선 결제를 확인하는 중이면 결제할 수 없다', () => {
    const reserved = request({ status: 'RESERVED', quotes: [quote('SELECTED', 2)] });
    expect(paymentPlan(reserved, 1, today).kind).toBe('otherCompany');
    expect(paymentPlan({ ...reserved, payment: payment({ confirming: true, unpaidAmount: 1_000_000 }) }, 2, today).kind)
      .toBe('confirming');
  });

  it('모두 냈으면 낸 금액을 알려 주고, 취소된 요청은 닫는다', () => {
    const paid = payment({ paidAmount: 1_000_000 });
    expect(paymentPlan(request({ status: 'RESERVED', quotes: [quote('SELECTED')], payment: paid }), 1, today))
      .toEqual({ kind: 'paid', amount: 1_000_000 });
    expect(paymentPlan(request({ status: 'COMPLETED', quotes: [quote('COMPLETED')], payment: paid }), 1, today))
      .toEqual({ kind: 'paid', amount: 1_000_000 });
    expect(paymentPlan(request({ status: 'COMPLETED', quotes: [quote('COMPLETED')] }), 1, today).kind).toBe('closed');
    expect(paymentPlan(request({ status: 'CANCELED', quotes: [quote('CANCELED')], payment: paid }), 1, today).kind)
      .toBe('closed');
  });
});

describe('취소할 예약', () => {
  it('이사 전날까지만 고객이 취소할 수 있다', () => {
    const reserved = request({ status: 'RESERVED', quotes: [quote('SELECTED')] });
    expect(cancelPlan(reserved, '2026-11-23')).not.toBeNull();
    expect(cancelPlan(reserved, '2026-11-24')).toBeNull();
    expect(cancelPlan(reserved, '2026-11-25')).toBeNull();
  });

  it('예약된 요청만 취소하고 낸 금액을 돌려준다', () => {
    const quotes = [quote('SELECTED')];
    expect(cancelPlan(request({ status: 'RESERVED', quotes, payment: payment({ paidAmount: 500_000 }) }), today))
      .toEqual({ quote: quotes[0], refundAmount: 500_000, confirming: false });
    expect(cancelPlan(request({ status: 'RESERVED', quotes }), today)?.refundAmount).toBe(0);
    expect(cancelPlan(request({}), today)).toBeNull();
    expect(cancelPlan(request({ status: 'CANCELED', quotes: [quote('CANCELED')] }), today)).toBeNull();
  });
});
