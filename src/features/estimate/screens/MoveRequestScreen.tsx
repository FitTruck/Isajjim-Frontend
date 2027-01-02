import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BelongingsCard, Card, CardScreen, LocationRow } from '../../../widgets/app-shell/Cards';
import { PageLoading, PageState } from '../../../shared/ui/PageState';
import { font } from '../../../shared/theme/typography';
import { useQuoteRequest } from '../../payment/hooks/useQuoteRequest';
import { AgreementCard } from '../components/AgreementCard';
import { useEstimate } from '../model/EstimateContext';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { belongingsOf, fullDayText, vehicleText } from '../../../domain/moving/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'MoveRequest'>;

export default function MoveRequestPage({ navigation, route }: Props) {
  const { quoteRequestId, partnerId, roomId } = route.params;
  const { request, estimate, status, reload } = useQuoteRequest(quoteRequestId, true);
  const { submitted } = useEstimate();
  const times = request && submitted?.estimateId === request.estimateId && submitted.movingDate === request.movingDate
    ? submitted.movingTimes?.join(' · ') : undefined;
  const quote = request?.quotes.find(item => item.partnerId === partnerId);
  const { startLocation, endLocation } = estimate ?? {};
  return (
    <CardScreen title="내 요청사항" onBack={() => navigation.goBack()}>
      {request && estimate ? (
        <>
          {startLocation && endLocation && (
            <Card title="이사 장소">
              <View>
                <LocationRow departure location={startLocation} />
                <LocationRow location={endLocation} />
              </View>
            </Card>
          )}
          <Card title="이사 희망 일정">
            <View style={{ gap: 4 }}>
              <Text style={font(18, 26, 'Medium')}>{fullDayText(request.movingDate)}</Text>
              {!!times && <Text style={font(15, 22, 'Regular', '#444')}>{times}</Text>}
            </View>
          </Card>
          <BelongingsCard vehicles={vehicleText(estimate.items) || '확인 필요'} items={belongingsOf(estimate)} />
          {quote && <AgreementCard key={quote.quoteId} roomId={roomId} quote={quote} since={request.createdDate} />}
        </>
      ) : status === 'loading' ? <PageLoading /> : (
        <PageState title="요청사항을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" action="다시 시도" onAction={reload} />
      )}
    </CardScreen>
  );
}
