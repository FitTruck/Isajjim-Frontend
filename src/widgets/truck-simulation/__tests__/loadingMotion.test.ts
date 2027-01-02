import { describe, expect, it } from '@jest/globals';
import { Orientation } from '../../../domain/bin-packing/types';
import { entryPosition, loadingFrames, loadingSequence } from '../loadingMotion';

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

  it('한 트럭에서는 짐을 0.24초마다 하나씩 싣고 끝을 알린다', () => {
    const step = (itemId: string, truckIdx: number) => ({ itemId, truckIdx });
    expect(loadingFrames([step('a', 0), step('b', 0)])).toEqual([
      { wait: 0, truckIdx: 0, loaded: 0, completed: false },
      { wait: 340, truckIdx: 0, loaded: 1, completed: false },
      { wait: 240, truckIdx: 0, loaded: 2, completed: false },
      { wait: 240, truckIdx: 0, loaded: 2, completed: true },
    ]);
  });

  it('다른 트럭 차례가 되면 그 트럭을 먼저 비춘 뒤 짐을 싣는다', () => {
    const step = (itemId: string, truckIdx: number) => ({ itemId, truckIdx });
    expect(loadingFrames([step('a', 0), step('b', 1), step('tv', 0)]).slice(1)).toEqual([
      { wait: 340, truckIdx: 0, loaded: 1, completed: false },
      { wait: 740, truckIdx: 1, loaded: 1, completed: false },
      { wait: 1040, truckIdx: 1, loaded: 2, completed: false },
      { wait: 740, truckIdx: 0, loaded: 2, completed: false },
      { wait: 1040, truckIdx: 0, loaded: 3, completed: false },
      { wait: 240, truckIdx: 0, loaded: 3, completed: true },
    ]);
  });
});
