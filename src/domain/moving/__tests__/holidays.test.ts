import { describe, expect, it } from '@jest/globals';
import { getKoreanHolidays } from '../holidays';

const datesOf = (year: number, name: string) =>
  [...getKoreanHolidays(year)].filter(([, value]) => value.startsWith(name)).map(([date]) => date).sort();

describe('getKoreanHolidays', () => {
  it.each([
    [2027, ['02-06', '02-07', '02-08']],
    [2028, ['01-26', '01-27', '01-28']],
    [2022, ['01-31', '02-01', '02-02']],
  ])('%i년 설날 연휴는 설날 앞뒤로 이어진 사흘이다', (year, dates) => {
    expect(datesOf(year, '설날')).toEqual(dates);
  });

  it('추석 연휴는 추석 앞뒤로 이어진 사흘이다', () => {
    expect(datesOf(2027, '추석')).toEqual(['09-14', '09-15', '09-16']);
  });
});
