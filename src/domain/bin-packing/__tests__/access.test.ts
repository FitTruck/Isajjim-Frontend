import { describe, expect, it } from '@jest/globals';
import { canLoadInOrder } from '../access';
import { Orientation, type PlacedBox } from '../types';

const space = { width: 165, height: 165, depth: 275 };
const panel: PlacedBox = {
  itemId: 'mirror', x: 0, y: 0, z: 43, width: 8, height: 64, depth: 189,
  loadLast: true, carry: 'panel', stackable: false, orientation: Orientation.LWH,
};
const block = (x: number, z: number): PlacedBox => ({
  itemId: 'box-' + x + '-' + z, x, y: 0, z, width: 20, depth: 30, height: 45,
  orientation: Orientation.LWH,
});

describe('최종 순서로 후문에서 반입', () => {
  it('앞뒤로 엇갈린 장애물 사이에서 통로가 좌우로 바뀌면 거절한다', () => {
    const left = block(-28, -30), right = block(28, 90);
    expect(canLoadInOrder([left, panel], space)).toBe(true);
    expect(canLoadInOrder([right, panel], space)).toBe(true);
    expect(canLoadInOrder([left, right, panel], space)).toBe(false);
  });

  it('한쪽에 40cm 통로, 반대쪽 짐과 5cm 간격을 확보한다', () => {
    expect(canLoadInOrder([block(-54, 0), block(19, 0), panel], space)).toBe(true);
    expect(canLoadInOrder([block(-53.99, 0), block(19, 0), panel], space)).toBe(false);
    expect(canLoadInOrder([block(-54, 0), block(18.99, 0), panel], space)).toBe(false);
  });

  it('나중에 싣는 취급 주의 짐은 비어 있던 통로에 놓을 수 있다', () => {
    const cabinet = block(-28, -30);
    const plant: PlacedBox = { ...block(28, 90), carry: 'fragile', loadLast: true };
    expect(canLoadInOrder([cabinet, panel, plant], space)).toBe(true);
    expect(canLoadInOrder([cabinet, plant, panel], space)).toBe(false);
    expect(canLoadInOrder([panel, cabinet, plant], space)).toBe(false);
  });

  it('후문 틀, 천장 또는 먼저 실은 짐이 실제 경로를 가로막으면 거절한다', () => {
    expect(canLoadInOrder([{ ...panel, x: -76.5 }], space)).toBe(true);
    expect(canLoadInOrder([{ ...panel, x: -76.51 }], space)).toBe(false);
    expect(canLoadInOrder([{ ...panel, height: 166 }], space)).toBe(false);
    expect(canLoadInOrder([block(0, 105), block(0, -75)], space)).toBe(false);
    expect(canLoadInOrder([block(0, -75), block(0, 105)], space)).toBe(true);
  });

  it('후문 바로 앞에 남는 얕은 짐은 뒤에서 내려놓을 수 있다', () => {
    const tv: PlacedBox = { ...panel, width: 154, depth: 15, z: 130 };
    expect(canLoadInOrder([block(-19, -60), block(19, -60), tv], space)).toBe(true);
    expect(canLoadInOrder([block(20, 120), tv], space)).toBe(false);
    expect(canLoadInOrder([{ ...tv, z: 95 }], space)).toBe(true);
    expect(canLoadInOrder([{ ...tv, z: 94.99 }], space)).toBe(false);
  });
});
