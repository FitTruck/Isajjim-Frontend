import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { brand } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { Fallback } from '../../../shared/ui/Fallback';
import { useAppActive } from '../../../shared/hooks/useAppActive';
import { useReduceMotion } from '../../../shared/hooks/useReduceMotion';
import type { LoadPlan } from '../../../domain/inventory/inventory';
import TruckPager from '../../../widgets/truck-preview/TruckPager';
import { supports3D } from '../../../widgets/truck-simulation/supports3D';
import HomeTruck from './HomeTruck';
import type { HomeLoad } from '../../inventory/hooks/useHomeLoad';

const LABEL = '내 이삿짐의 예상 적재 모습';

function Trucks({ plan }: { plan: LoadPlan }) {
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const active = useAppActive();
  const [use3D] = useState(supports3D);
  const drawing = <TruckPager plan={plan} label={LABEL} pageStyle={styles.page} captionStyle={styles.caption} />;

  return (
    <View style={styles.frame}>
      {use3D ? (
        <Fallback instead={drawing}>
          <HomeTruck plan={plan} label={LABEL} moving={focused && active && !reduceMotion} />
        </Fallback>
      ) : (
        drawing
      )}
    </View>
  );
}

/** 견적 결과의 예상 적재 모습을 트럭마다 3D로 보여 준다. 3D를 쓸 수 없는 브라우저에서는 그림으로 보여 준다. 그릴 수 없으면 자리를 차지하지 않는다. */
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
