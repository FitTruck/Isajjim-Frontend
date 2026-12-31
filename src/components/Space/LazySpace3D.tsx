import React, { lazy, Suspense } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { Space3DProps } from './Space3D';

const Space3D = lazy(() => import('./scenes').then(scenes => ({ default: scenes.Space3D })));

export default function LazySpace3D(props: Space3DProps) {
  return (
    <Suspense fallback={<View style={styles.loading}><ActivityIndicator color="#999" /></View>}>
      <Space3D {...props} />
    </Suspense>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
