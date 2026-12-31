import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import ResizeObserverPolyfill from 'resize-observer-polyfill';
import { Canvas as WebCanvas, useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import type { TruckPlacement } from '../../binPacking/types';
import type { SimulationFurniture } from '../../types/simulation';
import { CAMERA_FOV, fitTurningCamera } from '../Space/cameraFit';
import { kindOf } from '../Space/furnitureKinds';
import { MultiTruckScene } from '../Space/MultiTruckScene';
import { sceneBounds } from '../Space/sceneLayout';
import TruckMotion from './TruckMotion';

if (typeof window !== 'undefined' && !window.ResizeObserver) window.ResizeObserver = ResizeObserverPolyfill;
const Canvas: typeof WebCanvas = Platform.OS === 'web' ? WebCanvas : require('@react-three/fiber/native').Canvas;

/** 손으로 돌린 각도. 3D 화면이 준비되면 다시 그리는 함수를 채운다. */
export interface Turn {
  angle: number;
  redraw?: () => void;
}

export interface HomeTruckSceneProps {
  truck: TruckPlacement;
  entries: SimulationFurniture[];
  turn: React.RefObject<Turn>;
  moving: boolean;
}

/** 트럭의 한가운데를 축으로 돌린다. */
function Turntable({ turn, children }: React.PropsWithChildren<Pick<HomeTruckSceneProps, 'turn'>>) {
  const group = useRef<THREE.Group>(null);
  const redraw = useThree(state => state.invalidate);
  useEffect(() => {
    const current = turn.current;
    const mine = () => redraw();
    current.redraw = mine;
    // 안드로이드에서는 홈에 돌아올 때 새 3D 화면이 준비된 뒤에 이전 화면이 정리된다.
    return () => {
      if (current.redraw === mine) current.redraw = undefined;
    };
  }, [turn, redraw]);
  useFrame(() => {
    if (group.current) group.current.rotation.y = turn.current.angle;
  });
  return <group ref={group}>{children}</group>;
}

function Camera({ position }: { position: [number, number, number] }) {
  const camera = useThree(state => state.camera);
  const redraw = useThree(state => state.invalidate);
  useEffect(() => {
    camera.position.set(...position);
    camera.lookAt(0, 0, 0);
    redraw();
  }, [camera, position, redraw]);
  return null;
}

export default function HomeTruckScene({ truck, entries, turn, moving }: HomeTruckSceneProps) {
  const [aspect, setAspect] = useState(4 / 3);
  const trucks = useMemo(() => [truck], [truck]);
  const kinds = useMemo(() => new Map(entries.map(entry => [String(entry.furnitureId), kindOf(entry)])), [entries]);
  const loaded = useMemo(() => new Set(truck.placements.map(item => item.itemId)), [truck]);
  const { center, size } = useMemo(() => sceneBounds(trucks), [trucks]);
  const camera = useMemo(() => fitTurningCamera(size, aspect), [size, aspect]);

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.height > 0) setAspect(layout.width / layout.height);
      }}
    >
      <Canvas frameloop="demand" camera={{ position: camera, fov: CAMERA_FOV }} gl={{ antialias: true, alpha: true }}>
        <color attach="background" args={['#FFFFFF']} />
        <Camera position={camera} />
        <Turntable turn={turn}>
          <group position={[-center[0], -center[1], -center[2]]}>
            <MultiTruckScene key={truck.type} trucks={trucks} instant visibleItemIds={loaded} kinds={kinds} />
            <TruckMotion type={truck.type} moving={moving} />
          </group>
        </Turntable>
      </Canvas>
    </View>
  );
}
