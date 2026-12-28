import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { cancelQuoteRequest, quoteErrorText } from '../api/quoteApi';
import { ActionSheet } from '../components/common/AccountUI';
import { Card, CardScreen, CompanyRow, InfoRow, Notice } from '../components/common/Cards';
import { PrimaryButton } from '../components/common/MobileUI';
import { PageLoading, PageState } from '../components/common/PageState';
import { TotalRow } from '../components/PaymentPage/PaymentParts';
import { cancelPlan } from '../components/PaymentPage/paymentPlan';
import { useQuoteRequest } from '../components/PaymentPage/useQuoteRequest';
import { dateKey } from '../components/UserSelectPage/moveDetails';
import { Chip } from '../components/UserSelectPage/MoveControls';
import type { RootStackParamList } from '../types/navigation';
import { dayText, wonText } from '../utils/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentCancel'>;
type Plan = NonNullable<ReturnType<typeof cancelPlan>>;

const reasons = ['일정이 바뀌었어요', '다른 업체를 골랐어요', '이사를 안 하게 됐어요', '기타'];

function cancelNotice({ refundAmount, confirming }: Plan) {
  if (refundAmount) return '취소하면 이사 예약도 함께 취소돼요\n환불은 결제한 수단으로 돌려드려요';
  if (confirming) return '확인 중인 결제가 있어요\n결제가 승인되면 취소와 함께 환불해 드려요';
  return '취소하면 이 업체와의 이사 예약이 사라져요';
}

export default function PaymentCancelPage({ navigation, route }: Props) {
  const { quoteRequestId } = route.params;
  const { request, status, reload, retry } = useQuoteRequest(quoteRequestId);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const today = dateKey(new Date());
  const plan = request && status === 'loaded' && cancelPlan(request, today);
  const expired = request?.status === 'RESERVED' && request.movingDate <= today;
  const title = plan && !plan.refundAmount ? '예약 취소' : '결제 취소';
  const showDetail = () => navigation.popTo('EstimateDetail', { quoteRequestId });

  const cancel = async () => {
    if (!plan || !reason || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await cancelQuoteRequest(quoteRequestId, reason);
      if (alive.current) showDetail();
    } catch (failure) {
      // 응답만 놓쳤을 수 있으므로 실제로 취소됐는지 확인한다.
      const latest = await reload();
      if (!alive.current) return;
      if (latest?.status === 'CANCELED') return showDetail();
      setError(quoteErrorText(failure, '취소하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'));
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  };

  return (
    <>
      <CardScreen title={title} onBack={() => navigation.goBack()}
        footer={plan && <PrimaryButton label={busy ? '취소하고 있어요' : `${title}하기`} disabled={!reason || busy} onPress={cancel} />}>
        {plan ? (
          <>
            <Card>
              <CompanyRow name={plan.quote.companyName} />
              <InfoRow label="이사 예정일" value={dayText(request.movingDate)} />
            </Card>
            <Card title="취소하는 이유">
              <View style={styles.reasons}>
                {reasons.map(label => (
                  <Chip key={label} label={label} selected={label === reason} disabled={busy} onPress={() => setReason(label)} />
                ))}
              </View>
            </Card>
            {plan.refundAmount > 0 && (
              <Card title="환불 정보">
                <InfoRow label="결제 금액" value={wonText(plan.refundAmount)} />
                <InfoRow label="환불 수단" value="결제한 수단" />
                <TotalRow label="환불 예정 금액" amount={plan.refundAmount} />
              </Card>
            )}
            <Notice>{cancelNotice(plan)}</Notice>
          </>
        ) : status === 'error' ? (
          <PageState title="예약 정보를 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" action="다시 시도" onAction={retry} />
        ) : status === 'loaded' ? (
          <PageState title={expired ? '직접 취소할 수 있는 기한이 지났어요' : '취소할 예약이 없어요'}
            description={expired ? '이사 당일부터는 업체에 취소를 요청해 주세요' : '이미 취소되거나 완료된 이사인지 확인해 주세요'}
            action="견적 내역 보기" onAction={showDetail} />
        ) : <PageLoading />}
      </CardScreen>
      {!!error && <ActionSheet title="취소하지 못했어요" description={error} onClose={() => setError('')} />}
    </>
  );
}

const styles = StyleSheet.create({
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
