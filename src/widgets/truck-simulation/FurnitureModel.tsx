import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlacedBox } from '../../domain/bin-packing/types';
import { DIMMED_OPACITY } from './furnitureColors';
import { buildModel, MATERIAL_FACES } from './furnitureGeometry';
import { FURNITURE_KINDS, type Look } from './furnitureKinds';
import { entryPosition, LOAD_STEP_MS } from './loadingMotion';
import { useFurnitureTextures } from './useFurnitureTextures';

interface FurnitureModelProps {
  look: Look;
  placement: PlacedBox;
  truckDepthM: number;
  instant: boolean;
  loaded: boolean;
  visible: boolean;
  dimmed: boolean;
}

export default function FurnitureModel({
  look: { kind, plants }, placement, truckDepthM, instant, loaded, visible, dimmed,
}: FurnitureModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const redraw = useThree(state => state.invalidate);
  const { width, height, depth, orientation } = placement;
  const { fill, line } = FURNITURE_KINDS[kind];
  const textures = useFurnitureTextures(kind);
  const { faces, edges } = useMemo(
    () => buildModel(kind, { width, height, depth, orientation }, loaded, plants),
    [kind, width, height, depth, orientation, loaded, plants],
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

  useEffect(() => { redraw(); }, [textures, redraw]);

  if (!visible) return null;
  const fade = { transparent: dimmed, opacity: dimmed ? DIMMED_OPACITY : 1, depthWrite: !dimmed, toneMapped: false };

  return (
    <group ref={groupRef} position-x={placement.x / 100} position-y={placement.y / 100}>
      <mesh geometry={faces}>
        {MATERIAL_FACES.map((face, i) => {
          const map = face && textures[face];
          return (
            <meshBasicMaterial
              key={`${face}-${dimmed}-${!!map}`} attach={`material-${i}`} {...fade}
              map={map ?? null} color={map || !face ? '#fff' : fill}
              side={THREE.DoubleSide} vertexColors polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1}
            />
          );
        })}
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial key={`edges-${dimmed}`} {...fade} color={line} />
      </lineSegments>
    </group>
  );
}
