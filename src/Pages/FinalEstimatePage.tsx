import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { LocationInfo, useEstimate } from '../context/EstimateContext';
import { MobileHeader, PrimaryButton } from '../components/common/MobileUI';
import ImageViewerModal from '../components/common/ImageViewerModal';
import { curtainNotice, InventoryImage, rowsFor, truckLabel } from '../components/ResultPage/inventory';
import { PackingPreview } from '../components/ResultPage/PackingPreview';
import TransportSummary from '../components/ResultPage/TransportSummary';
import { BOX_SPECS } from '../packing/boxSpecs';
import { canReview, estimateItems, locationPayload } from '../components/UserSelectPage/moveDetails';
import api from '../api/axiosInstance';

type Props = NativeStackScreenProps<RootStackParamList, 'FinalEstimate'>;

function formatDate(date?: string | null) {
  if (!date) return '-';
  const [year, month, day] = date.split('-').map(Number);
  const weekday = '일월화수목금토'[new Date(year, month - 1, day).getDay()];
  return `${year}년 ${month}월 ${day}일 ${weekday}요일`;
}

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

function LocationRow({ location, departure }: { location: LocationInfo; departure?: boolean }) {
  const { address, detailAddress, elevator, parking, ladderTruck } = location;
  const features = [
    ['엘리베이터', elevator == null ? '확인 필요' : elevator ? '있음' : '없음'],
    ['트럭 주차', parking == null ? '확인 필요' : parking ? '가능' : '불가능'],
    ['사다리차', ladderTruck === 'REQUIRED' ? '필요' : ladderTruck === 'NOT_REQUIRED' ? '불필요' : '확인 필요'],
  ];
  return (
    <View style={styles.routeRow}>
      <View style={styles.connector}>
        <Image
          style={styles.marker} contentFit="contain"
          source={departure ? require('../../assets/figma/a011f19e42cdad7b.svg') : require('../../assets/figma/0f165da3864f3b6c.svg')}
        />
        {departure && <Image source={require('../../assets/figma/acfdd23ed0c619fc.svg')} style={styles.line} contentFit="fill" />}
      </View>
      <View style={[styles.locationInfo, departure && styles.departure]}>
        <View style={styles.lines}>
          <Text style={styles.caption}>{departure ? '출발지' : '도착지'}</Text>
          <Text style={styles.value}>{address}</Text>
          {!!detailAddress && <Text style={styles.detail}>{detailAddress}</Text>}
        </View>
        <View style={styles.row}>
          {features.map(([label, value]) => (
            <View key={label} style={styles.feature}>
              <Text style={styles.caption}>{label}</Text>
              <Text style={styles.featureValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function PhotoStrip({ images }: { images: InventoryImage[] }) {
  const [current, setCurrent] = useState<number | null>(null);
  const sources = images.map(image => image.imageUrl).filter(Boolean);
  if (!sources.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
        {sources.map((uri, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`사진 ${i + 1} 크게 보기`} onPress={() => setCurrent(i)}>
            <Image source={{ uri }} style={styles.photo} />
          </Pressable>
        ))}
      </ScrollView>
      {current != null && (
        <ImageViewerModal
          visible initialIndex={current} count={sources.length} onClose={() => setCurrent(null)}
          renderImage={(i, width, height) => <Image source={{ uri: sources[i] }} style={{ width, height }} contentFit="contain" />}
        />
      )}
    </>
  );
}

export default function FinalEstimatePage({ navigation, route }: Props) {
  const { requestData, setRequestData } = useEstimate();
  const draft = requestData?.estimateId === route.params?.estimateId ? requestData : null;
  const { estimateId, startLocation, endLocation, movingDate, movingTimes, loadPlan } = draft ?? {};
  const [expanded, setExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  const images: InventoryImage[] = draft?.analysisResult?.data.images ?? [];
  const entries = loadPlan?.cargo ?? [];
  const curtain = loadPlan && curtainNotice(loadPlan);
  const rows = useMemo(() => rowsFor(entries, true), [entries]);
  const trucks = loadPlan?.trucks ?? [];
  const box = loadPlan?.box;

  const edit = (editStep: 'departure' | 'date') => {
    if (pending.current || !estimateId) return;
    navigation.replace('UserSelect', { estimateId, editStep });
  };

  const confirm = async () => {
    if (pending.current || !estimateId || !loadPlan?.ready) return;
    if (!canReview(draft)) {
      setError('주소와 이사 희망 일정을 다시 확인해 주세요.');
      return;
    }
    pending.current = true;
    setSubmitting(true);
    setError('');
    try {
      const path = `/api/v1/estimates/${estimateId}`;
      // EstimateUpdateRequest takes a calendar date. The preferred slots remain in the local draft.
      const details = await api.patch(path, {
        date: movingDate,
        startLocation: locationPayload(startLocation),
        endLocation: locationPayload(endLocation),
      });
      if (details.data?.code && details.data.code !== 'OK') throw new Error('Estimate rejected');
      const items = await api.patch(`${path}/items`, { items: estimateItems(loadPlan) });
      if (items.data?.code && items.data.code !== 'OK') throw new Error('Items rejected');
      if (!navigation.isFocused()) return;
      setRequestData(prev => prev?.estimateId === estimateId ? null : prev);
      navigation.reset({ index: 1, routes: [{ name: 'Main' }, { name: 'EstimateOffers' }] });
    } catch {
      setError('견적 요청을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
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
              <Text style={styles.value}>{formatDate(movingDate)}</Text>
              <Text style={styles.sub}>{movingTimes?.join(' · ')}</Text>
              <Text style={styles.caption}>견적서에는 날짜만 전송돼요. 희망 시간은 업체와 협의해 주세요.</Text>
            </View>
          </View>
          <View style={styles.card}>
            <CardHeader title="이삿짐" onEdit={() => navigation.popTo('Result')} />
            <View style={styles.lines}>
              <Text style={styles.sub}>예상 운반 차량</Text>
              <Text style={styles.value}>{trucks.map(t => `${truckLabel(t.type)} ${t.quantity}대`).join(' · ') || '업체 확인 필요'}</Text>
              <Text style={styles.caption}>{curtain ?? '실제 필요한 차량은 이사업체에서 확인 후 결정해요'}</Text>
              {loadPlan && <TransportSummary estimate={loadPlan} />}
              {!!box?.quantity && <Text style={styles.value}>{BOX_SPECS[box.type].name} 박스 {box.quantity}개</Text>}
              {!!loadPlan?.clothing.boxes.length && (
                <Text style={styles.caption}>옷 포장 {loadPlan.clothing.boxes.length}개는 실측 전 추정치이며 무게는 확인되지 않았어요.</Text>
              )}
            </View>
            <View style={styles.separator} />
            <View style={styles.row}>
              <Text style={styles.sectionTitle}>적재 목록</Text>
              <Text style={styles.note}>{rows.length}종 · {rows.reduce((total, item) => total + item.quantity, 0)}개</Text>
            </View>
            {(expanded ? rows : rows.slice(0, 4)).map(row => (
              <View style={styles.row} key={row.name}>
                <Text style={styles.item}>{row.name}</Text>
                <Text style={styles.count}>{row.quantity}개</Text>
              </View>
            ))}
            {expanded && <PhotoStrip images={images} />}
            <Pressable
              accessibilityRole="button" accessibilityState={{ expanded }}
              style={[styles.row, styles.more]} onPress={() => setExpanded(!expanded)}
            >
              <Text style={styles.moreText}>{expanded ? '이삿짐 접기' : '이삿짐 전체 보기'}</Text>
              <Image source={require('../../assets/figma/4e4933bd4187dab1.svg')}
                style={[styles.chevron, expanded && styles.up]} />
            </Pressable>
          </View>
          {loadPlan && <PackingPreview entries={entries} packing={loadPlan.packing} />}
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
  routeRow: { flexDirection: 'row', gap: 8 },
  connector: { width: 18 },
  marker: { width: 12, height: 18 },
  line: { width: 12, flex: 1, marginVertical: -4 },
  locationInfo: { flex: 1, gap: 12 },
  departure: { paddingBottom: 20 },
  lines: { gap: 4 },
  caption: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, color: '#666', letterSpacing: -0.13 },
  value: { fontFamily: 'Pretendard-Medium', fontSize: 18, lineHeight: 26, letterSpacing: -0.18 },
  detail: { fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 22, color: '#666', letterSpacing: -0.15 },
  feature: { flex: 1, gap: 2 },
  featureValue: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  note: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  sub: { color: '#444', fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  sectionTitle: { fontFamily: 'Pretendard-SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.18 },
  separator: { height: 1, backgroundColor: '#0000000d' },
  item: { flex: 1, fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, color: '#444', letterSpacing: -0.16 },
  count: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 24, letterSpacing: -0.16 },
  photos: { gap: 8 },
  photo: { width: 92, height: 92, borderRadius: 12 },
  more: { marginHorizontal: -16, paddingHorizontal: 16, borderTopColor: '#0000000d', borderTopWidth: 1, paddingTop: 16 },
  moreText: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, color: '#666' },
  chevron: { width: 20, height: 20 },
  up: { transform: [{ rotate: '-90deg' }] },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  error: { color: '#b52f00', fontFamily: 'Pretendard-Medium', textAlign: 'center', fontSize: 14 },
});
