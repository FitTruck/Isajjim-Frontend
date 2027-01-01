import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Quote, QuoteRequest } from '../../types/quote';
import { dateTimeText, wonText } from '../../utils/moveText';
import { Card, CompanyRow, GrayButton, InfoRow, Notice, RouteTitle, StatusLine } from '../common/Cards';
import { font } from '../common/typography';
import { dateLabel, type Move, type MoveSummary, paymentRows, statusOf, UNSET } from './moves';

interface SummaryProps {
  move: Move;
  summary: MoveSummary;
  note: string;
  showBelongings?: boolean;
}

export function SummaryCard({ move, summary, note, showBelongings }: SummaryProps) {
  const status = statusOf(move);
  return (
    <Card>
      <StatusLine status={status} note={note} />
      <RouteTitle from={summary.from || '출발지'} to={summary.to || '도착지'} />
      <InfoRow label={dateLabel(status)} value={summary.date || UNSET} />
      {showBelongings && <InfoRow label="이삿짐" value={summary.belongings || UNSET} />}
      <InfoRow label="예상 운반 차량" value={summary.vehicles || UNSET} />
    </Card>
  );
}

export function OfferCard({ quote, onChat }: { quote: Quote; onChat: () => void }) {
  return (
    <Card>
      <CompanyRow name={quote.companyName}>
        {quote.dayBooked && <Text style={font(15, 22, 'SemiBold', '#666')}>예약 불가</Text>}
      </CompanyRow>
      <View style={styles.price}>
        <Text style={font(15, 22, 'Regular', '#666')}>견적 금액</Text>
        <Text style={font(20, 28, 'SemiBold')}>{wonText(quote.price)}</Text>
      </View>
      {!!quote.message && <Text style={font(15, 22, 'Regular', '#666')}>{quote.message}</Text>}
      {quote.dayBooked && <Notice>{'이 업체는 그날 이사할 수 없게 됐어요\n일정이 다시 비면 고를 수 있어요'}</Notice>}
      <GrayButton label="채팅하기" onPress={onChat} />
    </Card>
  );
}

export function CompanyCard({ quote, reserved, onChat }: { quote: Quote; reserved: boolean; onChat: () => void }) {
  const { companyName, proposedPrice, proposedReason } = quote;
  return (
    <Card title="이사업체">
      <CompanyRow name={companyName} />
      {reserved && proposedPrice != null && (
        <Notice>
          {`업체가 금액을 ${wonText(proposedPrice)}으로 바꾸자고 요청했어요${proposedReason ? `\n이유: ${proposedReason}` : ''}`}
        </Notice>
      )}
      {reserved && <GrayButton label="채팅하기" onPress={onChat} />}
    </Card>
  );
}

export function PaymentCard({ request, quote }: { request: QuoteRequest; quote: Quote }) {
  return (
    <Card title="결제 정보">
      {paymentRows(request, quote).map(row => <InfoRow key={row.label} {...row} />)}
      {!!request.paymentDueAt && <InfoRow label="결제 기한" value={`${dateTimeText(request.paymentDueAt)}까지`} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  price: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
