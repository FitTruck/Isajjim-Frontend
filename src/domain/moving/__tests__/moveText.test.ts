import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../shared/api/axiosInstance', () => ({}));

const { belongingsOf, belongingsText, dayText, district, fullDayText, vehicleText, wonText } =
  require('../moveText') as typeof import('../moveText');

describe('이사 정보 문구', () => {
  it.each([
    ['서울 강남구 역삼동 123', '역삼동'], ['서울 강남구 테헤란로 1', '강남구'],
    ['세종 한누리대로 1', '세종 한누리대로 1'], [null, ''],
  ])('%s 주소는 %s로 줄인다', (address, expected) => {
    expect(district(address)).toBe(expected);
  });

  it('날짜에 요일을 붙이고 잘못된 날짜는 비운다', () => {
    expect(dayText('2026-11-24')).toBe('11월 24일 화요일');
    expect(fullDayText('2026-11-24T10:00:00')).toBe('2026년 11월 24일 화요일');
    expect(dayText('없음')).toBe('');
    expect(fullDayText(undefined)).toBe('');
  });

  it('트럭만 세고 상자는 뺀다', () => {
    expect(vehicleText([
      { category: 'TRUCK', itemType: 'TRUCK_5_TON', quantity: 1 }, { category: 'BOX', itemType: 'NO_5', quantity: 3 },
    ])).toBe('5톤 트럭 1대');
  });

  it('여러 사진의 같은 짐은 합치고 뺀 짐은 세지 않는다', () => {
    const image = (list: [string, number][]) => ({
      imageId: 1, imageUrl: '', furnitureList: list.map(([label, quantity], furnitureId) => ({ furnitureId, label, quantity })),
    });
    const items = belongingsOf({ images: [image([['SOFA', 1], ['BED', 0]]), image([['SOFA', 2]])] });
    expect(items).toEqual([{ name: '소파', quantity: 3 }]);
    expect(belongingsText(items)).toBe('1종 · 3개');
    expect(wonText(1150000)).toBe('1,150,000원');
  });
});
