import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, CardScreen, InfoRow, TextButton } from '../../../widgets/app-shell/Cards';
import { Icon } from '../../../shared/ui/Icon';
import { PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { useQuoteRequest } from '../hooks/useQuoteRequest';
import { dateKey } from '../../../domain/moving/moveDetails';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { dayText, wonText } from '../../../domain/moving/moveText';
import { goBackOr } from '../../../shared/navigation/goBackOr';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentResult'>;

export default function PaymentResultPage({ navigation, route }: Props) {
  const { quoteRequestId, quoteId, paid, method, amount, message } = route.params;
  const { request, status } = useQuoteRequest(quoteRequestId);
  const [today] = useState(() => dateKey(new Date()));
  const quote = request?.quotes.find(item => item.quoteId === quoteId);

  const description = !paid
    ? `${message || '결제 수단을 확인하고 다시 시도해 주세요'}\n결제된 금액은 없어요`
    : request?.status === 'CANCELED'
      ? '예약이 취소돼 결제 금액이 환불돼요\n견적 내역에서 확인해 주세요'
      : '이사 예약이 확정됐어요\n결제 금액은 이사가 끝날 때까지 보관돼요';

  const back = () => goBackOr(navigation, 'MyEstimate');
  const openChat = () => {
    if (quote) navigation.popTo('ChatRoom', { quoteRequestId, targetId: quote.partnerId, targetName: quote.companyName });
    else navigation.popTo('MyChat');
  };

  return (
    <CardScreen title={paid ? '결제 완료' : '결제 실패'} onBack={back} footer={(
      <>
        {paid
          ? <PrimaryButton label="견적 내역 보기" onPress={() => navigation.popTo('MyEstimate')} />
          : <PrimaryButton label="다시 결제하기" onPress={() => navigation.replace('Payment', { quoteRequestId, quoteId })} />}
        <TextButton label={status === 'error' && !quote ? '채팅 목록 보기' : '채팅방으로 돌아가기'}
          disabled={status === 'loading'} onPress={openChat} />
      </>
    )}>
      <View style={styles.result}>
        <Icon name={paid ? 'check48' : 'dismiss48'} />
        <View style={styles.texts}>
          <Text accessibilityRole="header" style={styles.title}>{paid ? '결제가 완료됐어요' : '결제하지 못했어요'}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
      </View>
      <Card title="결제 정보">
        {quote && <InfoRow label="이사업체" value={quote.companyName} />}
        <InfoRow label="결제 금액" value={wonText(amount)} />
        <InfoRow label="결제 수단" value={method} />
        {paid && <InfoRow label="결제한 날" value={dayText(today)} />}
      </Card>
    </CardScreen>
  );
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 20, paddingTop: 42, paddingBottom: 24 },
  texts: { alignItems: 'center', gap: 4 },
  title: { ...font(20, 28, 'SemiBold'), textAlign: 'center' },
  description: { ...font(16, 24, 'Regular', '#666'), textAlign: 'center' },
});
