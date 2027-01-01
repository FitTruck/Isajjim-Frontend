import { describe, expect, it, jest } from '@jest/globals';
import type { Entry, LoadPlan } from '../inventory';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

const { carriedBy, planKey, requestPlan } = require('../planStore') as typeof import('../planStore');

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
