import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../api/axiosInstance';
import { RootStackParamList } from '../types/navigation';
import { useEstimate } from '../context/EstimateContext';
import KeyboardAvoider from '../components/common/KeyboardAvoider';
import { MobileHeader, PrimaryButton } from '../components/common/MobileUI';
import { emptyPhotoNotice } from '../components/ResultPage/emptyPhotos';
import PhotoPager from '../components/MainPage/PhotoPager';
import InventoryGroups from '../components/ResultPage/InventoryGroups';
import InventoryList from '../components/ResultPage/InventoryList';
import InventoryPhoto from '../components/ResultPage/InventoryPhoto';
import { entriesByPhoto } from '../components/ResultPage/observations';
import TruckSummary from '../components/ResultPage/TruckSummary';
import type { BoxType } from '../packing/boxSpecs';
import {
  addedBox, Entry, InventoryImage, Row, rowsFor, truckLabel,
} from '../components/ResultPage/inventory';
import { useFreshPhotos } from '../components/EstimatePage/useFreshPhotos';
import { photoKey } from '../utils/photoUrl';
import { useTruckEstimate } from '../components/ResultPage/useTruckEstimate';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

const FADE = 16;

export default function Result({ navigation }: Props) {
  const { requestData, setRequestData } = useEstimate();
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const [review, setReview] = useState(!!requestData?.loadPlan);
  const [closing, setClosing] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<Entry['furnitureId'] | null>(null);
  const [added, setAdded] = useState<Entry['furnitureId']>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scroll = useRef<ScrollView>(null);

  const estimateId = requestData?.estimateId;
  const photos = requestData?.images ?? [];
  const images: InventoryImage[] = requestData?.analysisResult?.data?.images ?? [];
  const entries = useMemo(() => images.flatMap(img => img.furnitureList ?? []), [images]);
  const views = useMemo(() => entriesByPhoto(images), [images]);
  const { urls, refresh: refreshPhotos } = useFreshPhotos(estimateId, images);
  const hasItems = entries.some(entry => entry.quantity > 0);
  const savedPlan = requestData?.loadPlan;
  const boxType = requestData?.boxType;
  const modelVersion = requestData?.analysisResult?.data.modelVersion;
  const reviewing = review && hasItems;
  const { estimate, calculating } = useTruckEstimate({
    enabled: reviewing, saved: savedPlan, entries, boxType, modelVersion,
  });
  const rows = rowsFor(grouped ? entries : views[current]?.furnitureList ?? [], grouped, true);
  const Inventory = grouped ? InventoryGroups : InventoryList;
  const hasBoxes = entries.some(entry => entry.type === 'box');
  const renamed = entries.some(entry => entry.displayName);
  const emptyNotice = emptyPhotoNotice(views);

  function onBack() {
    if (review) setReview(false);
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main');
  }

  useEffect(() => {
    if (!focused || !review) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setReview(false);
      return true;
    });
    return () => listener.remove();
  }, [focused, review]);

  function updateImages(change: (image: InventoryImage, index: number) => InventoryImage) {
    setRequestData(prev => {
      if (prev?.estimateId !== estimateId || !prev?.analysisResult) return prev;
      const original = prev.analysisResult;
      const next: InventoryImage[] = original.data.images.map(change);
      const items = next.flatMap(img => img.furnitureList ?? []).filter(entry => entry.quantity > 0);
      return {
        ...prev,
        analysisResult: { ...original, data: { ...original.data, images: next } },
        items: rowsFor(items, true).map(({ name, quantity }) => ({ name, quantity })),
        loadPlan: undefined,
        truckInfo: null,
      };
    });
  }

  function patchEntries(targets: Entry[], patch: Partial<Entry>) {
    const ids = new Set(targets.map(entry => entry.furnitureId));
    updateImages(img => ({
      ...img,
      furnitureList: (img.furnitureList ?? []).map(entry => ids.has(entry.furnitureId) ? { ...entry, ...patch } : entry),
    }));
  }

  async function changeQuantity(row: Row, delta: number) {
    if (busy || !estimateId) return;
    const target = row.entries.find(e => delta > 0 ? e.quantity < 100 : e.quantity > 0);
    if (!target) return;
    const { furnitureId } = target;
    const quantity = target.quantity + delta;
    setError('');
    try {
      if (typeof furnitureId === 'number') {
        setBusy(true);
        const { data } = await api.patch(`/api/v1/estimates/${estimateId}/furniture`, { furnitureId, quantity });
        if (data?.code && data.code !== 'OK') throw new Error('Quantity rejected');
      }
      patchEntries([target], { quantity });
    } catch {
      setError('수량을 변경하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  function addItem() {
    const box = addedBox(boxType);
    updateImages((img, index) => index === current ? { ...img, furnitureList: [...(img.furnitureList ?? []), box] } : img);
    setAdded(box.furnitureId);
    setSelected(box.furnitureId);
    requestAnimationFrame(() => scroll.current?.scrollToEnd());
  }

  function select(row: Row) {
    const id = row.entries[0].furnitureId;
    setSelected(prev => prev === id ? null : id);
  }

  function changeBox(type?: BoxType) {
    if (type === boxType) return;
    setRequestData(prev => prev && prev.estimateId === estimateId
      ? { ...prev, boxType: type, loadPlan: undefined, truckInfo: null } : prev);
  }

  function rememberPlan() {
    if (calculating || !estimate?.ready) return;
    const truckInfo = {
      type: estimate.trucks.map(t => truckLabel(t.type)).join(' + '),
      quantity: estimate.trucks.reduce((sum, truck) => sum + truck.quantity, 0),
    };
    setRequestData(prev => prev && prev.estimateId === estimateId
      ? { ...prev, loadPlan: estimate, truckInfo } : prev);
  }

  const editor = (
    <>
      <View style={styles.segment}>
        {['사진별 확인', '전체 목록'].map((label, i) => {
          const chosen = grouped === (i === 1);
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: chosen }}
              style={[styles.tab, chosen && styles.chosen]}
              onPress={() => {
                if (chosen) return;
                setGrouped(i === 1);
                setSelected(null);
                setCurrent(0);
                setAdded(undefined);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
            >
              <Text style={[styles.tabText, chosen && styles.chosenText]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!emptyNotice && <Text accessibilityRole="alert" style={styles.emptyNotice}>{emptyNotice}</Text>}
      <View style={styles.scrollArea}>
        <ScrollView
          ref={scroll} keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          {!grouped && (
            <PhotoPager
              count={images.length}
              onChange={index => { setCurrent(index); setSelected(null); }}
              renderPhoto={(index, width) => (
                <InventoryPhoto
                  width={width}
                  label={`${index + 1}번째 사진`}
                  image={{ ...views[index], imageUrl: urls[index] }}
                  local={photos.find(photo => photo.firebaseUri === photoKey(images[index].imageUrl)) ?? photos[index]}
                  onExpired={refreshPhotos}
                  selected={selected}
                  onSelect={select}
                />
              )}
            />
          )}
          <View style={styles.list}>
            {!grouped && rows.some(row => (row.entries[0].evidence?.observations.length ?? 0) > 1) && (
              <Text style={styles.notice}>같은 짐은 여러 장에 찍혀도 한 번만 세요.</Text>
            )}
            <Inventory
              rows={rows} selected={selected} onSelect={select}
              onChange={changeQuantity} busy={busy} grouped={grouped} autoFocusId={added}
              onRename={(row, value) => patchEntries(row.entries, { displayName: value })}
            />
            <Pressable accessibilityRole="button" style={styles.add} onPress={addItem}>
              <Image source={require('../../assets/figma/20618733bb0ca94c.svg')} style={{ width: 24, height: 24 }} />
              <Text style={styles.label}>추가</Text>
            </Pressable>
            {renamed && (
              <Text style={styles.notice}>
                {hasBoxes && '추가한 짐은 박스 단위로 계산해요. '}수정한 이름은 현재 견적 화면에서만 표시돼요.
              </Text>
            )}
          </View>
        </ScrollView>
        <LinearGradient colors={['#fff', '#ffffff00']} style={styles.fade} pointerEvents="none" />
      </View>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <View style={styles.footer} pointerEvents={busy ? 'none' : 'auto'}>
        <PrimaryButton label="다음" disabled={!hasItems} onPress={() => setReview(true)} />
      </View>
    </>
  );

  return (
    <KeyboardAvoider style={[styles.container, { paddingTop: top }]}>
      <View style={[styles.frame, { paddingBottom: Math.max(8, bottom) }]}>
        <MobileHeader title={review ? '분석 결과' : '이삿짐 확인'} step={2} onBack={onBack} onClose={() => setClosing(true)} />
        {!estimateId || !images.length ? (
          <View style={styles.empty}>
            <Text style={styles.title}>분석할 사진이 없어요</Text>
            <PrimaryButton label="사진 추가하기" onPress={() => navigation.replace('Upload')} />
          </View>
        ) : reviewing ? (
          <View style={styles.review}>
            {estimate && <TruckSummary
              estimate={estimate} automatic={!boxType} onChangeBox={changeBox} onEdit={() => setReview(false)}
              onChangeTransport={(entry, patch) => patchEntries([entry], patch)}
              onContinue={() => {
                if (calculating) return;
                rememberPlan();
                navigation.navigate('UserSelect', { estimateId });
              }}
            />}
            {calculating && (
              <View accessibilityRole="progressbar" aria-live="polite" style={styles.calculating}>
                <ActivityIndicator color="#ff480e" />
                <Text style={styles.description}>짐에 맞는 트럭을 계산하고 있어요</Text>
              </View>
            )}
          </View>
        ) : editor}
      </View>
      {closing && (
        <Modal transparent statusBarTranslucent animationType="fade" onRequestClose={() => setClosing(false)}>
          <View style={[styles.overlay, { paddingBottom: Math.max(10, bottom) }]}>
            <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={() => setClosing(false)} />
            <View style={styles.sheet}>
              <View style={{ gap: 8 }}>
                <Text style={styles.title}>견적 작성을 종료할까요?</Text>
                <Text style={styles.description}>
                  {renamed || hasBoxes
                    ? '분석 결과는 저장돼요. 견적을 요청하기 전에 앱을 종료하면 직접 추가한 박스와 수정한 이름은 사라져요.'
                    : '이삿짐과 분석 결과는 저장돼요\n나중에 이어서 견적을 알아볼 수 있어요'}
                </Text>
              </View>
              <View style={{ gap: 8 }}>
                <PrimaryButton label="작성 종료" disabled={busy} onPress={() => {
                  rememberPlan();
                  setClosing(false);
                  navigation.popTo('Main');
                }} />
                <Pressable accessibilityRole="button" style={styles.cancel} onPress={() => setClosing(false)}>
                  <Text style={[styles.label, { color: '#666' }]}>작성 화면으로 돌아가기</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </KeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  review: { flex: 1 },
  calculating: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  container: { flex: 1, backgroundColor: '#fff' },
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  segment: { marginHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: '#ebebeb', padding: 2, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  chosen: { backgroundColor: '#fff' },
  tabText: { color: '#444', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, letterSpacing: -0.15 },
  chosenText: { color: '#000', fontFamily: 'Pretendard-SemiBold' },
  emptyNotice: { marginTop: 8, marginHorizontal: 16, padding: 12, borderRadius: 16, backgroundColor: '#FFF0EC', color: '#AE381C', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, letterSpacing: -0.15 },
  scrollArea: { flex: 1 },
  // 스크롤한 사진이 탭 바로 아래에서 직각으로 잘려 보이지 않게 흐려지며 사라지게 한다.
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: FADE },
  scroll: { paddingTop: FADE, paddingBottom: 10, gap: 8 },
  list: { gap: 12, paddingHorizontal: 16 },
  footer: { paddingVertical: 8, paddingHorizontal: 16 },
  add: { height: 52, flexDirection: 'row', gap: 8, backgroundColor: '#0000000d', alignItems: 'center', justifyContent: 'center', borderRadius: 26 },
  label: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#000' },
  notice: { fontFamily: 'Pretendard-Regular', fontSize: 14, color: '#666', textAlign: 'center', lineHeight: 20 },
  error: { fontFamily: 'Pretendard-Regular', fontSize: 15, color: '#a22100', textAlign: 'center' },
  empty: { flex: 1, padding: 16, justifyContent: 'center', gap: 20 },
  overlay: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10, backgroundColor: '#0003' },
  // 안드로이드에서는 뒤 화면이 흐려지지 않아, 반투명하면 아래 '다음' 버튼이 비친다.
  sheet: { width: '100%', maxWidth: 540, alignSelf: 'center', padding: 16, paddingTop: 32, gap: 20, borderRadius: 40, backgroundColor: '#fff', boxShadow: '0 8px 48px #0004' },
  title: { color: '#000', fontSize: 24, lineHeight: 32, fontFamily: 'Pretendard-SemiBold', letterSpacing: -0.24, textAlign: 'center' },
  description: { fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, color: '#666', textAlign: 'center' },
  cancel: { height: 52, justifyContent: 'center', alignItems: 'center' },
});
