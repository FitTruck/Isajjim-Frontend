import { describe, expect, it, jest } from '@jest/globals';
import { Vector3 } from 'three';
import { Orientation } from '../../../binPacking/types';
import { colorsFor } from '../furnitureColors';
import { buildModel } from '../furnitureGeometry';
import { buildParts, type Shape } from '../furnitureShapes';

jest.mock('three/examples/jsm/utils/BufferGeometryUtils.js', () => ({
  mergeGeometries: jest.requireActual<typeof import('three-stdlib')>('three-stdlib').mergeBufferGeometries,
}));

const BOX_VERTICES = 24;

describe('3D 가구 모형', () => {
  it.each<[Shape, number, number, number]>([
    ['sofa', 210, 85, 90], ['cabinet', 180, 200, 60], ['drawers', 80, 120, 45], ['shelf', 80, 180, 30], ['table', 120, 75, 70],
  ])('%s는 적재 그림과 같은 부품을 m 크기로 그린다', (shape, width, height, depth) => {
    const size = { width, height, depth, orientation: Orientation.LWH };
    const { faces, edges } = buildModel(shape, size, false, colorsFor('wood', false));
    const parts = buildParts(shape, width, height, depth);

    expect(faces.attributes.position.count).toBe(parts.length * BOX_VERTICES);
    [faces, edges].forEach(geometry => {
      geometry.computeBoundingBox();
      const size = geometry.boundingBox!.getSize(new Vector3());
      expect(size.x).toBeCloseTo(width / 100);
      expect(size.y).toBeCloseTo(height / 100);
      expect(size.z).toBeCloseTo(depth / 100);
    });
  });

  it('옆으로 세운 책상의 3D 면과 윤곽선에 수직 상판이 보인다', () => {
    const size = { width: 75, height: 60, depth: 120, orientation: Orientation.HLW };
    const { faces, edges } = buildModel('table', size, false, colorsFor('wood', false));
    for (const geometry of [faces, edges]) {
      const { position } = geometry.attributes;
      const vertices = Array.from({ length: position.count }, (_, i) => [
        position.getX(i), position.getY(i), position.getZ(i),
      ]);
      expect(vertices).toContainEqual([expect.closeTo(0.325), expect.closeTo(0.60), expect.closeTo(0.60)]);
      expect(vertices).toContainEqual([expect.closeTo(0.375), expect.closeTo(0), expect.closeTo(-0.60)]);
    }
  });
});
