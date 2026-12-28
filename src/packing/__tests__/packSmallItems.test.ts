import { describe, expect, it } from '@jest/globals';
import { fitsInBox, packSmallItems, SmallItem } from '../packSmallItems';
import { BOX_SPECS, BOX_TYPES } from '../boxSpecs';

const a = { innerMm: { width: 500, depth: 200, height: 100 }, maxWeightG: 3000 };
const b = { innerMm: { width: 250, depth: 200, height: 100 }, maxWeightG: 3000 };
const pair: SmallItem = {
  sourceId: 1, group: 'books', quantity: 2, weightG: 1000,
  sizeMm: { width: 250, depth: 200, height: 100 },
};

describe('집 전체 소형 짐 포장', () => {
  it.each(BOX_TYPES.flatMap(type => [
    { type, weightG: 600, limit: 16 }, { type, weightG: 700, limit: 14 },
  ]))('$type에서 권당 $weightG g인 책 1~100권을 상자당 $limit 권씩 담는다', ({ type, weightG, limit }) => {
    const spec = BOX_SPECS[type];
    const book = { ...pair, sizeMm: { width: 200, depth: 140, height: 25 }, weightG };
    for (let quantity = 1; quantity <= 100; quantity++) {
      const { boxes, separate } = packSmallItems([{ ...book, quantity }], spec);
      expect(separate).toHaveLength(0);
      expect(boxes).toHaveLength(Math.ceil(quantity / limit));
      expect(boxes.every(box => box.weightG <= spec.maxWeightG)).toBe(true);
      expect(boxes.reduce((n, box) => n + box.contents.length, 0)).toBe(quantity);
    }
  });

  it.each(BOX_TYPES.flatMap(type => [
    { type, height: 150, limit: type === 'DAN_PLASTIC_BOX_5' ? 3 : 2 },
    { type, height: 180, limit: type === 'DAN_PLASTIC_BOX_5' ? 2 : 1 },
  ]))('$type에서 식기와 완충재 높이 $height mm로 세워 1~40묶음을 계산한다', ({ type, height, limit }) => {
    const spec = BOX_SPECS[type];
    const dishes: SmallItem = {
      sourceId: 'plates', group: 'dishes', quantity: 1, rotation: 'upright',
      sizeMm: { width: 250, depth: 250, height }, weightG: 3000,
    };
    for (let quantity = 1; quantity <= 40; quantity++) {
      const { boxes, separate } = packSmallItems([{ ...dishes, quantity }], spec);
      expect(separate).toHaveLength(0);
      expect(boxes).toHaveLength(Math.ceil(quantity / limit));
      expect(boxes.flatMap(box => box.contents).every(c => c.height === height)).toBe(true);
      expect(boxes.reduce((n, box) => n + box.weightG, 0)).toBe(3000 * quantity);
    }
  });

  it('25 × 20 × 10cm, 1kg 두 개를 A → B → A로 바꾸면 1 → 2 → 1개가 된다', () => {
    const items = Object.freeze([Object.freeze(pair)]);
    const results = [a, b, a].map(spec => packSmallItems(items, spec));
    expect(results.map(plan => plan.boxes.length)).toEqual([1, 2, 1]);
    expect(results[2]).toEqual(results[0]);
    expect(results[0].boxes[0].contents.map(c => [c.sourceId, c.copyIndex])).toEqual([[1, 0], [1, 1]]);
    expect(results[0].boxes[0].weightG).toBe(2000);
  });

  it('공간이 남아도 무게 한도에서 책을 나누고, 한도와 같으면 함께 담는다', () => {
    const books = { ...pair, quantity: 5, weightG: 1500, sizeMm: { width: 100, depth: 100, height: 20 } };
    const result = packSmallItems([books], a);
    expect(result.boxes.map(box => box.weightG)).toEqual([3000, 3000, 1500]);
    expect(result.separate).toEqual([]);
  });

  it('다른 포장 그룹 사이에는 빈 공간을 공유하지 않는다', () => {
    const one = { ...pair, quantity: 1 };
    const result = packSmallItems([one, { ...one, sourceId: 2, group: 'glass' }], a);
    expect(result.boxes.map(box => box.contents.map(c => c.sourceId))).toEqual([[1], [2]]);
  });

  it('회전 허용 범위에서 세 변이 모두 맞아야 한다', () => {
    const upright = { ...pair, quantity: 1, sizeMm: { width: 100, depth: 200, height: 250 } };
    expect(packSmallItems([upright], b).boxes).toHaveLength(1);
    expect(packSmallItems([{ ...upright, rotation: 'upright' }], b).separate)
      .toEqual([{ sourceId: 1, reason: 'TOO_LARGE' }]);
    const rotated = { ...pair, quantity: 1, sizeMm: { width: 200, depth: 250, height: 100 } };
    expect(packSmallItems([{ ...rotated, rotation: 'upright' }], b).boxes).toHaveLength(1);
    expect(packSmallItems([{ ...rotated, rotation: 'fixed' }], b).boxes).toHaveLength(0);
  });

  it('포장 전 내경 확인과 실제 배치가 같은 회전·측정 규칙을 쓴다', () => {
    for (const sizeMm of [
      { width: 100, depth: 200, height: 250 },
      { width: 200, depth: 250, height: 100 },
      { width: 250, depth: 200, height: 100 },
      { width: 251, depth: 100, height: 100 },
      { width: 0, depth: 100, height: 100 },
    ]) {
      for (const rotation of [undefined, 'any', 'fixed', 'upright'] as const) {
        const { boxes } = packSmallItems([{ ...pair, sizeMm, quantity: 1, rotation }], b);
        expect(fitsInBox(sizeMm, b.innerMm, rotation)).toBe(boxes.length === 1);
      }
    }
    expect(fitsInBox(pair.sizeMm, { ...b.innerMm, depth: Infinity })).toBe(false);
  });

  it('밑면이 넓은 짐 위에 두꺼운 짐을 올려 한 상자에 담는다', () => {
    const spec = BOX_SPECS.DAN_PLASTIC_BOX_5;
    const bundle = { ...pair, group: 'fabric', weightG: 1500, quantity: 1 };
    const thick = { ...bundle, sourceId: 7, sizeMm: { width: 320, depth: 360, height: 200 } };
    const wide = { ...bundle, sourceId: 'wide', sizeMm: { width: 500, depth: 370, height: 100 } };
    const plan = packSmallItems([thick, wide], spec);
    expect(packSmallItems([wide, thick], spec)).toEqual(plan);
    expect(plan.separate).toEqual([]);
    expect(plan.boxes).toHaveLength(1);
    expect(plan.boxes[0]).toMatchObject({
      group: 'fabric', weightG: 3000,
      contents: [
        { sourceId: 'wide', copyIndex: 0, x: 0, y: 0, z: 0, width: 500, depth: 370, height: 100 },
        { sourceId: 7, copyIndex: 0, x: 0, y: 100, z: 0, height: 200 },
      ],
    });
    expect(packSmallItems([thick, wide], { ...spec, maxWeightG: 2999 }).boxes).toHaveLength(2);
    expect(packSmallItems([thick, { ...wide, group: 'other' }], spec).boxes).toHaveLength(2);
  });

  it('포장 그룹마다 쌓기와 나란히 놓기 중 상자가 적게 드는 쪽을 고른다', () => {
    const packed = packSmallItems([
      { ...pair, quantity: 1, sourceId: 1, sizeMm: { width: 350, depth: 250, height: 300 } },
      { ...pair, quantity: 1, sourceId: 2, sizeMm: { width: 250, depth: 300, height: 200 } },
      { ...pair, group: 'fabric', quantity: 1, sourceId: 3, sizeMm: { width: 320, depth: 360, height: 200 } },
      { ...pair, group: 'fabric', quantity: 1, sourceId: 4, sizeMm: { width: 500, depth: 370, height: 100 } },
    ], BOX_SPECS.DAN_PLASTIC_BOX_5);
    expect(packed.boxes).toHaveLength(2);
    expect(packed.boxes.map(box => box.contents.map(c => c.sourceId).sort())).toEqual([[1, 2], [3, 4]]);
  });

  it('같은 짐이 많아도 모든 복제 번호와 하중을 한 번씩 보존한다', () => {
    const quantity = 5000;
    const { boxes } = packSmallItems([{ ...pair, quantity }], a);
    expect(boxes).toHaveLength(quantity / 2);
    expect(boxes.every(box => box.contents.length === 2 && box.weightG === 2000)).toBe(true);
    expect(boxes.flatMap(box => box.contents.map(c => c.copyIndex)))
      .toEqual(Array.from({ length: quantity }, (_, i) => i));
  });

  it('두 물건의 부피 합이 내경보다 작아도 겹쳐야만 들어가면 나눈다', () => {
    const item = { ...pair, sizeMm: { width: 260, depth: 170, height: 90 } };
    expect(packSmallItems([item], a).boxes).toHaveLength(2);
  });

  it('가로·깊이·높이를 반씩 채우는 짐은 여덟 칸을 한 번씩 채우고 아홉 번째부터 새 상자를 쓴다', () => {
    const item: SmallItem = {
      ...pair, quantity: 9, weightG: 250, rotation: 'fixed',
      sizeMm: { width: 250, depth: 100, height: 50 },
    };
    const { boxes } = packSmallItems([item], a);
    expect(boxes.map(box => box.contents.length)).toEqual([8, 1]);
    const cells = boxes[0].contents.map(({ x, y, z }) => [x, y, z]);
    for (const x of [0, 250]) {
      for (const y of [0, 50]) {
        for (const z of [0, 100]) expect(cells).toContainEqual([x, y, z]);
      }
    }
    expect(boxes[1].contents[0]).toMatchObject({ sourceId: 1, copyIndex: 8, x: 0, y: 0, z: 0 });
  });

  it('한 개씩은 두 방향으로 들어가도 두 개를 나란히 놓을 수 있는 방향을 고른다', () => {
    const item = { ...pair, sizeMm: { width: 300, depth: 250, height: 100 } };
    const spec = { ...a, innerMm: { width: 500, depth: 300, height: 100 } };
    const { boxes } = packSmallItems([item], spec);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].contents.map(c => [c.x, c.width, c.depth])).toEqual([[0, 250, 300], [250, 250, 300]]);
  });

  it('박스 내경과 하중 한도가 유효하지 않으면 수량을 계산하지 않는다', () => {
    expect(() => packSmallItems([pair], { ...a, maxWeightG: NaN })).toThrow(RangeError);
    expect(() => packSmallItems([pair], { ...a, innerMm: { ...a.innerMm, width: -1 } })).toThrow(RangeError);
  });

  it('정수 개수로 쪼갤 수 없는 수량을 임의로 올리지 않는다', () => {
    expect(() => packSmallItems([{ ...pair, quantity: 0.4 }], a)).toThrow(RangeError);
  });

  it('낱개가 너무 길거나 무겁거나 측정값이 없으면 사유를 남기고 빈 상자는 만들지 않는다', () => {
    const result = packSmallItems([
      { ...pair, sizeMm: { width: 501, depth: 10, height: 10 } },
      { ...pair, sourceId: 2, weightG: 3001 },
      { ...pair, sourceId: 3, weightG: NaN },
      { ...pair, sourceId: 4, sizeMm: { ...pair.sizeMm, height: 0 } },
      { ...pair, sourceId: 5, quantity: 0 },
    ], a);
    expect(result.boxes).toEqual([]);
    expect(result.separate).toEqual([
      { sourceId: 1, reason: 'TOO_LARGE' },
      { sourceId: 2, reason: 'OVERWEIGHT' },
      { sourceId: 3, reason: 'UNMEASURED' },
      { sourceId: 4, reason: 'UNMEASURED' },
    ]);
  });
});
