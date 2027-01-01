import { describe, expect, it } from '@jest/globals';
import { extremePointsPack } from '../../binPacking/packer';
import { checkSupport } from '../../binPacking/support';
import { Orientation } from '../../binPacking/types';
import { type Entry, rowsFor, truckEstimate } from '../../components/ResultPage/inventory';
import { estimateItems } from '../../components/UserSelectPage/moveDetails';
import { foldCurtain, planTransport } from '../transport';

const curtain = { furnitureId: 7, label: 'CURTAIN', width: 800, depth: 120, height: 2147.9, quantity: 1 };
const desk = { furnitureId: 'desk_01', label: 'DESK', width: 1200, depth: 600, height: 730, quantity: 1 };
const chair = { furnitureId: 51, label: 'FOLDING_CHAIR', width: 410, depth: 450, height: 780, quantity: 4 };
const folded = { width: 800, depth: 537, height: 480 };

describe('걸린 커튼 → 접은 운반 치수', () => {
  it('가로와 깊이가 뒤집혀도 긴 쪽을 반씩 두 번 접고 두께를 네 배로 만든다', () => {
    expect(foldCurtain(curtain)).toEqual(folded);
    expect(foldCurtain({ width: 120, depth: 800, height: 2147.9 })).toEqual(folded);
  });

  it('다양한 길이와 두께에서 부피를 줄이거나 새 길이를 늘리지 않는다', () => {
    for (const width of [800, 1715.3, 2711, 4000]) {
      for (const depth of [10, 41.4, 120]) {
        for (const height of [900, 2147.9, 2800]) {
          const result = foldCurtain({ width, depth, height })!;
          const ratio = (result.width * result.depth * result.height) / (width * depth * height);
          expect(ratio).toBeGreaterThanOrEqual(1 - 1e-12);
          expect(ratio).toBeLessThan(1.01);
          expect(Math.max(result.width, result.depth, result.height)).toBeLessThan(Math.max(width, height));
        }
      }
    }
  });

  it('이미 접힌 덩어리나 불완전한 측정값은 자동으로 접지 않는다', () => {
    for (const depth of [0, NaN, Infinity, -1, 500]) {
      expect(foldCurtain({ width: 700, depth, height: 800 })).toBeNull();
    }
    const plan = truckEstimate([{ ...curtain, height: undefined }, desk]);
    expect(plan.ready).toBe(false);
    expect(plan.unmeasured[0].furnitureId).toBe(7);
    expect(plan.transport.units.map(u => u.sourceId)).toEqual(['desk_01']);
    for (const height of [899, 2801]) {
      const atypical = truckEstimate([{ ...curtain, height }]);
      expect(atypical.transport.units[0].sizeMm.height).toBe(height);
      expect(atypical.transport.choices).toHaveLength(0);
    }
  });

  it('두 사진 속 같은 커튼을 한 번만 싣고 직접 추가한 박스와 구분한다', () => {
    const source: Entry = { ...curtain, evidence: { objectId: 'curtain-1', observations: [
      { imageId: 1, measurementStatus: 'MEASURED' }, { imageId: 2, measurementStatus: 'MEASURED' },
    ] } };
    const entries = [source, { ...curtain, type: 'box', furnitureId: 'manual' }];
    const original = JSON.stringify(entries);
    const first = truckEstimate(entries);
    expect(first.box.quantity).toBe(1);
    expect(first.transport.units).toMatchObject([
      { id: '7_0', sourceId: 7, copyIndex: 0, sizeMm: folded, stackable: false },
      { id: 'manual_0', sourceId: 'manual', sizeMm: { width: 550, depth: 400, height: 350 } },
    ]);
    expect(first.transport.choices).toHaveLength(1);
    const post = truckEstimate(entries, 'BOX_5');
    expect(post.transport.units[0]).toEqual(first.transport.units[0]);
    expect(post.transport.units[1].sizeMm.width).toBe(480);
    expect(truckEstimate(entries)).toEqual(first);
    expect(JSON.stringify(entries)).toBe(original);
  });

  it('이미 박스에 담은 커튼을 적재에 추가하지 않는다', () => {
    const plan = truckEstimate([{ ...curtain, packing: {
      group: 'fabric', weightG: 1500, sizeMm: { width: 400, depth: 300, height: 120 },
    } }]);
    expect(plan.transport.units.map(u => u.id)).toEqual(['packed-box_0']);
    expect(plan.transport.choices).toEqual([]);
  });
});

describe('실제 개수와 분해한 부품', () => {
  it('소수 수량을 올려 복제하거나 서로 다른 짐에 같은 적재 ID를 만들지 않는다', () => {
    expect(() => planTransport([{ ...desk, quantity: 1.5 }])).toThrow(RangeError);
    expect(() => planTransport([{ ...desk, quantity: -1 }])).toThrow(RangeError);
    expect(planTransport([{ ...desk, quantity: 0 }, desk])).toEqual(planTransport([desk]));
    expect(() => planTransport([chair, { ...desk, furnitureId: '51' }])).toThrow(/ID/);
  });

  it('서랍이 일체형인 책상에는 상판과 다리만 있는 제품 규격을 적용하지 않는다', () => {
    const builtIn = truckEstimate([{ ...desk, type: 'DESK_SINGLE_PEDESTAL', transportChoice: '094.167.59' }]);
    expect(builtIn.transport.choices[0].options.map(option => option.id)).toEqual(['WHOLE']);
    expect(builtIn.transport.units).toHaveLength(1);
    expect(builtIn.transport.units[0].sizeMm.height).toBe(730);
  });

  it('제품을 확인하지 않은 책상과 의자, 잘못 지정된 냉장고는 원래 치수로 적재한다', () => {
    const fridge = { ...curtain, label: 'REFRIGERATOR', transportChoice: '094.167.59' as const };
    const plan = truckEstimate([desk, chair, fridge]);
    expect(plan.transport.units).toHaveLength(6);
    expect(plan.transport.units.map(u => u.sizeMm.height)).toEqual([730, 780, 780, 780, 780, 2147.9]);
    expect(plan.transport.choices).toHaveLength(2);
    expect(plan.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
  });

  it('책상 2개를 분해하면 상판 2개와 다리 8개가 되고, 원래 책상은 함께 싣지 않는다', () => {
    const two = { ...desk, quantity: 2, transportChoice: '094.167.59' as const };
    const plan = truckEstimate([two, { ...chair, quantity: 0 }]);
    const units = plan.transport.units;
    expect(plan.cargo).toEqual([two]);
    expect(units).toHaveLength(10);
    expect(new Set(units.map(u => u.id)).size).toBe(10);
    for (const copy of [0, 1]) {
      const grouped = units.filter(u => u.sourceId === desk.furnitureId && u.copyIndex === copy);
      expect(grouped.map(u => u.partIndex)).toEqual([0, 1, 2, 3, 4]);
      expect(grouped[0].sizeMm).toEqual({ width: 1200, depth: 600, height: 30 });
      for (const leg of grouped.slice(1)) expect(leg.sizeMm).toEqual({ width: 750, depth: 120, height: 60 });
    }
    const placed = plan.packing.trucks.flatMap(t => t.placements);
    expect(placed.map(p => p.itemId).sort()).toEqual(units.map(u => u.id).sort());
    expect(placed.map(p => p.height).sort()).toEqual([3, 3, 6, 6, 6, 6, 6, 6, 6, 6]);
    expect(estimateItems(plan)).toEqual([{ category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 }]);
    const sameShape = { ...desk, furnitureId: 'desk_02' };
    expect(rowsFor([two, sameShape], true, true)).toHaveLength(2);
    expect(rowsFor([two, sameShape], true)[0].quantity).toBe(3);
  });

  it('같은 의자 4개는 접어도 4개이고 높이만 제품 포장 치수로 바뀐다', () => {
    const plan = truckEstimate([{ ...chair, transportChoice: '802.177.98' }]);
    expect(plan.transport.units.map(u => u.id)).toEqual(['51_0', '51_1', '51_2', '51_3']);
    for (const unit of plan.transport.units) expect(unit.sizeMm).toEqual({ width: 900, depth: 420, height: 70 });
    expect(plan.packing.trucks.flatMap(t => t.placements)).toHaveLength(4);
  });
});

describe('상부 적재 제한', () => {
  it('소파와 식탁은 자동으로 1톤에 맞추고 식탁을 고정하면 폭 2cm 여유를 지킨다', () => {
    const sofa = { furnitureId: 1, label: 'SOFA', quantity: 1, width: 2000, depth: 900, height: 850 };
    const table = { furnitureId: 2, label: 'DINING_TABLE', quantity: 1, width: 1600, depth: 900, height: 750,
      transportChoice: 'WHOLE' as const };
    const auto = truckEstimate([sofa, { ...table, transportChoice: undefined }]);
    expect(auto.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(auto.packing.trucks[0].placements.find(p => p.itemId === '2_0'))
      .toMatchObject({ width: 75, stackable: false, y: 0 });
    const large = truckEstimate([sofa, table]);
    const tight = truckEstimate([sofa, { ...table, depth: 790 }]);
    const fit = truckEstimate([sofa, { ...table, depth: 780 }]);
    expect(large.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(large.packing.tightFit).toBeUndefined();
    expect(tight.trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
    expect(tight.packing.tightFit).toBe('1ton');
    expect(fit.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    for (const plan of [large, tight, fit]) {
      expect(plan.packing.trucks[0].placements.map(p => p.y)).toEqual([0, 0]);
    }
  });

  it('소파와 탁자는 바닥에 놓고 쿠션이나 조명 위를 받침대로 쓰지 않는다', () => {
    const sample = [
      { furnitureId: 1, label: 'SOFA', width: 2054.7, depth: 757, height: 933.5, quantity: 1 },
      { furnitureId: 2, label: 'COFFEE_TABLE', width: 1163.6, depth: 700, height: 536.2, quantity: 1 },
      { furnitureId: 3, label: 'CUSHION', width: 700, depth: 300, height: 350, quantity: 2 },
      { furnitureId: 4, label: 'TABLE_LAMP', width: 360, depth: 420, height: 475, quantity: 1 },
    ];
    const plan = truckEstimate(sample);
    const placed = plan.packing.trucks.flatMap(t => t.placements);
    expect(placed).toHaveLength(5);
    expect(placed.filter(p => ['1_0', '2_0'].includes(p.itemId)).map(p => p.y)).toEqual([0, 0]);
    expect(placed.filter(p => /^[34]_/.test(p.itemId)).map(p => p.stackable)).toEqual([false, false, false]);
  });

  it('바닥 한 칸에 같은 치수의 가구 두 개를 쌓지 않고, 바닥 제한이 없는 상자는 싣는다', () => {
    const dims = { width: 80, depth: 54, height: 48 };
    const items = [{ ...dims, id: 'box' }, { ...dims, id: 'a', floorOnly: true },
      { ...dims, id: 'b', floorOnly: true }];
    const result = extremePointsPack(items, { ...dims, height: 150 });
    expect(result.placedItems.map(p => [p.itemId, p.y])).toEqual([['a', 0], ['box', 48]]);
    expect(result.unplacedItems).toEqual(['b']);
  });

  it('바닥이 꽉 차도 접은 짐 위에 다른 짐을 쌓지 않는다', () => {
    const truck = { width: 80, depth: 54, height: 120 };
    const item = { width: 80, depth: 54, height: 48, stackable: false };
    const items = [{ ...item, id: 'a' }, { ...item, id: 'b' }];
    expect(extremePointsPack(items, truck).unplacedItems).toEqual(['b']);
    expect(extremePointsPack(items.map(i => ({ ...i, stackable: true })), truck).success).toBe(true);
  });

  it('단단한 면이 70% 이상이어도 나머지 면이 커튼을 누르면 배치하지 않는다', () => {
    const base = { y: 0, z: 0, height: 20, depth: 50, orientation: Orientation.LWH };
    const support = [
      { ...base, itemId: 'box', x: -10, width: 80 },
      { ...base, itemId: 'curtain', x: 40, width: 20, stackable: false },
    ];
    expect(checkSupport(0, 20, 0, 100, 50, support)).toBe(false);
    expect(checkSupport(-10, 20, 0, 80, 50, support)).toBe(true);
  });

  it('이미 배치된 짐이 받침 밖으로 나온 부분 아래에도 접은 짐을 끼우지 않는다', () => {
    const items = [
      { id: 'floor', width: 75, depth: 100, height: 30, floorOnly: true },
      { id: 'top', width: 100, depth: 100, height: 15 },
      { id: 'soft', width: 25, depth: 100, height: 30, stackable: false },
    ];
    const result = extremePointsPack(items, { width: 100, depth: 100, height: 45 });
    expect(result.placedItems.map(p => p.itemId)).toEqual(['floor', 'top']);
    expect(result.unplacedItems).toEqual(['soft']);
  });
});

describe('박스에 들어가는 짐', () => {
  const small = { furnitureId: 1, quantity: 1, width: 300, depth: 300, height: 300 };

  it.each(['FLOWERPOT', 'PLANT', 'CHAIR', 'STEP_STOOL', 'LAMP', 'PRINTER', 'DESK'])('작은 %s은 박스에 담는다', label => {
    const plan = truckEstimate([{ ...small, label }]);
    expect(plan.box.quantity).toBe(1);
    expect(plan.boxes[0].contents).toMatchObject([{ sourceId: 1 }]);
    expect(plan.transport.units.map(unit => unit.sourceId)).toEqual(['packed-box']);
  });

  it('박스보다 크거나 한도보다 무거우면 그대로 싣는다', () => {
    for (const change of [{ height: 900 }, { weightG: 30000 }]) {
      const plan = truckEstimate([{ ...small, label: 'FLOWERPOT', ...change }]);
      expect(plan.box.quantity).toBe(0);
      expect(plan.transport.units.map(unit => unit.sourceId)).toEqual([1]);
    }
  });

  it('의자는 눕혀 담고 화분은 세워서 뚜껑을 연 박스에 담는다', () => {
    const tall = { ...small, width: 250, depth: 250, height: 450 };
    const stool = truckEstimate([{ ...tall, label: 'STOOL' }]);
    expect(stool.box.quantity).toBe(1);
    expect(stool.transport.units[0].sizeMm.height).toBe(350);
    // 잎이 박스 위로 나오므로 그만큼 높은 박스로 싣고, 위에는 아무것도 올리지 않는다.
    const plant = truckEstimate([{ ...tall, label: 'FLOWERPOT' }]);
    expect(plant.box.quantity).toBe(1);
    expect(plant.transport.units[0]).toMatchObject({ sizeMm: { width: 550, depth: 400, height: 460 }, stackable: false, maxTopLoadG: 0 });
    expect(truckEstimate([{ ...tall, label: 'FLOWERPOT', height: 681 }]).box.quantity).toBe(0);
  });

  it('낮은 화분도 박스 안에서 서로 쌓지 않는다', () => {
    const plan = truckEstimate([{ ...small, label: 'FLOWERPOT', width: 250, depth: 250, height: 160, quantity: 4 }], 'DAN_PLASTIC_BOX_5');
    expect(plan.boxes.map(box => box.contents.length)).toEqual([2, 2]);
    expect(plan.boxes.flatMap(box => box.contents).every(item => item.y === 0)).toBe(true);
  });

  it('그대로 싣기로 바꾼 짐은 박스에서 뺀다', () => {
    const plan = truckEstimate([{ ...small, label: 'FLOWERPOT', transportChoice: 'WHOLE' }]);
    expect(plan.box.quantity).toBe(0);
  });
});

describe('박스 규격 자동 선택', () => {
  it('박스 규격을 자동으로 고르면 직접 고를 때보다 비싸지 않다', () => {
    // 처음 실어 본 결과는 두 규격 모두 5톤이고, 다시 실어 보면 우체국 5호만 1톤 2대가 된다.
    const cargo: [string, number, number, number, number?][] = [
      ['TV', 1670, 120, 870], ['DINING_TABLE', 1900, 830, 700], ['AUTOMATIC_WASHER', 590, 700, 820],
      ['AUTOMATIC_WASHER', 820, 530, 660], ['MATTRESS', 1440, 1060, 300], ['TV', 1150, 120, 670],
      ['MATTRESS', 1500, 1520, 210], ['COFFEE_TABLE', 1190, 540, 530], ['REFRIGERATOR', 640, 690, 1410],
      ['DRESSER', 930, 480, 1190, 2], ['SOFA', 2450, 980, 850], ['KETTLE', 180, 190, 300, 2], ['KETTLE', 230, 240, 280],
    ];
    const entries = cargo.map(([label, width, depth, height, quantity = 1], furnitureId) =>
      ({ furnitureId, label, width, depth, height, quantity }));
    const chosen = (['BOX_5', 'DAN_PLASTIC_BOX_5'] as const).map(type => truckEstimate(entries, type).comparisonCost);
    expect(chosen[0]).not.toBe(chosen[1]);
    expect(truckEstimate(entries).comparisonCost).toBe(Math.min(...chosen));
  });
});

describe('여러 대로 나뉜 짐', () => {
  // 이전에는 모두 2.5톤 2대(비교 비용 320)를 추천했다. 5톤 1대는 250이다.
  it.each([
    [{ AUTOMATIC_WASHER: 2, MATTRESS: 1, BED: 3, DRESSER: 3, DESK: 1 }],
    [{ MATTRESS: 2, TV: 1, DESK: 2, CHAIR: 3, BED: 3 }],
    [{ CHAIR: 2, REFRIGERATOR: 1, SHELF: 2, BED: 3, DRESSER: 3 }],
    [{ SHELF: 1, CHAIR: 3, DESK: 3, BED: 3, TV: 1, MATTRESS: 3 }],
  ])('%j은 5톤 한 대에 싣는다', quantities => {
    const plan = truckEstimate(Object.entries(quantities).map(([label, quantity], index) => ({
      furnitureId: index + 1, label, quantity, ...(label === 'BED' && { transportChoice: 'WHOLE' as const }),
    })));
    expect(plan.ready).toBe(true);
    expect(plan.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
  });
});
