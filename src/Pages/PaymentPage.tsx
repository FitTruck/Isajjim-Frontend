import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { EstimateData } from '../api/estimateApi';
import { getMyUserId } from '../auth/tokenStorage';
import { ActionSheet } from '../components/common/AccountUI';
import { Card, CardScreen, CompanyRow, InfoRow, Notice, TextButton } from '../components/common/Cards';
import { PrimaryButton } from '../components/common/MobileUI';
import { PageLoading, PageState } from '../components/common/PageState';
import { type PaymentMethod, paymentMethods } from '../components/PaymentPage/checkout';
import { Confirming, MethodCard, TotalRow } from '../components/PaymentPage/PaymentParts';
import { type PaymentPlan, paymentPlan } from '../components/PaymentPage/paymentPlan';
import TossCheckout from '../components/PaymentPage/TossCheckout';
import { usePayment } from '../components/PaymentPage/usePayment';
import { useQuoteRequest } from '../components/PaymentPage/useQuoteRequest';
import { PENDING_ORDER, readWebReturn, type WebReturn } from '../components/PaymentPage/webPayment';
import { dateKey } from '../components/UserSelectPage/moveDetails';
import type { RootStackParamList } from '../types/navigation';
import type { QuoteRequest } from '../types/quote';
import { dayText, district, vehicleText, wonText } from '../utils/moveText';
import { goBackOr } from '../utils/goBackOr';

type Props = NativeStackScreenProps<RootStackParamList, 'Payment'>;

const KEEP_NOTICE = '결제 금액은 안전하게 보관돼요\n이사가 끝나고 ‘이사 완료’를 누르면 업체에 전달돼요';

const unpayable: Record<Exclude<PaymentPlan['kind'], 'payable'>, { title: string; description: string }> = {
  paid: { title: '이미 결제했어요', description: '더 결제할 금액이 없어요' },
  confirming: { title: '앞선 결제를 확인하고 있어요', description: '두 번 결제되지 않도록 잠시 기다려 주세요\n결과는 견적 내역에서 볼 수 있어요' },
  otherCompany: { title: '다른 업체로 예약했어요', description: '이 업체에는 결제할 수 없어요' },
  dayBooked: { title: '예약할 수 없는 업체예요', description: '그날 이사할 수 없게 됐어요\n다른 업체의 견적을 확인해 주세요' },
  closed: { title: '결제할 수 없는 견적이에요', description: '취소되거나 마감된 견적인지 확인해 주세요' },
};

function PaymentInfo({ request, quoteId, estimate }: { request: QuoteRequest; quoteId: number; estimate: EstimateData | null }) {
  const company = request.quotes.find(quote => quote.quoteId === quoteId)?.companyName ?? '';
  const vehicles = estimate ? vehicleText(estimate.items) : '';
  return (
    <Card>
      <CompanyRow name={company} />
      <InfoRow label="이사 예정일" value={dayText(request.movingDate)} />
      <InfoRow label="이사 장소" value={`${district(request.startArea)} → ${district(request.endArea)}`} />
      {!!vehicles && <InfoRow label="예상 운반 차량" value={vehicles} />}
    </Card>
  );
}

export default function PaymentPage({ route }: Props) {
  return <PaymentReview {...route.params} />;
}

export function PaymentReturnPage({ navigation }: NativeStackScreenProps<RootStackParamList, 'PaymentReturn'>) {
  const [returned] = useState(() => {
    try {
      return readWebReturn(window.location, sessionStorage.getItem(PENDING_ORDER), getMyUserId());
    } catch {
      return null;
    }
  });

  useLayoutEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (returned) sessionStorage.removeItem(PENDING_ORDER);
  }, [returned]);

  if (!returned) {
    const showHistory = () => navigation.replace('MyEstimate');
    return (
      <CardScreen title="안전 결제" onBack={showHistory}>
        <PageState title="결제 요청을 확인하지 못했어요" description="견적 내역에서 결제 상태를 확인해 주세요"
          action="견적 내역 보기" onAction={showHistory} />
      </CardScreen>
    );
  }
  return <PaymentReview quoteRequestId={returned.quoteRequestId} quoteId={returned.quoteId} returned={returned} />;
}

function PaymentReview({ quoteRequestId, quoteId, returned }: RootStackParamList['Payment'] & { returned?: WebReturn }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { request, estimate, status, reload, setRequest } = useQuoteRequest(quoteRequestId, true);
  const [method, setMethod] = useState<PaymentMethod>(returned?.method ?? 'CARD');
  const payment = usePayment({
    quoteRequestId, quoteId, returned, reload, onBooked: setRequest,
  });
  const { phase } = payment;

  usePreventRemove(['preparing', 'checkout', 'confirming'].includes(phase.step), ({ data: { action } }) => {
    if (action.type !== 'GO_BACK' && action.type !== 'POP') navigation.dispatch(action);
    else if (phase.step === 'checkout') payment.closeCheckout();
  });

  // 결제사에서 실패로 바로 돌아와도 뒤로 가기 차단을 해제한 뒤 화면을 교체한다.
  useEffect(() => {
    if (phase.step !== 'finished') return;
    const { paid, amount, message } = phase;
    navigation.replace('PaymentResult', { quoteRequestId, quoteId, method: paymentMethods[method], paid, amount, message });
  }, [phase, navigation, quoteRequestId, quoteId, method]);

  if (phase.step === 'finished') return <PageLoading />;

  if (phase.step === 'checkout') {
    return (
      <TossCheckout quoteRequestId={quoteRequestId} quoteId={quoteId} order={phase.order} method={method} onClose={payment.closeCheckout}
        onResult={result => payment.finishCheckout(phase.order, result)} />
    );
  }

  const back = () => {
    if (phase.step === 'preparing' || phase.step === 'confirming') return;
    goBackOr(navigation, 'MyEstimate');
  };
  if (phase.step === 'confirming') return <CardScreen title="안전 결제" onBack={back}><Confirming /></CardScreen>;
  if (phase.step === 'unknown') {
    return (
      <CardScreen title="안전 결제" onBack={back} footer={(
        <>
          <PrimaryButton label="결제 결과 다시 확인하기" onPress={payment.recheck} />
          <TextButton label="나중에 확인하기" onPress={back} />
        </>
      )}>
        <PageState icon="alert48" title="결제 결과를 확인하지 못했어요"
          description={'이미 결제됐을 수 있어요\n새로 결제하지 말고 결과를 다시 확인해 주세요'} />
      </CardScreen>
    );
  }

  if (!request || status === 'error') {
    return (
      <CardScreen title="안전 결제" onBack={back}>
        {status === 'error' ? (
          <PageState title="결제 정보를 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" action="다시 시도" onAction={reload} />
        ) : <PageLoading />}
      </CardScreen>
    );
  }

  const notice = !!payment.notice && <ActionSheet title="안내" description={payment.notice} onClose={payment.clearNotice} />;
  const plan = paymentPlan(request, quoteId, dateKey(new Date()));
  const proposal = request.quotes.find(quote => quote.quoteId === quoteId && quote.status === 'SELECTED')?.proposedPrice;
  if (plan.kind !== 'payable' || proposal != null) {
    const info = plan.kind === 'payable'
      ? { title: '업체가 금액 변경을 요청했어요', description: '견적 상세에서 변경 금액을 확인한 뒤 결제해 주세요' }
      : unpayable[plan.kind];
    return (
      <>
        <CardScreen title="안전 결제" onBack={back}>
          <PageState {...info} action="견적 내역 보기"
            onAction={() => navigation.popTo('EstimateDetail', { quoteRequestId })} />
        </CardScreen>
        {notice}
      </>
    );
  }

  const preparing = phase.step === 'preparing';
  return (
    <>
      <CardScreen title="안전 결제" onBack={back} footer={(
        <PrimaryButton label={preparing ? '결제를 준비하고 있어요' : `${wonText(plan.amount)} 결제하기`}
          disabled={preparing} onPress={() => payment.pay(plan)} />
      )}>
        <PaymentInfo request={request} quoteId={quoteId} estimate={estimate} />
        <MethodCard method={method} disabled={preparing} onChange={setMethod} />
        <Card><TotalRow label="결제 금액" amount={plan.amount} /></Card>
        <Notice>{(plan.needsBooking ? '결제하기를 누르면 이 업체로 예약이 먼저 확정돼요\n결제 기한이 있는 예약은 기한이 지나면 자동으로 취소돼요\n' : '') + KEEP_NOTICE}</Notice>
      </CardScreen>
      {notice}
    </>
  );
}
