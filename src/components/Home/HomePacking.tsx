import React, { memo, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { brand } from '../common/MobileUI';
import { font } from '../common/typography';
import { useReduceMotion } from '../common/useReduceMotion';
import type { LoadPlan } from '../ResultPage/inventory';
import TruckDiagram from '../ResultPage/TruckDiagram';
import { truckPage } from '../ResultPage/truckPage';
import TruckMotion from './TruckMotion';
import type { HomeLoad } from './useHomeLoad';

const chevron = require('../../../assets/figma/6fb48191d15a671b.svg');
const Diagram = memo(TruckDiagram);

function Trucks({ plan }: { plan: LoadPlan }) {
  const { trucks } = plan.packing;
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const moving = focused && !reduceMotion;
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState({ trucks, index: 0 });
  const { index, previous, next, caption } = truckPage(page, trucks);
  const open = (target: number, animated = true) => scroll.current?.scrollTo({ x: target * width, animated });

  // 짐이 바뀌면 첫 번째 트럭부터, 화면 폭이 바뀌면 보던 트럭을 그대로 보여 준다.
  useEffect(() => { open(index, false); }, [trucks, width]);

  return (
    <View style={styles.frame} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll} horizontal pagingEnabled scrollEnabled={trucks.length > 1} showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          if (!width) return;
          const shown = Math.min(trucks.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / width)));
          if (shown !== index) setPage({ trucks, index: shown });
        }}
      >
        {width > 0 && trucks.map((truck, i) => (
          <View key={i} style={[styles.page, { width }, trucks.length > 1 && styles.between]} accessible accessibilityRole="image"
            accessibilityLabel={`내 이삿짐의 예상 적재 모습${trucks.length > 1 ? `, ${i + 1}번 트럭` : ''}`}>
            <View style={{ flex: 1 }}>
              <Diagram truck={truck} entries={plan.cargo} />
              <TruckMotion type={truck.type} moving={moving && i === index} />
            </View>
          </View>
        ))}
      </ScrollView>
      {!!caption && <Text aria-live="polite" style={[font(13, 18, 'Regular', '#666'), styles.caption]}>{caption}</Text>}
      {trucks.length > 1 && (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="이전 트럭 보기" disabled={!previous}
            hitSlop={6}
            style={[styles.button, { left: 6 }, !previous && styles.disabled]} onPress={() => open(index - 1)}>
            <Image source={chevron} style={styles.icon} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="다음 트럭 보기" disabled={!next}
            hitSlop={6}
            style={[styles.button, { right: 6 }, !next && styles.disabled]} onPress={() => open(index + 1)}>
            <Image source={chevron} style={[styles.icon, { transform: [{ rotate: '180deg' }] }]} />
          </Pressable>
        </>
      )}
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
  page: { height: '100%', paddingHorizontal: 16, paddingTop: 16 },
  // 양옆 버튼이 트럭을 가리지 않게 자리를 비운다.
  between: { paddingHorizontal: 42 },
  caption: { position: 'absolute', top: 16, left: 16 },
  disabled: { opacity: 0.35 },
  button: { position: 'absolute', top: '50%', marginTop: -16, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0000000D' },
  icon: { width: 20, height: 20 },
});
