import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { type RequestData, useEstimate } from '../context/EstimateContext';
import { MobileHeader, PrimaryButton } from '../components/common/MobileUI';
import { LocationRow, PhotoStrip } from '../components/common/Cards';
import { curtainNotice, rowsFor, truckLabel } from '../components/ResultPage/inventory';
import { PackingPreview } from '../components/ResultPage/PackingPreview';
import TransportSummary from '../components/ResultPage/TransportSummary';
import { BOX_SPECS } from '../packing/boxSpecs';
import { canReview } from '../components/UserSelectPage/moveDetails';
import { clearMoveDraft } from '../components/UserSelectPage/moveDraft';
import { getMyUserId } from '../auth/tokenStorage';
import { submitMove } from '../components/EstimatePage/moveApi';
import { useFreshPhotos } from '../components/EstimatePage/useFreshPhotos';
import { quoteErrorText } from '../api/quoteApi';
import { fullDayText } from '../utils/moveText';

type Props = NativeStackScreenProps<RootStackParamList, 'FinalEstimate'>;

function CardHeader({ title, onEdit }: { title: string; onEdit: () => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title} 정보 수정`} onPress={onEdit}
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]} hitSlop={6}>
        <Text style={styles.editText}>정보 수정</Text>
      </Pressable>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

export default function FinalEstimatePage({ navigation, route }: Props) {
  const { requestData, setRequestData, setSubmitted } = useEstimate();
  const draft = requestData?.estimateId === route.params?.estimateId ? requestData : null;
  const { estimateId, startLocation, endLocation, movingDate, movingTimes, loadPlan } = draft ?? {};
  const [expanded, setExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const attempted = useRef<RequestData | null>(null);

  const { urls, refresh: refreshPhotos } = useFreshPhotos(estimateId, draft?.analysisResult?.data.images ?? []);
  const entries = loadPlan?.cargo ?? [];
  const curtain = loadPlan && curtainNotice(loadPlan);
  const rows = useMemo(() => rowsFor(entries, true), [entries]);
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
          <View style={styles.intro}>
            <Text style={styles.title}>이사 정보를 확인해 주세요</Text>
            <Text style={styles.note}>입력한 내용을 확인하고 견적을 요청해 주세요</Text>
          </View>
          <View style={styles.card}>
            <CardHeader title="이사 장소" onEdit={() => edit('departure')} />
            <View>
              {startLocation && <LocationRow location={startLocation} departure />}
              {endLocation && <LocationRow location={endLocation} />}
            </View>
          </View>
          <View style={styles.card}>
            <CardHeader title="이사 희망 일정" onEdit={() => edit('date')} />
            <View style={styles.lines}>
              <Text style={styles.value}>{fullDayText(movingDate) || '-'}</Text>
              <Text style={styles.sub}>{movingTimes?.join(' · ')}</Text>
              <Text style={styles.caption}>견적서에는 날짜만 전송돼요. 희망 시간은 업체와 협의해 주세요.</Text>
            </View>
          </View>
          <View style={styles.card}>
            <CardHeader title="이삿짐" onEdit={() => navigation.popTo('Result')} />
            <View style={styles.facts}>
              <Fact label="예상 차량" value={trucks.map(t => `${truckLabel(t.type)} ${t.quantity}대`).join(' · ') || '업체 확인 필요'} />
              {!!box?.quantity && <Fact label="박스" value={`${BOX_SPECS[box.type].name} ${box.quantity}개`} />}
              <Fact label="짐" value={`${rows.length}종 · ${rows.reduce((total, item) => total + item.quantity, 0)}개`} />
            </View>
            <Text style={styles.caption}>{curtain ?? '실제 필요한 차량은 이사업체에서 확인 후 결정해요'}</Text>
            <View style={styles.separator} />
            {(expanded ? rows : rows.slice(0, 4)).map(row => (
              <View style={styles.row} key={row.name}>
                <Text style={styles.item}>{row.name}</Text>
                <Text style={styles.count}>{row.quantity}개</Text>
              </View>
            ))}
            {expanded && loadPlan && (
              <View style={styles.lines}>
                <TransportSummary estimate={loadPlan} />
                {!!loadPlan.clothing.boxes.length && (
                  <Text style={styles.caption}>옷 포장 {loadPlan.clothing.boxes.length}개는 실측 전 추정치이며 무게는 확인되지 않았어요.</Text>
                )}
              </View>
            )}
            {expanded && <PhotoStrip urls={urls.filter(Boolean)} onExpired={refreshPhotos} />}
            <Pressable
              accessibilityRole="button" accessibilityState={{ expanded }}
              style={[styles.row, styles.more]} onPress={() => setExpanded(!expanded)}
            >
              <Text style={styles.moreText}>{expanded ? '이삿짐 접기' : '이삿짐과 운반 방법 모두 보기'}</Text>
              <Image source={require('../../assets/figma/4e4933bd4187dab1.svg')}
                style={[styles.chevron, expanded && styles.up]} />
            </Pressable>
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
  intro: { gap: 6 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  card: { padding: 16, gap: 16, backgroundColor: '#fff', borderRadius: 20 },
  cardTitle: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  edit: { backgroundColor: '#0000000d', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  pressed: { opacity: 0.55 },
  editText: { color: '#444', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  lines: { gap: 4 },
  caption: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, color: '#666', letterSpacing: -0.13 },
  value: { fontFamily: 'Pretendard-Medium', fontSize: 18, lineHeight: 26, letterSpacing: -0.18 },
  note: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  sub: { color: '#444', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  facts: { gap: 10 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 },
  factLabel: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 24, letterSpacing: -0.15 },
  factValue: { flex: 1, textAlign: 'right', fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  separator: { height: 1, backgroundColor: '#0000000d' },
  item: { flex: 1, fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#444', letterSpacing: -0.16 },
  count: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, letterSpacing: -0.16 },
  more: { marginHorizontal: -16, paddingHorizontal: 16, borderTopColor: '#0000000d', borderTopWidth: 1, paddingTop: 16 },
  moreText: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, color: '#666' },
  chevron: { width: 20, height: 20 },
  up: { transform: [{ rotate: '-90deg' }] },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  error: { color: '#b52f00', fontFamily: 'Pretendard-Medium', textAlign: 'center', fontSize: 14 },
});
