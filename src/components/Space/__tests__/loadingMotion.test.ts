import { describe, expect, it } from '@jest/globals';
import { Orientation } from '../../../binPacking/types';
import { entryPosition, loadingSequence } from '../loadingMotion';

describe('시뮬레이션의 반입 경로', () => {
  it('후문 밖에서 시작해 도착 지점을 지나치지 않는다', () => {
    const positions = Array.from({ length: 101 }, (_, n) => entryPosition(2.8, 55, -65, n / 100));
    expect(positions[0]).toBeCloseTo(1.4 + 0.275);
    expect(positions.at(-1)).toBeCloseTo(-0.65);
    expect(positions.every((z, i) => !i || z <= positions[i - 1])).toBe(true);
  });

  it('차량별 받침 순서를 유지하면서 모든 취급 주의 짐을 마지막에 보여 준다', () => {
    const box = (itemId: string, loadLast = false) => ({
      itemId, loadLast, width: 30, depth: 50, height: 30, x: 0, y: 0, z: 0, orientation: Orientation.LWH,
    });
    const sequence = loadingSequence([
      { type: '5ton', utilization: 20, placements: [box('desk'), box('box'), box('tv', true)] },
      { type: '1ton', utilization: 30, placements: [box('sofa'), box('mirror', true)] },
    ]);
    expect(sequence.map(item => item.itemId)).toEqual(['desk', 'box', 'sofa', 'tv', 'mirror']);
    expect(sequence.map(item => item.truckIdx)).toEqual([0, 0, 1, 0, 1]);
  });
});
