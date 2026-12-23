import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SizeMm } from '../../packing/boxSpecs';
import type { TransportChoice } from '../../packing/transport';
import { entryName, rowsFor, type Entry, type LoadPlan } from './inventory';

interface Props {
  estimate: LoadPlan;
  onChange?: (entry: Entry, choice: TransportChoice) => void;
}

function dimensions(size: SizeMm) {
  return [size.width, size.depth, size.height].map(mm => Math.round(mm) / 10).join(' × ') + 'cm';
}

type Method = LoadPlan['transport']['choices'][number]['selected'];

function describe(method: Method, quantity: number) {
  if (method.id === 'WHOLE') return '그대로 싣기';
  if (method.id === 'FOLDED_CURTAIN') return `접어서 약 ${dimensions(method.parts[0].sizeMm)}`;
  const parts = method.parts.map(p => `${p.name} ${p.count * quantity}개`).join(' · ');
  return `${method.name} · ${parts}`;
}

export default function TransportSummary({ estimate, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { choices } = estimate.transport;
  const defaults = rowsFor(estimate.cargo.filter(item => item.dimensionSource === 'CATEGORY_DEFAULT'), true)
    .map(row => `${row.name} ${row.quantity}개`).join(' · ');
  const entries = new Map(estimate.cargo.map(entry => [entry.furnitureId, entry]));
  const changed = choices.filter(c => c.selected.id !== 'WHOLE');
  const details = expanded && onChange ? choices : changed;
  const editable = onChange && choices.length > 0;
  if (!editable && !changed.length && !defaults) return null;

  return (
    <View style={onChange ? styles.card : styles.lines}>
      {!!defaults && (
        <Text style={styles.note}>크기를 확인하지 못해 기본 치수로 계산했어요.{'\n'}{defaults}</Text>
      )}
      {editable && (
        <View style={styles.row}>
          <Text style={styles.title}>운반 방법</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="운반 방법 변경"
            aria-expanded={expanded} style={styles.toggle} onPress={() => setExpanded(!expanded)}>
            <Text style={styles.action}>{expanded ? '접기' : '방법 변경'}</Text>
          </Pressable>
        </View>
      )}
      {editable && !details.length && <Text style={styles.note}>접거나 분해하지 않고 그대로 실었어요.</Text>}
      {details.map(({ sourceId, selected, options }) => {
        const entry = entries.get(sourceId)!;
        const name = entryName(entry);
        const source = entry.dimensionSource === 'CATEGORY_DEFAULT' ? ' (기본 치수)' : '';
        const title = `${name} ${entry.quantity}개${source}`;
        if (!expanded || !onChange) {
          return <Text key={sourceId} style={styles.note}>{title} · {describe(selected, entry.quantity)}</Text>;
        }
        return (
          <View key={sourceId} style={styles.lines} accessibilityRole="radiogroup" accessibilityLabel={title}>
            <Text style={styles.name}>{title} · {dimensions(entry)}</Text>
            {entry.label === 'CURTAIN'
              ? <Text style={styles.note}>계산한 부피를 유지해 접고 박스와 따로 실어요. 커튼 봉은 포함하지 않아요.</Text>
              : <Text style={styles.note}>해당 제품을 원래 포장 크기로 옮길 때만 선택해 주세요. 같은 항목의 수량 전체에 적용해요.</Text>}
            {options.map(method => {
              const active = selected.id === method.id;
              return (
                <Pressable key={method.id} accessibilityRole="radio" aria-checked={active}
                  accessibilityLabel={`${name} ${method.name}`}
                  onPress={() => onChange(entry, method.id)} style={[styles.option, active && styles.active]}>
                  <View style={[styles.dot, active && styles.mark]} />
                  <View style={styles.body}>
                    <Text style={styles.action}>{method.name}</Text>
                    {method.id !== 'WHOLE' && method.parts.map(part => (
                      <Text key={part.name} style={styles.note}>
                        {part.name} {part.count * entry.quantity}개 · {dimensions(part.sizeMm)}
                      </Text>
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
      {changed.some(c => c.selected.id === 'FOLDED_CURTAIN') &&
        <Text style={styles.note}>커튼은 따로 실어요. 크기는 소재에 따라 달라져요.</Text>}
      {!onChange && changed.some(c => c.selected.id !== 'FOLDED_CURTAIN') &&
        <Text style={styles.note}>분해와 포장 방법은 이사업체와 별도로 확인해 주세요.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, borderColor: '#e6e6e6', borderRadius: 20, gap: 8 },
  lines: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 19, lineHeight: 26, color: '#111' },
  name: { fontFamily: 'Pretendard-SemiBold', fontSize: 15, lineHeight: 22, color: '#111' },
  action: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, color: '#222' },
  note: { fontFamily: 'Pretendard-Regular', fontSize: 14, lineHeight: 20, color: '#616161' },
  toggle: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 12, backgroundColor: '#f4f4f4' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46,
    paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#e6e6e6', borderRadius: 12 },
  body: { flex: 1, gap: 2 },
  active: { borderColor: '#222', backgroundColor: '#fafafa' },
  dot: { width: 17, height: 17, borderRadius: 9, borderWidth: 1, borderColor: '#aaa' },
  mark: { borderColor: '#222', borderWidth: 5 },
});
