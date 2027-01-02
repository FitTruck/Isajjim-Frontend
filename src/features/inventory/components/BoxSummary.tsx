import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BOX_SPECS, BOX_TYPES, BoxType } from '../../../domain/packing/boxSpecs';
import type { PackingFailure } from '../../../domain/packing/packSmallItems';
import { entryName, LoadPlan } from '../../../domain/inventory/inventory';

const reasons: Record<PackingFailure, string> = {
  TOO_LARGE: '박스 크기 초과',
  OVERWEIGHT: '무게 한도 초과',
  UNMEASURED: '포장 치수 또는 무게 미확인',
};

interface Props {
  estimate: LoadPlan;
  automatic: boolean;
  onChangeBox: (type?: BoxType) => void;
}

export default function BoxSummary({ estimate, automatic, onChangeBox }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { box, boxes, separate, clothing } = estimate;
  if (!box.quantity && !separate.length && !clothing.missing.length) return null;
  const { name, outerMm, verification } = BOX_SPECS[box.type];
  const packed = boxes.length + clothing.boxes.length;
  const manual = box.quantity - packed;
  const sizes = [outerMm.width, outerMm.depth, outerMm.height].map(n => n / 10).join(' × ');
  const excluded = new Map(separate.map(item => [item.sourceId, item.reason]));
  const provisional = verification.inner === 'assumed' || verification.maxWeight === 'assumed';

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.info} aria-live="polite">
          <Text style={styles.title}>{name} 박스 {box.quantity}개</Text>
          <Text style={styles.caption}>{automatic ? '자동 선택 · ' : ''}외경 {sizes}cm</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="박스 규격 변경"
          aria-expanded={expanded} onPress={() => setExpanded(!expanded)} style={styles.change}>
          <Text style={styles.action}>{expanded ? '접기' : '규격 변경'}</Text>
        </Pressable>
      </View>
      {expanded && (
        <View accessibilityRole="radiogroup" accessibilityLabel="박스 규격" style={styles.row}>
          {BOX_TYPES.map(type => {
            const chosen = type === box.type;
            return (
              <Pressable key={type} accessibilityRole="radio" aria-checked={chosen}
                onPress={() => onChangeBox(type)} style={[styles.option, chosen && styles.chosen]}>
                <Text style={[styles.action, chosen && styles.chosenText]}>{BOX_SPECS[type].name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {expanded && !automatic && (
        <Pressable accessibilityRole="button" onPress={() => onChangeBox()} style={styles.change}>
          <Text style={styles.action}>차량과 박스 다시 자동 선택</Text>
        </Pressable>
      )}
      {!!manual && (
        <Text style={styles.caption}>{packed
          ? `예상 포장 ${packed}개 · 직접 추가 ${manual}개`
          : '직접 추가한 박스는 규격을 바꿔도 수량이 같아요.'}</Text>
      )}
      {!!clothing.boxes.length && (
        <Text style={styles.caption}>
          옷은 {clothing.amount < 0.01 ? '0.01박스 미만' : `약 ${clothing.amount.toFixed(2)}박스 분량`}으로 추정해 {clothing.boxes.length}개를 포함했어요. 옷 무게는 확인되지 않았어요.
        </Text>
      )}
      {!!clothing.missing.length && (
        <Text style={styles.caption}>이 규격의 옷 포장량이 없어 다른 규격을 선택해 주세요.</Text>
      )}
      {!!excluded.size && estimate.cargo.map(entry => {
        const reason = excluded.get(entry.furnitureId);
        return reason && (
          <Text key={entry.furnitureId} style={styles.caption}>
            {entryName(entry)} {entry.quantity}개 별도 적재 · {reasons[reason]}
          </Text>
        );
      })}
      {provisional && (!!packed || !!separate.length) && (
        <Text style={styles.caption}>내경과 무게 한도는 실측 전 추정값이에요.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderColor: '#e6e6e6', borderRadius: 20, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { flex: 1, gap: 3 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 19, lineHeight: 26, color: '#000' },
  caption: { fontFamily: 'Pretendard-Regular', fontSize: 14, lineHeight: 20, color: '#666' },
  action: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, color: '#333' },
  change: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', backgroundColor: '#f4f4f4', borderRadius: 12 },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 12, backgroundColor: '#f4f4f4' },
  chosen: { backgroundColor: '#111' },
  chosenText: { color: '#fff', fontFamily: 'Pretendard-SemiBold' },
});
