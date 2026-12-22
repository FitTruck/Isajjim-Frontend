import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlacedBox } from '../../binPacking/types';
import { colorsFor, DIMMED_OPACITY } from './furnitureColors';
import { buildModel } from './furnitureGeometry';
import type { ColorGroup, Shape } from './furnitureShapes';

const DROP_HEIGHT = 1.5; // m
const DROP_MS = 270;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface FurnitureModelProps {
  shape: Shape;
  color: ColorGroup;
  placement: PlacedBox;
  loaded: boolean; // 위에 다른 짐이 놓였는지
  visible: boolean;
  lit: boolean;
  dimmed: boolean;
}

export default function FurnitureModel({ shape, color, placement, loaded, visible, lit, dimmed }: FurnitureModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hasAppeared = useRef(false);
  const redraw = useThree(state => state.invalidate);
  const { width, height, depth } = placement;
  const colors = colorsFor(color, lit);
  // 적재 결과에 수평 회전과 접기·분해 치수가 이미 반영되어 있다 (cm → m).
  const { faces, edges } = useMemo(
    () => buildModel(shape, width, height, depth, loaded, colors), [shape, width, height, depth, loaded, colors],
  );
  useEffect(() => () => { faces.dispose(); edges.dispose(); }, [faces, edges]);
  const targetY = placement.y / 100;

  useLayoutEffect(() => {
    if (visible && groupRef.current && !hasAppeared.current) {
      groupRef.current.position.y = targetY + DROP_HEIGHT;
    }
  }, [visible, targetY]);

  useEffect(() => {
    if (!visible || !groupRef.current) return;
    if (!hasAppeared.current) {
      groupRef.current.position.y = targetY + DROP_HEIGHT;
      hasAppeared.current = true;
    }
    const startY = groupRef.current.position.y;
    const startTime = performance.now();
    let frame = 0;
    const animate = () => {
      const group = groupRef.current;
      if (!group) return;
      const progress = Math.min((performance.now() - startTime) / DROP_MS, 1);
      group.position.y = progress < 1 ? startY + (targetY - startY) * easeOutBack(progress) : targetY;
      redraw();
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(frame);
  }, [visible, targetY, redraw]);

  if (!visible) return null;
  const fade = { transparent: dimmed, opacity: dimmed ? DIMMED_OPACITY : 1, depthWrite: !dimmed, toneMapped: false };

  return (
    <group ref={groupRef} position-x={placement.x / 100} position-z={placement.z / 100}>
      <mesh geometry={faces}>
        {/* 면을 조금 뒤로 밀어 같은 자리에 있는 외곽선이 묻히지 않게 한다. */}
        <meshBasicMaterial key={`faces-${dimmed}`} {...fade} vertexColors polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial key={`edges-${dimmed}`} {...fade} color={colors.line} />
      </lineSegments>
    </group>
  );
}
