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

  it('같은 물품의 남은 한 개를 수평 회전해 넣되 고정 방향과 무게 제한을 지킨다', () => {
    const item: SmallItem = {
      ...pair, quantity: 3, rotation: 'upright', sizeMm: { width: 200, depth: 300, height: 100 },
    };
    const spec = { ...a, innerMm: { width: 400, depth: 500, height: 100 } };
    const { boxes } = packSmallItems([item], spec);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].contents.map(c => c.width).sort()).toEqual([200, 200, 300]);
    expect(packSmallItems([{ ...item, rotation: 'fixed' }], spec).boxes).toHaveLength(2);
    expect(packSmallItems([item], { ...spec, maxWeightG: 2999 }).boxes).toHaveLength(2);
  });

  it.each([
    { rotation: 'upright', width: 300, depth: 200, height: 100 },
    { rotation: 'any', width: 260, depth: 170, height: 170 },
  ] as const)('$rotation 회전으로 네 개를 풍차 모양으로 담을 때 하중 제한을 지킨다', ({ rotation, width, depth, height }) => {
    const item: SmallItem = {
      ...pair, quantity: 4, rotation, sizeMm: { width, depth, height },
    };
    const spec = { innerMm: { width: 500, depth: 500, height }, maxWeightG: 4000 };
    const { boxes, previousBoxes } = packSmallItems([item], spec);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].contents.map(c => c.copyIndex).sort()).toEqual([0, 1, 2, 3]);
    expect(previousBoxes).toHaveLength(2);
    expect(packSmallItems([{ ...item, rotation: 'fixed' }], spec).boxes).toHaveLength(2);
    expect(packSmallItems([item], { ...spec, maxWeightG: 3999 }).boxes).toHaveLength(2);
  });

  it.each([
    { sizes: [[250, 150, 220], [200, 250, 220]], quantity: 2, count: 1 },
    { sizes: [[300, 275, 160], [250, 250, 160]], quantity: 2, count: 1 },
    { sizes: [[300, 275, 220], [350, 250, 220]], quantity: 2, count: 2 },
    { sizes: [[200, 200, 170], [350, 300, 170]], quantity: 2, count: 1 },
    { sizes: [[200, 200, 171], [350, 300, 171]], quantity: 2, count: 2 },
    { sizes: [[240, 240, 200], [190, 230, 200], [130, 250, 200], [160, 260, 200]], quantity: 1, count: 1 },
    { sizes: [[360, 150, 150], [210, 230, 230], [260, 180, 180], [330, 190, 160]], quantity: 1, count: 1 },
    { sizes: [[250, 140, 180], [280, 170, 210], [240, 190, 170], [310, 150, 170]], quantity: 1, count: 1 },
    { sizes: [[350, 140, 200], [265, 235, 240], [235, 165, 180], [265, 140, 220]], quantity: 1, count: 1 },
    { sizes: [[200, 260, 210], [210, 270, 210], [320, 130, 210], [380, 120, 210]], quantity: 1, count: 1 },
  ])('첫 짐이 $sizes.0 mm인 주방 짐을 종류별로 $quantity개씩 $count상자에 담는다', ({ sizes, quantity, count }) => {
    const items: SmallItem[] = sizes.map(([width, depth, height], sourceId) => ({
      sourceId, sizeMm: { width, depth, height }, quantity, group: 'kitchen', weightG: 2500, rotation: 'upright',
    }));
    const spec = BOX_SPECS.DAN_PLASTIC_BOX_5;
    const { boxes } = packSmallItems(items, spec);
    expect(boxes).toHaveLength(count);
    expect(boxes.flatMap(b => b.contents.map(c => [c.sourceId, c.copyIndex])).sort())
      .toEqual(items.flatMap(item => Array.from({ length: quantity }, (_, i) => [item.sourceId, i])));
    for (const box of boxes) {
      expect(box.weightG).toBe(10000 / count);
      for (const [i, c] of box.contents.entries()) {
        const [width, depth, height] = sizes[Number(c.sourceId)];
        expect([c.width, c.depth].sort()).toEqual([width, depth].sort());
        expect(c.height).toBe(height);
        expect(Math.min(c.x, c.y, c.z)).toBeGreaterThanOrEqual(0);
        expect(c.x + c.width).toBeLessThanOrEqual(spec.innerMm.width);
        expect(c.z + c.depth).toBeLessThanOrEqual(spec.innerMm.depth);
        expect(c.y + c.height).toBeLessThanOrEqual(spec.innerMm.height);
        const prior = box.contents.slice(0, i);
        expect(prior.every(p => p.x + p.width <= c.x || c.x + c.width <= p.x
          || p.y + p.height <= c.y || c.y + c.height <= p.y || p.z + p.depth <= c.z || c.z + c.depth <= p.z)).toBe(true);
        expect(c.y === 0 || prior.some(p => p.y + p.height === c.y && p.x <= c.x && p.z <= c.z
          && p.x + p.width >= c.x + c.width && p.z + p.depth >= c.z + c.depth)).toBe(true);
      }
    }
  });

  it('바닥에 엇갈려 놓은 물건 위에 작은 짐을 받치고 높이와 하중 한도를 지킨다', () => {
    const bottom: SmallItem = {
      ...pair, quantity: 4, rotation: 'upright', sizeMm: { width: 300, depth: 200, height: 150 },
    };
    const top = { ...bottom, sourceId: 2, quantity: 1, sizeMm: { width: 200, depth: 200, height: 100 } };
    const innerMm = { width: 500, depth: 500, height: 250 };
    const spec = { innerMm, maxWeightG: 5000 };
    const { boxes } = packSmallItems([bottom, top], spec);
    expect(boxes).toHaveLength(1);
    const contents = boxes[0].contents;
    expect(contents).toHaveLength(5);
    const upper = contents.find(c => c.sourceId === 2)!;
    expect(upper.y).toBe(150);
    expect(contents.some(c => c.y === 0 && c.x <= upper.x && c.z <= upper.z &&
      c.x + c.width >= upper.x + upper.width && c.z + c.depth >= upper.z + upper.depth)).toBe(true);
    expect(packSmallItems([bottom, top], { ...spec, maxWeightG: 4999 }).boxes).toHaveLength(2);
    expect(packSmallItems([bottom, top], { ...spec, innerMm: { ...innerMm, height: 249 } }).boxes).toHaveLength(2);
  });

  it.each([
    { layout: '두 상자 분배', sizes: [[306, 202, 201], [324, 141, 166], [231, 276, 210], [378, 258, 223], [223, 289, 224]] },
    { layout: '엇갈림과 적층', sizes: [
      [412, 256, 196], [360, 166, 177], [171, 214, 207], [236, 154, 253], [182, 268, 234], [310, 140, 112],
    ] },
  ])('$layout 배치로 한 상자의 무게 한도를 넘는 짐을 두 상자에 담는다', ({ sizes }) => {
    const items: SmallItem[] = sizes.map(([width, depth, height], sourceId) => ({
      sourceId, sizeMm: { width, depth, height }, quantity: 1, group: 'tools', weightG: 2500, rotation: 'upright',
    }));
    const spec = BOX_SPECS.DAN_PLASTIC_BOX_5;
    const { boxes, separate } = packSmallItems(items, spec);
    expect(separate).toEqual([]);
    expect(boxes).toHaveLength(2);
    expect(boxes.flatMap(b => b.contents.map(c => c.sourceId)).sort()).toEqual(items.map(i => i.sourceId));
    for (const box of boxes) {
      expect(box.weightG).toBe(box.contents.length * 2500);
      expect(box.weightG).toBeLessThanOrEqual(spec.maxWeightG);
    }
    if (items.length === 6) {
      const stacked = boxes.flatMap(b => b.contents).filter(c => c.y > 0);
      expect(stacked).toMatchObject([{ sourceId: 5, y: 196 }]);
    }
  });

  it('더 적은 상자에 담을 때만 기존 포장도 다른 그룹까지 포함해 보존한다', () => {
    const other = { ...pair, group: 'other', sourceId: 9, quantity: 1 };
    const kitchen: SmallItem[] = [
      { ...pair, quantity: 1, rotation: 'upright', sizeMm: { width: 400, depth: 150, height: 220 } },
      { ...pair, sourceId: 2, quantity: 1, rotation: 'upright', sizeMm: { width: 300, depth: 220, height: 220 } },
    ];
    const spec = BOX_SPECS.DAN_PLASTIC_BOX_5;
    expect(packSmallItems([other], spec).previousBoxes).toBeUndefined();
    const plan = packSmallItems([other, ...kitchen, { ...other, group: 'last', sourceId: 10 }], spec);
    expect(plan.boxes).toHaveLength(3);
    expect(plan.previousBoxes).toHaveLength(4);
    expect(plan.previousBoxes?.flatMap(b => b.contents.map(c => c.sourceId)))
      .toEqual(expect.arrayContaining([1, 2, 9, 10]));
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
