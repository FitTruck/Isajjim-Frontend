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
        <mesh key={i} position={position} rotation={rotation} renderOrder={-1}>
          <planeGeometry args={size} />
          <meshBasicMaterial color={color} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

export default TruckContainer;
