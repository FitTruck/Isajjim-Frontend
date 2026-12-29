import { describe, expect, it, jest } from '@jest/globals';
import { BOX_SPECS, BoxType } from '../../../packing/boxSpecs';
import { estimateItems } from '../../UserSelectPage/moveDetails';
import { addedBox, Entry, rowsFor, truckEstimate } from '../inventory';

const sofa: Entry = {
  furnitureId: 11, label: 'SOFA', type: 'TWIN_SOFA', quantity: 1,
  width: 2000, depth: 900, height: 850,
};

const clothes: Entry = {
  furnitureId: 12, label: '옷', type: 'clothes', quantity: 1,
  width: 270, depth: 390, height: 272, packing: { group: 'clothes', weightG: 1800 },
};
const images = [
  { furnitureList: [sofa, clothes] },
  { furnitureList: [{ ...clothes, furnitureId: 13 }] },
];
const household = images.flatMap(image => image.furnitureList);
const truck = { category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 };

describe('이삿짐 → 포장 → 트럭 → 접수', () => {
  it('서로 다른 사진의 옷을 함께 담고 트럭에는 소파와 완성 박스만 보낸다', () => {
    const result = truckEstimate(household);
    expect(result.box).toEqual({ type: 'DAN_PLASTIC_BOX_5', quantity: 1 });
    expect(result.boxes[0].contents.map(c => c.sourceId)).toEqual([12, 13]);
    expect(result.cargo).toEqual([sofa, expect.objectContaining({
      type: 'box', quantity: 1, width: 550, depth: 400, height: 350,
    })]);
    const placed = result.packing.trucks.flatMap(t => t.placements);
    expect(placed).toHaveLength(2);
    expect(placed[0].itemId).toBe('11_0');
    expect(placed[1].width * placed[1].depth * placed[1].height).toBe(55 * 40 * 35);
    expect(estimateItems(result)).toEqual([truck, { category: 'BOX', type: 'DAN_PLASTIC_BOX_5', quantity: 1 }]);
  });

  it('단프라 → 우체국 → 단프라 전환 시 원본과 적재 위치, 수량, 접수 목록을 복원한다', () => {
    const before = JSON.stringify(household);
    const first = truckEstimate(household);
    const post = truckEstimate(household, 'BOX_5');
    const again = truckEstimate(household, 'DAN_PLASTIC_BOX_5');
    expect(post.box).toEqual({ type: 'BOX_5', quantity: 2 });
    expect(post.cargo[1]).toMatchObject({ quantity: 2, width: 480, depth: 380, height: 340 });
    expect(post.packing.trucks[0].placements.slice(1).map(p => p.width * p.depth * p.height))
      .toEqual([48 * 38 * 34, 48 * 38 * 34]);
    expect(estimateItems(post)).toEqual([truck, { category: 'BOX', type: 'BOX_5', quantity: 2 }]);
    expect(again).toEqual(first);
    expect(JSON.stringify(household)).toEqual(before);
  });

  it.each(['DAN_PLASTIC_BOX_5', 'BOX_5'] as BoxType[])('%s 수동 상자는 수량을 유지하고 선택한 외경으로만 적재한다', type => {
    const manual = { ...addedBox(), displayName: '주방 짐', quantity: 3 };
    const result = truckEstimate([manual, ...household], type);
    const expected = type === 'BOX_5' ? 5 : 4;
    expect(result.cargo.find(e => e.furnitureId === manual.furnitureId))
      .toMatchObject({ ...BOX_SPECS[type].outerMm, quantity: 3, displayName: '주방 짐' });
    expect(result.box).toEqual({ type, quantity: expected });
    expect(result.packing.trucks[0].placements).toHaveLength(expected + 1);
    expect(estimateItems(result)).toEqual([truck, { category: 'BOX', type, quantity: expected }]);
  });

  it('너무 긴 짐은 원래 치수로 별도 적재하고 0개 박스는 접수하지 않는다', () => {
    const pole = { ...clothes, label: '봉', width: 600, depth: 10, height: 10 };
    const result = truckEstimate([sofa, pole, { ...addedBox(), quantity: 0 }]);
    expect(result.separate).toEqual([{ sourceId: 12, reason: 'TOO_LARGE' }]);
    expect(result.cargo).toEqual([sofa, pole]);
    expect(result.unplaced).toBe(0);
    expect(estimateItems(result)).toEqual([truck]);
  });

  it('목록에 표시할 때만 같은 가구를 합치고 치수나 대수는 그대로 유지한다', () => {
    const second = { ...sofa, furnitureId: 15, width: 2100 };
    const result = truckEstimate([sofa, second]);
    expect(rowsFor(result.cargo, true)).toMatchObject([{ name: '소파', quantity: 2 }]);
    expect(result.cargo).toEqual([sofa, second]);
    expect(result.packing.trucks.flatMap(t => t.placements.map(p => Math.max(p.width, p.depth))).sort())
      .toEqual([200, 210]);
  });

  it('작업 여유를 뺀 폭이 39cm 남으면 자동으로 1톤과 우체국 5호를 고르고 수동 선택도 보존한다', () => {
    const large = { ...sofa, width: 1290, depth: 2760, height: 1480 };
    const entries = [large, addedBox()];
    expect(estimateItems(truckEstimate(entries, 'DAN_PLASTIC_BOX_5'))[0]).toEqual({ ...truck, type: 'TRUCK_2_5_TON' });
    expect(estimateItems(truckEstimate(entries, 'BOX_5'))[0]).toEqual(truck);
    expect(estimateItems(truckEstimate(entries))).toEqual([truck, { category: 'BOX', type: 'BOX_5', quantity: 1 }]);
  });

  it('최대 적재함과 정확히 같은 짐은 추가 확인 전까지 접수하지 않는다', () => {
    const plan = truckEstimate([{ ...sofa, width: 2300, depth: 6200, height: 2400 }]);
    expect(plan.packing.tightFit).toBe('5ton');
    expect(plan.ready).toBe(false);
    expect(estimateItems(plan)).toEqual([]);
  });

  it('작업 여유를 둔 5톤 두 대의 바닥을 채운 뒤 남은 박스만 1톤에 싣는다', () => {
    const large = { ...sofa, quantity: 2, width: 2250, depth: 6150, height: 1900 };
    const plan = truckEstimate([large, { ...clothes, quantity: 2 }], 'BOX_5');
    expect(plan.ready).toBe(true);
    expect(plan.packing.trucks.map(t => t.placements.map(p => p.itemId)))
      .toEqual([['11_0'], ['11_1'], ['packed-box_0', 'packed-box_1']]);
    expect(estimateItems(plan)).toEqual([
      { category: 'TRUCK', type: 'TRUCK_5_TON', quantity: 2 },
      truck,
      { category: 'BOX', type: 'BOX_5', quantity: 2 },
    ]);
  });

  it('치수가 누락된 짐을 1mm로 축소해 배치하지 않는다', () => {
    const unknown = { ...sofa, depth: 0 };
    const result = truckEstimate([unknown]);
    expect(result.unmeasured).toEqual([unknown]);
    expect(result.trucks).toEqual([]);
    expect(result.ready).toBe(false);
  });

  it('제외한 짐만 남으면 상자나 트럭을 보내지 않는다', () => {
    const result = truckEstimate([sofa, addedBox(), clothes].map(entry => ({ ...entry, quantity: 0 })));
    expect(result.cargo).toEqual([]);
    expect(estimateItems(result)).toEqual([]);
  });

  it('한 시점에 추가한 두 박스도 각각 고유한 적재 ID를 갖는다', () => {
    jest.useFakeTimers();
    try {
      const result = truckEstimate([addedBox(), addedBox()]);
      const ids = result.packing.trucks[0].placements.map(p => p.itemId);
      expect(new Set(ids).size).toBe(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('접은 뒤 치수만 포장에 사용하고 안 들어갈 때는 원본을 별도 적재한다', () => {
    const folded = {
      ...clothes, width: 900,
      packing: { ...clothes.packing!, sizeMm: { width: 510, depth: 200, height: 50 } },
    };
    const dan = truckEstimate([folded], 'DAN_PLASTIC_BOX_5', 'fixture-v1');
    expect(dan.ready).toBe(true);
    expect(dan.box.quantity).toBe(1);
    expect(dan.versions).toEqual({ model: 'fixture-v1', boxSpec: 1, packing: 2, transport: 4, categorySizes: 1 });
    const post = truckEstimate([folded], 'BOX_5');
    expect(post.cargo).toEqual([folded]);
    expect(post.box.quantity).toBe(0);
    expect(post.versions.model).toBeNull();
  });

  it('최대 트럭에 못 싣는 짐이 섞인 배치는 접수할 수 없다', () => {
    const result = truckEstimate([addedBox(), { ...sofa, width: 7000 }]);
    expect(result.unplaced).toBe(1);
    expect(result.ready).toBe(false);
    expect(estimateItems(result)).toEqual([]);
  });
});
