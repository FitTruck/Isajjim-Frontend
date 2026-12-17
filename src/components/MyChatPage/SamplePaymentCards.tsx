import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { ActionSheet } from '../common/AccountUI';
import { PrimaryButton } from '../common/MobileUI';

interface Props {
  company: string;
  price: string;
  onShowReceipt: () => void;
}

// Local illustration for sample quotes only. These are not server messages or purchases.
export default function SamplePaymentCards({ company, price, onShowReceipt }: Props) {
  const [showReceipt, setShowReceipt] = useState(false);
  const [details, setDetails] = useState(false);

  function summary(status: '요청' | '완료') {
    return (
      <>
        <View style={styles.header}>
          <View style={styles.titleGroup}>
            <Text style={styles.title}>안전 결제 {status}</Text>
            <Text style={styles.meta}>{company} · 예시</Text>
          </View>
          <View style={styles.icon}>
            <Image source={require('../../../assets/figma/796f8a5a9aa4eae6.svg')} style={{ width: 24, height: 24 }} />
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={styles.meta}>결제 {status} 금액</Text>
          <Text style={styles.price}>{price}</Text>
        </View>
      </>
    );
  }

  return (
    <View style={styles.thread}>
      <View style={[styles.card, styles.request, styles.content]}>
        {summary('요청')}
        <View style={{ gap: 12 }}>
          <View style={styles.row}>
            <Text style={styles.label}>이사 예정일</Text>
            <Text style={styles.value}>11월 23일 월요일 · 오전 8시</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>예상 운반 차량</Text>
            <Text style={styles.value}>5톤 트럭 1대</Text>
          </View>
        </View>
        <PrimaryButton label="결제 요청 확인하기" height={48} radius={12} disabled={showReceipt}
          onPress={() => setDetails(true)} />
      </View>
      {showReceipt && (
        <View style={[styles.card, styles.receipt]}>
          <View style={styles.content}>{summary('완료')}</View>
          <TouchableOpacity accessibilityRole="button" style={[styles.row, styles.link]} onPress={() => setDetails(true)}>
            <Text style={styles.linkLabel}>결제 내역 확인하기</Text>
            <Image source={require('../../../assets/figma/4e4933bd4187dab1.svg')} style={{ width: 20, height: 20 }} />
          </TouchableOpacity>
        </View>
      )}
      {details && (
        <ActionSheet
          title={showReceipt ? '결제 내역 예시' : '안전 결제 요청 예시'}
          description={company + ' · ' + price + '\n예시 화면으로 실제 결제나 청구는 발생하지 않아요.'}
          confirm={showReceipt ? '닫기' : '완료 예시 보기'}
          onClose={() => setDetails(false)}
          onConfirm={showReceipt ? undefined : () => {
            setDetails(false);
            onShowReceipt();
            setShowReceipt(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { gap: 20 },
  card: { width: '84%', maxWidth: 301, borderWidth: 1, borderColor: '#EEE', borderRadius: 24 },
  content: { padding: 16, gap: 16 },
  request: { alignSelf: 'flex-start', borderTopLeftRadius: 8 },
  receipt: { alignSelf: 'flex-end', borderBottomRightRadius: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titleGroup: { flex: 1, gap: 2 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17 },
  meta: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, color: '#666' },
  icon: { backgroundColor: '#FF480E1F', padding: 10, borderRadius: 12 },
  price: { fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 22, letterSpacing: -0.16, color: '#666' },
  value: { flex: 1, fontFamily: 'Pretendard-Medium', fontSize: 16, lineHeight: 22, letterSpacing: -0.16, textAlign: 'right' },
  link: { borderTopWidth: 1, borderColor: '#0000000D', padding: 16, justifyContent: 'space-between' },
  linkLabel: { flexShrink: 1, fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#666' },
});
