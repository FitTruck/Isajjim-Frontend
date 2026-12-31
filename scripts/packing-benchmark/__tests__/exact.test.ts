import { describe, expect, it } from '@jest/globals';
import { exactCost, type Parcel } from '../exact';

const drawer: Parcel = { size: [1050, 650, 800], weightG: 80000 };
const truck = { size: [1680, 2780, 1680] as const, payloadG: 1000000, cost: 100 };
const box = { size: [540, 390, 340] as const, payloadG: 10000, cost: 1 };

describe('소규모 검증용 최저비용 계산', () => {
  it('서로 다른 방향으로 실어야 하는 서랍장과 두 대로 나눠야 하는 짐을 구분한다', () => {
    const load = Array<Parcel>(5).fill(drawer);
    expect(exactCost(load, [truck], 'floor')).toBe(100);
    expect(exactCost(load, [{ ...truck, size: [1680, 2590, 1680] }], 'floor')).toBe(200);
  });

  it('동일한 물건을 상자 안에서는 쌓고 바닥 전용으로는 쌓지 않는다', () => {
    const load = Array<Parcel>(2).fill({ size: [390, 540, 170], weightG: 5000 });
    expect(exactCost(load, [box], 'box')).toBe(1);
    expect(exactCost(load, [box], 'floor')).toBe(2);
    expect(exactCost(load, [{ ...box, payloadG: 9999 }], 'box')).toBe(2);
  });

  it('두 차종 사이에서 분할과 합차 비용을 비교하고, 높이나 부피를 초과할 수 없다', () => {
    const load: Parcel[] = Array(2).fill({ size: [1600, 2000, 800], weightG: 20000 });
    const big = { ...truck, size: [1980, 4280, 1880] as const, cost: 160 };
    expect(exactCost(load, [truck, big], 'floor')).toBe(160);
    expect(exactCost(load, [{ ...big, cost: 210 }, truck], 'floor')).toBe(200);
    expect(exactCost(load, [{ ...big, volumeLimit: 5000000000 }], 'floor')).toBe(320);
    expect(exactCost([{ ...drawer, size: [500, 500, 2000] }], [truck], 'floor')).toBe(Infinity);
  });

  it('방향과 분리 축이 모두 필요한 두 소형 가전을 한 박스에 담는다', () => {
    expect(
      exactCost(
        [
          { size: [400, 150, 220], weightG: 2500 },
          { size: [300, 220, 220], weightG: 2500 },
        ],
        [box],
        'box',
      ),
    ).toBe(1);
  });

  it('너비가 긴 물건과 정사각형 물건을 서로 받칠 수 없으면 층을 나눠도 한 박스에 담지 못한다', () => {
    const long: Parcel = { size: [400, 150, 160], weightG: 2500 };
    const square: Parcel = { size: [250, 250, 160], weightG: 2500 };
    expect(exactCost([long, long, square, square], [box], 'box')).toBe(2);
  });
});
