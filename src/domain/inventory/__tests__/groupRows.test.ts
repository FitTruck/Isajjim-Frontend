import { describe, expect, it } from '@jest/globals';
import { furnitureTranslations } from '../../furniture/Translator';
import { type Entry, rowsFor } from '../inventory';
import { categoryOf, groupRows } from '../groupRows';

const rows = (...items: Partial<Entry>[]) =>
  rowsFor(
    items.map((item, i) => ({ furnitureId: i + 1, quantity: 1, ...item }) as Entry),
    true,
  );
const shape = (...items: Partial<Entry>[]) =>
  groupRows(rows(...items)).map(({ name, open, rows: members }) => [name, open, members.map(row => row.name)]);

describe('전체 목록을 종류별로 묶기', () => {
  it('트럭 크기를 정하는 큰 짐을 먼저 펼치고 작은 짐은 접어 둔다', () => {
    expect(
      shape({ label: 'CLOCK' }, { label: 'TV' }, { label: 'QUILT' }, { label: 'DESK' }, { label: 'SOFA' }),
    ).toEqual([
      ['침대·소파·의자', true, ['소파']],
      ['책상·식탁·수납장', true, ['책상']],
      ['가전제품', true, ['TV']],
      ['조명·장식', false, ['시계']],
      ['옷·침구', false, ['이불']],
    ]);
  });

  it('작은 짐만 있으면 접지 않는다', () => {
    expect(shape({ label: 'CLOCK' }, { label: 'QUILT' }).map(([, open]) => open)).toEqual([true, true]);
  });

  it('보이는 순서대로 번호를 매기고 개수를 더한다', () => {
    const groups = groupRows(rows({ label: 'TV', quantity: 2 }, { label: 'SOFA' }, { label: 'FAN' }));
    expect(groups.map(group => group.rows.map(row => row.number))).toEqual([[1], [2, 3]]);
    expect(groups.map(group => group.quantity)).toEqual([1, 3]);
  });

  it('고정 시설물, 추가한 박스, 모르는 짐도 빠뜨리지 않는다', () => {
    expect(
      shape({ label: 'WARDROBE', fixedFixture: true }, { label: 'box', type: 'box' }, { label: 'UNICYCLE' }),
    ).toEqual([
      ['박스', true, ['box']],
      ['기타', true, ['UNICYCLE']],
      ['고정 시설물', false, ['장롱/옷장']],
    ]);
  });

  it('묶음마다 번호표 색이 다르다', () => {
    const groups = groupRows(rows(...['BED', 'DESK', 'TV', 'UNICYCLE', 'LAMP', 'QUILT', 'SINK'].map(label => ({ label }))));
    expect(groups).toHaveLength(7);
    expect(new Set(groups.map(group => group.color)).size).toBe(7);
  });

  it('이름을 아는 짐은 모두 종류가 정해져 있다', () => {
    const missing = Object.keys(furnitureTranslations).filter(label => categoryOf(rows({ label })[0]) === '기타');
    expect(missing).toEqual([]);
  });
});
