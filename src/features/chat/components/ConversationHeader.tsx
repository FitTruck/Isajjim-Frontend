import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { font } from '../../../shared/theme/typography';
import { DateDivider } from '../../../widgets/conversation/MessageBubble';
import MoveSummary, { type ChatMove } from './MoveSummary';

interface Props {
  day?: string;
  quote: ChatMove | null;
  times?: string[];
  vehicles: string;
  isLoadingMore: boolean;
  failed: boolean;
  onRetry: () => void;
  onDetail: (quoteRequestId: number) => void;
}

export default function ConversationHeader({ day, quote, times, vehicles, isLoadingMore, failed, onRetry, onDetail }: Props) {
  return (
    <View style={styles.header}>
      {isLoadingMore && <ActivityIndicator color="#FF480E" />}
      {day && <DateDivider date={day} />}
      {quote && <MoveSummary quote={quote} times={times} vehicles={vehicles} onDetail={() => onDetail(quote.quoteRequestId)} />}
      {failed && (
        <TouchableOpacity accessibilityRole="button" style={styles.retry} onPress={onRetry}>
          <Text style={font(15, 22, 'Medium', '#666')}>이사 정보를 불러오지 못했어요 · 다시 시도</Text>
        </TouchableOpacity>
      )}
      <View style={styles.notice}>
        <View style={styles.line} />
        <Text style={styles.text}>직접 거래는 금지돼요. 결제는 꼭 앱에서 해 주세요</Text>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 20 },
  retry: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: '#F2F2F2' },
  text: { ...font(13, 18, 'Medium', '#888'), flexShrink: 1, textAlign: 'center' },
});
