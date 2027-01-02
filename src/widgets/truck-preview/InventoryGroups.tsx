import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../shared/ui/Icon';
import { font } from '../../shared/theme/typography';
import InventoryList, { type InventoryListProps } from './InventoryList';
import type { Row } from '../../domain/inventory/inventory';
import { groupRows, type RowGroup } from '../../domain/inventory/groupRows';

type Props = Omit<InventoryListProps, 'color'> & {
  /** 고른 짐이 보이도록 목록을 옮길 위치 */
  onSelectedLayout?: (y: number) => void;
};

const HEADING = 52, ROW = 57;

const includes = (row: Row, id: InventoryListProps['selected'] | undefined) =>
  id != null && row.entries.some(entry => entry.furnitureId === id);
const holds = (group: RowGroup, id: InventoryListProps['selected'] | undefined) =>
  group.rows.some(row => includes(row, id));

/** 전체 목록을 종류별로 묶어 접었다 펼 수 있게 보여 준다. */
export default function InventoryGroups({ rows, autoFocusId, onSelectedLayout, ...list }: Props) {
  const groups = useMemo(() => groupRows(rows), [rows]);
  const [changed, setChanged] = useState<Record<string, boolean>>(() => {
    const chosen = groups.find(group => holds(group, list.selected));
    return chosen ? { [chosen.name]: true } : {};
  });

  // 방금 추가한 짐이 접힌 묶음에 들어가면 보이지 않으므로 펼친다.
  const added = groups.find(group => holds(group, autoFocusId))?.name;
  useEffect(() => {
    if (added) setChanged(before => ({ ...before, [added]: true }));
  }, [added, autoFocusId]);

  if (!groups.length) return <InventoryList rows={rows} {...list} />;
  return (
    <View style={styles.groups}>
      {groups.map(group => {
        const { name, color, rows: members, quantity, open: initial } = group;
        const open = changed[name] ?? initial;
        const count = `${members.length}종 · ${quantity}개`;
        return (
          <View key={name} onLayout={({ nativeEvent }) => {
            const index = members.findIndex(row => includes(row, list.selected));
            // 바로 위의 줄도 보이게 한다.
            if (index >= 0) onSelectedLayout?.(nativeEvent.layout.y + (index && HEADING + ROW * (index - 1)));
          }}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              accessibilityLabel={`${name}, ${count}`}
              style={styles.heading}
              onPress={() => setChanged(before => ({ ...before, [name]: !open }))}
            >
              <View style={[styles.color, { backgroundColor: color }]} />
              <View style={styles.names}>
                <Text style={font(18, 26, 'SemiBold')}>{name}</Text>
                {!open && (
                  <Text numberOfLines={1} style={font(14, 20, 'Regular', '#666')}>
                    {members.map(row => row.name).join(', ')}
                  </Text>
                )}
              </View>
              <Text style={font(15, 20, 'Regular', '#666')}>{count}</Text>
              <Icon name={open ? 'chevronUp20' : 'chevronDown20'} />
            </Pressable>
            {open && <InventoryList rows={members} color={color} autoFocusId={autoFocusId} {...list} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 12 },
  heading: {
    minHeight: HEADING,
    paddingHorizontal: 4,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  color: { width: 12, height: 12, borderRadius: 4 },
  names: { flex: 1, minWidth: 0 },
});
