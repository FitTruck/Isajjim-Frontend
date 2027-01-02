import { errorCode } from '../../estimate/api/quoteApi';
import type { PaymentOrder } from '../../../domain/quote/quote';

export const paymentMethods = { CARD: '신용·체크카드', TRANSFER: '계좌이체' } as const;
export type PaymentMethod = keyof typeof paymentMethods;

export type CheckoutResult =
  | { type: 'approved'; paymentKey: string }
  | { type: 'failed'; canceled: boolean; message: string }
  | { type: 'mismatch' };

export type CheckoutMove =
  | CheckoutResult
  | { type: 'load' }
  | { type: 'block' }
  | { type: 'app'; url: string; packageName?: string };

export const CHECKOUT_ORIGIN = 'https://isajjim.kro.kr';
export const SDK_URL = 'https://js.tosspayments.com/v2/standard';
// 카드사 앱이 이 주소로 돌아온다. 등록된 화면 경로와 겹치면 결제 화면이 다른 화면으로 가려진다.
const APP_RETURN_URL = 'isajjim://payment-return';
const CANCEL_CODES = ['USER_CANCEL', 'PAY_PROCESS_CANCELED'];
const FORBIDDEN_SCHEMES = ['javascript', 'file', 'data', 'content', 'blob', 'intent'];

/** 서버에 돌아올 주소가 없으면 앱이 정한다. 웹뷰가 이동을 가로채므로 실제로 열리지 않는다. */
export function withReturnUrls(order: PaymentOrder): PaymentOrder {
  return {
    ...order,
    successUrl: order.successUrl || `${CHECKOUT_ORIGIN}/payment-return/success`,
    failUrl: order.failUrl || `${CHECKOUT_ORIGIN}/payment-return/fail`,
  };
}

const scriptJson = (value: unknown) => JSON.stringify(value)
  .replace(/[<>&\u2028\u2029]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

export function paymentRequest(order: PaymentOrder, method: PaymentMethod) {
  const { orderId, orderName, amount, successUrl, failUrl } = order;
  return { method, orderId, orderName, successUrl, failUrl, amount: { currency: 'KRW', value: amount } };
}

export function checkoutHtml(order: PaymentOrder, method: PaymentMethod) {
  const { clientKey } = order;
  const payment = {
    ...paymentRequest(order, method),
    ...(method === 'CARD' && { card: { appScheme: APP_RETURN_URL } }),
  };
  return `<!DOCTYPE html>
    <html lang="ko"><head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <script>
        function report(error) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'checkout', code: error && error.code, message: error && error.message
          }));
        }
      </script>
      <script src="${SDK_URL}" onerror="report()"></script>
    </head><body>
      <script>
        (async function() {
          try {
            await TossPayments(${scriptJson(clientKey)})
              .payment({ customerKey: TossPayments.ANONYMOUS })
              .requestPayment(${scriptJson(payment)});
          } catch (error) { report(error); }
        })();
      </script>
    </body></html>`;
}

export const failed = (code?: string, message?: string): CheckoutResult =>
  ({ type: 'failed', canceled: CANCEL_CODES.includes(code ?? ''), message: message ?? '' });

/** 결제창이 보낸 오류. 결제창이 보낸 것이 아니면 null */
export function readCheckoutMessage(data: string): CheckoutResult | null {
  try {
    const { type, code, message } = JSON.parse(data);
    if (type !== 'checkout') return null;
    return failed(code, typeof message === 'string' ? message : '결제창을 불러오지 못했어요');
  } catch {
    return null;
  }
}

/** Android의 intent: 주소를 앱이 바로 열 수 있는 주소로 바꾼다. */
function readIntent(url: string): CheckoutMove {
  const [target, extras = ''] = url.slice('intent:'.length).split('#Intent;');
  const options = new Map(extras.split(';').map(pair => {
    const at = pair.indexOf('=');
    return [pair.slice(0, at), pair.slice(at + 1)] as const;
  }));
  const scheme = options.get('scheme');
  const appUrl = scheme && target.startsWith('//') ? `${scheme}:${target}` : target;
  return isAppUrl(appUrl) ? { type: 'app', url: appUrl, packageName: options.get('package') } : { type: 'block' };
}

const schemeOf = (url: string) => /^([a-z][a-z\d+.-]*):/i.exec(url)?.[1].toLowerCase() ?? '';
const isAppUrl = (url: string) => !!schemeOf(url) && !FORBIDDEN_SCHEMES.includes(schemeOf(url));
const pageOf = (url: string) => url.split(/[?#]/, 1)[0].replace(/\/$/, '');

export function readReturn(url: string, order: Pick<PaymentOrder, 'orderId' | 'amount' | 'failUrl' | 'successUrl'>): CheckoutResult {
  try {
    const query = new URLSearchParams(url.split('#', 1)[0].split('?')[1] ?? '');
    const [orderId, ...extra] = query.getAll('orderId');
    if (extra.length || (orderId != null && orderId !== order.orderId)) return { type: 'mismatch' };
    if (pageOf(url) === pageOf(order.failUrl)) return failed(query.get('code') ?? '', query.get('message') ?? '');
    const [paymentKey, ...moreKeys] = query.getAll('paymentKey');
    const [amount, ...moreAmounts] = query.getAll('amount');
    return pageOf(url) === pageOf(order.successUrl) && paymentKey && !moreKeys.length && !moreAmounts.length
      && orderId === order.orderId && amount === String(order.amount)
      ? { type: 'approved', paymentKey } : { type: 'mismatch' };
  } catch {
    return { type: 'mismatch' };
  }
}

/** 웹뷰가 이 주소로 가려고 할 때 할 일 */
export function readCheckoutUrl(url: string, order: PaymentOrder): CheckoutMove {
  if ([order.successUrl, order.failUrl].some(target => pageOf(target) === pageOf(url))) return readReturn(url, order);
  const scheme = schemeOf(url);
  if (['http', 'https', 'about'].includes(scheme)) return { type: 'load' };
  if (scheme === 'intent') return readIntent(url);
  return isAppUrl(url) ? { type: 'app', url } : { type: 'block' };
}

/**
 * 승인 요청이 실패했을 때 할 일.
 * failed: 결제되지 않았다. reload: 다른 결제가 진행 중이거나 끝났다. unknown: 결제됐는지 알 수 없다.
 */
export function confirmFailure(error: unknown): 'failed' | 'reload' | 'unknown' {
  const code = errorCode(error) ?? '';
  if (code === 'PAYMENT-004' || code === 'PAYMENT-007') return 'reload';
  return /^(PAYMENT|QUOTE)-/.test(code) ? 'failed' : 'unknown';
}
