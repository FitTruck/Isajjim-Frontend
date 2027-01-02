import { describe, expect, it } from '@jest/globals';
import { UPRIGHT } from '../../../src/domain/bin-packing/orientation';
import { truckEstimate } from '../../../src/domain/inventory/inventory';
import { exactCost, type Parcel } from '../exact';
import { poseSamples } from '../poses';
import { wholeBed } from '../samples';
import { verify } from '../verify';

function fitsOnFloor(sizes: Parcel['size'][]) {
  const items = sizes.map(size => ({ size, weightG: 0 }));
  return exactCost(items, [{ size: [1680, 2780, 1680], cost: 100, payloadG: 1000000 }], 'floor') === 100;
}

describe('1톤 한 대에 맞는 회전·적층 표본', () => {
  const groups = poseSamples();

  it.each(['tiltOnly', 'stackOnly', 'tiltAndStack'])('%s 100건에서 필요한 자세로 최저비용에 싣는다', group => {
    const samples = groups[group];
    expect(samples).toHaveLength(100);
    expect(new Set(samples.map(s => JSON.stringify(s.entries))).size).toBe(100);
    for (const sample of samples) {
      const furniture = sample.entries.filter(e => e.type !== 'box');
      const upright = furniture.map<Parcel['size']>(e => [e.width!, e.depth!, e.height!]);
      expect(fitsOnFloor(upright)).toBe(group === 'stackOnly');

      const plan = truckEstimate(sample.entries);
      expect(verify(sample, plan)).toBe(sample.optimum);
      expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
      const placed = plan.packing.trucks[0].placements;
      const tilted = placed.filter(p => !UPRIGHT.includes(p.orientation));
      if (group === 'stackOnly') {
        expect(tilted).toHaveLength(0);
      } else {
        const item = sample.entries.find(e => ['SOFA', 'DINING_TABLE', 'MATTRESS'].includes(e.label))!;
        const height = item.label === 'MATTRESS' ? item.depth! : item.width!;
        expect(tilted).toMatchObject([
          { itemId: item.furnitureId + '_0', height: height / 10, y: 0, stackable: false },
        ]);
      }

      const boxes = placed.filter(p => p.itemId.startsWith('box_'));
      expect(boxes.length > 0).toBe(group !== 'tiltOnly');
      if (!boxes.length) continue;
      // 위에서 확인한 자세가 각 가구의 두 밑변을 모두 최소화한다. 작은 박스 하나도 바닥에 못 놓는다.
      const compact = placed
        .filter(p => !p.itemId.startsWith('box_'))
        .map<Parcel['size']>(p => [p.width * 10, p.depth * 10, p.height * 10]);
      expect(fitsOnFloor([...compact, [480, 380, 340]])).toBe(false);
      expect(boxes.every(p => p.y >= 45 && p.weightG === 11000)).toBe(true);
      expect(placed.some(p => p.stackable && p.y === 0 && p.itemId !== 'BED_0')).toBe(false);
    }
  });

  it.each(['SOFA', 'DINING_TABLE', 'MATTRESS'])('%s 자세를 고정하면 1톤을 추천하지 않는다', label => {
    const sample = groups.tiltOnly.find(s => s.entries.some(e => e.label === label))!;
    const entries = sample.entries.map(e => (e.label === label ? { ...e, transportChoice: 'WHOLE' as const } : e));
    expect(verify({ entries }, truckEstimate(entries))).toBe(160);
  });

  it.each([
    [0, 1],
    [21999, 2],
    [33000, 3],
  ])('침대 허용 하중 %ig과 품목 한도 22kg 중 작은 값을 지킨다', (maxTopLoadG, quantity) => {
    const entries = [
      {
        furnitureId: 'bed',
        label: 'BED',
        width: 1400,
        depth: 1900,
        height: 450,
        quantity: 1,
        maxTopLoadG,
        ...wholeBed('BED'),
      },
      { furnitureId: 'piano', label: 'PIANO', width: 1400, depth: 600, height: 1200, quantity: 1, maxTopLoadG: 0 },
      { furnitureId: 'box', label: 'box', type: 'box', quantity },
    ];
    const plan = truckEstimate(entries);
    expect(verify({ entries }, plan)).toBe(160 + quantity);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 'piano_0')).toMatchObject({ stackable: false });
  });

  it('거울이 붙은 화장대는 입력 하중이 있어도 세우거나 받침으로 쓰지 않는다', () => {
    const entries = [
      {
        furnitureId: 'bed',
        label: 'BED',
        width: 1400,
        depth: 1900,
        height: 450,
        quantity: 1,
        maxTopLoadG: 0,
        ...wholeBed('BED'),
      },
      {
        furnitureId: 'vanity',
        label: 'TABLE',
        type: 'VANITY_TABLE_WITH_ATTACHED_MIRROR',
        width: 1360,
        depth: 560,
        height: 1160,
        quantity: 1,
        maxTopLoadG: 22000,
      },
      { furnitureId: 'box', label: 'box', type: 'box', quantity: 1 },
    ];
    const plan = truckEstimate(entries);
    expect(verify({ entries }, plan)).toBe(161);
    const vanity = plan.packing.trucks[0].placements.at(-1)!;
    expect(vanity).toMatchObject({ itemId: 'vanity_0', stackable: false, loadLast: true, y: 0, height: 120 });
    expect(UPRIGHT).toContain(vanity.orientation);
  });
});
