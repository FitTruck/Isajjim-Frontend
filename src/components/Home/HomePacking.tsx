import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { brand } from '../common/MobileUI';
import { font } from '../common/typography';
import { useReduceMotion } from '../common/useReduceMotion';
import type { LoadPlan } from '../ResultPage/inventory';
import TruckPager from '../ResultPage/TruckPager';
import TruckMotion from './TruckMotion';
import type { HomeLoad } from './useHomeLoad';

function Trucks({ plan }: { plan: LoadPlan }) {
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const moving = focused && !reduceMotion;

  return (
    <View style={styles.frame}>
      <TruckPager
        plan={plan} label="내 이삿짐의 예상 적재 모습" pageStyle={styles.page} captionStyle={styles.caption}
        renderOverlay={(type, visible) => <TruckMotion type={type} moving={moving && visible} />}
      />
    </View>
  );
}

/** 견적 결과의 예상 적재 모습을 트럭마다 넘겨 보여 준다. 그릴 수 없으면 자리를 차지하지 않는다. */
export default function HomePacking({ plan, calculating }: HomeLoad) {
  if (calculating) {
    return (
      <View style={[styles.frame, styles.center]}>
        <ActivityIndicator color={brand} />
        <Text style={font(15, 20, 'Regular', '#666')}>적재 모습을 그리고 있어요</Text>
      </View>
    );
  }
  return plan?.packing.trucks.length ? <Trucks plan={plan} /> : null;
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  page: { paddingHorizontal: 16, paddingTop: 16 },
  caption: { top: 16, left: 16 },
});
