/**
 * TruckContainer 컴포넌트
 *
 * 트럭 프리셋 기반 적재함 렌더링
 * - 바닥면과 벽면 (안쪽이 카메라를 향할 때만 보인다)
 * - 와이어프레임 가이드라인
 */

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import { TRUCK_COLORS } from './furnitureColors';

const HALF_TURN = Math.PI / 2;

const TruckContainer: React.FC<{ truckType: TruckType }> = ({ truckType }) => {
  const { width, depth, height } = TRUCK_DIMENSIONS[truckType];

  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(width, height, depth);
    const lines = new THREE.EdgesGeometry(box);
    box.dispose();
    return lines;
  }, [width, height, depth]);
  useEffect(() => () => edges.dispose(), [edges]);

  const panels: { position: [number, number, number]; rotation: [number, number, number]; size: [number, number]; color: string }[] = [
    { position: [0, 0, 0], rotation: [-HALF_TURN, 0, 0], size: [width, depth], color: TRUCK_COLORS.floor },
    { position: [0, height / 2, -depth / 2], rotation: [0, 0, 0], size: [width, height], color: TRUCK_COLORS.back },
    { position: [-width / 2, height / 2, 0], rotation: [0, HALF_TURN, 0], size: [depth, height], color: TRUCK_COLORS.side },
    { position: [width / 2, height / 2, 0], rotation: [0, -HALF_TURN, 0], size: [depth, height], color: TRUCK_COLORS.side },
  ];

  return (
    <group>
      <lineSegments geometry={edges} position={[0, height / 2, 0]}>
        <lineBasicMaterial color={TRUCK_COLORS.front} toneMapped={false} />
      </lineSegments>
      {panels.map(({ position, rotation, size, color }, i) => (
        // 가장 먼저 그리고 깊이를 남기지 않아, 옆 트럭의 벽도 뒤에 있는 짐을 가리지 않는다.
        <mesh key={i} position={position} rotation={rotation} renderOrder={-1}>
          <planeGeometry args={size} />
          <meshBasicMaterial color={color} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

export default TruckContainer;
