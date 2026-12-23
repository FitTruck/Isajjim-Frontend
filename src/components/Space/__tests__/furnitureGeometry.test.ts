import { describe, expect, it, jest } from '@jest/globals';
import { Vector3 } from 'three';
import { colorsFor } from '../furnitureColors';
import { buildModel } from '../furnitureGeometry';
import { buildParts, type Shape } from '../furnitureShapes';

// three의 examples는 ESM이라 Jest가 읽지 못한다. 같은 함수의 CommonJS 판으로 바꾼다.
jest.mock('three/examples/jsm/utils/BufferGeometryUtils.js', () => ({
  mergeGeometries: jest.requireActual<typeof import('three-stdlib')>('three-stdlib').mergeBufferGeometries,
}));

const BOX_VERTICES = 24;

describe('3D 가구 모형', () => {
  // 부품 두께와 개수는 cm로 정한다. m 값을 넘기면 옷장 문이나 소파 방석이 하나로 줄어든다.
  it.each<[Shape, number, number, number]>([
    ['sofa', 210, 85, 90], ['cabinet', 180, 200, 60], ['drawers', 80, 120, 45], ['shelf', 80, 180, 30], ['table', 120, 75, 70],
  ])('%s는 적재 그림과 같은 부품을 m 크기로 그린다', (shape, width, height, depth) => {
    const { faces, edges } = buildModel(shape, width, height, depth, false, colorsFor('wood', false));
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
});
