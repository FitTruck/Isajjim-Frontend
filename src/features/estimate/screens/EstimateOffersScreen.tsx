import React, { useCallback, useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, CardScreen, GrayButton, InfoRow, TextButton } from '../../../widgets/app-shell/Cards';
import { brand, PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { getEstimate } from '../api/moveApi';
import { draftSummary, summaryOf, UNSET } from '../lib/moves';
import { PackingPreview } from '../../../widgets/truck-preview/PackingPreview';
import { useEstimate } from '../model/EstimateContext';
import { useLoad } from '../../../shared/hooks/useLoad';
import type { RootStackParamList } from '../../../shared/navigation/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'EstimateOffers'>;

export default function EstimateOffersPage({ navigation, route }: Props) {
  const { estimateId } = route.params;
  const { submitted } = useEstimate();
  const draft = submitted?.estimateId === estimateId ? submitted : null;
  const hasDraft = !!draft;
  const { data: estimate, failed, reload, start } = useLoad(useCallback(() => getEstimate(estimateId), [estimateId]));
  useEffect(() => hasDraft ? undefined : start(), [hasDraft, start]);

  const summary = draft ? draftSummary(draft) : estimate && summaryOf({ estimate });
  const schedule = [summary?.date, ...(draft?.movingTimes ?? [])].filter(Boolean).join(' · ');
  const goHome = () => navigation.popTo('Main');

  return (
    <CardScreen
      title="견적 받는 중" onBack={goHome}
      footer={(
        <>
          <PrimaryButton label="견적 내역 보기" onPress={() => navigation.navigate('MyEstimate')} />
          <TextButton label="홈으로" onPress={goHome} />
        </>
      )}
    >
      <View style={{ gap: 4 }}>
        <Text style={font(24, 32, 'SemiBold')}>맞는 이사업체를 찾고 있어요</Text>
        <Text style={font(15, 22, 'Regular', '#666')}>
          {'견적은 최대 5개까지 받을 수 있어요\n견적이 도착하면 알림으로 알려드려요'}
        </Text>
      </View>
      {draft?.loadPlan && <View style={styles.packing}><PackingPreview plan={draft.loadPlan} /></View>}
      <Card title="요청한 이사">
        {summary ? (
          <>
            <InfoRow label="이사 장소" value={`${summary.from || '출발지'} → ${summary.to || '도착지'}`} />
            <InfoRow label="이사 희망 일정" value={schedule || UNSET} />
            <InfoRow label="이삿짐" value={summary.belongings || UNSET} />
            <InfoRow label="예상 운반 차량" value={summary.vehicles || UNSET} />
          </>
        ) : failed ? (
          <>
            <Text style={font(15, 22, 'Regular', '#666')}>요청한 이사 정보를 불러오지 못했어요</Text>
            <GrayButton label="다시 시도" onPress={reload} />
          </>
        ) : <ActivityIndicator color={brand} accessibilityLabel="불러오는 중" />}
      </Card>
    </CardScreen>
  );
}

const styles = StyleSheet.create({
  packing: { backgroundColor: '#FFF', borderRadius: 20 },
});
