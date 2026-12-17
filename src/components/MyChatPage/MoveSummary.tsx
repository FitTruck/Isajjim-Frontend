import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useEstimate } from '../../context/EstimateContext';
import RequestDetailModal from '../common/RequestDetailModal';

function area(address: string) {
  const parts = address.trim().split(/\s+/);
  return parts.find(part => /[읍면동리]$/.test(part)) ?? parts.find(part => /[구군]$/.test(part)) ?? parts[0];
}

export default function MoveSummary() {
  const { requestData: data } = useEstimate();
  const [detail, setDetail] = useState(false);
  if (!data?.startLocation?.address || !data.endLocation?.address) return null;
  const truck = data.truckInfo;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.location} numberOfLines={1}>{area(data.startLocation.address)}</Text>
        <Image source={require('../../../assets/figma/e423502cfbe6f668.svg')} style={{ width: 20, height: 20 }} />
        <Text style={styles.location} numberOfLines={1}>{area(data.endLocation.address)}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => setDetail(true)}>
          <Text style={styles.label}>상세 정보</Text>
        </TouchableOpacity>
      </View>
      {data.movingDate && (
        <View style={styles.row}>
          <Text style={styles.title}>이사 날짜</Text>
          <View style={styles.schedule}>
            <Text style={styles.value}>
              {new Date(data.movingDate + 'T00:00:00').toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}
            </Text>
            {!!data.movingTimes?.length && <Text style={styles.times}>{data.movingTimes.join(' · ')}</Text>}
          </View>
        </View>
      )}
      {!!truck && (
        <View style={styles.row}>
          <Text style={styles.title}>예상 운반 차량</Text>
          <Text style={styles.value}>{truck.type} {truck.quantity}대</Text>
        </View>
      )}
      {detail && <RequestDetailModal visible data={data} onClose={() => setDetail(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16, borderRadius: 24, borderWidth: 1, borderColor: '#EEE' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  location: { flexShrink: 1, fontFamily: 'Pretendard-SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  button: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#F6F6F6', borderRadius: 10 },
  label: { fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 20, color: '#444' },
  title: { flex: 1, fontFamily: 'Pretendard-Regular', fontSize: 16, lineHeight: 22, color: '#666' },
  schedule: { gap: 2, alignItems: 'flex-end', maxWidth: '70%' },
  value: { flexShrink: 1, fontFamily: 'Pretendard-Medium', fontSize: 16, lineHeight: 22, textAlign: 'right' },
  times: { fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, color: '#444', textAlign: 'right' },
});
