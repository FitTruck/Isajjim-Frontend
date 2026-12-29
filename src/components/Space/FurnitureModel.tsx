import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlacedBox } from '../../binPacking/types';
import { colorsFor, DIMMED_OPACITY } from './furnitureColors';
import { buildModel } from './furnitureGeometry';
import type { ColorGroup, Shape } from './furnitureShapes';

import { entryPosition, LOAD_STEP_MS } from './loadingMotion';

interface FurnitureModelProps {
  shape: Shape;
  color: ColorGroup;
  placement: PlacedBox;
  truckDepthM: number;
  instant: boolean;
  loaded: boolean;
  visible: boolean;
  lit: boolean;
  dimmed: boolean;
}

export default function FurnitureModel({
  shape, color, placement, truckDepthM, instant, loaded, visible, lit, dimmed,
}: FurnitureModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const redraw = useThree(state => state.invalidate);
  const { width, height, depth, orientation } = placement;
  const colors = colorsFor(color, lit);
  const { faces, edges } = useMemo(
    () => buildModel(shape, { width, height, depth, orientation }, loaded, colors),
    [shape, width, height, depth, orientation, loaded, colors],
  );
  useEffect(() => () => { faces.dispose(); edges.dispose(); }, [faces, edges]);
  const target = placement.z;
  useLayoutEffect(() => {
    if (!visible || !groupRef.current) return;
    if (instant) {
      groupRef.current.position.z = target / 100;
      redraw();
      return;
    }
    const startTime = performance.now();
    let frame = 0;
    const animate = () => {
      const group = groupRef.current;
      if (!group) return;
      const progress = (performance.now() - startTime) / LOAD_STEP_MS;
      group.position.z = entryPosition(truckDepthM, depth, target, progress);
      redraw();
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(frame);
  }, [visible, instant, target, depth, truckDepthM, redraw]);

  if (!visible) return null;
  const fade = { transparent: dimmed, opacity: dimmed ? DIMMED_OPACITY : 1, depthWrite: !dimmed, toneMapped: false };

  return (
    <group ref={groupRef} position-x={placement.x / 100} position-y={placement.y / 100}>
      <mesh geometry={faces}>
        <meshBasicMaterial key={`faces-${dimmed}`} {...fade} vertexColors polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial key={`edges-${dimmed}`} {...fade} color={colors.line} />
      </lineSegments>
    </group>
  );
}
