import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { aisleForEstimate } from '../../../domain/bin-packing/access';
import { AISLE_CM, CARGO_GAP_CM } from '../../../domain/bin-packing/constants';
import { UPRIGHT } from '../../../domain/bin-packing/orientation';
import type { PlacedBox } from '../../../domain/bin-packing/types';
import { BOX_SPECS, type SizeMm } from '../../../domain/packing/boxSpecs';
import { floorEdge, handlingFor } from '../../../domain/packing/handling';
import { measured } from '../../../domain/packing/packSmallItems';
import { entryName, rowsFor, truckLabel, type Entry, type LoadPlan } from '../../../domain/inventory/inventory';

export type ChangeTransport = (entry: Entry, patch: Pick<Entry, 'transportChoice' | 'maxTopLoadG'>) => void;

interface Props {
  estimate: LoadPlan;
  onChange?: ChangeTransport;
}

function dimensions(size: SizeMm) {
  return [size.width, size.depth, size.height].map(mm => Math.round(mm) / 10).join(' × ') + 'cm';
}

type Method = LoadPlan['transport']['choices'][number]['selected'];

function directionFor(entry: Entry, method: Method, placements: PlacedBox[], editing: boolean) {
  const { quantity, label } = entry;
  const rule = handlingFor(label, entry.type);
  const auto = label === 'MIRROR' || rule.side?.mode === 'auto';
  const counts: [string, number][] = [];
  let tilted = 0;
  if (label === 'MIRROR') {
    const long = placements.filter(item => Math.max(item.width, item.depth) > item.height).length;
    counts.push(['긴 변을 바닥에 대고 세우기', long], ['짧은 변을 바닥에 대고 세우기', placements.length - long]);
  } else {
    const size = method.parts[0].sizeMm;
    const edges = { base: 0, 'long-edge': 0, end: 0 };
    for (const item of placements) edges[floorEdge(size, item.orientation)]++;
    tilted = edges['long-edge'] + edges.end;
    counts.push([rule.form === 'mattress' ? '눕혀 싣기' : '기본 방향', edges.base]);
    if (rule.side?.pose === 'both-edges') {
      if (size.width === size.depth) counts.push(['상판 모서리로 세우기', tilted]);
      else counts.push(['상판의 긴 모서리로 세우기', edges['long-edge']], ['상판의 짧은 모서리로 세우기', edges.end]);
    } else {
      counts.push([rule.form === 'mattress' ? '긴 모서리로 세우기' : '옆으로 눕히기', edges['long-edge']]);
      counts.push([label === 'BOOKCASE' || label === 'SHELF' ? '좁은 측판을 바닥에 대기' : '한쪽 끝으로 세우기', edges.end]);
    }
  }
  const missing = quantity - placements.length;
  const direction = counts.filter(([, count]) => count > 0)
    .map(([name, count]) => count === quantity ? name : `${name} ${count}개`).join(' · ');
  const summary = auto && !editing ? (direction ? `${direction} (자동)` : method.name) : direction;
  const text = [summary, missing && `미배치 ${missing}개`].filter(Boolean).join(' · ');
  const grouped = !editing && auto && !tilted && !missing && !rule.form && entry.maxTopLoadG !== 0;
  return { text, grouped, tilted };
}

function describe(method: Method, quantity: number, boxed: boolean) {
  if (method.id === 'WHOLE') return method.name;
  if (method.id === 'FLAT_MIRROR') return '보호 포장 후 바닥에 눕혀 싣기';
  if (method.id === 'BOXED') return boxed ? '박스에 담기' : '박스와 따로 싣기';
  if (method.pack) return `접어서 약 ${dimensions(method.parts[0].sizeMm)}${boxed ? ' · 박스에 담기' : ''}`;
  const parts = method.parts.map(p => `${p.name} ${p.count * quantity}개`).join(' · ');
  return `${method.name} · ${parts}`;
}

function splitBedDirection(method: Method, quantity: number, placements: PlacedBox[], editing: boolean) {
  const tilted = placements.filter(item => !UPRIGHT.includes(item.orientation)).length;
  const posture = !placements.length ? '' : !tilted ? '눕혀 싣기'
    : tilted === placements.length ? '긴 모서리로 세우기' : `${tilted}개는 긴 모서리로 세우기`;
  const missing = quantity * method.parts.reduce((sum, part) => sum + part.count, 0) - placements.length;
  const text = [!editing && describe(method, quantity, false), posture, missing && `미배치 ${missing}개`].filter(Boolean).join(' · ');
  return { text, grouped: false, tilted };
}

function guidance(entry: Entry, options: Method[]) {
  if (entry.label === 'MIRROR') return '제품이 평면 운송을 허용하고 전용 보호 포장을 한 경우에만 눕혀 주세요. 바닥 전체로 받치고 위는 비워 둬요.';
  if (entry.label === 'MATTRESS') return '제품이 긴 모서리로 세우는 것을 허용하지 않으면 눕혀 싣기로 고정해 주세요. 접거나 위에 짐을 올리지 않아요.';
  if (options[0].id === 'SPLIT_BED') return '매트리스와 프레임을 나눠 싣고, 자리를 아껴야 하면 긴 모서리로 세워요. 분해할 수 없거나 세우면 안 되는 제품이면 그대로 싣기를 선택해 주세요.';
  if (options.some(o => o.pack)) return entry.label === 'CURTAIN'
    ? '커튼 봉을 빼고 접은 뒤 박스에 들어가는지 계산해요. 소재에 따라 크기가 달라질 수 있어요.'
    : '박스 내경과 무게 한도를 넘으면 따로 실어요.';
  const notes = [];
  if (options[0].id === 'ALLOW_SIDE') {
    notes.push('제품이 다른 면으로 세우는 것을 허용하지 않으면 기본 방향으로 고정해 주세요.');
  } else if (options.some(o => o.id === 'ALLOW_SIDE')) {
    notes.push('내용물을 비우고 움직이는 부분을 고정한 뒤, 제품이 허용하는 방향만 선택해 주세요.');
  }
  if (options.some(o => o.parts[0].name !== '원래 크기')) notes.push('분해·접기는 제품이 일치할 때만 선택해 주세요.');
  return notes.join(' ');
}

export default function TransportSummary({ estimate, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { choices, units } = estimate.transport;
  const defaults = rowsFor(estimate.belongings.filter(item => item.dimensionSource === 'CATEGORY_DEFAULT'), true)
    .map(row => `${row.name} ${row.quantity}개`).join(' · ');
  const entries = new Map(estimate.belongings.map(entry => [entry.furnitureId, entry]));
  const suggestion = onChange && estimate.sideSuggestion;
  const changed = choices.filter(({ sourceId, selected, options }) => {
    const entry = entries.get(sourceId);
    return selected.id !== 'WHOLE' || entry?.maxTopLoadG === 0
      || (entry?.transportChoice === 'WHOLE' && (entry.label === 'MIRROR' || ['ALLOW_SIDE', 'SPLIT_BED'].includes(options[0].id)));
  });
  const editing = expanded && !!onChange;
  const editable = onChange && choices.length > 0;
  const packed = new Set(estimate.boxes.flatMap(box => box.contents.map(item => item.sourceId)));
  const sources = new Map(units.map(unit => [unit.id, unit.sourceId]));
  const last = new Set<string>();
  let sideAisle = false;
  const placements = new Map<Entry['furnitureId'], PlacedBox[]>(changed.map(({ sourceId }) => [sourceId, []]));
  for (const truck of estimate.packing.trucks) {
    for (const item of truck.placements) {
      const id = sources.get(item.itemId);
      if (id == null) continue;
      const entry = entries.get(id);
      if (item.loadLast) {
        last.add(entry ? entryName(entry) : '취급 주의 박스');
        if (aisleForEstimate(item, truck.type)) sideAisle = true;
      }
      placements.get(id)?.push(item);
    }
  }
  if (!editable && !changed.length && !defaults && !last.size) return null;
  const details = (editing ? choices : changed).flatMap(choice => {
    const entry = entries.get(choice.sourceId);
    if (!entry || !measured(entry)) return [];
    const direction = choice.selected.id === 'ALLOW_SIDE'
      ? directionFor(entry, choice.selected, placements.get(choice.sourceId) ?? [], editing)
      : choice.selected.id === 'SPLIT_BED'
        ? splitBedDirection(choice.selected, entry.quantity, placements.get(choice.sourceId) ?? [], editing) : null;
    return [{ ...choice, entry, direction }];
  });
  const repeated = new Set(rowsFor(details.map(d => d.entry), true)
    .filter(row => row.entries.length > 1).map(row => row.name));
  const standard = rowsFor(details.filter(d => d.direction?.grouped).map(d => d.entry), true)
    .map(row => `${row.name} ${row.quantity}개`).join(' · ');
  const fixedNames = new Set(details.flatMap(({ direction, options }) =>
    direction?.tilted ? options.filter(o => o.id === 'WHOLE').map(o => `‘${o.name}’`) : []));
  const suggestedNames = suggestion && [...new Set(suggestion.sourceIds.map(id => entryName(entries.get(id)!)))].join('·');

  return (
    <View style={onChange ? styles.card : styles.lines}>
      {editable && (
        <View style={styles.row}>
          <Text style={styles.title}>운반 방법</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="운반 방법 변경"
            aria-expanded={expanded} style={styles.toggle} onPress={() => setExpanded(!expanded)}>
            <Text style={styles.action}>{expanded ? '접기' : '방법 변경'}</Text>
          </Pressable>
        </View>
      )}
      {!!defaults && (
        <Text style={styles.note}>크기를 확인하지 못해 기본 치수로 계산했어요.{'\n'}{defaults}</Text>
      )}
      {!!suggestion && (
        <Text style={styles.note}>
          {suggestedNames}의 다른 면을 바닥에 댈 수 있다면 {truckLabel(suggestion.type)} 한 대에도 실을 수 있어요.
          {suggestion.box.type !== estimate.box.type && ` 이때는 ${BOX_SPECS[suggestion.box.type].name} 박스 ${suggestion.box.quantity}개를 사용해요.`}
          {' '}제품이 허용할 때만 방법을 바꿔 주세요.
        </Text>
      )}
      {!!last.size && (
        <Text style={styles.note}>
          마지막에 싣는 짐 · {[...last].join(', ')}{'\n'}후문 쪽 바닥에 놓고 위에 다른 짐을 쌓지 않아요.
          {' '}들어갈 때 다른 짐과의 옆 간격은 {CARGO_GAP_CM}cm 이상으로 계산했어요.
          {sideAisle && ` 안쪽까지 들일 때는 한쪽에 ${AISLE_CM}cm 이상의 통로를 남겨요.`}
          {estimate.rearDoorEstimated && ' 후문 크기는 추정치예요. 실제로 열리는 폭과 높이를 확인해 주세요.'}
        </Text>
      )}
      {editable && !details.length && !suggestion && (
        <Text style={styles.note}>기본 방향으로 계산했어요. 제품에 맞게 세우거나 눕히는 방법을 확인해 주세요.</Text>
      )}
      {!!standard && <Text style={styles.note}>기본 방향 (자동) · {standard}</Text>}
      {details.map(({ sourceId, selected, options, entry, direction }) => {
        if (direction?.grouped) return null;
        const name = entryName(entry);
        const source = entry.dimensionSource === 'CATEGORY_DEFAULT' ? ' (기본 치수)' : '';
        const showSize = editing || repeated.has(name);
        const title = `${name} ${entry.quantity}개${source}${showSize ? ` · ${dimensions(entry)}` : ''}`;
        const topBlocked = entry.maxTopLoadG === 0;
        if (!editing) {
          const method = direction?.text ?? describe(selected, entry.quantity, packed.has(sourceId));
          return <Text key={sourceId} style={styles.note}>{title} · {method}{topBlocked ? ' · 위에 짐 금지' : ''}</Text>;
        }
        const hint = guidance(entry, options);
        return (
          <View key={sourceId} style={styles.lines}>
            <Text style={styles.name}>{title}</Text>
            {!!hint && <Text style={styles.note}>{hint}</Text>}
            {options.length > 1 && <View style={styles.lines} accessibilityRole="radiogroup" accessibilityLabel={title}>
              {options.map(method => {
                const active = selected.id === method.id;
                return (
                  <Pressable key={method.id} accessibilityRole="radio" aria-checked={active}
                    accessibilityLabel={`${name} ${method.name}`}
                    onPress={() => onChange(entry, { transportChoice: method.id })}
                    style={[styles.option, active && styles.active]}>
                    <View style={[styles.dot, active && styles.mark]} />
                    <View style={styles.body}>
                      <Text style={styles.action}>{method.name}</Text>
                      {active && !!direction && <Text style={styles.note}>{direction.text}</Text>}
                      {method.parts.filter(part => part.name !== '원래 크기').map(part => (
                        <Text key={part.name} style={styles.note}>
                          {part.name} {part.count * entry.quantity}개 · {dimensions(part.sizeMm)}
                        </Text>
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>}
            {selected.id !== 'SPLIT_BED' && !!handlingFor(entry.label, entry.type).maxTopLoadG && (
              <Pressable accessibilityRole="checkbox" aria-checked={topBlocked}
                accessibilityLabel={`${name} 위에 짐 올리지 않기`}
                onPress={() => onChange(entry, { maxTopLoadG: topBlocked ? undefined : 0 })}
                style={[styles.option, topBlocked && styles.active]}>
                <Text style={styles.action}>{topBlocked ? '☑' : '☐'} 위에 짐 올리지 않기</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {!!fixedNames.size && (
        <Text style={styles.note}>
          {!editing && `제품이 이 방향을 허용하지 않으면 ${onChange ? '‘방법 변경’에서 ' : ''}${[...fixedNames].join(' 또는 ')} 옵션을 선택해 주세요. `}
          바닥에 닿는 면을 보호하고 가구를 단단히 고정해 주세요. 세우거나 눕힌 가구 위에는 짐을 올리지 않아요.
        </Text>
      )}
      {!onChange && !!changed.length && <Text style={styles.note}>선택한 운반 방법은 이사업체에 별도로 알려 주세요.</Text>}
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
