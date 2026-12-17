import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { Modal, Platform, Pressable, useWindowDimensions, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import type { SimulationFurniture, Space3DProps } from '../../types/simulation';
import { RoundButton } from '../common/MobileUI';
import Space3D from '../Space/Space3D';

export interface PackingHandle {
  highlight: (ids: Set<string>) => void;
}

const illustration = require('../../../assets/figma/04803a395923aa12.gif');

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
  packing?: Space3DProps['packing'];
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

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="내 이삿짐 3D 적재 시뮬레이션 열기"
        style={styles.preview}
        onPress={() => open(null)}
      >
        <Image source={illustration} style={StyleSheet.absoluteFill} />
        <Text style={styles.title}>예상 적재 모습</Text>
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
                <>
                  <Image source={illustration} style={styles.full} contentFit="contain" />
                  <Text style={styles.hint}>실시간 3D를 표시할 수 없어 예시를 보여드려요.</Text>
                </>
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
  hint: { textAlign: 'center', fontFamily: 'Pretendard-Regular', fontSize: 15, padding: 16, color: '#666' },
});
