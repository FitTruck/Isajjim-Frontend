import React, { lazy, Suspense } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import type { HomeTruckSceneProps } from './HomeTruckScene';

const HomeTruckScene = lazy(() => import('../Space/scenes').then(scenes => ({ default: scenes.HomeTruckScene })));

export default function LazyHomeTruckScene(props: HomeTruckSceneProps) {
  return (
    <Suspense fallback={<ActivityIndicator color="#999" style={StyleSheet.absoluteFill} />}>
      <HomeTruckScene {...props} />
    </Suspense>
  );
}
