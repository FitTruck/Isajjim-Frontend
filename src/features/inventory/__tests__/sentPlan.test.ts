import { describe, expect, it, jest } from '@jest/globals';
import type { Entry, LoadPlan } from '../../../domain/inventory/inventory';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

const { carriedBy, planKey, requestPlan } = require('../model/planStore') as typeof import('../model/planStore');

const sofaBeds = (sizes: number[][]) =>
  sizes.map(([width, depth, height], furnitureId): Entry => ({
    furnitureId,
    label: 'SOFA_BED',
    width,
    depth,
    height,
    quantity: 1,
  }));

const plan = (entries: Entry[], sentTrucks?: LoadPlan['trucks']) => {
  const input = { entries, sentTrucks };
  return requestPlan(planKey(input), input).plan;
};

describe('5톤 한 대를 추천하기 전에 여러 대로 보낸 견적', () => {
  it.each([
    {
      name: '2.5톤 2대',
      sent: [{ type: '2.5ton', quantity: 2 }],
      entries: sofaBeds([
        [1100, 1900, 1000],
        [1100, 1900, 1000],
        [1400, 2050, 1000],
        [800, 2050, 1000],
        [1400, 2200, 1000],
        [800, 2200, 1000],
      ]),
    },
    {
      name: '5톤 1대와 1톤 1대',
      sent: [
        { type: '5ton', quantity: 1 },
        { type: '1ton', quantity: 1 },
      ],
      entries: sofaBeds([
        [2280, 1713, 1255],
        [2280, 1211, 1652],
        [2280, 1006, 1033],
        [1003, 2250, 1045],
        [1277, 2250, 1594],
      ]),
    },
  ])('보낸 $name에 실은 모습을 계속 보여 준다', async ({ sent, entries }) => {
    expect((await plan(entries))!.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
    const shown = (await plan(entries, sent as LoadPlan['trucks']))!;
    expect(carriedBy(shown, sent as LoadPlan['trucks'])).toBe(true);
  });
});

describe('침대를 나눠 싣기 전에 여러 대로 보낸 견적', () => {
  it('보낸 5톤 1대와 2.5톤 1대에 실은 모습을 계속 보여 준다', async () => {
    const entries: Entry[] = [
      { furnitureId: 'bed', label: 'BED', quantity: 2 },
      { furnitureId: 'sofa', label: 'SOFA_BED', quantity: 6 },
    ];
    const sent = [
      { type: '5ton' as const, quantity: 1 },
      { type: '2.5ton' as const, quantity: 1 },
    ];
    expect(carriedBy((await plan(entries))!, sent)).toBe(false);
    expect(carriedBy((await plan(entries, sent))!, sent)).toBe(true);
  });

  it('더 예전 기준으로 추천한 견적도 보낸 차량에 실어 보여 준다', async () => {
    const sized = (label: string, sizes: number[][]) =>
      sizes.map(([width, depth, height], i): Entry => ({
        furnitureId: `${label}${i}`,
        label,
        width,
        depth,
        height,
        quantity: 1,
      }));
    const entries = [
      ...sized('BED', [
        [1400, 2100, 700],
        [1450, 2150, 600],
        [1550, 2150, 700],
        [1500, 2200, 500],
      ]),
      ...sized('SOFA_BED', [[1700, 900, 1000]]),
    ];
    const sent = [
      { type: '5ton' as const, quantity: 1 },
      { type: '2.5ton' as const, quantity: 1 },
    ];
    expect(carriedBy((await plan(entries, sent))!, sent)).toBe(true);
  });
});
