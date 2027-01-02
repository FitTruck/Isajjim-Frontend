import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { type CheckoutResult, type PaymentMethod, readReturn } from './checkout';

export const PENDING_ORDER = 'isajjim.pendingPayment';

export type PendingOrder = RootStackParamList['Payment'] & {
  method: PaymentMethod;
  orderId: string;
  amount: number;
  userId: number;
};
export type WebReturn = PendingOrder & { result: CheckoutResult };

export const webUrls = (origin: string) => ({
  successUrl: `${origin}/payment-return/success`,
  failUrl: `${origin}/payment-return/fail`,
});

export function readWebReturn(
  { href, origin }: Pick<Location, 'href' | 'origin'>, stored: string | null, userId: number | null,
): WebReturn | null {
  if (!stored || !userId) return null;
  try {
    const pending: PendingOrder = JSON.parse(stored);
    const { quoteId, quoteRequestId, amount, method, orderId } = pending;
    if (pending.userId !== userId || ![quoteId, quoteRequestId, amount].every(n => Number.isSafeInteger(n) && n > 0)
        || typeof orderId !== 'string' || !orderId || (method !== 'CARD' && method !== 'TRANSFER')) return null;
    const result = readReturn(href, { orderId, amount, ...webUrls(origin) });
    if (result.type === 'mismatch') return null;
    // 주소에 임의로 적힌 메시지를 결제사 안내로 표시하지 않는다.
    return { ...pending, result: result.type === 'failed' ? { ...result, message: '' } : result };
  } catch {
    return null;
  }
}
