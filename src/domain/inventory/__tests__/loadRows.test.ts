import { describe, expect, it } from '@jest/globals';
import { groupRows } from '../groupRows';
import { addedBox, type Entry, loadRows, ownedRows, packingCaption, truckEstimate } from '../inventory';
import { highlightFor } from '../../../widgets/truck-preview/loadHighlight';

const sofa: Entry = { furnitureId: 1, label: 'SOFA', quantity: 1 };
const pot: Entry = { furnitureId: 2, label: 'FLOWERPOT', quantity: 2, width: 300, depth: 300, height: 300 };
const stool: Entry = { furnitureId: 3, label: 'STOOL', quantity: 1, width: 300, depth: 300, height: 300 };

const listed = (entries: Entry[]) => {
  const plan = truckEstimate(entries);
  const rows = groupRows(loadRows(plan)).flatMap(group => group.rows);
  return { plan, rows, shown: rows.map(row => [row.name, row.quantity, packingCaption(row, plan)]) };
};

describe('견적 결과의 짐 목록', () => {
  it('필요한 박스 개수와 담는 짐을 함께 보여 준다', () => {
    const { plan, shown } = listed([sofa, pot, stool]);
    expect(plan.box.quantity).toBe(3);
    expect(shown).toEqual([
      ['소파', 1, ''],
      ['스툴', 1, '박스에 포장'],
      ['박스', 3, '화분, 스툴 포장'],
      ['화분', 2, '박스에 포장'],
    ]);
  });

  it('직접 추가한 박스와 포장에 쓰는 박스를 합쳐 센다', () => {
    const { plan, shown } = listed([sofa, pot, { ...addedBox(), quantity: 4 }]);
    expect(shown).toContainEqual(['박스', plan.box.quantity, '화분 포장']);
    expect(plan.box.quantity).toBe(6);
  });

  it('직접 추가해 이름을 바꾼 짐에는 포장 설명을 붙이지 않는다', () => {
    const { shown } = listed([pot, { ...addedBox(), displayName: '자전거' }]);
    expect(shown).toContainEqual(['자전거', 1, '']);
    expect(shown).toContainEqual(['박스', 2, '화분 포장']);
  });

  it("이름을 '박스'로 바꾼 가구와 포장 박스를 합치지 않는다", () => {
    const { shown } = listed([{ ...sofa, displayName: '박스' }, pot]);
    expect(shown.filter(([name]) => name === '박스')).toEqual([
      ['박스', 1, ''],
      ['박스', 2, '화분 포장'],
    ]);
    expect(ownedRows([{ ...sofa, displayName: '박스' }, addedBox()])).toHaveLength(2);
  });

  it('담을 짐이 없으면 박스를 넣지 않는다', () => {
    expect(listed([sofa]).shown).toEqual([['소파', 1, '']]);
  });

  it('박스를 누르면 그림에서 모든 박스를 찾는다', () => {
    const { plan, rows } = listed([sofa, pot, stool]);
    const { itemIds, message } = highlightFor(
      rows.find(row => row.name === '박스')!,
      plan,
    );
    expect([...itemIds].sort()).toEqual(['packed-box_0', 'packed-box_1', 'packed-box_2']);
    expect(message).toBe('박스 3개를 표시하고 있어요');
  });
});
