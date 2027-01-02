import { describe, expect, it } from '@jest/globals';
import { addedBox, curtainNotice, type Entry, rowsFor, truckEstimate } from '../../../domain/inventory/inventory';
import { packClothing } from '../../../domain/packing/packClothing';
import { entriesByPhoto } from '../lib/observations';
import { estimateItems } from '../../../domain/moving/moveDetails';
import { furnitureTranslations } from '../../../domain/furniture/Translator';

const sofa: Entry = {
  furnitureId: 101, label: 'SOFA', type: 'SOFA', quantity: 1, width: 1800, depth: 900, height: 850,
  centerX: 100, centerY: 80, evidence: { objectId: '1:0', observations: [
    { imageId: 1, centerX: 100, centerY: 80, measurementStatus: 'MEASURED' },
    { imageId: 2, centerX: 75, centerY: 45, measurementStatus: 'UNMEASURED' },
  ] },
};
const other = { ...sofa, evidence: undefined, furnitureId: 102, width: 2200 };
const clothing: Entry = {
  furnitureId: 103, label: 'CLOTHING', type: null, quantity: 1,
  evidence: { objectId: '2:1', observations: [{
    imageId: 2, measurementStatus: 'ESTIMATED',
    clothing: { model: 'dan5-v1', dan5: 0.47, post5: 0.52736 },
  }] },
};

describe('여러 사진의 관측과 실제 짐', () => {
  it('사진마다 그 사진의 위치를 쓰고, 집 전체는 실제 짐 두 개의 치수만 쓴다', () => {
    const images = [
      { imageId: 1, imageUrl: 'a', furnitureList: [sofa, other] },
      { imageId: 2, imageUrl: 'b', furnitureList: [] },
    ];
    const views = entriesByPhoto(images);
    expect(views.map(v => v.furnitureList.length)).toEqual([2, 1]);
    expect(views[1].furnitureList[0]).toMatchObject({ furnitureId: 101, centerX: 75, centerY: 45, width: 1800 });
    expect(sofa.centerX).toBe(100);
    const plan = truckEstimate(images.flatMap(i => i.furnitureList));
    expect(plan.cargo.map(i => i.width)).toEqual([1800, 2200]);
    expect(plan.packing.trucks.flatMap(t => t.placements)).toHaveLength(2);
  });

  it('한 번 측정한 의자 수량 4개를 별도 인스턴스로 적재한다', () => {
    const chair = { ...sofa, label: 'CHAIR', quantity: 4, width: 430, depth: 420, height: 900 };
    const plan = truckEstimate([chair]);
    expect(plan.packing.trucks.flatMap(t => t.placements.map(p => p.itemId)).sort())
      .toEqual(['101_0', '101_1', '101_2', '101_3']);
  });

  it('다른 사진에만 있는 물건이나 추가한 박스가 있어도 같은 소파는 같은 번호다', () => {
    const images = [
      { imageId: 1, imageUrl: 'a', furnitureList: [other, sofa, addedBox()] },
      { imageId: 2, imageUrl: 'b', furnitureList: [clothing] },
    ];
    const [first, second] = entriesByPhoto(images).map(photo => rowsFor(photo.furnitureList, false));
    const numberOf = (rows: typeof first, id: number) => rows.find(r => r.entries[0].furnitureId === id)?.number;
    expect(numberOf(first, 101)).toBe(numberOf(second, 101));
    expect(new Set([...first, ...second].map(r => r.number)).size).toBe(4);
    expect(numberOf(second, 103)).toBe(3);
    expect(sofa).not.toHaveProperty('photoNumber');
  });

  it('전체 목록에서 다른 크기의 소파 수량을 독립적으로 바꿀 수 있다', () => {
    const rows = rowsFor([sofa, other, { ...sofa, furnitureId: 203 }], true, true);
    expect(rows.map(row => [row.entries[0].width, row.quantity])).toEqual([[1800, 2], [2200, 1]]);
    expect(rowsFor([sofa, other], true).map(row => row.quantity)).toEqual([2]);
  });

  it('커튼을 접으면 원래 짐을 유지하고, 그대로 실으면 차량 높이 제한을 표시한다', () => {
    const curtain = { furnitureId: 5, label: 'CURTAIN', quantity: 1, width: 800, depth: 120, height: 2147.9 };
    const plan = truckEstimate([sofa, curtain]);
    expect(plan.cargo).toEqual([sofa, curtain]);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    expect(curtainNotice(plan)).toBeNull();
    const whole = { ...curtain, transportChoice: 'WHOLE' as const };
    const original = truckEstimate([sofa, whole]);
    expect(original.trucks).toEqual([{ type: '5ton', quantity: 1 }]);
    expect(curtainNotice(original)).toContain('214.8cm');
    expect(curtainNotice(original)).toContain('2.5톤 적재함 높이 190cm');
    expect(curtainNotice(truckEstimate([{ ...whole, height: 1900 }]))).toContain('1톤 적재함 높이 170cm');
    expect(curtainNotice(truckEstimate([{ ...whole, height: 1700 }]))).toBeNull();
    expect(curtainNotice(truckEstimate([{ ...whole, label: 'DRESSER' }]))).toBeNull();
    expect(curtainNotice(truckEstimate([{ ...whole, quantity: 0 }]))).toBeNull();
  });

  it('수동 박스와 의류, 무게가 있는 소형 짐을 따로 담고 원본을 두 번 적재하지 않는다', () => {
    const book = { ...other, label: 'BOOK', width: 160, depth: 220, height: 30,
      packing: { group: 'books', weightG: 200 } };
    const plan = truckEstimate([sofa, book, { ...clothing, quantity: 3 }, addedBox()]);
    expect(plan.box.quantity).toBe(4);
    expect(plan.clothing.models).toEqual(['dan5-v1']);
    expect(plan.clothing.boxes).toHaveLength(2);
    expect(plan.clothing.boxes[1]).toEqual([{ sourceId: 103, fraction: 0.41 }]);
    expect(plan.boxes).toHaveLength(1);
    expect(plan.cargo.map(e => e.furnitureId)).not.toContain(103);
    expect(plan.packing.trucks.flatMap(t => t.placements)).toHaveLength(5);
    expect(plan.ready).toBe(true);
  });

  it('정수 경계에서 여분을 만들지 않고 0이 되는 비정상 추정치는 미측정으로 둔다', () => {
    const bundles = [0.1, 0.2, 0.7, 1e-10].map((dan5, sourceId) => ({
      sourceId, quantity: 1, prediction: { model: 'dan5-v1', dan5 },
    }));
    const result = packClothing(bundles, 'DAN_PLASTIC_BOX_5');
    expect(result.amount).toBe(1);
    expect(result.boxes).toHaveLength(1);
    expect(result.missing).toEqual([3]);
  });

  it('여러 사진의 의류 포장량을 규격별로 한 번만 올림한다', () => {
    const second = { ...clothing, furnitureId: 104 };
    const entries = [sofa, clothing, second];
    const first = truckEstimate(entries);
    const post = truckEstimate(entries, 'BOX_5');
    expect(first.box.quantity).toBe(1);
    expect(first.clothing.boxes[0].map(s => s.sourceId)).toEqual([103, 104]);
    expect(first.clothing.amount).toBeCloseTo(0.94);
    expect(post.clothing.amount).toBeCloseTo(1.05472);
    expect(post.ready).toBe(true);
    expect(rowsFor(post.cargo, true).map(r => [r.name, r.quantity])).toEqual([['소파', 1], ['박스', 2]]);
    expect(estimateItems(post)[1]).toEqual({ category: 'BOX', type: 'BOX_5', quantity: 2 });
    expect(truckEstimate(entries)).toEqual(first);
  });

  it('의류 포장량이 없는 규격은 임의로 계산하거나 주문하지 않는다', () => {
    const unverified = { ...clothing, evidence: { objectId: 'c', observations: [{
      imageId: 1, measurementStatus: 'ESTIMATED' as const,
      clothing: { model: 'dan5-v1', dan5: 0.9 },
    }] } };
    expect(truckEstimate([unverified]).box.quantity).toBe(1);
    const plan = truckEstimate([sofa, unverified], 'BOX_5');
    expect(plan.unmeasured).toEqual([unverified]);
    expect(plan.ready).toBe(false);
    expect(plan.box.quantity).toBe(0);
  });
});

describe('미측정 짐의 품목 기본 치수', () => {
  const missing: Entry = {
    furnitureId: 10, label: 'SHELF', quantity: 1,
    evidence: { objectId: '1:0', observations: [
      { imageId: 1, measurementStatus: 'UNMEASURED' },
      { imageId: 2, measurementStatus: 'UNMEASURED', matchMethod: 'DUPLICATE' },
    ] },
  };

  it('수량 0인 시설물은 모든 사진에서 편집할 수 있고 치수 보완과 견적에서는 제외한다', () => {
    const basin = { ...missing, label: 'WASHBASIN', fixedFixture: true, quantity: 0 };
    const images = [
      { imageId: 1, imageUrl: 'a', furnitureList: [basin] },
      { imageId: 2, imageUrl: 'b', furnitureList: [] },
    ];
    for (const photo of entriesByPhoto(images)) {
      const item = rowsFor(photo.furnitureList, false, true)[0].entries[0];
      expect(item).toMatchObject({ fixedFixture: true, quantity: 0, furnitureId: 10 });
      expect(item.dimensionSource).toBeUndefined();
    }
    const measured = { ...basin, furnitureId: 11, width: 550, depth: 450, height: 200 };
    expect(truckEstimate([sofa, basin, measured])).toEqual(truckEstimate([sofa]));
    const empty = truckEstimate([basin]);
    expect(empty.ready).toBe(false);
    expect(empty.unmeasured).toEqual([]);
    expect(estimateItems(empty)).toEqual([]);
    const included = { ...measured, furnitureId: 12, quantity: 1 };
    expect(rowsFor([measured, included], true, true).map(row => row.quantity)).toEqual([0, 1]);
    expect(truckEstimate([measured, included]).cargo).toEqual([included]);
  });

  it('직접 포함한 세면대와 커튼·선반을 적재하고 원본 관측은 보존한다', () => {
    const items = [
      { ...missing, furnitureId: 11, label: 'CURTAIN' },
      { ...missing, furnitureId: 12, label: 'WASHBASIN', fixedFixture: true },
      { ...missing, quantity: 2 }, sofa,
    ];
    const before = JSON.stringify(items);
    const plan = truckEstimate(items);
    expect(plan.cargo.slice(0, 3)).toMatchObject([
      { width: 2400, depth: 65, height: 1850, dimensionSource: 'CATEGORY_DEFAULT' },
      { width: 550, depth: 450, height: 200, dimensionSource: 'CATEGORY_DEFAULT' },
      { width: 800, depth: 425, height: 1350, dimensionSource: 'CATEGORY_DEFAULT', quantity: 2 },
    ]);
    expect(plan.cargo[3]).toEqual(sofa);
    expect(plan.transport.choices[0].selected.id).toBe('FOLDED_CURTAIN');
    expect(plan.transport.units.map(u => u.id)).toEqual(['11_0', '12_0', '10_0', '10_1', '101_0']);
    expect(plan.unmeasured).toEqual([]);
    expect(plan.ready).toBe(true);
    expect(estimateItems(plan).length).toBeGreaterThan(0);
    expect(JSON.stringify(items)).toBe(before);
  });

  it('대표 치수와 다른 사진의 유효한 측정값을 순서대로 우선한다', () => {
    const seen = { ...missing, evidence: { observations: [...missing.evidence!.observations, {
      imageId: 3, measurementStatus: 'MEASURED' as const, width: 625, depth: 350, height: 800,
    }] } };
    const primary = { ...seen, furnitureId: 20, width: 720, depth: 400, height: 930 };
    const plan = truckEstimate([seen, primary]);
    expect(plan.cargo[0]).toMatchObject({ width: 625, depth: 350, height: 800 });
    expect(plan.cargo[1]).toEqual(primary);
    expect(plan.cargo.some(item => item.dimensionSource === 'CATEGORY_DEFAULT')).toBe(false);
  });

  it('치수가 같아도 기본값과 측정값을 따로 편집하고 수량 0은 적재에서 뺀다', () => {
    const measured = { ...other, label: 'SHELF', width: 800, depth: 425, height: 1350 };
    const rows = rowsFor([missing, measured], true, true);
    expect(rows).toHaveLength(2);
    expect(rows[0].entries[0]).toMatchObject({ width: 800, dimensionSource: 'CATEGORY_DEFAULT' });
    expect(truckEstimate([{ ...missing, quantity: 0 }, measured]).cargo).toEqual([measured]);
  });

  it('구버전 Boxer의 미측정 표시인 세 축 0은 보완하고 손상된 일부 치수는 그대로 둔다', () => {
    const old = { ...other, width: 0, depth: 0, height: 0 };
    const plan = truckEstimate([old]);
    expect(plan.ready).toBe(true);
    expect(plan.cargo[0]).toMatchObject({ width: 2200, depth: 900, height: 850, dimensionSource: 'CATEGORY_DEFAULT' });
    for (const width of [1000, -1, NaN, Infinity]) {
      expect(truckEstimate([{ ...old, width }]).ready).toBe(false);
    }
  });

  it('지원 품목은 사진별 기록이 없는 과거 견적도 계산하고 의류와 미등록 품목은 구분한다', () => {
    for (const label of Object.keys(furnitureTranslations).filter(key => key !== 'CLOTHING')) {
      const plan = truckEstimate([{ furnitureId: 1, label, quantity: 1 }]);
      expect([label, plan.ready, plan.belongings[0]?.dimensionSource]).toEqual([label, true, 'CATEGORY_DEFAULT']);
      expect(plan.transport.units).toHaveLength(label === 'BED' ? 2 : 1);
    }
    for (const label of ['CLOTHING', 'UNKNOWN']) {
      const item = { ...missing, label };
      const plan = truckEstimate([sofa, item]);
      expect(plan.unmeasured).toEqual([item]);
      expect(plan.ready).toBe(false);
    }
  });
});
