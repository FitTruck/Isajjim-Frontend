import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { LoadPlan } from '../../../domain/inventory/inventory';
import { truckPage } from '../../../widgets/truck-preview/truckPage';
import TruckTurner from '../../../widgets/truck-preview/TruckTurner';
import type { Turn } from '../../../widgets/truck-simulation/HomeTruckScene';
import LazyHomeTruckScene from '../../../widgets/truck-simulation/LazyHomeTruckScene';

const SLOP = 8;

/** 트럭 한 대를 3D로 보여 준다. 옆으로 밀면 돌아가고, 위아래로 밀면 홈 화면이 스크롤된다. */
export default function HomeTruck({ plan, label, moving }: { plan: LoadPlan; label: string; moving: boolean }) {
  const { trucks } = plan.packing;
  const [page, setPage] = useState({ trucks, index: 0 });
  const shown = truckPage(page, trucks);
  const turn = useRef<Turn>({ angle: 0 });
  const width = useRef(1);

  const drag = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .maxPointers(1)
        .activeOffsetX([-SLOP, SLOP])
        .failOffsetY([-SLOP, SLOP])
        .onChange(({ changeX }) => {
          turn.current.angle += (changeX / width.current) * 2 * Math.PI;
          turn.current.redraw?.();
        }),
    [],
  );

  return (
    <View style={styles.fill}>
      <GestureDetector gesture={drag} touchAction="pan-y">
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={trucks.length > 1 ? `${label}, ${shown.index + 1}번 트럭` : label}
          style={styles.fill}
          onLayout={({ nativeEvent }) => {
            width.current = nativeEvent.layout.width || 1;
          }}
        >
          {/* 3D 화면이 터치를 가져가면 홈 화면이 스크롤되지 않는다. */}
          <View pointerEvents="none" style={styles.fill}>
            <LazyHomeTruckScene truck={trucks[shown.index]} entries={plan.cargo} turn={turn} moving={moving} />
          </View>
        </View>
      </GestureDetector>
      <TruckTurner page={shown} onTurn={index => setPage({ trucks, index })} captionStyle={styles.caption} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  caption: { top: 16, left: 16 },
});
