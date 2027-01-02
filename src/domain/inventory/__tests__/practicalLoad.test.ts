import { describe, expect, it } from '@jest/globals';
import { Orientation } from '../../bin-packing/types';
import { estimateItems } from '../../moving/moveDetails';
import { highlightFor } from '../../../widgets/truck-preview/loadHighlight';
import { addedBox, type Entry, rowsFor, truckEstimate } from '../inventory';

const sofa = { furnitureId: 's', label: 'SOFA', width: 2000, depth: 900, height: 850, quantity: 1 };
const blanket = { furnitureId: 'b', label: 'BLANKET', width: 2000, depth: 1500, height: 10, quantity: 1 };
const mirror = { furnitureId: 'm', label: 'MIRROR', width: 600, depth: 40, height: 1850, quantity: 1 };
const tv = { furnitureId: 't', label: 'TELEVISION_SET', width: 1450, depth: 100, height: 850, quantity: 1 };
const mattress = { ...blanket, label: 'MATTRESS', height: 250 };
const upright = [Orientation.LWH, Orientation.WLH];

describe('포장 방법과 차량을 함께 계산한다', () => {
  it.each([16, 17, 18])('침대와 우체국 5호 %i개를 한 대에 싣고 침대 위 22kg 한도를 지킨다', quantity => {
    const bed = { furnitureId: 'bed', label: 'BED', quantity: 1, transportChoice: 'WHOLE' as const };
    const boxes = { ...addedBox('BOX_5'), quantity };
    const plan = truckEstimate([bed, boxes], 'BOX_5');
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(100 + quantity);
    const placed = plan.packing.trucks[0].placements;
    expect(placed).toHaveLength(quantity + 1);
    if (quantity === 18) {
      const weak = truckEstimate([{ ...bed, maxTopLoadG: 21999 }, boxes], 'BOX_5');
      expect(weak.comparisonCost).toBeGreaterThan(100 + quantity);
    }
  });

  it('낮은 탁자 두 개 위에 긴 쿠션을 얹고 양쪽 받침의 상부 하중을 지킨다', () => {
    const tables = { furnitureId: 'a', label: 'COFFEE_TABLE', quantity: 2, width: 840, depth: 1000, height: 500 };
    const cushion = { furnitureId: 'b', label: 'CUSHION', quantity: 1, width: 900, depth: 2000, height: 150 };
    const plan = truckEstimate([tables, cushion]);
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(100);
    expect(plan.packing.trucks[0].placements.find(p => p.itemId === 'b_0')).toMatchObject({ y: 50, weightG: 1500 });
    const weak = truckEstimate([{ ...tables, maxTopLoadG: 1499 }, cushion]);
    expect(weak.comparisonCost).toBeGreaterThan(100);
  });

  it('소파베드와 가전·가구 4개를 전부 바닥에 놓아 1톤 한 대에 싣는다', () => {
    const entries = [
      { label: 'AUTOMATIC_WASHER', width: 794, depth: 569, height: 900 },
      { label: 'COFFEE_TABLE', width: 970, depth: 534, height: 425 },
      { label: 'SOFA_BED', width: 1702, depth: 969, height: 825 },
      { label: 'REFRIGERATOR', width: 744, depth: 742, height: 1650 },
      { label: 'RECLINER', width: 774, depth: 1026, height: 900 },
    ].map(item => ({ ...item, furnitureId: item.label, quantity: 1 }));
    const plan = truckEstimate(entries);
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(100);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const placed = plan.packing.trucks[0].placements;
    expect(placed.map(p => p.itemId).sort()).toEqual(entries.map(e => e.label + '_0').sort());
    expect(placed.every(p => p.y === 0 && upright.includes(p.orientation))).toBe(true);
  });

  it.each<[number, string]>([
    [160, 'BED SOFA_BED ARMCHAIR CRIB'],
    [160, 'BED SOFA_BED RECLINER BENCH'],
    [160, 'BED SOFA_BED RECLINER CRIB'],
    [100, 'BED CHAIR FOLDING_CHAIR AUTOMATIC_WASHER'],
    [100, 'BED CHAIR STOOL AUTOMATIC_WASHER'],
    [100, 'SOFA_BED BENCH COFFEE_TABLE CRIB'],
    [100, 'SOFA_BED BENCH COFFEE_TABLE REFRIGERATOR'],
    [100, 'SOFA_BED BENCH COFFEE_TABLE DRESSER'],
    [100, 'SOFA_BED BENCH COFFEE_TABLE CABINET'],
    [100, 'SOFA_BED BENCH CRIB REFRIGERATOR'],
    [100, 'SOFA_BED BENCH REFRIGERATOR DRESSER'],
    [100, 'SOFA_BED BENCH DRESSER CABINET'],
    [100, 'SOFA_BED COFFEE_TABLE CRIB DRESSER'],
  ])('기본 치수로 최저비용 %i를 유지한다 (%s)', (cost, names) => {
    const plan = truckEstimate(names.split(' ').map(label => ({
      label, furnitureId: label, quantity: 1, ...(label === 'BED' && { transportChoice: 'WHOLE' as const }),
    })));
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(cost);
    expect(plan.packing.trucks[0].placements).toHaveLength(4);
  });

  it('합포장 후 벤치의 상부 하중을 넘으면 가벼운 두 박스로 나눠 싣는다', () => {
    const entries = [
      { furnitureId: 'a', label: 'BENCH', width: 1600, depth: 650, height: 550, quantity: 4 },
      { furnitureId: 'b', label: 'TOASTER', width: 100, depth: 210, height: 220, quantity: 2 },
      { furnitureId: 'c', label: 'KETTLE', width: 180, depth: 190, height: 220, quantity: 2 },
    ];
    const plan = truckEstimate(entries);
    expect(plan.ready).toBe(true);
    expect(plan.comparisonCost).toBe(102);
    expect(plan.box.quantity).toBe(2);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(plan.boxes.flatMap(b => b.contents)).toHaveLength(4);
    const onTop = plan.packing.trucks[0].placements.filter(p => p.y > 0);
    expect(onTop).toHaveLength(2);
    expect(onTop.every(p => p.weightG! <= 10000)).toBe(true);
  });

  it('같은 상자는 행을 맞추고 여러 대라면 끝까지 총비용을 비교한다', () => {
    const manual = addedBox();
    for (const [quantity, type, count] of [[60, '1ton', 1], [450, '5ton', 2]] as const) {
      const plan = truckEstimate([{ ...manual, quantity }], 'DAN_PLASTIC_BOX_5');
      expect(plan.trucks).toEqual([{ type, quantity: count }]);
      const ids = plan.packing.trucks.flatMap(t => t.placements.map(p => p.itemId));
      expect(new Set(ids).size).toBe(quantity);
    }
    const mixed = truckEstimate([{ ...manual, quantity: 300 }]);
    expect(mixed.box).toEqual({ type: 'BOX_5', quantity: 300 });
    expect(mixed.packing.cost).toBeLessThanOrEqual(410);
  });

  it.each(['BLANKET', 'BEDSPREAD', 'QUILT', 'CURTAIN'])('%s는 실제로 접은 뒤 상자에 한 번만 싣는다', label => {
    const item = { ...blanket, label, ...(label === 'CURTAIN' && { width: 1500, depth: 10, height: 2000 }) };
    const plan = truckEstimate([sofa, item]);
    expect(plan.box.quantity).toBe(1);
    expect(plan.boxes[0].contents).toMatchObject([{ sourceId: 'b', copyIndex: 0 }]);
    expect(plan.transport.units.map(u => u.id)).toEqual(['s_0', 'packed-box_0']);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(estimateItems(plan).map(i => i.category)).toEqual(['TRUCK', 'BOX']);
    expect(highlightFor(rowsFor([item], true)[0], plan).itemIds).toEqual(new Set(['packed-box_0']));
    expect(plan.transport.choices.find(c => c.sourceId === 'b')?.selected.id).toContain('FOLDED');
    expect(plan.belongings[1]).toEqual(item);
    const whole = truckEstimate([sofa, { ...item, transportChoice: 'WHOLE' }]);
    expect(whole.box.quantity).toBe(0);
    expect(whole.transport.units[1].sizeMm).toMatchObject({ width: item.width, height: item.height });
  });

  it('이미 포장한 치수를 우선하고 한도를 초과하면 접은 짐을 별도 적재한다', () => {
    const sizeMm = { width: 340, depth: 280, height: 200 };
    const packed = truckEstimate([{ ...blanket, packing: { sizeMm, group: 'linen', weightG: 900 } }]);
    expect(packed.boxes[0].weightG).toBe(900);
    expect(packed.transport.choices).toHaveLength(0);
    const heavy = truckEstimate([{ ...blanket, packing: { group: 'linen', weightG: 11000 } }]);
    expect(heavy.separate).toEqual([{ sourceId: 'b', reason: 'OVERWEIGHT' }]);
    expect(heavy.box.quantity).toBe(0);
    expect(heavy.transport.units[0].sizeMm.width).toBeLessThan(2000);
    expect(heavy.transport.units[0].weightG).toBe(11000);
  });

  it('원래 크기를 복사한 포장 정보는 접어 보고 확인된 포장 크기는 박스 밖에서도 유지한다', () => {
    const packing = { group: 'fabric', weightG: 1800 };
    const original = { width: 2000, depth: 1500, height: 10 };
    const copied = truckEstimate([sofa, { ...blanket, packing: { ...packing, sizeMm: original } }], 'BOX_5');
    expect(copied.box.quantity).toBe(1);
    const sizeMm = { width: 500, depth: 350, height: 200 };
    const wrapped = truckEstimate([sofa, { ...blanket, packing: { ...packing, sizeMm } }], 'BOX_5');
    expect(wrapped.separate).toEqual([{ sourceId: 'b', reason: 'TOO_LARGE' }]);
    expect(wrapped.transport.units[1]).toMatchObject({ sizeMm, weightG: 1800, stackable: false });
    expect(wrapped.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
  });

  it.each([{ width: 2000, depth: 1500 }, {}])('원본 치수가 불완전해도 확인된 포장 치수는 다시 접지 않는다', raw => {
    const sizeMm = { width: 500, depth: 350, height: 200 };
    const item = { furnitureId: 7, label: 'BLANKET', quantity: 1, ...raw,
      packing: { sizeMm, group: 'fabric', weightG: 1800 } };
    const post = truckEstimate([item], 'BOX_5');
    expect(post.ready).toBe(true);
    expect(post.box.quantity).toBe(0);
    expect(post.separate).toEqual([{ sourceId: 7, reason: 'TOO_LARGE' }]);
    expect(post.transport.units).toMatchObject([{ sourceId: 7, sizeMm, weightG: 1800 }]);
    const auto = truckEstimate([item]);
    expect(auto.box).toEqual({ type: 'DAN_PLASTIC_BOX_5', quantity: 1 });
    expect(auto.transport.units.map(u => u.id)).toEqual(['packed-box_0']);
    expect(auto.belongings).toEqual([item]);
    const original = truckEstimate([{ ...item, transportChoice: 'WHOLE' }]);
    expect(original.ready).toBe(false);
    expect(original.box.quantity).toBe(0);
    expect(original.unmeasured.map(u => u.furnitureId)).toEqual([7]);
  });

  it('한 상자에 들어가는 일반 소품과 섬유, 취급 주의 물품을 구분한다', () => {
    const kettle = { ...blanket, label: 'KETTLE', width: 180, depth: 200, height: 210, quantity: 2 };
    const plan = truckEstimate([kettle, { ...blanket, furnitureId: 'b2' }, tv]);
    expect(plan.boxes).toHaveLength(2);
    expect(plan.boxes.find(box => box.contents[0].sourceId === 'b')?.contents).toHaveLength(2);
    expect(plan.transport.units.map(u => u.sourceId)).toEqual(['t', 'packed-box', 'packed-box']);
    expect(plan.packing.trucks[0].placements.at(-1)).toMatchObject({ itemId: 't_0', loadLast: true });
  });

  it('쿠션은 그대로 맞는 박스만 비교하고 억지로 접지 않는다', () => {
    const cushion = { ...blanket, label: 'CUSHION', width: 500, depth: 300, height: 200 };
    expect(truckEstimate([cushion]).box).toEqual({ type: 'DAN_PLASTIC_BOX_5', quantity: 1 });
    expect(truckEstimate([cushion], 'BOX_5').box.quantity).toBe(0);
    const loose = truckEstimate([{ ...cushion, width: 700 }]);
    expect(loose.transport.units[0].sizeMm.width).toBe(700);
    expect(loose.box.quantity).toBe(0);
  });

  it('상자 단가가 달라도 포장 가능한 짐을 규격 초과로 빼서 비용을 줄이지 않는다', () => {
    const costs = { boxCosts: { BOX_5: 1, DAN_PLASTIC_BOX_5: 3 } };
    const small = { ...blanket, width: 300, depth: 200, height: 100 };
    expect(truckEstimate([small], undefined, undefined, costs).box.type).toBe('BOX_5');
    const wide = { ...small, label: 'PERSONAL', width: 500, packing: { group: 'other', weightG: 500 } };
    expect(truckEstimate([wide], undefined, undefined, costs).box).toEqual({ type: 'DAN_PLASTIC_BOX_5', quantity: 1 });
  });

  it('테이블 자세와 두 박스 규격을 함께 비교하고 수동 고정과 단가를 존중한다', () => {
    const entries = [
      { furnitureId: 1, label: 'SOFA', quantity: 1 },
      { furnitureId: 2, label: 'TABLE', quantity: 1 },
      { ...addedBox(), quantity: 30 },
    ];
    const current = truckEstimate(entries);
    expect(current.box).toEqual({ type: 'BOX_5', quantity: 30 });
    expect(current.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(current.sideSuggestion).toBeNull();
    const locked = truckEstimate(entries, 'DAN_PLASTIC_BOX_5');
    expect(locked.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    const fewer = truckEstimate([entries[0], entries[1], { ...entries[2], quantity: 24 }], 'DAN_PLASTIC_BOX_5');
    expect(fewer.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const expensive = truckEstimate(entries, undefined, undefined, { boxCosts: { BOX_5: 10 } });
    expect(expensive.box).toEqual(locked.box);
    expect(expensive.trucks).toEqual(locked.trucks);
  });
});

describe('가구 자세와 마지막 반입', () => {
  it('거울이 달린 화장대와 ㄱ자 가구를 별도 거울이나 일자 가구로 취급하지 않는다', () => {
    const vanity = { ...sofa, label: 'TABLE', type: 'VANITY_TABLE_WITH_ATTACHED_MIRROR' };
    const sources: Entry[] = [
      { ...vanity, furnitureId: 'v', transportChoice: 'FLAT_MIRROR' },
      { ...sofa, type: 'L_SHAPED_SOFA', transportChoice: 'ALLOW_SIDE' },
      { ...sofa, label: 'DESK', furnitureId: 'd', type: 'L_SHAPED_DESK', transportChoice: '094.167.59' },
    ];
    const plan = truckEstimate(sources);
    expect(plan.transport.choices).toHaveLength(0);
    expect(plan.transport.units[0]).toMatchObject({ loadLast: true, floorOnly: true });
    for (const unit of plan.transport.units) expect(unit).toMatchObject({ orientations: upright, stackable: false });
  });

  it('185cm 거울에 책상, 담요, TV를 더해도 처음부터 긴 변으로 세워 1톤을 안내하고 접수한다', () => {
    const desk = { furnitureId: 'd', label: 'DESK', width: 1200, depth: 600, height: 730, quantity: 1 };
    const plan = truckEstimate([mirror, desk, blanket, tv]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(plan.sideSuggestion).toBeNull();
    expect(estimateItems(plan)).toEqual([
      { category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 },
      { category: 'BOX', type: 'DAN_PLASTIC_BOX_5', quantity: 1 },
    ]);
    const placed = plan.packing.trucks[0].placements;
    expect(placed.slice(-2).map(p => p.itemId).sort()).toEqual(['m_0', 't_0']);
    expect(placed.find(p => p.itemId === 'm_0')).toMatchObject({
      height: 64, depth: 189, width: 8, y: 0, loadLast: true, stackable: false,
    });
    expect(placed.find(p => p.itemId === 't_0')).toMatchObject({ height: 89, y: 0, loadLast: true });
  });

  it('사용자가 고정한 거울 높이는 존중하고 자동으로 돌아오면 다시 계산한다', () => {
    const fixed = truckEstimate([{ ...mirror, transportChoice: 'WHOLE' }]);
    expect(fixed.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
    expect(fixed.packing.trucks[0].placements[0].height).toBe(189);
    expect(fixed.sideSuggestion).toBeNull();
    const auto = truckEstimate([{ ...mirror, transportChoice: 'ALLOW_SIDE' }]);
    expect(auto.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(auto.packing).toEqual(truckEstimate([mirror]).packing);
  });

  it('두 변 모두 1톤 높이를 초과하면 눕혀서 작은 차로 줄이지 않는다', () => {
    const large = { ...mirror, width: 1700 };
    const plan = truckEstimate([large]);
    expect(plan.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(plan.packing.trucks[0].placements[0]).toMatchObject({ height: 174, y: 0, stackable: false });
    expect(plan.sideSuggestion).toBeNull();
  });

  it('긴 변을 아래로 돌려도 포장 두께와 차 길이의 작업 여유를 지킨다', () => {
    const fit = truckEstimate([{ ...mirror, height: 2740 }]);
    expect(fit.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(fit.packing.trucks[0].placements[0]).toMatchObject({ depth: 278, height: 64, width: 8 });
    const over = truckEstimate([{ ...mirror, height: 2750 }]);
    expect(over.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(over.packing.tightFit).toBe('1ton');
  });

  it('거울 두 장을 세울 변을 함께 바꿔 소파와 화분의 자리를 확보한다', () => {
    const pair = { ...mirror, width: 1010, height: 1600, quantity: 2 };
    const plants = { furnitureId: 'p', label: 'PLANT', width: 390, depth: 350, height: 510, quantity: 3,
      transportChoice: 'WHOLE' as const };
    const plan = truckEstimate([pair, plants, { ...sofa, width: 2400, depth: 890, height: 870 }]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const loaded = plan.packing.trucks[0].placements;
    expect(loaded).toHaveLength(6);
    expect(loaded[0].itemId).toBe('s_0');
    expect(loaded.slice(1).every(p => p.loadLast && !p.stackable && p.y === 0)).toBe(true);
    expect(loaded.filter(p => p.itemId.startsWith('m_')).map(p => p.height)).toEqual([105, 105]);
  });

  it('한 품목으로 등록한 거울 두 장도 서로 다른 변을 아래로 놓아 1톤에 싣는다', () => {
    const pair = { ...mirror, width: 800, height: 1200, quantity: 2 };
    const plan = truckEstimate([
      pair, { ...sofa, width: 2630, depth: 1030 },
      { furnitureId: 'p', label: 'PLANT', width: 600, depth: 500, height: 650, quantity: 1 },
    ]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(plan.packing.tightFit).toBeUndefined();
    const glass = plan.packing.trucks[0].placements.filter(p => p.itemId.startsWith('m_'));
    expect(glass.map(p => p.itemId).sort()).toEqual(['m_0', 'm_1']);
    expect(glass.map(p => p.height).sort((a, b) => a - b)).toEqual([84, 124]);
    expect(glass.every(p => p.loadLast && !p.stackable && p.y === 0 && Math.min(p.width, p.depth) === 8)).toBe(true);
  });

  it('크기가 다른 거울 두 장은 촬영 방향과 무관하게 각각 세울 변을 고른다', () => {
    for (const [width, height] of [[700, 1200], [1200, 700]]) {
      const plan = truckEstimate([
        { ...mirror, width, height }, { ...mirror, furnitureId: 'm2', width: 900, height: 1500 },
        { ...sofa, width: 2500, depth: 1000 },
        { furnitureId: 'p', label: 'PLANT', width: 300, depth: 300, height: 650, quantity: 2 },
      ]);
      expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
      expect(plan.ready).toBe(true);
      expect(plan.packing.trucks[0].placements).toHaveLength(5);
    }
  });

  it('TV 두 대와 책상을 함께 실을 때도 거울을 촬영한 방향에 따라 차종이 달라지지 않는다', () => {
    const desks = [
      { furnitureId: 'd1', label: 'DESK', width: 1390, depth: 490, height: 730, quantity: 1 },
      { furnitureId: 'd2', label: 'DESK', width: 1130, depth: 530, height: 730, quantity: 1 },
    ];
    const screen = { ...tv, depth: 80, height: 760 };
    for (const [width, height] of [[1580, 1850], [1850, 1580]]) {
      const plan = truckEstimate([
        { ...mirror, width, height }, desks[0], { ...screen, width: 1140 },
        { ...screen, furnitureId: 't2', width: 1300 }, desks[1],
      ]);
      expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
      const loaded = plan.packing.trucks[0].placements;
      expect(loaded.find(p => p.itemId === 'm_0')?.height).toBe(162);
      expect(loaded.slice(-3).map(p => p.height).sort((a, b) => a - b)).toEqual([80, 80, 162]);
    }
  });

  it('거울과 매트리스 모두 긴 변을 아래로 두고 소파와 함께 1톤으로 접수한다', () => {
    const plan = truckEstimate([mirror, sofa, mattress]);
    expect(estimateItems(plan)).toEqual([{ category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 }]);
    expect(plan.sideSuggestion).toBeNull();
    const loaded = plan.packing.trucks[0].placements;
    expect(loaded.find(p => p.itemId === 'b_0')).toMatchObject({ height: 150, y: 0, stackable: false });
    expect(loaded.at(-1)).toMatchObject({ itemId: 'm_0', height: 64, y: 0, loadLast: true });
  });

  it('접거나 분해하지 못하는 가구도 위에 짐을 올릴지 따로 정할 수 있다', () => {
    const desk = { ...sofa, label: 'DESK', type: 'DESK_SINGLE_PEDESTAL', width: 1300, depth: 625, height: 725 };
    const noTop = { ...desk, furnitureId: 't2', maxTopLoadG: 0 };
    const plan = truckEstimate([noTop, { ...addedBox(), quantity: 4 }]);
    expect(plan.transport.choices[0].sourceId).toBe('t2');
    expect(plan.transport.units[0].stackable).toBe(false);
    expect(rowsFor([desk, noTop], true, true)).toHaveLength(2);
  });

  it('위쪽에서 다른 짐이 돌출해도 눕힌 거울의 전체 면적을 비운다', () => {
    const items: Entry[] = [
      { ...mirror, width: 1000, height: 1920, transportChoice: 'FLAT_MIRROR' },
      { ...sofa, label: 'TABLE', width: 1600, depth: 760, height: 750 },
      { ...blanket, label: 'PILLOW', width: 510, depth: 400, height: 200, quantity: 4 },
    ];
    const plan = truckEstimate(items);
    expect(plan.ready).toBe(true);
    const truck = plan.packing.trucks.find(t => t.placements.some(p => p.itemId === 'm_0'))!;
    const glass = truck.placements.at(-1)!;
    expect(glass.itemId).toBe('m_0');
    for (const other of truck.placements.slice(0, -1)) {
      expect(Math.abs(glass.x - other.x) >= (glass.width + other.width) / 2 ||
        Math.abs(glass.z - other.z) >= (glass.depth + other.depth) / 2).toBe(true);
    }
  });

  it('매트리스는 기본으로 자동 비교하고 평면 운송이 필요한 제품은 눕혀 싣기로 고정한다', () => {
    const plan = truckEstimate([sofa, mattress]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const onEdge = plan.packing.trucks[0].placements.find(p => p.itemId === 'b_0')!;
    expect(onEdge).toMatchObject({ height: 150, y: 0, stackable: false });
    expect(Math.abs(onEdge.x) + onEdge.width / 2).toBe(84);
    const fixed = truckEstimate([sofa, { ...mattress, transportChoice: 'WHOLE' }]);
    expect(fixed.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(fixed.packing.trucks[0].placements.find(p => p.itemId === 'b_0')?.height).toBe(25);
    expect(fixed.sideSuggestion).toBeNull();
    expect(truckEstimate([sofa, { ...mattress, transportChoice: 'ALLOW_SIDE' }]).packing).toEqual(plan.packing);
  });

  it.each(['TV', 'TELEVISION_SET', 'REFRIGERATOR', 'AUTOMATIC_WASHER', 'PIANO', 'UNKNOWN'])(
    '%s에는 임의의 눕힘 선택을 적용하지 않는다', label => {
      const plan = truckEstimate([{ ...tv, label, transportChoice: 'ALLOW_SIDE' }]);
      expect(plan.transport.choices.flatMap(c => c.options.map(o => o.id))).not.toContain('ALLOW_SIDE');
      expect(upright).toContain(plan.packing.trucks[0].placements[0].orientation);
      expect(plan.packing.trucks[0].placements[0].stackable).toBe(['AUTOMATIC_WASHER', 'PIANO'].includes(label));
    }
  );

  it.each([
    mirror, { ...mirror, width: 40, depth: 600 },
    { ...mirror, width: 1850, height: 600 }, { ...mirror, width: 40, depth: 1850, height: 600 },
    { ...mirror, width: 600, depth: 1850, height: 40 }, { ...mirror, width: 1850, depth: 600, height: 40 },
  ])('거울 $width × $depth × $height 촬영 방향과 무관하게 자동으로 세우고 명시한 경우만 눕힌다', item => {
    const normal = truckEstimate([item]);
    expect(normal.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(normal.packing.trucks[0].placements[0]).toMatchObject({
      height: 64, width: 8, depth: 189, y: 0, loadLast: true, stackable: false,
    });
    expect(normal.sideSuggestion).toBeNull();
    expect(normal.belongings[0]).toEqual(item);
    expect(truckEstimate([item, sofa]).trucks).toEqual(normal.trucks);
    const flatMirror: Entry = { ...item, transportChoice: 'FLAT_MIRROR' };
    expect(truckEstimate([flatMirror]).trucks).toEqual(normal.trucks);
    const flat = truckEstimate([flatMirror, sofa]);
    expect(flat.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(flat.packing.trucks[0].placements.at(-1))
      .toMatchObject({ itemId: 'm_0', height: 8, y: 0, stackable: false, loadLast: true });
  });

  it('사진에서 누워 있는 TV는 세우고 매트리스는 두께를 복원한 뒤 자세를 정한다', () => {
    const screen = { ...tv, depth: tv.height, height: tv.depth };
    const bed = { ...mattress, depth: mattress.height, height: mattress.depth };
    const plan = truckEstimate([screen, bed]);
    expect(plan.transport.units.map(u => u.sizeMm.height)).toEqual([890, 250]);
    expect(truckEstimate([sofa, bed]).packing).toEqual(truckEstimate([sofa, mattress]).packing);
    expect(plan.belongings).toEqual([screen, bed]);
  });

  it('TV가 식탁이나 박스에 올라가거나 뒤에 갇히지 않도록 후문 쪽 바닥에 마지막으로 둔다', () => {
    const table = { ...sofa, label: 'DINING_TABLE', width: 1600, depth: 900, height: 750 };
    const plan = truckEstimate([tv, table, blanket]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const placed = plan.packing.trucks[0].placements;
    const screen = placed.at(-1)!;
    expect(screen).toMatchObject({ itemId: 't_0', height: 89, y: 0, stackable: false });
    for (const box of placed.slice(0, -1)) {
      expect(Math.abs(box.x - screen.x) >= (box.width + screen.width) / 2 ||
        box.z + box.depth / 2 <= screen.z - screen.depth / 2).toBe(true);
    }
  });

  it('취급 주의 포장 그룹도 박스 단위로 마지막에 싣는다', () => {
    const small: Entry = { ...blanket, label: '기타', width: 120, depth: 120, height: 100,
      packing: { group: 'fragile', weightG: 1000 } };
    const plan = truckEstimate([small, sofa]);
    expect(plan.packing.trucks[0].placements.at(-1))
      .toMatchObject({ itemId: 'packed-box_0', stackable: false, y: 0, loadLast: true, carry: 'fragile' });
  });
});
