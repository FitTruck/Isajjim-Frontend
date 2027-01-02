import { describe, expect, it, jest } from '@jest/globals';
import { paymentRequest } from '../lib/checkout';
import { readWebReturn, webUrls } from '../lib/webPayment';

jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: {} }));

const origin = 'https://isajjim.kro.kr';
const { successUrl, failUrl } = webUrls(origin);
const pending = {
  userId: 7, quoteRequestId: 5, quoteId: 3, method: 'TRANSFER', orderId: 'moving_test', amount: 570_000,
};
const saved = JSON.stringify(pending);
const response = `${successUrl}?orderId=moving_test&amount=570000&paymentKey=key%2B1`;
const read = (href: string, stored: string | null = saved, userId: number | null = 7) =>
  readWebReturn({ origin, href }, stored, userId);

describe('웹 안전 결제', () => {
  it('계좌이체 요청에 원화 금액과 이 사이트의 복귀 주소를 보낸다', () => {
    const order = { orderId: 'moving_test', amount: 570_000, orderName: '이사 비용', clientKey: 'client', successUrl, failUrl };
    expect(paymentRequest(order, 'TRANSFER')).toEqual({
      method: 'TRANSFER', orderId: order.orderId, orderName: order.orderName,
      amount: { currency: 'KRW', value: 570_000 }, successUrl, failUrl,
    });
  });

  it('같은 탭과 계정에서 시작한 주문의 인증 결과만 서버 승인에 사용한다', () => {
    expect(read(response)).toEqual({ ...pending, result: { type: 'approved', paymentKey: 'key+1' } });
    expect(read(response, null)).toBeNull();
    expect(read(response, saved, 8)).toBeNull();
    expect(read(response, saved, null)).toBeNull();
    expect(read(response, '잘못된 값')).toBeNull();
    expect(read(response, JSON.stringify({ ...pending, quoteId: null }))).toBeNull();
  });

  it.each([
    response.replace(origin, 'https://example.com'),
    response.replace('moving_test', 'other'),
    response.replace('570000', '1'),
    response.replace('570000', '0x8b290'),
    response + '&paymentKey=other',
    response + '&amount=570000',
    response + '&orderId=moving_test',
    successUrl,
    `${failUrl}?orderId=other&code=REJECT_CARD_COMPANY`,
  ])('잘못된 응답을 승인하지 않는다 (%s)', href => {
    expect(read(href)).toBeNull();
  });

  it('사용자가 결제창을 닫으면 주문번호 없이 돌아와도 결제 수단 선택으로 돌아간다', () => {
    expect(read(`${failUrl}?code=PAY_PROCESS_CANCELED`)?.result).toMatchObject({ type: 'failed', canceled: true });
  });

  it('결제 실패 주소의 임의 문구를 표시하지 않는다', () => {
    expect(read(`${failUrl}?code=REJECT_CARD_COMPANY&message=untrusted&orderId=moving_test`)?.result)
      .toEqual({ type: 'failed', canceled: false, message: '' });
  });
});
