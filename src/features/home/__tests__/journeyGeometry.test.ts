import { describe, expect, it } from '@jest/globals';
import { journeyGeometry, truckPosition, type Point } from '../lib/journeyGeometry';

describe('홈 경로 지도', () => {
  const routes: Point[][] = [
    [
      [126.98, 37.56],
      [129.07, 35.18],
    ],
    [
      [126.53, 33.5],
      [126.53, 33.501],
    ],
    [
      [128.4, 36],
      [128.4, 36],
      [128.401, 36],
    ],
    [
      [127, 37],
      [127, 37],
    ],
    [
      [129.07, 35.18],
      [126.98, 37.56],
      [129.071, 35.181],
    ],
  ];
  for (const points of routes) {
    it(points.join(' → '), () => {
      const route = journeyGeometry(points);
      expect(route.tiles.length).toBeLessThanOrEqual(9);
      expect(route.tiles.length).toBeGreaterThan(0);
      for (const [x, y] of route.line) {
        expect(x).toBeGreaterThan(47);
        expect(x).toBeLessThan(353);
        expect(y).toBeGreaterThan(52);
        expect(y).toBeLessThan(242);
        expect(route.tiles.some(t => x >= t.left && x <= t.left + t.size && y >= t.top && y <= t.top + t.size)).toBe(
          true,
        );
      }
      for (const progress of [0, 1]) {
        const { x, y } = truckPosition(route, progress);
        const endpoint = route.line[progress ? route.line.length - 1 : 0];
        expect(x).toBeCloseTo(endpoint[0]);
        expect(y).toBeCloseTo(endpoint[1]);
      }
    });
  }
  it('좌표 간격이 달라도 이동 거리에 따라 진행한다', () => {
    const route = journeyGeometry([
      [127, 37],
      [127.001, 37],
      [127.1, 37],
    ]);
    expect(truckPosition(route, 0.5).x).toBeCloseTo(200);
  });
});
