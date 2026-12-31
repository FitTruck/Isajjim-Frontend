import React, { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LoadPlan, Row, rowsFor } from './inventory';
import PackingViewer from './PackingViewer';
import TruckPager from './TruckPager';

export interface PackingHandle {
  show: (row: Row) => void;
}

function supports3D() {
  if (Platform.OS !== 'web') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export const PackingPreview = forwardRef<PackingHandle, { plan: LoadPlan }>(function PackingPreview({ plan }, ref) {
  const [expanded, setExpanded] = useState(false);
  const [available, setAvailable] = useState<boolean>();
  const [selected, setSelected] = useState<Row | null>(null);
  const rows = useMemo(() => rowsFor(plan.belongings, true), [plan]);

  function open(row: Row | null) {
    if (available === undefined) setAvailable(supports3D());
    setSelected(row);
    setExpanded(true);
  }
  useImperativeHandle(ref, () => ({ show: open }));
  if (!plan.packing.trucks.length) return null;

  return (
    <>
      <View style={styles.preview}>
        <TruckPager
          plan={plan} label="내 이삿짐 3D 적재 시뮬레이션 열기" onPress={() => open(null)}
          pageStyle={styles.page} captionStyle={styles.caption}
        />
        <View pointerEvents="none" style={styles.heading}><Text style={styles.title}>예상 적재 모습</Text></View>
        <View pointerEvents="none" style={styles.expand}>
          <Image source={require('../../../assets/figma/70b1089bace216b1.svg')} style={{ width: 24, height: 24 }} />
        </View>
      </View>
      {expanded && (
        <Modal animationType="slide" onRequestClose={() => setExpanded(false)}>
          <PackingViewer plan={plan} rows={rows} initial={selected} use3D={!!available} onClose={() => setExpanded(false)} />
        </Modal>
      )}
    </>
  );
});

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: 20, borderWidth: 1, borderColor: '#eee', overflow: 'hidden' },
  heading: { position: 'absolute', top: 15, left: 15 },
  title: { fontSize: 20, fontFamily: 'Pretendard-SemiBold', lineHeight: 28, letterSpacing: -0.2, color: '#000' },
  expand: { position: 'absolute', right: 15, bottom: 15, backgroundColor: '#0000000D', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  page: { paddingHorizontal: 15, paddingTop: 66, paddingBottom: 15 },
  caption: { top: 44, left: 15 },
});
