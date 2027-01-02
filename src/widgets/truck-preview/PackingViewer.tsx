import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AISLE_CM, TRUCK_PRESETS } from '../../domain/bin-packing/constants';
import { brand, RoundButton } from '../app-shell/MobileUI';
import Space3D from '../truck-simulation/LazySpace3D';
import { describeTrucks, LoadPlan, packingCaption, Row } from '../../domain/inventory/inventory';
import InventoryGroups from './InventoryGroups';
import { highlightFor } from './loadHighlight';
import { loadingGuide } from './loadingGuide';
import TruckDiagram from './TruckDiagram';

interface Props {
  plan: LoadPlan;
  rows: Row[];
  initial: Row | null;
  use3D: boolean;
  onClose: () => void;
}

function cargoSpace(trucks: LoadPlan['trucks']) {
  if (trucks.length !== 1) return '트럭을 나란히 보여드려요';
  const { width, depth, height } = TRUCK_PRESETS[trucks[0].type];
  return `적재함 폭 ${width} · 길이 ${depth} · 높이 ${height}cm`;
}

export default function PackingViewer({ plan, rows, initial, use3D, onClose }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const list = useRef<ScrollView>(null);
  const positioned = useRef(!initial);
  const idOf = (row: Row | null) => row?.entries[0].furnitureId ?? null;
  const [selected, setSelected] = useState(() => idOf(initial));
  const [showOrder, setShowOrder] = useState(false);
  const order = useMemo(() => loadingGuide(plan), [plan]);
  const highlight = useMemo(() => {
    const row = rows.find(r => idOf(r) === selected);
    return row ? highlightFor(row, plan) : null;
  }, [rows, selected, plan]);
  const itemIds = highlight?.itemIds.size ? highlight.itemIds : null;
  const { trucks } = plan.packing;

  // 고르고 들어온 짐이 보이도록 처음 한 번만 목록을 옮긴다.
  function positionList(y: number) {
    if (positioned.current) return;
    positioned.current = true;
    list.current?.scrollTo({ y, animated: false });
  }

  return (
    <View style={[styles.container, { paddingTop: top }]}>
      <View style={styles.frame}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>예상 적재 모습</Text>
          <View style={styles.close}><RoundButton label="닫기" icon="close" onPress={onClose} /></View>
        </View>
        <View style={styles.info}>
          <View style={styles.truckInfo}>
            <Text style={styles.truck}>{describeTrucks(plan.trucks)}</Text>
            <Text style={styles.caption}>{cargoSpace(plan.trucks)}</Text>
          </View>
          {!!order.length && (
            <Pressable accessibilityRole="button" aria-expanded={showOrder} style={styles.toggle}
              onPress={() => {
                setShowOrder(!showOrder);
                list.current?.scrollTo({ y: 0, animated: false });
              }}>
              <Text style={styles.message}>{showOrder ? '싣는 순서 접기' : '싣는 순서 보기'}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.scene}>
          {use3D ? (
            <Space3D
              furniture={plan.cargo} packing={plan.packing} instantResult={!!initial}
              highlightedItemIds={itemIds} pins={highlight?.pins}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.diagrams}>
              {trucks.map((truck, index) => (
                <View key={index}>
                  {trucks.length > 1 && <Text style={styles.caption}>{index + 1}번 트럭</Text>}
                  <View style={styles.diagram}>
                    <TruckDiagram truck={truck} entries={plan.cargo} highlight={itemIds} pins={highlight?.pins} />
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
        <View style={styles.notice} aria-live="polite">
          {highlight ? (
            <View style={styles.bar}>
              <Text numberOfLines={2} style={[styles.message, styles.grow]}>{highlight.message}</Text>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setSelected(null)}>
                <Text style={[styles.message, styles.reset]}>전체 보기</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.hint}>
              {use3D ? '손가락으로 돌리거나 벌려서 볼 수 있어요' : '이 기기에서는 계산한 배치를 그림으로 보여드려요'}
            </Text>
          )}
        </View>
        <ScrollView
          ref={list} style={styles.list}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(16, bottom) }}
        >
          {showOrder && (
            <View style={styles.order}>
              <Text accessibilityRole="header" style={styles.truck}>싣는 순서</Text>
              {order.map(({ name, quantity, aisle }, index) => (
                <Text key={index} style={styles.message}>
                  {index + 1}. {name}{quantity > 1 && ` ${quantity}개`}
                  {aisle && <Text style={styles.caption}> · 들일 때 한쪽 통로 {AISLE_CM}cm 이상</Text>}
                </Text>
              ))}
            </View>
          )}
          <InventoryGroups rows={rows} selected={selected} onSelectedLayout={positionList}
            captionOf={row => packingCaption(row, plan)}
            onSelect={row => setSelected(current => current === idOf(row) ? null : idOf(row))} />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  header: { height: 64, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: 16, top: 8 },
  title: { fontSize: 20, fontFamily: 'Pretendard-SemiBold', lineHeight: 28, letterSpacing: -0.2, color: '#000' },
  info: { paddingHorizontal: 16, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  truckInfo: { flex: 1, gap: 2 },
  toggle: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#f6f6f6' },
  order: { marginBottom: 12, padding: 16, gap: 6, borderRadius: 20, backgroundColor: '#f6f6f6' },
  truck: { fontSize: 18, fontFamily: 'Pretendard-SemiBold', lineHeight: 26, letterSpacing: -0.18, color: '#000' },
  caption: { fontFamily: 'Pretendard-Regular', fontSize: 14, lineHeight: 20, letterSpacing: -0.14, color: '#666' },
  scene: { flex: 1, minHeight: 200 },
  diagrams: { flexGrow: 1, padding: 16, gap: 16, justifyContent: 'center' },
  diagram: { width: '100%', aspectRatio: 1.25 },
  notice: { minHeight: 60, paddingHorizontal: 16, justifyContent: 'center' },
  bar: { minHeight: 44, borderRadius: 14, backgroundColor: '#f6f6f6', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  message: { fontFamily: 'Pretendard-SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: -0.14, color: '#000' },
  grow: { flex: 1 },
  reset: { color: brand },
  hint: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, color: '#666', textAlign: 'center' },
  list: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
