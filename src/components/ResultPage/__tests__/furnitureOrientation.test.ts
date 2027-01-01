import { describe, expect, it } from '@jest/globals';
import { Orientation } from '../../../binPacking/types';
import { estimateItems } from '../../UserSelectPage/moveDetails';
import { truckEstimate, type Entry } from '../inventory';

const desk = { furnitureId: 'd', label: 'DESK', quantity: 1, width: 1050, depth: 750, height: 700 };
const sofa = { furnitureId: 's', label: 'SOFA', quantity: 1, width: 1500, depth: 900, height: 850 };
const bed = { furnitureId: 'b', label: 'BED', quantity: 1, width: 1650, depth: 1900, height: 500, transportChoice: 'WHOLE' as const };
const oneTon = [{ type: '1ton', quantity: 1 }];
const upright = [Orientation.LWH, Orientation.WLH];

describe('가구별 자동 방향과 차량 추천', () => {
  it.each([
    { ...sofa, type: 'TWIN_SOFA' },
    { ...sofa, width: 900, depth: 1500 },
    { ...sofa, label: 'LOVESEAT' },
  ])('$label $width × $depth 소파는 한쪽 끝으로 세워 침대와 1톤에 싣는다', item => {
    const plan = truckEstimate([bed, item]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 's_0'))
      .toMatchObject({ height: 150, width: 90, depth: 85, y: 0, stackable: false });
    expect(truckEstimate([bed, { ...item, transportChoice: 'WHOLE' }]).trucks)
      .toEqual([{ type: '2.5ton', quantity: 1 }]);
  });

  it('세운 소파가 1톤의 작업 높이를 1cm 초과하면 기본 방향으로 더 큰 차에 싣는다', () => {
    const plan = truckEstimate([bed, { ...sofa, width: 1690 }]);
    expect(plan.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 's_0')?.height).toBe(85);
    expect(plan.packing.tightFit).toBe('1ton');
  });

  it('높이를 바꿔 재배치할 때도 매트리스를 벽에 붙여 1톤의 작업 여유를 유지한다', () => {
    const plan = truckEstimate([
      { ...bed, label: 'MATTRESS', transportChoice: undefined, width: 700, depth: 2000, height: 300 },
      { ...sofa, label: 'CHAIR', width: 850, depth: 1000, height: 1100 },
      { ...desk, label: 'COFFEE_TABLE', width: 1400, depth: 650, height: 350 },
      { ...desk, furnitureId: 'bench', label: 'BENCH', width: 1100, depth: 550, height: 500 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.tightFit).toBeUndefined();
    const mattress = plan.packing.trucks[0].placements.find(p => p.itemId === 'b_0')!;
    expect(mattress).toMatchObject({ height: 70, width: 30, stackable: false });
    expect(Math.abs(mattress.x) + mattress.width / 2).toBe(84);
  });

  it('바닥 면적 순서로 배치할 때도 매트리스를 벽 쪽에 세운다', () => {
    const plan = truckEstimate([
      { ...bed, width: 900, depth: 2000, height: 900 },
      { ...bed, furnitureId: 'm', label: 'MATTRESS', transportChoice: undefined, width: 700, depth: 2000, height: 250 },
      { ...bed, furnitureId: 'b2', width: 400, depth: 2000, height: 400 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    const mattress = plan.packing.trucks[0].placements.find(p => p.itemId === 'm_0')!;
    expect(Math.abs(mattress.x) + mattress.width / 2).toBe(84);
  });

  it.each(['BOOKCASE', 'SHELF'])('%s는 긴 뒷판을 바닥에 눕히지 않고 좁은 측판으로 지지한다', label => {
    const shelf = { ...desk, label, width: 900, depth: 350, height: 2100 };
    const plan = truckEstimate([{ ...sofa, width: 2000 }, shelf]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 'd_0'))
      .toMatchObject({ width: 35, depth: 210, height: 90, y: 0, stackable: false });
    expect(truckEstimate([{ ...shelf, transportChoice: 'WHOLE' }]).trucks[0].type).toBe('5ton');
  });

  it.each([desk, { ...desk, width: 750, depth: 1050, type: 'DESK_NO_DRAWER' }])(
    '책상 $width × $depth 상판의 짧은 쪽을 바닥에 대면 세 짐이 모두 들어간다', item => {
      const other = [{ ...sofa, width: 1700, depth: 1100, height: 750 },
        { ...bed, width: 1050, depth: 900, height: 950 }];
      const plan = truckEstimate([item, ...other]);
      expect(estimateItems(plan)).toEqual([{ category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 }]);
      expect(plan.packing.trucks[0].placements.find(p => p.itemId === 'd_0'))
        .toMatchObject({ height: 105, y: 0, stackable: false });
      // 책상을 눕히지 않아도 소파 뒤에 책상과 침대를 나란히 두면 길이 275cm, 폭 165cm로 들어간다.
      const fixed = truckEstimate([{ ...item, transportChoice: 'WHOLE' }, ...other]);
      expect(fixed.trucks).toEqual(plan.trucks);
      expect(fixed.packing.trucks[0].placements.find(p => p.itemId === 'd_0')?.height).toBe(item.height / 10);
    }
  );

  it('바닥이 가장 좁아지는 자세가 실패해도 책상의 긴 모서리로 다시 시도한다', () => {
    const plan = truckEstimate([
      { ...desk, width: 1300, depth: 900 },
      { ...bed, width: 1400, depth: 1200, height: 1200 },
      { ...bed, furnitureId: 'b2', width: 900, depth: 1000, height: 1000 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 'd_0'))
      .toMatchObject({ height: 90, y: 0, stackable: false });
  });

  it('책상과 소파를 동시에 세워야 하는 경우에도 첫 견적에서 1톤을 찾는다', () => {
    const entries = [
      { ...desk, width: 1450, depth: 700 },
      { ...sofa, width: 1250, depth: 1000, height: 900 },
      { ...bed, depth: 1350, height: 700 },
    ];
    const plan = truckEstimate(entries);
    expect(plan.trucks).toEqual(oneTon);
    const turned = plan.packing.trucks[0].placements.filter(p => p.itemId !== 'b_0');
    expect(turned.map(p => p.height).sort((a, b) => a - b)).toEqual([125, 145]);
    expect(turned.every(p => p.y === 0 && !p.stackable)).toBe(true);
    expect(plan.sideSuggestion).toBeNull();
  });

  it('동일한 책상 3개도 긴 모서리와 짧은 모서리를 각각 다르게 골라 싣는다', () => {
    const plan = truckEstimate([
      { ...desk, width: 1500, depth: 900, height: 800, quantity: 3 },
      { ...bed, width: 1000, depth: 1150, height: 1000 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    const desks = plan.packing.trucks[0].placements.filter(p => p.itemId.startsWith('d_'));
    expect(desks.map(p => p.height).sort((a, b) => a - b)).toEqual([90, 150, 150]);
    expect(desks.every(p => !p.stackable && p.y === 0)).toBe(true);
  });

  it('가구가 네 개여도 책상과 마지막 소파를 서로 독립적으로 돌린다', () => {
    const plan = truckEstimate([
      { ...desk, width: 1550, depth: 850, height: 750 },
      { ...sofa, width: 1450, depth: 850, height: 900 },
      { ...bed, label: 'MATTRESS', transportChoice: undefined, width: 1900, depth: 650, height: 250 },
      { ...sofa, furnitureId: 's2', width: 1600, depth: 700, height: 750 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements).toHaveLength(4);
  });

  it('세 가지 규격의 책상 네 개는 사용자가 하나를 직접 고정할 필요가 없다', () => {
    const entries = [
      { ...desk, width: 1600, depth: 950, height: 850 },
      { ...desk, furnitureId: 'pair', width: 1400, depth: 950, height: 850, quantity: 2 },
      { ...desk, furnitureId: 'small', width: 1250, depth: 800, height: 800 },
    ];
    const plan = truckEstimate(entries);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.tightFit).toBeUndefined();
    expect(plan.packing.trucks[0].placements).toHaveLength(4);
  });

  it('세운 책상 위에는 적층하지 않고 기본 방향인 책상만 받침으로 쓴다', () => {
    const plan = truckEstimate([
      { ...desk, width: 1100, depth: 650, quantity: 2 },
      { ...bed, width: 1050, depth: 1100, height: 1300, maxTopLoadG: 0 },
      { ...sofa, label: 'PILLOW', width: 600, depth: 650, height: 300, weightG: 10000, quantity: 3 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    const loaded = plan.packing.trucks[0].placements;
    const desks = loaded.filter(p => p.itemId.startsWith('d_'));
    expect(desks.find(p => p.height === 110)).toMatchObject({ y: 0, stackable: false });
    expect(desks.find(p => p.height === 70)).toMatchObject({ y: 0, stackable: true });
    expect(loaded.filter(p => p.y > 0)).toMatchObject([{ y: 70, weightG: 10000 }]);
  });

  it('같은 차에 들어가면 기본으로 두고 원본 치수를 보존한다', () => {
    const entries = [desk, sofa];
    const saved = JSON.stringify(entries);
    const plan = truckEstimate(entries);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements.every(p => upright.includes(p.orientation))).toBe(true);
    expect(JSON.stringify(entries)).toBe(saved);
  });

  it('허용하는 자세 수가 다른 거울·책상·소파·매트리스를 한 차에 실을 수 있다', () => {
    const plan = truckEstimate([
      { ...desk, furnitureId: 'mirror', label: 'MIRROR', width: 750, depth: 40, height: 1150 },
      { ...desk, width: 1350, depth: 650, height: 750 },
      { ...sofa, width: 1300, height: 800 },
      { ...bed, label: 'MATTRESS', transportChoice: undefined, width: 2000, depth: 1500, height: 150 },
      { ...sofa, furnitureId: 's2', width: 1300, depth: 950, height: 700 },
      { ...desk, furnitureId: 'd2', width: 1350, depth: 850, height: 750 },
      { furnitureId: 'box', label: 'box', type: 'box', quantity: 1 },
    ]);
    expect(plan.trucks).toEqual(oneTon);
    expect(plan.packing.trucks[0].placements).toHaveLength(7);
    expect(plan.packing.trucks[0].placements.at(-1)).toMatchObject({ itemId: 'mirror_0', loadLast: true });
  });

  it.each([
    { ...desk, type: 'DESK_SINGLE_PEDESTAL' }, { ...desk, type: 'DESK_DOUBLE_PEDESTAL' },
    { ...sofa, label: 'RECLINER' }, { ...sofa, label: 'SOFA_BED' },
    { ...desk, label: 'GLASS_TABLE' }, { ...desk, label: 'TABLE', type: 'LOW_TV_STAND' },
    { ...sofa, type: 'UNKNOWN' }, { ...sofa, label: 'MATTRESS', type: 'UNKNOWN' },
    { ...desk, label: 'WARDROBE', type: 'SYSTEM_HANGER' },
  ])('$label $type에는 임의로 다른 면을 허용해도 적용하지 않는다', item => {
    const plan = truckEstimate([{ ...item, transportChoice: 'ALLOW_SIDE' }]);
    expect(plan.transport.units[0].orientations).toEqual(upright);
    expect(plan.sideSuggestion).toBeNull();
  });

  it('움직이는 서랍이 있는 가구는 세울 수 있다고 확인해야 다른 면을 적용한다', () => {
    const drawer: Entry = { ...desk, label: 'DRAWER', width: 1200, depth: 700, height: 1900 };
    const first = truckEstimate([drawer]);
    expect(first.trucks[0].type).toBe('5ton');
    expect(first.sideSuggestion).toMatchObject({ type: '1ton', sourceIds: ['d'] });
    expect(truckEstimate([{ ...drawer, transportChoice: 'ALLOW_SIDE' }]).trucks).toEqual(oneTon);
    expect(truckEstimate([{ ...drawer, transportChoice: 'WHOLE' }]).sideSuggestion).toBeNull();
  });
});
