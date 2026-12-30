import * as THREE from 'three';
import { SHADE } from './furnitureColors';
import { furnitureFaces } from './furnitureFaces';
import { FURNITURE_KINDS, type FurnitureKind } from './furnitureKinds';
import type { ModelSize } from './furnitureShapes';

const CM = 0.01;
/** 도형의 재질 순서. 마지막은 이미지가 없는 면이다. */
export const MATERIAL_FACES = ['front', 'side', 'top', undefined] as const;

export function buildModel(kind: FurnitureKind, size: ModelSize, loaded: boolean) {
  const parts = furnitureFaces(kind, { ...size, x: 0, y: 0, z: 0 }, loaded);
  const cutout = FURNITURE_KINDS[kind].shape === 'cutout';
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], index: number[] = [], lines: number[] = [];
  const faces = new THREE.BufferGeometry();
  MATERIAL_FACES.forEach((image, material) => {
    const start = index.length;
    for (const face of parts.flatMap(part => part.faces)) {
      if (face.image !== image) continue;
      const first = positions.length / 3;
      const light = cutout ? 1 : 1 - SHADE[face.axis];
      face.corners.forEach((corner, i) => {
        positions.push(...corner);
        uvs.push(face.uvs[i][0], 1 - face.uvs[i][1]);
        colors.push(light, light, light);
      });
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    if (index.length > start) faces.addGroup(start, index.length - start, material);
  });
  if (!cutout) {
    for (const { faces: sides } of parts) {
      for (const { corners } of [sides[0], sides[1]]) {
        corners.forEach((corner, i) => lines.push(...corner, ...corners[(i + 1) % 4]));
      }
      sides[0].corners.forEach((corner, i) => lines.push(...corner, ...sides[1].corners[i]));
    }
  }
  faces.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  faces.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  faces.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  faces.setIndex(index);
  const edges = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  return { faces: faces.scale(CM, CM, CM), edges: edges.scale(CM, CM, CM) };
}
