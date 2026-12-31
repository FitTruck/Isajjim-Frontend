import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Entry, Row } from './inventory';
import { measured } from '../../packing/packSmallItems';

export interface InventoryListProps {
  rows: Row[];
  selected: Entry['furnitureId'] | null;
  onSelect: (row: Row) => void;
  onRename?: (row: Row, name: string) => void;
  onChange?: (row: Row, delta: number) => void;
  busy?: boolean;
  grouped?: boolean;
  autoFocusId?: Entry['furnitureId'];
}

function observationCaption(row: Row) {
  const entry = row.entries[0];
  if (entry.fixedFixture && row.quantity === 0) {
    return '고정 시설물 · 견적에서 제외\n가져가려면 +를 눌러 주세요.';
  }
  const views = entry.evidence?.observations;
  const prefix = entry.dimensionSource === 'CATEGORY_DEFAULT' ? '기본 치수 · ' : '';
  if (!views?.length && !prefix) return '';
  const size = measured(entry)
    ? prefix + [entry.width, entry.depth, entry.height].map(mm => Math.round(mm) / 10).join('×') + 'cm'
    : views?.[0]?.clothing ? '의류 포장량 추정' : entry.label === 'CLOTHING' ? '의류 포장량 미확인' : '크기 미측정';
  return views && views.length > 1 && row.entries.length === 1 ? size + ' · 사진 ' + views.length + '장' : size;
}

function QuantityButton({ disabled, label, icon, onPress }: {
  disabled: boolean; label: string; icon: number; onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={5}
      onPress={onPress} style={({ pressed }) => [styles.stepper, (disabled || pressed) && styles.dim]}
    >
      <Image source={icon} style={styles.icon} />
    </Pressable>
  );
}

function EditableName({ name, autoFocus, onFocus, onRename }: {
  name: string; autoFocus: boolean; onFocus: () => void; onRename: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextInput
      style={[styles.text, styles.input]}
      accessibilityLabel={`${name} 이름 수정`}
      value={draft ?? name}
      onChangeText={setDraft}
      onFocus={onFocus}
      autoFocus={autoFocus}
      selectTextOnFocus={autoFocus}
      onBlur={() => {
        const value = draft?.trim();
        if (value && value !== name) onRename(value);
        setDraft(null);
      }}
      maxLength={32}
      selectionColor="#ff480e"
      returnKeyType="done"
    />
  );
}

export default function InventoryList({ rows, selected, onSelect, onChange, onRename, busy, grouped, autoFocusId }: InventoryListProps) {
  const decrease = grouped ? require('../../../assets/figma/6bff435758324ea4.svg') : require('../../../assets/figma/997e17af549319ce.svg');
  const increase = grouped ? require('../../../assets/figma/a38639f8277d2418.svg') : require('../../../assets/figma/d06dfed5c40ab910.svg');

  return (
    <View style={styles.list}>
      {!onChange && (
        <View style={styles.heading}>
          <Text style={styles.title}>이삿짐 목록</Text>
          <Text style={styles.count}>{rows.length}종 · {rows.reduce((sum, row) => sum + row.quantity, 0)}개</Text>
        </View>
      )}
      {!rows.length && <Text style={styles.empty}>인식된 이삿짐이 없어요</Text>}
      {rows.map((row, i) => {
        const id = row.entries[0].furnitureId;
        const active = row.entries.some(entry => entry.furnitureId === selected);
        const editable = grouped || typeof id === 'string';
        const caption = onChange && observationCaption(row);
        const badge = (
          <View style={[styles.badge, { backgroundColor: row.color + '29' }]}>
            <Text style={[styles.number, { color: row.color }]}>{row.number}</Text>
          </View>
        );
        return (
          <React.Fragment key={id}>
            {i !== 0 && <View style={styles.rule} />}
            <View style={[styles.row, active && styles.highlight]}>
              {editable && onRename ? (
                <>
                  {badge}
                  <View style={styles.details}>
                    <EditableName
                      name={row.name}
                      autoFocus={id === autoFocusId}
                      onFocus={() => { if (!active) onSelect(row); }}
                      onRename={value => onRename(row, value)}
                    />
                    {!!caption && <Text style={styles.caption}>{caption}</Text>}
                  </View>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button" accessibilityState={{ selected: active }}
                  aria-pressed={onChange ? active : undefined}
                  accessibilityLabel={`${row.name} 위치 보기`} onPress={() => onSelect(row)} style={styles.name}
                >
                  {badge}
                  <View style={styles.details}>
                    <Text numberOfLines={1} style={styles.text}>{row.name}</Text>
                    {!!caption && <Text style={styles.caption}>{caption}</Text>}
                  </View>
                </Pressable>
              )}
              {onChange ? (
                <View style={styles.controls} pointerEvents={busy ? 'none' : 'auto'}>
                  <QuantityButton
                    label={`${row.name} 수량 줄이기`} icon={decrease}
                    disabled={row.quantity <= 0} onPress={() => onChange(row, -1)}
                  />
                  <Text style={[styles.text, styles.quantity]}>{row.quantity}</Text>
                  <QuantityButton
                    label={`${row.name} 수량 늘리기`} icon={increase}
                    disabled={row.entries.every(e => e.quantity >= 100)} onPress={() => onChange(row, 1)}
                  />
                </View>
              ) : <Text style={styles.text}>{row.quantity}개</Text>}
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderColor: '#0000000d', borderWidth: 1, borderRadius: 24, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 50 },
  title: { color: '#000', fontFamily: 'Pretendard-SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.18 },
  count: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 11, minHeight: 56 },
  highlight: { backgroundColor: '#0000000d' },
  rule: { height: 1, marginHorizontal: 11, backgroundColor: '#0000000d' },
  badge: { minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 8, padding: 2 },
  number: { fontSize: 14, fontFamily: 'Pretendard-SemiBold', lineHeight: 16, letterSpacing: -0.14 },
  empty: { color: '#666', fontSize: 15, fontFamily: 'Pretendard-Regular', padding: 20, textAlign: 'center' },
  name: { flex: 1, minHeight: 48, gap: 8, flexDirection: 'row', alignItems: 'center' },
  text: { color: '#000', fontSize: 17, lineHeight: 24, fontFamily: 'Pretendard-Medium', letterSpacing: -0.17 },
  details: { flex: 1, minWidth: 0, paddingVertical: 7 },
  input: { minWidth: 0, padding: 0, height: 32, outlineWidth: 0 },
  caption: { fontSize: 13, lineHeight: 18, color: '#666', fontFamily: 'Pretendard-Regular' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  quantity: { textAlign: 'center', width: 44, color: '#444' },
  stepper: { backgroundColor: '#0000000d', width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  icon: { width: 24, height: 24 },
});
