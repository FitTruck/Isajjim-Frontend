import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Colors } from './furnitureColors';
import { type Part, placeParts, type Shape } from './furnitureShapes';

const CM = 0.01; // m

function partGeometry({ x0, x1, y0, y1, z0, z1, round }: Part) {
  const geometry = round ? new THREE.SphereGeometry(0.5, 12, 8) : new THREE.BoxGeometry();
  return geometry.scale(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

// 어느 방향에서 봐도 적재 그림과 같은 색이 되도록 조명 대신 면의 방향으로 색을 정한다.
function paint(geometry: THREE.BufferGeometry, faces: Colors['main']) {
  const [top, side, end] = faces.map(face => new THREE.Color(face).toArray());
  const { normal } = geometry.attributes;
  const colors = Array.from({ length: normal.count }, (_, i) =>
    normal.getY(i) > 0.5 ? top : Math.abs(normal.getX(i)) > 0.5 ? side : end).flat();
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

function merge(geometries: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(geometries);
  geometries.forEach(geometry => geometry.dispose());
  if (!merged) throw new Error('가구 부품을 합치지 못했습니다.');
  return merged;
}

/** 부품이 많아도 가구 하나를 면과 선 각각 한 덩어리로 그린다. 치수는 cm로 받고 결과는 m다. */
export function buildModel(shape: Shape, width: number, height: number, depth: number, loaded: boolean, colors: Colors) {
  const parts = placeParts(shape, { x: 0, y: 0, z: 0, width, height, depth }, loaded);
  const faces = merge(parts.map(part => paint(partGeometry(part), colors[part.tone])));
  const edges = merge(parts.filter(part => !part.round).map(part => {
    const box = partGeometry(part);
    const lines = new THREE.EdgesGeometry(box);
    box.dispose();
    return lines;
  }));
  return { faces: faces.scale(CM, CM, CM), edges: edges.scale(CM, CM, CM) };
}
