import { describe, expect, it } from '@jest/globals';
import { Orientation } from '../../../domain/bin-packing/types';
import { furnitureFaces } from '../furnitureFaces';
import { buildParts, loadedItems, Shape, SHAPES } from '../furnitureShapes';
import { buildRoundParts, RoundShape } from '../roundShapes';

const sizes = [[220, 85, 90], [45, 90, 45], [132.5, 67.5, 9.5], [16, 1.2, 8], [55, 35, 40]] as const;

describe('가구 모양', () => {
  const states = SHAPES.flatMap((shape): [Shape, boolean][] => [[shape, false], [shape, true]]);

  it.each(states)('%s(위에 짐: %s)는 측정한 크기를 넘지도 줄이지도 않는다', (shape, loaded) => {
    for (const [width, height, depth] of sizes) {
      const parts = buildParts(shape, width, height, depth, loaded);
      for (const p of parts) {
        expect(p.x1 - p.x0).toBeGreaterThan(0);
        expect(p.y1 - p.y0).toBeGreaterThan(0);
        expect(p.z1 - p.z0).toBeGreaterThan(0);
      }
      const edge = (key: 'x' | 'y' | 'z') => [
        Math.min(...parts.map(p => p[`${key}0`])), Math.max(...parts.map(p => p[`${key}1`])),
      ];
      expect(edge('x')[0]).toBeCloseTo(0); expect(edge('x')[1]).toBeCloseTo(width);
      expect(edge('y')[0]).toBeCloseTo(0); expect(edge('y')[1]).toBeCloseTo(height);
      expect(edge('z')[0]).toBeCloseTo(0); expect(edge('z')[1]).toBeCloseTo(depth);
    }
  });

  it.each(states)('%s(위에 짐: %s)의 네모난 부품은 서로 겹치지 않는다', (shape, loaded) => {
    for (const [width, height, depth] of sizes) {
      const parts = buildParts(shape, width, height, depth, loaded);
      parts.forEach((a, i) => parts.slice(i + 1).forEach(b => {
        const overlap = Math.min(
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
          Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
          Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
        );
        expect(overlap).toBeLessThanOrEqual(1e-6);
      }));
    }
  });

  it.each<RoundShape>(['fan', 'plant', 'lamp', 'bedding'])('둥근 %s는 측정한 크기를 지키고 면이 바깥을 향한다', shape => {
    for (const [width, height, depth] of sizes) {
      const parts = buildRoundParts(shape, width, height, depth);
      const edge = (key: 'x' | 'y' | 'z') => [
        Math.min(...parts.map(p => p[`${key}0`])), Math.max(...parts.map(p => p[`${key}1`])),
      ];
      expect(edge('x')[0]).toBeCloseTo(0); expect(edge('x')[1]).toBeCloseTo(width);
      expect(edge('y')[0]).toBeCloseTo(0); expect(edge('y')[1]).toBeCloseTo(height);
      expect(edge('z')[0]).toBeCloseTo(0); expect(edge('z')[1]).toBeCloseTo(depth);
      for (const p of parts) {
        const center = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2];
        for (const { normal, corners } of p.faces) {
          if (!normal) continue;
          const outward = normal.reduce((sum, n, i) => sum + n * (corners[0][i] - center[i]), 0);
          expect(outward).toBeGreaterThan(0);
        }
      }
    }
  });

  it('소파는 긴 변이 어느 쪽이든 등받이를 뒤에 두고 배치 위치를 지킨다', () => {
    const box = { x: 10, y: 5, z: -20, height: 80 };
    const alongX = furnitureFaces('sofa', { ...box, width: 200, depth: 90, orientation: Orientation.LWH });
    const alongZ = furnitureFaces('sofa', { ...box, width: 90, depth: 200, orientation: Orientation.WLH });
    const tallest = (parts: typeof alongX) => parts.find(p => p.y1 === 85)!;
    expect(tallest(alongX)).toMatchObject({ x0: -90, x1: 110, z0: -65 });
    expect(tallest(alongZ)).toMatchObject({ z0: -120, z1: 80, x0: -35 });
    expect(Math.max(...alongZ.map(p => p.x1))).toBeCloseTo(55);
  });

  it.each<[Orientation, number, number, number, number[]]>([
    [Orientation.LWH, 120, 60, 75, [120, 60, 5]],
    [Orientation.WLH, 60, 120, 75, [60, 120, 5]],
    [Orientation.LHW, 120, 75, 60, [120, 5, 60]],
    [Orientation.HLW, 75, 120, 60, [5, 120, 60]],
    [Orientation.WHL, 60, 75, 120, [60, 5, 120]],
    [Orientation.HWL, 75, 60, 120, [5, 60, 120]],
  ])('책상을 %s 방향으로 돌려도 상판 두께와 적재 위치를 유지한다', (orientation, width, depth, height, top) => {
    const parts = furnitureFaces('table', { x: 10, y: 5, z: -20, width, depth, height, orientation });
    const sizes = parts.map(p => [p.x1 - p.x0, p.z1 - p.z0, p.y1 - p.y0]);
    expect(sizes).toContainEqual(top);
    expect(Math.min(...parts.map(p => p.x0))).toBe(10 - width / 2);
    expect(Math.max(...parts.map(p => p.x1))).toBe(10 + width / 2);
    expect(Math.min(...parts.map(p => p.z0))).toBe(-20 - depth / 2);
    expect(Math.max(...parts.map(p => p.z1))).toBe(-20 + depth / 2);
    expect(Math.min(...parts.map(p => p.y0))).toBe(5);
    expect(Math.max(...parts.map(p => p.y1))).toBe(5 + height);
  });

  it.each<[Orientation, number, number]>([
    [Orientation.LHW, 70, 115], [Orientation.HLW, 115, 70],
  ])('거울을 %s 방향으로 눕히면 반사면이 위를 향한다', (orientation, width, depth) => {
    const [part] = furnitureFaces('mirror', { x: 0, y: 8, z: 0, width, depth, height: 3.5, orientation });
    const front = part.faces.find(face => face.image === 'front')!;
    expect(front).toMatchObject({ normal: [0, 1, 0] });
    expect(front.corners.map(corner => corner[1])).toEqual([11.5, 11.5, 11.5, 11.5]);
  });

  it.each([Orientation.WHL, Orientation.LHW])('긴 변을 아래로 세운 거울은 방향 %i에서도 반사면을 세워 그린다', orientation => {
    const [part] = furnitureFaces('mirror', { x: 0, y: 0, z: 0, width: 8, depth: 189, height: 64, orientation });
    const front = part.faces.find(face => face.image === 'front')!;
    expect(front).toMatchObject({ normal: [1, 0, 0] });
  });

  it('세운 소파는 원래 좌석 수를 유지하고 등받이가 높이 전체를 차지한다', () => {
    const parts = furnitureFaces('sofa', { x: 0, y: 0, z: 0, width: 85, depth: 90, height: 210, orientation: Orientation.HWL });
    expect(parts).toHaveLength(7);
    expect(parts).toContainEqual(expect.objectContaining({ x0: -42.5, x1: 42.5, y0: 0, y1: 210, z0: -45 }));
  });

  it.each(['bed', 'bunkBed', 'sofa', 'chair', 'piano'] as const)('%s 위에 짐을 올리면 짐이 뜨지 않게 윗면을 채운다', shape => {
    const top = (loaded: boolean) => buildParts(shape, 200, 100, 100, loaded)
      .filter(p => p.y1 > 99.9).reduce((sum, p) => sum + (p.x1 - p.x0) * (p.z1 - p.z0), 0) / (200 * 100);
    expect(top(false)).toBeLessThan(0.7);
    expect(top(true)).toBeGreaterThan(0.7);
  });

  it('바로 위에 다른 짐이 놓인 짐만 찾는다', () => {
    const box = { x: 0, y: 0, z: 0, width: 100, height: 50, depth: 100 };
    expect([...loadedItems([
      { ...box, itemId: 'bed_0' }, { ...box, itemId: 'box_0', y: 50 },
      { ...box, itemId: 'beside_0', x: 100 }, { ...box, itemId: 'above_1', x: 200, y: 90 }, { ...box, itemId: 'gap_0', x: 200 },
    ])]).toEqual(['bed_0']);
  });
});
