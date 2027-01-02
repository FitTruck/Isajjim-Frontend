import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import type { ChatQuote } from '../../../domain/chat/chat';
import { dayText, district } from '../../../domain/moving/moveText';
import { font } from '../../../shared/theme/typography';

export type ChatMove = Pick<ChatQuote, 'quoteRequestId' | 'startArea' | 'endArea' | 'movingDate'>;

interface Props {
  quote: ChatMove;
  times?: string[];
  vehicles: string;
  onDetail: () => void;
}

export default function MoveSummary({ quote, times, vehicles, onDetail }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.location} numberOfLines={1}>{district(quote.startArea)}</Text>
        <Image source={require('../../../../assets/figma/e423502cfbe6f668.svg')} style={styles.arrow} />
        <Text style={styles.location} numberOfLines={1}>{district(quote.endArea)}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={onDetail}>
          <Text style={font(15, 20, 'Medium', '#444')}>상세 정보</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.details}>
        <View style={styles.info}>
          <Text style={styles.label}>이사 날짜</Text>
          <View style={styles.schedule}>
            <Text style={styles.value}>{dayText(quote.movingDate)}</Text>
            {!!times?.length && <Text style={styles.times}>{times.join(' · ')}</Text>}
          </View>
        </View>
        {!!vehicles && (
          <View style={styles.info}>
            <Text style={styles.label}>예상 운반 차량</Text>
            <Text style={[styles.value, { flex: 1 }]}>{vehicles}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16, borderRadius: 24, borderWidth: 1, borderColor: '#EEE' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  details: { gap: 12 },
  info: { flexDirection: 'row', gap: 12 },
  arrow: { width: 20, height: 20 },
  location: { ...font(20, 28, 'SemiBold'), flexShrink: 1 },
  button: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#0000000D', borderRadius: 10 },
  label: font(16, 22, 'Regular', '#666'),
  schedule: { flex: 1, gap: 2 },
  value: { ...font(16, 22, 'Medium'), textAlign: 'right' },
  times: { ...font(13, 18, 'Regular', '#444'), textAlign: 'right' },
});
