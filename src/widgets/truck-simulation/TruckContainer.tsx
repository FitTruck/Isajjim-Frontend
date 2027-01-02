import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TruckType, TRUCK_DIMENSIONS } from '../../domain/truck/simulation';
import { TRUCK_COLORS } from './furnitureColors';
import { type Face, truckShape } from './truckShape';

const HALF_TURN = Math.PI / 2;

const toM = (n: number) => n / 100;

function bodyGeometry(faces: readonly Face[]) {
  const positions: number[] = [], colors: number[] = [];
  for (const { points, color, shades } of faces) {
    const rgb = (shades ?? [color]).map(shade => new THREE.Color(shade).toArray());
    for (let i = 1; i < points.length - 1; i++) {
      for (const corner of [0, i, i + 1]) {
        positions.push(...points[corner].map(toM));
        colors.push(...rgb[shades ? corner : 0]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const TruckContainer: React.FC<{ truckType: TruckType }> = ({ truckType }) => {
  const { width, depth, height } = TRUCK_DIMENSIONS[truckType];

  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(width, height, depth);
    const lines = new THREE.EdgesGeometry(box);
    box.dispose();
    return lines;
  }, [width, height, depth]);
  useEffect(() => () => edges.dispose(), [edges]);

  const body = useMemo(() => bodyGeometry(truckShape(truckType).faces), [truckType]);
  useEffect(() => () => body.dispose(), [body]);

  const panels: { position: [number, number, number]; rotation: [number, number, number]; size: [number, number]; color: string }[] = [
    { position: [0, 0, 0], rotation: [-HALF_TURN, 0, 0], size: [width, depth], color: TRUCK_COLORS.floor },
    { position: [0, height / 2, -depth / 2], rotation: [0, 0, 0], size: [width, height], color: TRUCK_COLORS.back },
    { position: [-width / 2, height / 2, 0], rotation: [0, HALF_TURN, 0], size: [depth, height], color: TRUCK_COLORS.side },
    { position: [width / 2, height / 2, 0], rotation: [0, -HALF_TURN, 0], size: [depth, height], color: TRUCK_COLORS.side },
  ];

  return (
    <group>
      {/* 적재함 벽은 깊이를 기록하지 않으므로 차체를 먼저 그려야 벽 너머의 운전석이 가려진다. */}
      <mesh geometry={body} renderOrder={-2}>
        <meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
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
