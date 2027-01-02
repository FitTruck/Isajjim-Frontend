import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { wonText } from '../../../domain/moving/moveText';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';

/** 업체가 바꾸자고 한 금액을 기존 금액, 차액, 변경 금액 순서로 보여 준다. */
export function PriceReceipt({ previous, proposed }: { previous: number; proposed: number }) {
  const change = proposed - previous;
  return (
    <>
      <View style={styles.receipt}>
        <View style={styles.row}>
          <Text style={font(17, 24, 'Regular', '#666')}>기존 금액</Text>
          <Text style={[font(17, 24, 'Regular', '#666'), styles.amount]}>{wonText(previous)}</Text>
        </View>
        {change !== 0 && (
          <View style={styles.row}>
            <Text style={font(17, 24, 'Regular', '#666')}>{change > 0 ? '추가 금액' : '차감 금액'}</Text>
            <Text style={[font(17, 24, 'SemiBold', brand), styles.amount]}>
              {change > 0 ? '+' : '-'}
              {wonText(Math.abs(change))}
            </Text>
          </View>
        )}
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={font(17, 24, 'SemiBold')}>변경 금액</Text>
          <Text style={[font(24, 32, 'SemiBold'), styles.amount]}>{wonText(proposed)}</Text>
        </View>
      </View>
      <Text style={[font(17, 24, 'Regular', '#666'), styles.note]}>동의하면 되돌리기 어려워요</Text>
    </>
  );
}

const styles = StyleSheet.create({
  receipt: { gap: 12, marginVertical: 12, paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { flex: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: '#00000029' },
  note: { textAlign: 'center' },
});
