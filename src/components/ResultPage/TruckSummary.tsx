import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PrimaryButton } from '../common/MobileUI';
import { PackingHandle, PackingPreview } from './PackingPreview';
import InventoryList from './InventoryList';
import { Entry, rowsFor, truckEstimate, truckLabel } from './inventory';

interface Props {
  entries: Entry[];
  estimate: ReturnType<typeof truckEstimate>;
  onEdit: () => void;
  onContinue: () => void;
}

export default function TruckSummary({ entries, estimate, onEdit, onContinue }: Props) {
  const preview = useRef<PackingHandle>(null);
  const rows = rowsFor(entries, true);
  const { trucks, unplaced } = estimate;
  const description = trucks.map(t => `${truckLabel(t.type)} ${t.quantity}대`).join('와 ');
  const large = entries.some(e => Math.max(e.width, e.height, e.depth) > 1000);

  return (
    <>
      <ScrollView contentContainerStyle={styles.wrapper}>
        <Text style={styles.heading}>
          {unplaced ? '적재가 어려운 짐이 있어요' : `${description}가\n필요할 것으로 예상돼요`}
        </Text>
        <View style={styles.recommendation}>
          <Text style={styles.label}>{unplaced ? '이삿짐 목록을 확인해 주세요' : large ? '포장이사를 추천해요' : '운반 전 포장을 확인해 주세요'}</Text>
          <Text style={styles.description}>
            {unplaced ? `${unplaced}개가 트럭 크기를 초과해요. 별도 운반이 필요한 짐은 업체에 확인해 주세요.`
              : large ? '큰 가구와 가전이 포함되어 있어 포장과 운반을 맡기는 방식이 좋아요'
              : '작은 짐은 종류별로 박스에 담고 깨지기 쉬운 물건은 따로 표시해 주세요'}
          </Text>
        </View>
        <PackingPreview entries={entries} packing={estimate.packing} ref={preview} />
        <InventoryList rows={rows} selected={null} onSelect={row => {
          preview.current?.highlight(new Set(row.entries.map(entry => String(entry.furnitureId))));
        }} />
      </ScrollView>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" style={styles.edit} onPress={onEdit}>
          <LinearGradient colors={['#fff', '#eee', '#fff']} locations={[0, 0.24, 1]} style={styles.face}>
            <Text style={styles.label}>수정</Text>
          </LinearGradient>
        </Pressable>
        <View style={{ flex: 1 }}>
          <PrimaryButton label="저장하고 계속" disabled={!trucks.length || !!unplaced} onPress={onContinue} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: { padding: 16, paddingTop: 8, gap: 16 },
  heading: { fontSize: 28, lineHeight: 36, letterSpacing: -0.28, fontFamily: 'Pretendard-Bold', color: '#000' },
  recommendation: { paddingVertical: 14, paddingHorizontal: 16, gap: 4, backgroundColor: '#f6f6f6', borderRadius: 20 },
  label: { fontSize: 17, lineHeight: 24, letterSpacing: -0.17, fontFamily: 'Pretendard-SemiBold', color: '#000' },
  description: { fontSize: 15, lineHeight: 22, letterSpacing: -0.15, fontFamily: 'Pretendard-Regular', color: '#666' },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  edit: { flex: 1 },
  face: { borderColor: '#ddd', borderWidth: 0.5, borderRadius: 26, height: 52, justifyContent: 'center', alignItems: 'center' },
});
