import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { type LocationInfo, type RequestData, useEstimate } from '../model/EstimateContext';
import { MobileHeader, PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { truckLabel } from '../../../domain/inventory/inventory';
import { PackingPreview } from '../../../widgets/truck-preview/PackingPreview';
import { BOX_SPECS } from '../../../domain/packing/boxSpecs';
import { canReview } from '../../../domain/moving/moveDetails';
import { clearMoveDraft } from '../../moving/model/moveDraft';
import { getMyUserId } from '../../../shared/session/tokenStorage';
import { submitMove } from '../api/moveApi';
import { quoteErrorText } from '../api/quoteApi';
import { fullDayText } from '../../../domain/moving/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'FinalEstimate'>;

function CardHeader({ title, editLabel = `${title} 정보 수정`, onEdit }: { title: string; editLabel?: string; onEdit: () => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={editLabel} onPress={onEdit}
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]} hitSlop={6}>
        <Text style={styles.editText}>정보 수정</Text>
      </Pressable>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={font(15, 22, 'Regular', '#666')}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const known = (value: boolean | null | undefined, yes: string, no: string) => value == null ? '확인 필요' : value ? yes : no;
const ladder = { REQUIRED: '필요', NOT_REQUIRED: '불필요' } as const;

function Place({ location, departure }: { location: LocationInfo; departure?: boolean }) {
  const { address, detailAddress, elevator, parking, ladderTruck } = location;
  const features = [
    `엘리베이터 ${known(elevator, '있음', '없음')}`,
    `트럭 주차 ${known(parking, '가능', '불가능')}`,
    `사다리차 ${ladder[ladderTruck as keyof typeof ladder] ?? '확인 필요'}`,
  ];
  return (
    <View style={styles.place}>
      <View style={styles.placeLabel}>
        <View style={[styles.marker, departure && styles.departure]} />
        <Text style={font(15, 20, 'SemiBold')}>{departure ? '출발지' : '도착지'}</Text>
      </View>
      <View style={styles.address}>
        <Text style={font(18, 26, 'Medium')}>{address}</Text>
        {!!detailAddress && <Text style={font(15, 22, 'Regular', '#666')}>{detailAddress}</Text>}
      </View>
      <View style={styles.tags}>
        {features.map(text => <Text key={text} style={styles.tag}>{text}</Text>)}
      </View>
    </View>
  );
}

export default function FinalEstimatePage({ navigation, route }: Props) {
  const { requestData, setRequestData, setSubmitted } = useEstimate();
  const draft = requestData?.estimateId === route.params?.estimateId ? requestData : null;
  const { estimateId, startLocation, endLocation, movingDate, movingTimes, loadPlan } = draft ?? {};
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const attempted = useRef<RequestData | null>(null);

  const trucks = loadPlan?.trucks ?? [];
  const box = loadPlan?.box;

  // 요청 중에 나가면 접수된 견적이 작성 중으로 남는다.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !submitting });
    if (!submitting) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => back.remove();
  }, [navigation, submitting]);

  const edit = (editStep: 'departure' | 'date') => {
    if (pending.current || !estimateId) return;
    navigation.replace('UserSelect', { estimateId, editStep });
  };

  const confirm = async () => {
    if (pending.current || !draft || !loadPlan?.ready) return;
    if (!canReview(draft)) {
      setError('주소와 이사 희망 일정을 다시 확인해 주세요.');
      return;
    }
    pending.current = true;
    setSubmitting(true);
    setError('');
    // 앞선 요청의 응답만 놓쳤고 내용이 그대로면, 서버에 저장된 내용과 지금 내용이 같다.
    const repeated = attempted.current === draft;
    attempted.current = draft;
    try {
      const saved = await submitMove(draft);
      if (!navigation.isFocused()) return;
      if (draft.estimateId) void clearMoveDraft(getMyUserId(), draft.estimateId);
      setSubmitted(saved || repeated ? draft : null);
      setRequestData(prev => prev?.estimateId === draft.estimateId ? null : prev);
      navigation.reset({ index: 1, routes: [{ name: 'Main' }, { name: 'EstimateOffers', params: route.params }] });
    } catch (failure) {
      setError(quoteErrorText(failure, '견적 요청을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'));
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.body}>
        <View pointerEvents={submitting ? 'none' : 'auto'}>
          <MobileHeader title="이사 정보 확인" step={6} onBack={() => edit('date')} onClose={() => navigation.popTo('Main')} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}
          pointerEvents={submitting ? 'none' : 'auto'}>
          <Text style={styles.title}>이사 정보를 확인해 주세요</Text>
          <View style={[styles.card, styles.places]}>
            <CardHeader title="이사 장소" onEdit={() => edit('departure')} />
            {startLocation && <Place location={startLocation} departure />}
            {startLocation && endLocation && <View style={styles.separator} />}
            {endLocation && <Place location={endLocation} />}
          </View>
          <View style={[styles.card, styles.infoCard]}>
            <CardHeader title="이사 희망 일정" onEdit={() => edit('date')} />
            <View>
              <Row label="날짜" value={fullDayText(movingDate) || '-'} />
              {!!movingTimes?.length && (
                <>
                  <View style={styles.separator} />
                  <Row label="희망 시간" value={movingTimes.join(' · ')} />
                </>
              )}
            </View>
          </View>
          <View style={[styles.card, styles.infoCard]}>
            <CardHeader title="이삿짐 정보" editLabel="이삿짐 정보 수정" onEdit={() => navigation.popTo('Result')} />
            <View>
              <Row label="필요한 트럭" value={trucks.map(t => `${truckLabel(t.type)} ${t.quantity}대`).join(' · ') || '업체 확인 필요'} />
              {!!box?.quantity && (
                <>
                  <View style={styles.separator} />
                  <Row label="필요한 박스" value={`${BOX_SPECS[box.type].name} ${box.quantity}개`} />
                </>
              )}
            </View>
          </View>
          {loadPlan && <PackingPreview plan={loadPlan} />}
        </ScrollView>
        <View style={styles.footer}>
          {!!error && <Text accessibilityLiveRegion="assertive" style={styles.error}>{error}</Text>}
          <PrimaryButton label={submitting ? '견적 요청 중' : '견적 요청하기'} onPress={confirm}
            disabled={submitting || !estimateId || !loadPlan?.ready} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f6f6' },
  body: { flex: 1, width: '100%', alignSelf: 'center', maxWidth: 600 },
  content: { paddingHorizontal: 16, paddingVertical: 16, gap: 16 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  card: { padding: 16, gap: 16, backgroundColor: '#fff', borderRadius: 20 },
  cardTitle: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  edit: { backgroundColor: '#0000000d', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  pressed: { opacity: 0.55 },
  editText: { color: '#444', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  places: { gap: 20, paddingBottom: 20 },
  place: { gap: 12 },
  placeLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  marker: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ff480e' },
  departure: { borderWidth: 3, borderColor: '#ff480e', backgroundColor: '#fff' },
  address: { gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { ...font(13, 18, 'Medium', '#444'), backgroundColor: '#f6f6f6', borderRadius: 8, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5 },
  infoCard: { gap: 4, paddingBottom: 4 },
  info: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 16 },
  infoValue: { ...font(17, 24, 'SemiBold'), flex: 1, textAlign: 'right' },
  separator: { height: 1, backgroundColor: '#0000000d' },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  error: { color: '#b52f00', fontFamily: 'Pretendard-Medium', textAlign: 'center', fontSize: 14 },
});
