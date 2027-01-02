import { describe, expect, it, jest } from '@jest/globals';
import type { PaymentOrder } from '../../../domain/quote/quote';
import { checkoutHtml, confirmFailure, readCheckoutMessage, readCheckoutUrl, withReturnUrls } from '../lib/checkout';

jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: {} }));

const order: PaymentOrder = {
  orderId: 'moving_1', orderName: '이사 비용', amount: 1_150_000, clientKey: 'test_ck_1',
  successUrl: 'https://isajjim.kro.kr/pay/success', failUrl: 'https://isajjim.kro.kr/pay/fail',
};
const read = (url: string) => readCheckoutUrl(url, order);

describe('결제창 HTML', () => {
  it('값에 든 태그가 스크립트를 끝내지 못한다', () => {
    const orderName = '</script><script>alert("1")</script>\u2028';
    const html = checkoutHtml({ ...order, orderName }, 'CARD');
    expect(html).not.toContain(orderName);
    expect(html).not.toContain('</script><script>alert');
    const literal = /requestPayment\((.*)\);/.exec(html)![1];
    expect(JSON.parse(literal)).toEqual({
      method: 'CARD', orderId: 'moving_1', orderName, amount: { currency: 'KRW', value: 1_150_000 },
      successUrl: order.successUrl, failUrl: order.failUrl, card: { appScheme: 'isajjim://payment-return' },
    });
  });

  it('돌아올 주소가 없을 때만 앱이 정한다', () => {
    const empty = { ...order, successUrl: null, failUrl: null } as unknown as PaymentOrder;
    const { successUrl, failUrl } = withReturnUrls(empty);
    expect(successUrl).toMatch(/^https:\/\//);
    expect(failUrl).not.toBe(successUrl);
    expect(withReturnUrls(order)).toEqual(order);
  });
});

describe('웹뷰 이동 판정', () => {
  it('주문과 같은 성공 주소만 승인으로 넘긴다', () => {
    expect(read(`${order.successUrl}?paymentType=NORMAL&orderId=moving_1&paymentKey=key%2B1&amount=1150000`))
      .toEqual({ type: 'approved', paymentKey: 'key+1' });
    const altered = [
      'orderId=moving_1&paymentKey=k&amount=100', 'orderId=moving_2&paymentKey=k&amount=1150000',
      'orderId=moving_1&amount=1150000', 'orderId=%E0%A4%A&paymentKey=k', '',
    ];
    altered.forEach(query => expect(read(`${order.successUrl}?${query}`)).toEqual({ type: 'mismatch' }));
  });

  it('주소가 비슷할 뿐이면 가로채지 않는다', () => {
    const query = '?orderId=moving_1&paymentKey=k&amount=1150000';
    [`https://isajjim.kro.kr/pay/success2${query}`, `https://evil.example/pay/success${query}`,
      `https://pay.toss.im/?next=${encodeURIComponent(order.successUrl)}`, 'about:blank',
    ].forEach(url => expect(read(url)).toEqual({ type: 'load' }));
  });

  it('실패와 고객이 닫은 경우를 나눈다', () => {
    expect(read(`${order.failUrl}?code=REJECT_CARD_COMPANY&message=${encodeURIComponent('한도 초과')}&orderId=moving_1`))
      .toEqual({ type: 'failed', canceled: false, message: '한도 초과' });
    expect(read(`${order.failUrl}?code=PAY_PROCESS_CANCELED&message=x`)).toMatchObject({ type: 'failed', canceled: true });
  });

  it('카드사 앱 주소를 바꿔 연다', () => {
    expect(read('ispmobile://TID=1')).toEqual({ type: 'app', url: 'ispmobile://TID=1' });
    expect(read('intent://pay?a=1&b=2#Intent;scheme=shinhan-sr-ansimclick;package=com.shcard.smartpay;end'))
      .toEqual({ type: 'app', url: 'shinhan-sr-ansimclick://pay?a=1&b=2', packageName: 'com.shcard.smartpay' });
    expect(read('intent:hdcardappcardansimclick://appcard?x=1#Intent;package=com.hyundaicard.appcard;end;'))
      .toEqual({ type: 'app', url: 'hdcardappcardansimclick://appcard?x=1', packageName: 'com.hyundaicard.appcard' });
  });

  it('위험하거나 읽을 수 없는 주소는 막는다', () => {
    ['javascript:alert(1)', 'file:///etc/hosts', 'data:text/html,1', 'intent://x#Intent;scheme=file;end', 'intent:', 'x']
      .forEach(url => expect(read(url)).toEqual({ type: 'block' }));
  });

  it('결제창이 보낸 오류만 읽는다', () => {
    expect(readCheckoutMessage('{"type":"checkout","code":"USER_CANCEL","message":"취소되었습니다."}'))
      .toEqual({ type: 'failed', canceled: true, message: '취소되었습니다.' });
    expect(readCheckoutMessage('{"type":"checkout"}')).toMatchObject({ type: 'failed', canceled: false });
    ['{"code":"USER_CANCEL"}', 'hello', 'null'].forEach(data => expect(readCheckoutMessage(data)).toBeNull());
  });
});

describe('승인 실패 판정', () => {
  const failure = (code: string) => confirmFailure({ response: { data: { code } } });
  it('결제 여부를 모르는 오류를 실패로 단정하지 않는다', () => {
    expect(failure('CREDIT-005')).toBe('unknown');
    expect(failure('COMMON-500')).toBe('unknown');
    expect(confirmFailure(new Error('Network Error'))).toBe('unknown');
    expect(failure('PAYMENT-005')).toBe('failed');
    expect(failure('PAYMENT-003')).toBe('failed');
    expect(failure('PAYMENT-004')).toBe('reload');
    expect(failure('PAYMENT-007')).toBe('reload');
  });
});
