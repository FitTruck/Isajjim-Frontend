import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import type { MultiTruckResult } from '../../binPacking/types';
import type { SimulationFurniture } from '../../types/simulation';
import { RoundButton } from '../common/MobileUI';
import Space3D from '../Space/Space3D';
import TruckDiagram from './TruckDiagram';

export interface PackingHandle {
  highlight: (ids: Set<string>) => void;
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

interface PreviewProps {
  entries: SimulationFurniture[];
  packing: MultiTruckResult;
}

export const PackingPreview = forwardRef<PackingHandle, PreviewProps>(function PackingPreview({ entries, packing }, ref) {
  const { top, bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [available, setAvailable] = useState<boolean>();
  const [highlight, setHighlight] = useState<Set<string> | null>(null);

  function open(ids: Set<string> | null) {
    if (available === undefined) setAvailable(supports3D());
    setHighlight(ids);
    setExpanded(true);
  }
  useImperativeHandle(ref, () => ({ highlight: open }));
  const { trucks } = packing;
  if (!trucks.length) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="내 이삿짐 3D 적재 시뮬레이션 열기"
        style={styles.preview}
        onPress={() => open(null)}
      >
        <Text style={styles.title}>예상 적재 모습</Text>
        {trucks.length > 1 && <Text style={styles.caption}>첫 번째 트럭 · 전체 {trucks.length}대</Text>}
        <View style={styles.diagram}>
          <TruckDiagram truck={trucks[0]} entries={entries} />
        </View>
        <View style={styles.expand}>
          <Image source={require('../../../assets/figma/70b1089bace216b1.svg')} style={{ width: 24, height: 24 }} />
        </View>
      </Pressable>
      {expanded && (
        <Modal animationType="slide" onRequestClose={() => setExpanded(false)}>
          <View style={[styles.full, { paddingTop: top, paddingBottom: bottom }]}>
            <View style={styles.header}>
              <Text style={styles.title}>예상 적재 모습</Text>
              <RoundButton label="닫기" icon="close" onPress={() => setExpanded(false)} />
            </View>
            <View style={styles.full}>
              {available && entries.length ? (
                <Space3D cameraDistanceMultiplier={Math.max(1, 0.85 * height / width)} furniture={entries} packing={packing} autoPlay highlightedFurnitureIds={highlight} />
              ) : (
                <ScrollView contentContainerStyle={styles.diagrams}>
                  <Text style={styles.caption}>이 기기에서는 계산한 배치를 그림으로 보여드려요.</Text>
                  {trucks.map((truck, index) => (
                    <View key={index} style={styles.preview}>
                      <Text style={styles.title}>{index + 1}번 트럭</Text>
                      <View style={styles.diagram}>
                        <TruckDiagram truck={truck} entries={entries} highlight={highlight} />
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      )}
    </>
  );
});

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: 20, borderWidth: 1, borderColor: '#eee', overflow: 'hidden', padding: 15 },
  title: { fontSize: 20, fontFamily: 'Pretendard-SemiBold', lineHeight: 28, letterSpacing: -0.2, color: '#000' },
  expand: { position: 'absolute', right: 15, bottom: 15, backgroundColor: '#0000000D', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  full: { flex: 1, backgroundColor: 'white' },
  caption: { fontFamily: 'Pretendard-Regular', fontSize: 14, lineHeight: 20, color: '#666' },
  diagram: { flex: 1, width: '100%', paddingTop: 8 },
  diagrams: { padding: 16, gap: 16, alignSelf: 'center', width: '100%', maxWidth: 560 },
});
