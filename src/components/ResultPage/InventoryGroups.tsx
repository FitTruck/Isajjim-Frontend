import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../common/Icon';
import { font } from '../common/typography';
import InventoryList, { type InventoryListProps } from './InventoryList';
import { groupRows } from './groupRows';

/** 전체 목록을 종류별로 묶어 접었다 펼 수 있게 보여 준다. */
export default function InventoryGroups({ rows, autoFocusId, ...list }: InventoryListProps) {
  const groups = useMemo(() => groupRows(rows), [rows]);
  const [changed, setChanged] = useState<Record<string, boolean>>({});

  // 방금 추가한 짐이 접힌 묶음에 들어가면 보이지 않으므로 펼친다.
  const added = groups.find(group =>
    group.rows.some(row => row.entries.some(entry => entry.furnitureId === autoFocusId)),
  )?.name;
  useEffect(() => {
    if (added) setChanged(before => ({ ...before, [added]: true }));
  }, [added, autoFocusId]);

  if (!groups.length) return <InventoryList rows={rows} {...list} />;
  return (
    <View style={styles.groups}>
      {groups.map(({ name, rows: members, quantity, open: initial }) => {
        const open = changed[name] ?? initial;
        const count = `${members.length}종 · ${quantity}개`;
        return (
          <View key={name}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              accessibilityLabel={`${name}, ${count}`}
              style={styles.heading}
              onPress={() => setChanged(before => ({ ...before, [name]: !open }))}
            >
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
            {open && <InventoryList rows={members} autoFocusId={autoFocusId} {...list} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 12 },
  heading: {
    minHeight: 52,
    paddingHorizontal: 4,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  names: { flex: 1, minWidth: 0 },
});
