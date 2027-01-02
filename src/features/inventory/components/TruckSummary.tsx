import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import type { BoxType } from '../../../domain/packing/boxSpecs';
import { PackingHandle, PackingPreview } from '../../../widgets/truck-preview/PackingPreview';
import BoxSummary from './BoxSummary';
import TransportSummary, { type ChangeTransport } from './TransportSummary';
import { WORK_CLEARANCE_CM, WORK_VOLUME_RATIO } from '../../../domain/bin-packing/constants';
import InventoryGroups from '../../../widgets/truck-preview/InventoryGroups';
import { curtainNotice, describeTrucks, type LoadPlan, loadRows, ownedRows, packingCaption, rowsFor, truckLabel } from '../../../domain/inventory/inventory';

interface Props {
  estimate: LoadPlan;
  automatic: boolean;
  onChangeBox: (type?: BoxType) => void;
  onChangeTransport: ChangeTransport;
  onEdit: () => void;
  onContinue: () => void;
}

export default function TruckSummary({ estimate, automatic, onChangeBox, onChangeTransport, onEdit, onContinue }: Props) {
  const preview = useRef<PackingHandle>(null);
  const { trucks, unplaced, unmeasured } = estimate;
  const rows = loadRows(estimate);
  // 포장 박스는 담은 짐과 겹치므로 합계에 넣지 않고 따로 알려 준다.
  const owned = ownedRows(estimate.belongings);
  const packedBoxes = estimate.boxes.length + estimate.clothing.boxes.length;
  const incomplete = !estimate.ready;
  const missing = rowsFor(unmeasured.filter(e => e.label !== 'CLOTHING'), true)
    .map(row => `${row.name} ${row.quantity}개`).join(', ');
  const description = describeTrucks(trucks);
  const large = estimate.transport.units.some(({ sizeMm: s }) => Math.max(s.width, s.height, s.depth) > 1000);
  const curtain = curtainNotice(estimate);

  return (
    <>
      <ScrollView contentContainerStyle={styles.wrapper}>
        <Text style={styles.heading}>
          {incomplete ? '적재를 확인할 수 없는 짐이 있어요' : `${description}가\n필요할 것으로 예상돼요`}
        </Text>
        <View style={styles.recommendation}>
          {!!estimate.packing.tightFit && (
            <Text style={styles.label}>{truckLabel(estimate.packing.tightFit)}은 작업 여유가 부족해요.</Text>
          )}
          <Text style={styles.description}>
            적재함의 폭·길이·높이에 각각 {WORK_CLEARANCE_CM}cm, 전체 부피에 최소 {Math.round(100 * (1 - WORK_VOLUME_RATIO))}%의 여유를 두었어요.
            {' '}무게는 추정치예요. 운임표가 없어 차량과 박스의 상대 비용을 비교했어요.
          </Text>
        </View>
        <BoxSummary estimate={estimate} automatic={automatic} onChangeBox={onChangeBox} />
        <TransportSummary estimate={estimate} onChange={onChangeTransport} />
        {(incomplete || !!curtain || !estimate.transport.choices.length) && <View style={styles.recommendation}>
          <Text style={styles.label}>{incomplete ? '이삿짐 목록을 확인해 주세요'
            : curtain ? '접지 않은 커튼이 있어요'
            : large ? '포장이사를 추천해요' : '운반 전 포장을 확인해 주세요'}</Text>
          <Text style={styles.description}>
            {incomplete ? [
              missing && `${missing}의 크기를 측정하지 못했어요.`,
              unmeasured.some(e => e.label === 'CLOTHING') && '옷 포장량을 확인할 수 없어요.',
              unplaced && `짐 ${unplaced}개는 크기·무게와 작업 여유를 고려하면 실을 수 없어요.`,
            ].filter(Boolean).join(' ')
              : curtain ?? (large ? '큰 가구와 가전이 포함되어 있어 포장과 운반을 맡기는 방식이 좋아요'
              : '작은 짐은 종류별로 박스에 담고 깨지기 쉬운 물건은 따로 표시해 주세요')}
          </Text>
        </View>}
        <PackingPreview plan={estimate} ref={preview} />
        {!!rows.length && (
          <View style={styles.inventory}>
            <View style={styles.listHeading}>
              <Text accessibilityRole="header" style={styles.listTitle}>이삿짐 목록</Text>
              <Text style={styles.description}>{owned.length}종 · {owned.reduce((sum, row) => sum + row.quantity, 0)}개</Text>
              {!!packedBoxes && <Text style={styles.boxes}>포장 박스 {packedBoxes}개</Text>}
            </View>
            <InventoryGroups rows={rows} selected={null} captionOf={row => packingCaption(row, estimate)}
              onSelect={row => preview.current?.show(row)} />
          </View>
        )}
      </ScrollView>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" style={styles.edit} onPress={onEdit}>
          <LinearGradient colors={['#fff', '#eee', '#fff']} locations={[0, 0.24, 1]} style={styles.face}>
            <Text style={styles.label}>수정</Text>
          </LinearGradient>
        </Pressable>
        <View style={{ flex: 1 }}>
          <PrimaryButton label="저장하고 계속" disabled={incomplete} onPress={onContinue} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: { padding: 16, paddingTop: 8, gap: 16 },
  heading: { fontSize: 28, lineHeight: 36, letterSpacing: -0.28, fontFamily: 'Pretendard-Bold', color: '#000' },
  recommendation: { paddingVertical: 14, paddingHorizontal: 16, gap: 4, backgroundColor: '#f6f6f6', borderRadius: 20 },
  label: { fontSize: 17, lineHeight: 24, letterSpacing: -0.17, fontFamily: 'Pretendard-SemiBold', color: '#000' },
  description: { fontSize: 15, lineHeight: 22, letterSpacing: -0.15, fontFamily: 'Pretendard-Regular', color: '#666' },
  inventory: { gap: 8 },
  listHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  boxes: { fontSize: 15, lineHeight: 22, letterSpacing: -0.15, fontFamily: 'Pretendard-SemiBold', color: '#000' },
  listTitle: { flexGrow: 1, fontSize: 20, lineHeight: 28, letterSpacing: -0.2, fontFamily: 'Pretendard-SemiBold', color: '#000' },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  edit: { flex: 1 },
  face: { borderColor: '#ddd', borderWidth: 0.5, borderRadius: 26, height: 52, justifyContent: 'center', alignItems: 'center' },
});
