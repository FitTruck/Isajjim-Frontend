import { useEffect, useRef, useState } from 'react';
import { confirmPayment, createPayment, quoteErrorText, selectQuote } from '../../estimate/api/quoteApi';
import type { PaymentOrder, QuoteRequest } from '../../../domain/quote/quote';
import { CheckoutResult, confirmFailure, withReturnUrls } from '../lib/checkout';
import type { PaymentPlan } from '../lib/paymentPlan';
import type { WebReturn } from '../lib/webPayment';

type Payable = Extract<PaymentPlan, { kind: 'payable' }>;
type ConfirmationOrder = Pick<PaymentOrder, 'orderId' | 'amount'>;

export type PaymentPhase =
  | { step: 'review' | 'preparing' }
  | { step: 'checkout'; order: PaymentOrder }
  | { step: 'finished'; paid: boolean; amount: number; message?: string }
  | { step: 'confirming' | 'unknown'; order: ConfirmationOrder; paymentKey: string };

interface Options {
  quoteRequestId: number;
  quoteId: number;
  returned?: WebReturn;
  reload: () => Promise<QuoteRequest | null>;
  onBooked: (request: QuoteRequest) => void;
}

const isBooked = (request: QuoteRequest | null, quoteId: number) => request?.status === 'RESERVED'
  && request.quotes.some(quote => quote.quoteId === quoteId && quote.status === 'SELECTED');

export function usePayment({ quoteRequestId, quoteId, returned, reload, onBooked }: Options) {
  const [phase, setPhase] = useState<PaymentPhase>({ step: returned ? 'preparing' : 'review' });
  const [notice, setNotice] = useState('');
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const exclusively = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  };

  // 서버의 최신 상태를 읽은 뒤 결제 전 화면으로 돌아간다.
  const backToReview = async (message: (latest: QuoteRequest | null) => string) => {
    const latest = await reload();
    if (!alive.current) return;
    setPhase({ step: 'review' });
    setNotice(message(latest));
  };

  const pay = (plan: Payable) => exclusively(async () => {
    setPhase({ step: 'preparing' });
    try {
      if (plan.needsBooking) {
        const booked = await selectQuote(quoteRequestId, quoteId, plan.amount);
        if (!alive.current) return;
        onBooked(booked);
      }
      const order = await createPayment(quoteRequestId);
      if (!alive.current) return;
      if (order.amount === plan.amount) setPhase({ step: 'checkout', order: withReturnUrls(order) });
      else await backToReview(() => '결제할 금액이 바뀌었어요. 금액을 확인하고 다시 눌러 주세요.');
    } catch (error) {
      const reason = quoteErrorText(error, '결제를 시작하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
      await backToReview(latest => plan.needsBooking && isBooked(latest, quoteId)
        ? `이사 예약은 확정됐지만 아직 결제하지 않았어요.\n${reason}` : reason);
    }
  });

  const confirm = (order: ConfirmationOrder, paymentKey: string) => exclusively(async () => {
    const { orderId, amount } = order;
    setPhase({ step: 'confirming', order, paymentKey });
    try {
      await confirmPayment(quoteRequestId, { paymentKey, orderId, amount });
      if (alive.current) setPhase({ step: 'finished', paid: true, amount });
    } catch (error) {
      if (!alive.current) return;
      const outcome = confirmFailure(error);
      const message = quoteErrorText(error, '');
      if (outcome === 'failed') setPhase({ step: 'finished', paid: false, amount, message });
      else if (outcome === 'unknown') setPhase({ step: 'unknown', order, paymentKey });
      else await backToReview(() => message);
    }
  });

  const finishCheckout = (order: ConfirmationOrder, result: CheckoutResult) => {
    if (result.type === 'approved') confirm(order, result.paymentKey);
    else if (result.type === 'mismatch') {
      exclusively(() => backToReview(() => '결제 정보가 주문과 달라 결제를 멈췄어요. 견적 내역을 확인해 주세요.'));
    } else if (result.canceled) setPhase({ step: 'review' });
    else setPhase({ step: 'finished', paid: false, amount: order.amount, message: result.message });
  };

  const handled = useRef(false);
  useEffect(() => {
    if (!returned || handled.current) return;
    handled.current = true;
    finishCheckout(returned, returned.result);
  }, [returned]);

  return {
    phase, notice, pay, finishCheckout,
    recheck: () => { if (phase.step === 'unknown') confirm(phase.order, phase.paymentKey); },
    closeCheckout: () => setPhase({ step: 'review' }),
    clearNotice: () => setNotice(''),
  };
}
