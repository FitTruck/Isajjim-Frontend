import { describe, expect, it } from '@jest/globals';
import { TRUCK_ORDER, TRUCK_PRESETS } from '../../../domain/bin-packing/constants';
import { truckShape } from '../truckShape';

/** 그림자가 차체 밖으로 번지는 폭 */
const SHADOW = 30;

describe.each(TRUCK_ORDER)('%s 트럭 모양', type => {
  const { faces, ground, front, side } = truckShape(type);
  const { width, depth } = TRUCK_PRESETS[type];

  it('운전석과 바퀴가 짐을 싣는 공간에 들어오지 않는다', () => {
    for (const { points } of faces) {
      const above = points.some(([, y]) => y > 0);
      if (above) for (const [, , z] of points) expect(z).toBeLessThan(-depth / 2);
    }
  });

  it('알려준 높이와 길이를 벗어나지 않는다', () => {
    for (const [x, y, z] of faces.flatMap(face => face.points)) {
      expect(Math.abs(x)).toBeLessThanOrEqual(width / 2 + Math.max(side, SHADOW));
      expect(y).toBeGreaterThanOrEqual(-ground - 1);
      expect(z).toBeGreaterThanOrEqual(-depth / 2 - front - SHADOW);
      expect(z).toBeLessThanOrEqual(depth / 2 + SHADOW);
    }
  });

  it('면의 방향이 실제 모양과 맞는다', () => {
    for (const { points, normal } of faces) {
      const [a, b, c] = [points[0], points[Math.floor(points.length / 3)], points[Math.floor(points.length * 2 / 3)]];
      const u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const length = Math.hypot(...cross);
      if (length < 1) continue;
      expect(Math.abs(cross.reduce((sum, n, i) => sum + n * normal[i], 0)) / length / Math.hypot(...normal)).toBeGreaterThan(0.9);
    }
  });
});
