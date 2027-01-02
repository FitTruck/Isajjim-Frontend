import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Platform } from 'react-native';
import * as THREE from 'three';
import { TruckType, TRUCK_DIMENSIONS } from '../../domain/truck/simulation';
import { releaseLostTouches } from './touchHandover';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

interface AnimatedControlsProps {
  truckType: TruckType;
  targetPosition: [number, number, number];
  cameraPosition: [number, number, number];
  animationDuration?: number;
  controlsRef: React.RefObject<any>;
}

export const AnimatedControls: React.FC<AnimatedControlsProps> = ({
  truckType,
  targetPosition,
  cameraPosition,
  animationDuration = 800,
  controlsRef,
}) => {

  const cameraDistance = useMemo(() => {
    const dims = TRUCK_DIMENSIONS[truckType];
    const maxDim = Math.max(dims.width, dims.depth, dims.height);
    return { min: maxDim * 0.75, max: maxDim * 10 };
  }, [truckType]);

  const camera = useThree(state => state.camera);
  const redraw = useThree(state => state.invalidate);
  useEffect(() => {
    camera.position.set(...cameraPosition);
    redraw();
  }, [camera, cameraPosition, redraw]);

  // 웹에서는 손을 정상으로 뗀 뒤에도 같은 신호가 오고, 회전 조작이 취소된 터치를 직접 처리한다.
  useEffect(() => {
    const canvas = controlsRef.current?.domElement;
    if (Platform.OS !== 'web' && canvas) return releaseLostTouches(canvas);
  }, [controlsRef]);

  const animState = useRef({
    isAnimating: false,
    startTime: 0,
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  useEffect(() => {
    if (!controlsRef.current) return;

    const current = controlsRef.current.target.clone();
    const target = new THREE.Vector3(...targetPosition);

    if (current.distanceTo(target) < 0.01) return;

    animState.current = {
      isAnimating: true,
      startTime: performance.now(),
      startTarget: current,
      endTarget: target,
    };
    redraw();
  }, [targetPosition, redraw]);

  useFrame(() => {
    if (!controlsRef.current || !animState.current.isAnimating) return;

    const elapsed = performance.now() - animState.current.startTime;
    const progress = Math.min(elapsed / animationDuration, 1);
    const eased = easeOutCubic(progress);

    controlsRef.current.target.lerpVectors(
      animState.current.startTarget,
      animState.current.endTarget,
      eased
    );

    if (progress >= 1) {
      animState.current.isAnimating = false;
    }
    redraw();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={true}
      enablePan={false}
      dampingFactor={0.05}
      minDistance={cameraDistance.min}
      maxDistance={cameraDistance.max}
      maxPolarAngle={Math.PI / 2.1}
    />
  );
};

export function PinchZoomController({ zoomDeltaRef, controlsRef }: {
  zoomDeltaRef: React.RefObject<number>;
  controlsRef: React.RefObject<any>;
}) {
  useFrame(() => {
    const delta = zoomDeltaRef.current ?? 0;
    if (Math.abs(delta) < 0.001 || !controlsRef.current) return;
    (zoomDeltaRef as React.MutableRefObject<number>).current = 0;

    const controls = controlsRef.current;
    const target = controls.target.clone() as THREE.Vector3;
    const dir = controls.object.position.clone().sub(target);
    const currentDist = dir.length();
    const newDist = Math.max(
      controls.minDistance,
      Math.min(controls.maxDistance, currentDist * (1 - delta * 2))
    );
    controls.object.position.copy(target.add(dir.normalize().multiplyScalar(newDist)));
    controls.update();
  });
  return null;
}
