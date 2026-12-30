import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { brand } from '../common/MobileUI';
import { font } from '../common/typography';
import TruckDiagram from '../ResultPage/TruckDiagram';
import { truckPage } from '../ResultPage/truckPage';
import type { HomeLoad } from './useHomeLoad';

/** 견적 결과의 예상 적재 모습을 첫 번째 트럭만 보여 준다. 그릴 수 없으면 자리를 차지하지 않는다. */
export default function HomePacking({ plan, calculating }: HomeLoad) {
  if (calculating) {
    return (
      <View style={[styles.frame, styles.center]}>
        <ActivityIndicator color={brand} />
        <Text style={font(15, 20, 'Regular', '#666')}>적재 모습을 그리고 있어요</Text>
      </View>
    );
  }
  const trucks = plan?.packing.trucks ?? [];
  if (!plan || !trucks.length) return null;
  const { caption } = truckPage({ trucks, index: 0 }, trucks);
  return (
    <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel="내 이삿짐의 예상 적재 모습">
      <TruckDiagram truck={trucks[0]} entries={plan.cargo} />
      {!!caption && <Text style={[font(13, 18, 'Regular', '#666'), styles.caption]}>{caption}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3, paddingHorizontal: 16, paddingTop: 16 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  caption: { position: 'absolute', top: 16, left: 16 },
});
