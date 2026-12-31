import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { project } from '../ResultPage/isometric';
import { viewBoxOf } from '../ResultPage/TruckDiagram';
import { TRUCK_BODY } from '../Space/furnitureColors';
import { truckShape } from '../Space/truckShape';

const useNativeDriver = Platform.OS !== 'web';
const HOLES = Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3);

/** 옆면의 원은 그림에서 60도 기울어진 타원이 된다. 안쪽을 돌리면 바퀴가 굴러가는 것처럼 보인다. */
const SIDE = [{ rotate: '-60deg' }, { scaleX: Math.sqrt(1.5) }, { scaleY: Math.sqrt(0.5) }];

/** 적재 그림 위에 겹쳐, 바퀴가 천천히 구르고 뒤쪽 등이 깜빡이게 한다. */
export default function TruckMotion({ type, moving }: { type: string; moving: boolean }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const roll = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!moving) return;
    roll.setValue(0);
    glow.setValue(0);
    const blink = (toValue: number) =>
      Animated.timing(glow, { toValue, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver });
    const loops = [
      Animated.loop(Animated.timing(roll, { toValue: 1, duration: 5000, easing: Easing.linear, useNativeDriver })),
      Animated.loop(Animated.sequence([blink(1), Animated.delay(250), blink(0), Animated.delay(650)])),
    ];
    loops.forEach(loop => loop.start());
    return () => {
      loops.forEach(loop => loop.stop());
      glow.setValue(0);
    };
  }, [moving, roll, glow]);

  const box = useMemo(() => viewBoxOf(type), [type]);
  const { wheels, lamps } = truckShape(type);
  // Svg가 그림을 상자 가운데에 맞추는 방식과 같게 계산한다.
  const scale = Math.min(size.width / box.width, size.height / box.height);
  const offsetX = (size.width - box.width * scale) / 2,
    offsetY = (size.height - box.height * scale) / 2;
  const rotate = roll.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
    >
      {scale > 0 &&
        wheels.map(({ center, radius }, i) => {
          const [x, y] = project(...center);
          const half = radius * 0.6 * scale;
          return (
            <View
              key={i}
              style={[
                styles.part,
                {
                  left: offsetX + (x - box.left) * scale - half,
                  top: offsetY + (y - box.top) * scale - half,
                  width: half * 2,
                  height: half * 2,
                  transform: SIDE,
                },
              ]}
            >
              <Animated.View style={{ flex: 1, transform: [{ rotate }] }}>
                <Svg width="100%" height="100%" viewBox="-0.6 -0.6 1.2 1.2">
                  {HOLES.map(angle => (
                    <Circle
                      key={angle}
                      cx={0.42 * Math.cos(angle)}
                      cy={0.42 * Math.sin(angle)}
                      r={0.09}
                      fill={TRUCK_BODY.dark.dark}
                    />
                  ))}
                </Svg>
              </Animated.View>
            </View>
          );
        })}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow }]}>
        <Svg width="100%" height="100%" viewBox={[box.left, box.top, box.width, box.height].join(' ')}>
          <Defs>
            <RadialGradient id="tail-glow">
              <Stop offset="0" stopColor={TRUCK_BODY.tailLit} stopOpacity={0.55} />
              <Stop offset="1" stopColor={TRUCK_BODY.tailLit} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {lamps.map((lamp, i) => {
            const points = lamp.map(point => project(...point));
            const [cx, cy] = [0, 1].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
            return (
              <React.Fragment key={i}>
                <Ellipse cx={cx} cy={cy} rx={box.line * 20} ry={box.line * 16} fill="url(#tail-glow)" />
                <Polygon points={points.map(p => p.join(',')).join(' ')} fill={TRUCK_BODY.tailLit} />
              </React.Fragment>
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  part: { position: 'absolute' },
});
