import React, { memo, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import type { LoadPlan } from '../../domain/inventory/inventory';
import TruckDiagram from './TruckDiagram';
import { truckPage } from './truckPage';
import TruckTurner from './TruckTurner';

const Diagram = memo(TruckDiagram);

interface Props {
  plan: LoadPlan;
  /** 화면을 읽어 주는 기능이 트럭 그림에 붙일 이름 */
  label: string;
  onPress?: () => void;
  pageStyle: StyleProp<ViewStyle>;
  captionStyle: StyleProp<ViewStyle>;
}

/** 트럭마다 예상 적재 모습을 그리고, 여러 대면 옆으로 밀거나 버튼을 눌러 넘겨 본다. */
export default function TruckPager({ plan, label, onPress, pageStyle, captionStyle }: Props) {
  const { trucks } = plan.packing;
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState({ trucks, index: 0 });
  const shown = truckPage(page, trucks);
  const { index } = shown;
  const several = trucks.length > 1;
  // 버튼으로 넘기는 동안 향하는 트럭. 빠르게 여러 번 눌러도 누른 만큼 넘어간다.
  const heading = useRef<number | null>(null);
  const open = (target: number, animated = true) => scroll.current?.scrollTo({ x: target * width, animated });
  const turn = (target: number) => {
    heading.current = target;
    setPage({ trucks, index: target });
    open(target);
  };

  // 짐이 바뀌면 첫 번째 트럭부터, 화면 폭이 바뀌면 보던 트럭을 그대로 보여 준다.
  useEffect(() => {
    heading.current = null;
    open(index, false);
  }, [trucks, width]);

  return (
    <View style={styles.frame} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        scrollEnabled={several}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onTouchStart={() => {
          heading.current = null;
        }}
        onScroll={({ nativeEvent }) => {
          if (!width) return;
          const reached = Math.min(trucks.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / width)));
          if (heading.current !== null && reached !== heading.current) return;
          heading.current = null;
          if (reached !== index) setPage({ trucks, index: reached });
        }}
      >
        {width > 0 &&
          trucks.map((truck, i) => {
            const name = several ? `${label}, ${i + 1}번 트럭` : label;
            const style = [styles.page, { width }, pageStyle, several && styles.between];
            const drawing = (
              <View style={{ flex: 1 }}>
                <Diagram truck={truck} entries={plan.cargo} />
              </View>
            );
            return onPress ? (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={name} style={style} onPress={onPress}>
                {drawing}
              </Pressable>
            ) : (
              <View key={i} accessible accessibilityRole="image" accessibilityLabel={name} style={style}>
                {drawing}
              </View>
            );
          })}
      </ScrollView>
      <TruckTurner page={shown} onTurn={turn} captionStyle={captionStyle} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', height: '100%' },
  page: { height: '100%' },
  // 양옆 버튼이 트럭을 가리지 않게 자리를 비운다.
  between: { paddingHorizontal: 42 },
});
