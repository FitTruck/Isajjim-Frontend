import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { dayText, wonText } from '../../utils/moveText';
import { PrimaryButton } from '../common/MobileUI';
import { font } from '../common/typography';
import type { ChatPayment } from './chatPayment';

interface Props {
  payment: ChatPayment;
  company: string;
  movingDate: string;
  vehicles: string;
  onPay: (quoteId: number) => void;
  onReceipt: () => void;
}

function Summary({ title, label, company, amount }: { title: string; label: string; company: string; amount: number }) {
  return (
    <>
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <Text style={font(17, 24, 'SemiBold')}>{title}</Text>
          <Text style={font(13, 18, 'Regular', '#666')}>{company}</Text>
        </View>
        <View style={styles.icon}>
          <Image source={require('../../../assets/figma/796f8a5a9aa4eae6.svg')} style={{ width: 24, height: 24 }} />
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <Text style={font(13, 18, 'Regular', '#666')}>{label}</Text>
        <Text style={font(20, 28, 'SemiBold')}>{wonText(amount)}</Text>
      </View>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={font(16, 22, 'Regular', '#666')}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export default function PaymentCard({ payment, company, movingDate, vehicles, onPay, onReceipt }: Props) {
  if (payment.kind === 'paid') {
    return (
      <View style={[styles.card, styles.receipt]}>
        <View style={styles.content}><Summary title="안전 결제 완료" label="결제 완료 금액" company={company} amount={payment.amount} /></View>
        <TouchableOpacity accessibilityRole="button" style={[styles.row, styles.link]} onPress={onReceipt}>
          <Text style={font(15, 20, 'Medium', '#666')}>결제 내역 확인하기</Text>
          <Image source={require('../../../assets/figma/4e4933bd4187dab1.svg')} style={{ width: 20, height: 20 }} />
        </TouchableOpacity>
      </View>
    );
  }
  const unavailable = payment.kind === 'dayBooked';
  return (
    <View style={[styles.card, styles.request, styles.content]}>
      <Summary title={unavailable ? '예약 불가' : '안전 결제 요청'} label={unavailable ? '견적 금액' : '결제 요청 금액'} company={company} amount={payment.amount} />
      <View style={{ gap: 12 }}>
        <Row label="이사 예정일" value={dayText(movingDate)} />
        {!!vehicles && <Row label="예상 운반 차량" value={vehicles} />}
      </View>
      {payment.kind === 'request'
        ? <PrimaryButton label="결제 요청 확인하기" height={48} radius={12} onPress={() => onPay(payment.quoteId)} />
        : <PrimaryButton label={unavailable ? '그날은 예약할 수 없어요' : '결제를 확인하고 있어요'} height={48} radius={12} disabled onPress={onReceipt} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '84%', maxWidth: 301, borderWidth: 1, borderColor: '#EEE', borderRadius: 24 },
  content: { padding: 16, gap: 16 },
  request: { alignSelf: 'flex-start', borderTopLeftRadius: 8 },
  receipt: { alignSelf: 'flex-end', borderBottomRightRadius: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titleGroup: { flex: 1, gap: 2 },
  icon: { backgroundColor: '#FF480E1F', padding: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  value: { ...font(16, 22, 'Medium'), flex: 1, textAlign: 'right' },
  link: { borderTopWidth: 1, borderColor: '#0000000D', padding: 16, justifyContent: 'space-between' },
});
