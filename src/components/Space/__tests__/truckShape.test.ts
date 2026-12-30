import { describe, expect, it } from '@jest/globals';
import { TRUCK_ORDER, TRUCK_PRESETS } from '../../../binPacking/constants';
import { truckShape } from '../truckShape';

describe.each(TRUCK_ORDER)('%s 트럭 모양', type => {
  const { faces, ground, front } = truckShape(type);
  const { width, depth } = TRUCK_PRESETS[type];

  it('운전석과 바퀴가 짐을 싣는 공간에 들어오지 않는다', () => {
    for (const { points } of faces) {
      const above = points.some(([, y]) => y > 0);
      if (above) for (const [, , z] of points) expect(z).toBeLessThan(-depth / 2);
    }
  });

  it('알려준 높이와 길이를 벗어나지 않는다', () => {
    for (const [x, y, z] of faces.flatMap(face => face.points)) {
      expect(Math.abs(x)).toBeLessThanOrEqual(width / 2 + 3);
      expect(y).toBeGreaterThanOrEqual(-ground - 1e-6);
      expect(z).toBeGreaterThanOrEqual(-depth / 2 - front - 1 - 1e-6);
      expect(z).toBeLessThanOrEqual(depth / 2 + 1);
    }
  });

  it('면이 향하는 방향은 면과 수직이다', () => {
    for (const { points, normal, outlined } of faces) {
      if (!outlined) continue;
      const [a, b] = points;
      expect(Math.abs(normal.reduce((sum, n, i) => sum + n * (b[i] - a[i]), 0))).toBeLessThan(1e-6);
    }
  });
});
