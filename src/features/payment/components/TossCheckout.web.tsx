import React, { useEffect, useState } from 'react';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { CardScreen } from '../../../widgets/app-shell/Cards';
import { PageLoading } from '../../../shared/ui/PageState';
import { failed, paymentRequest, SDK_URL } from '../lib/checkout';
import type { TossCheckoutProps } from './TossCheckout';
import { PENDING_ORDER, type PendingOrder, webUrls } from '../lib/webPayment';

interface PaymentWindow {
  requestPayment: (request: ReturnType<typeof paymentRequest>) => Promise<void>;
  destroy?: () => void;
}
interface TossSdk {
  ANONYMOUS: string;
  (clientKey: string): { payment: (options: { customerKey: string }) => PaymentWindow };
}

let loading: Promise<TossSdk> | undefined;

function loadSdk() {
  if (!loading) {
    loading = new Promise<TossSdk>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SDK_URL;
      script.onload = () => {
        const sdk = (window as Window & { TossPayments?: TossSdk }).TossPayments;
        if (sdk) resolve(sdk);
        else reject();
      };
      script.onerror = () => reject();
      document.head.appendChild(script);
    }).catch(error => {
      loading = undefined;
      throw error;
    });
  }
  return loading;
}

export default function TossCheckout({ order, method, quoteRequestId, quoteId, onResult, onClose }: TossCheckoutProps) {
  const [userId] = useState(getMyUserId);

  useEffect(() => {
    let active = true;
    let payment: PaymentWindow | undefined;
    const start = async () => {
      try {
        const sdk = await loadSdk();
        if (!active) return;
        if (!userId || userId !== getMyUserId()) return onClose();
        payment = sdk(order.clientKey).payment({ customerKey: sdk.ANONYMOUS });
        // 리다이렉트 전 현재 탭에 검증할 주문만 남긴다. 결제 키는 저장하지 않는다.
        const pending: PendingOrder = {
          userId, quoteRequestId, quoteId, method, orderId: order.orderId, amount: order.amount,
        };
        sessionStorage.setItem(PENDING_ORDER, JSON.stringify(pending));
        await payment.requestPayment(paymentRequest({ ...order, ...webUrls(window.location.origin) }, method));
      } catch (error) {
        if (active) onResult(failed((error as { code?: string } | undefined)?.code, '결제창을 열지 못했어요'));
      }
    };
    void start();
    return () => {
      active = false;
      payment?.destroy?.();
      if (payment) {
        try { sessionStorage.removeItem(PENDING_ORDER); } catch { /* 브라우저가 저장을 차단한 경우 */ }
      }
    };
  }, [order, method, quoteRequestId, quoteId, userId]);

  return <CardScreen title="안전 결제" onBack={onClose}><PageLoading /></CardScreen>;
}
