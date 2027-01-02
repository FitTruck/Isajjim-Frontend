import * as THREE from 'three';
import type { PlantSpot } from '../../domain/truck/simulation';
import { shadeOf } from './furnitureColors';
import { furnitureFaces } from './furnitureFaces';
import { FURNITURE_KINDS, type FurnitureKind } from './furnitureKinds';
import type { ModelSize } from './furnitureShapes';

const CM = 0.01;
/** 도형의 재질 순서. 마지막은 이미지가 없는 면이다. */
export const MATERIAL_FACES = ['front', 'side', 'top', undefined] as const;

export function buildModel(kind: FurnitureKind, size: ModelSize, loaded: boolean, plants?: PlantSpot[]) {
  const parts = furnitureFaces(kind, { ...size, x: 0, y: 0, z: 0 }, loaded, plants);
  const { fill } = FURNITURE_KINDS[kind];
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], index: number[] = [], lines: number[] = [];
  const faces = new THREE.BufferGeometry();
  MATERIAL_FACES.forEach((image, material) => {
    const start = index.length;
    for (const face of parts.flatMap(part => part.faces)) {
      if (face.image !== image) continue;
      const first = positions.length / 3;
      const light = face.color || !face.normal ? 1 : 1 - shadeOf(face.normal);
      const [r, g, b] = image ? [1, 1, 1] : new THREE.Color(face.color ?? fill).toArray();
      face.corners.forEach((corner, i) => {
        positions.push(...corner);
        uvs.push(face.uvs[i][0], 1 - face.uvs[i][1]);
        colors.push(r * light, g * light, b * light);
      });
      for (let i = 2; i < face.corners.length; i++) index.push(first, first + i - 1, first + i);
    }
    if (index.length > start) faces.addGroup(start, index.length - start, material);
  });
  for (const { corners, edges } of parts.flatMap(part => part.faces)) {
    corners.forEach((corner, i) => {
      if (!edges || edges.includes(i)) lines.push(...corner, ...corners[(i + 1) % corners.length]);
    });
  }
  faces.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  faces.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  faces.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  faces.setIndex(index);
  const edges = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  return { faces: faces.scale(CM, CM, CM), edges: edges.scale(CM, CM, CM) };
}
