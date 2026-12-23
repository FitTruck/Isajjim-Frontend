import React, { useMemo, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface Pin {
  id: string;
  label: string;
  position: [number, number, number]; // m
}

const OFFSCREEN = -9999;
const HALF_WIDTH = 60;
const HEIGHT = 44;

export function usePinPositions(pins: readonly Pin[]) {
  return useMemo(() => new Map(pins.map(pin => [pin.id, new Animated.ValueXY({ x: OFFSCREEN, y: OFFSCREEN })])), [pins]);
}
type Positions = ReturnType<typeof usePinPositions>;

// Canvas 안에서 상자 윗면의 화면 좌표를 구한다. 웹과 앱 모두 같은 방식으로 이름표를 겹쳐 그린다.
export function PinTracker({ pins, positions }: { pins: readonly Pin[]; positions: Positions }) {
  const { camera, size } = useThree();
  const point = useRef(new THREE.Vector3());
  const last = useRef(new Map<Animated.ValueXY, [number, number]>());

  useFrame(() => {
    for (const { id, position } of pins) {
      const target = positions.get(id);
      if (!target) continue;
      const { x, y, z } = point.current.set(...position).project(camera);
      const next: [number, number] = z < 1 ? [(x + 1) / 2 * size.width, (1 - y) / 2 * size.height] : [OFFSCREEN, OFFSCREEN];
      const previous = last.current.get(target);
      if (previous && Math.hypot(previous[0] - next[0], previous[1] - next[1]) < 0.5) continue;
      last.current.set(target, next);
      target.setValue({ x: next[0], y: next[1] });
    }
  });
  return null;
}

export function PinLabels({ pins, positions }: { pins: readonly Pin[]; positions: Positions }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      {pins.map(({ id, label }) => (
        <Animated.View key={id} style={[styles.pin, { transform: positions.get(id)?.getTranslateTransform() }]}>
          <View style={styles.label}><Text style={styles.text}>{label}</Text></View>
          <View style={styles.stem} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { overflow: 'hidden', pointerEvents: 'none' },
  pin: { position: 'absolute', left: -HALF_WIDTH, top: -HEIGHT, width: HALF_WIDTH * 2, height: HEIGHT, alignItems: 'center' },
  label: { backgroundColor: '#000000cc', borderRadius: 13, height: 26, paddingHorizontal: 10, justifyContent: 'center' },
  text: { color: '#fff', fontFamily: 'Pretendard-SemiBold', fontSize: 12, lineHeight: 18 },
  stem: { flex: 1, width: 1.5, backgroundColor: '#000000cc' },
});
