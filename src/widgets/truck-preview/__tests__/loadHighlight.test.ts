import { describe, expect, it } from '@jest/globals';
import { addedBox, Entry, rowsFor, truckEstimate } from '../../../domain/inventory/inventory';
import { highlightFor } from '../loadHighlight';

const sofa: Entry = { furnitureId: 11, label: 'SOFA', quantity: 2, width: 2000, depth: 900, height: 850 };
const radio: Entry = {
  furnitureId: 21, label: 'TELEPHONE', quantity: 1, width: 220, depth: 180, height: 100,
  packing: { group: 'fragile', weightG: 900 },
};
const books: Entry = {
  furnitureId: 22, label: '책', quantity: 3, width: 500, depth: 380, height: 300,
  packing: { group: 'books', weightG: 8000 },
};

function find(entries: Entry[], name: string) {
  const plan = truckEstimate(entries);
  const row = rowsFor(plan.belongings, true).find(r => r.name === name);
  if (!row) throw new Error(`${name} 없음`);
  return { plan, highlight: highlightFor(row, plan) };
}

describe('목록에서 누른 짐 찾기', () => {
  it('목록에는 박스가 아니라 그 안에 담은 원래 물건을 남긴다', () => {
    const plan = truckEstimate([sofa, radio, books]);
    expect(rowsFor(plan.belongings, true).map(r => [r.name, r.quantity]))
      .toEqual([['소파', 2], ['전화기', 1], ['책', 3]]);
  });

  it('그대로 싣는 가구는 모든 수량을 강조한다', () => {
    const { highlight } = find([sofa, radio], '소파');
    expect([...highlight.itemIds].sort()).toEqual(['11_0', '11_1']);
    expect(highlight.pins.size).toBe(0);
    expect(highlight.message).toBe('소파 2개를 표시하고 있어요');
  });

  it('상자에 담은 물건은 담긴 상자만 강조하고 번호를 알려준다', () => {
    const { plan, highlight } = find([sofa, books, radio], '전화기');
    const index = plan.boxes.findIndex(b => b.contents.some(c => c.sourceId === 21));
    expect([...highlight.itemIds]).toEqual([`packed-box_${index}`]);
    expect(highlight.pins.get(`packed-box_${index}`)).toBe(`박스 ${index + 1}`);
    expect(highlight.message).toBe(`전화기는 박스 ${index + 1}에 담겨 있어요`);
  });

  it('여러 상자에 나뉜 물건은 담긴 상자를 모두 강조한다', () => {
    const { highlight } = find([books], '책');
    expect(highlight.itemIds.size).toBe(3);
    expect(highlight.message).toBe('책은 박스 1, 2, 3에 담겨 있어요');
  });

  it('상자가 많으면 번호 대신 개수를 알려주고 이름표를 붙이지 않는다', () => {
    const { highlight } = find([{ ...books, quantity: 5 }], '책');
    expect(highlight.itemIds.size).toBe(5);
    expect(highlight.pins.size).toBe(0);
    expect(highlight.message).toBe('책은 박스 5개에 나눠 담겨 있어요');
  });

  it('옷 상자의 번호는 다른 상자 다음부터 이어진다', () => {
    const clothes: Entry = {
      furnitureId: 31, label: 'CLOTHING', quantity: 1,
      evidence: { observations: [{ clothing: { dan5: 0.4, post5: 0.6, model: 'm' } }] } as unknown as Entry['evidence'],
    };
    const { highlight } = find([radio, clothes], '옷 묶음');
    expect([...highlight.itemIds]).toEqual(['clothing-box_0']);
    expect(highlight.message).toBe('옷 묶음은 박스 2에 담겨 있어요');
  });

  it('직접 추가한 박스는 추가한 수량만 강조한다', () => {
    const { highlight } = find([{ ...addedBox(), furnitureId: 'added-x', quantity: 2 }, radio], '박스');
    expect([...highlight.itemIds].sort()).toEqual(['added-x_0', 'added-x_1']);
    expect(highlight.message).toBe('박스 2개를 표시하고 있어요');
  });

  it('일부만 상자에 담기면 둘 다 강조한다', () => {
    const long = { ...books, furnitureId: 23, width: 900, quantity: 1 };
    const { highlight } = find([{ ...books, quantity: 1 }, long], '책');
    expect([...highlight.itemIds].sort()).toEqual(['23_0', 'packed-box_0']);
    expect(highlight.message).toBe('책 1개는 따로 싣고 나머지는 박스 1에 담겨 있어요');
  });

  it('그림에 없는 짐은 아무것도 강조하지 않는다', () => {
    const unknown: Entry = { furnitureId: 41, label: '항아리', quantity: 1 };
    const { highlight } = find([sofa, unknown], '항아리');
    expect(highlight.itemIds.size).toBe(0);
    expect(highlight.message).toBe('항아리는 그림에 표시할 수 없어요');
  });
});
