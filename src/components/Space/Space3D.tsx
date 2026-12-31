import React, { useMemo, useRef, useState } from 'react';
import ResizeObserverPolyfill from 'resize-observer-polyfill';
if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverPolyfill;
}
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Canvas as WebCanvas } from '@react-three/fiber';

const Canvas: typeof WebCanvas = Platform.OS === 'web'
  ? WebCanvas
  : require('@react-three/fiber/native').Canvas;
import { PinLabels, PinTracker, usePinPositions } from './BoxPins';
import { CAMERA_FOV, fitCamera } from './cameraFit';
import { MultiTruckScene } from './MultiTruckScene';
import { AnimatedControls, PinchZoomController } from './SceneControls';
import { kindOf } from './furnitureKinds';
import { pinsFor, sceneBounds, viewCenter } from './sceneLayout';
import { useLoadingMotion } from './useLoadingMotion';
import { usePinchZoom } from './usePinchZoom';
import type { SimulationFurniture, TruckType } from '../../types/simulation';
import type { MultiTruckResult } from '../../binPacking/types';

export interface Space3DProps {
  furniture: SimulationFurniture[];
  packing: MultiTruckResult;
  /** 싣는 과정을 건너뛰고 다 실은 모습부터 보여 준다. */
  instantResult?: boolean;
  highlightedItemIds?: Set<string> | null;
  pins?: Map<string, string>;
}

export default function Space3D({ furniture, packing, instantResult = false, highlightedItemIds, pins }: Space3DProps) {
  const { trucks } = packing;
  const kinds = useMemo(() => new Map(furniture.map(item => [String(item.furnitureId), kindOf(item)])), [furniture]);
  const { truckIdx, visibleItemIds, completed } = useLoadingMotion(trucks, instantResult);

  const orbitControlsRef = useRef<any>(null);
  const { zoomDeltaRef, pinchResponder } = usePinchZoom(orbitControlsRef);
  const [aspect, setAspect] = useState(1);
  const cameraPosition = useMemo(() => {
    const { center, size } = sceneBounds(trucks);
    return fitCamera(center, size, aspect);
  }, [trucks, aspect]);
  const target = useMemo(() => viewCenter(trucks, truckIdx, completed), [trucks, truckIdx, completed]);

  const pinList = useMemo(() => pinsFor(trucks, pins, visibleItemIds), [trucks, pins, visibleItemIds]);
  const pinPositions = usePinPositions(pinList);

  return (
    <View
      style={styles.canvasContainer} {...(Platform.OS === 'web' ? undefined : pinchResponder.panHandlers)}
      onLayout={({ nativeEvent: { layout } }) => { if (layout.height > 0) setAspect(layout.width / layout.height); }}
    >
      <Canvas
        frameloop="demand"
        camera={{ position: cameraPosition, fov: CAMERA_FOV }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ invalidate }) => invalidate(60)}
      >
        <color attach="background" args={['#FFFFFF']} />
        <MultiTruckScene
          trucks={trucks}
          instant={instantResult}
          visibleItemIds={visibleItemIds}
          kinds={kinds}
          highlightedItemIds={highlightedItemIds}
        />
        <PinTracker pins={pinList} positions={pinPositions} />
        <PinchZoomController zoomDeltaRef={zoomDeltaRef} controlsRef={orbitControlsRef} />
        <AnimatedControls
          truckType={trucks[truckIdx].type as TruckType}
          targetPosition={target}
          cameraPosition={cameraPosition}
          controlsRef={orbitControlsRef}
        />
      </Canvas>

      <PinLabels pins={pinList} positions={pinPositions} />

      {!completed && (
        <View style={styles.controlsOverlay}>
          <Text style={styles.loadingText}>적재 중...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  canvasContainer: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
    overflow: 'hidden',
  },
  controlsOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    fontSize: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
});
