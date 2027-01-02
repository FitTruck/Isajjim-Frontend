import { describe, expect, it } from '@jest/globals';
import type { DayOfWeek, PartnerServiceInfo, ServiceRegion } from '../../../domain/partner/partner';
import {
  dayChips, dayText, emptyServiceInfo, hasTruck, isChipOn, regionChips, regionText, scaleOf, scaleText,
  toggleChip, toggleTruck, truckText,
} from '../lib/serviceInfo';

const region = (label: string) => regionChips.find(chip => chip.label === label)!;
const day = (label: string) => dayChips.find(chip => chip.label === label)!;
const saved: PartnerServiceInfo = { ...emptyServiceInfo, oneTonTruckCount: 3, fiveTonTruckCount: 1 };

describe('활동 지역 칩', () => {
  it('17개 시·도를 빠짐없이 한 칩에만 담는다', () => {
    const all = regionChips.flatMap(chip => chip.values);
    expect(all).toHaveLength(17);
    expect(new Set(all).size).toBe(17);
  });

  it('칩 하나로 여러 시·도를 켜고 끄며 다른 칩의 값은 건드리지 않는다', () => {
    const on = toggleChip<ServiceRegion>(['SEOUL'], region('충청'));
    expect(on).toEqual(['SEOUL', 'DAEJEON', 'SEJONG', 'CHUNGBUK', 'CHUNGNAM']);
    expect(toggleChip(on, region('충청'))).toEqual(['SEOUL']);
  });

  it('일부 지역만 등록된 칩은 다른 칩을 눌러도 등록된 지역만 유지한다', () => {
    const partial: ServiceRegion[] = ['BUSAN'];
    expect(isChipOn(partial, region('경상'))).toBe(true);
    expect(toggleChip(partial, region('서울'))).toEqual(['BUSAN', 'SEOUL']);
    expect(toggleChip(partial, region('경상'))).toEqual([]);
    expect(partial).toEqual(['BUSAN']);
  });

  it('요약은 칩 전체면 칩 이름으로, 일부면 실제 지역 이름으로 적는다', () => {
    expect(regionText(['GYEONGGI', 'SEOUL'])).toBe('서울 · 경기');
    expect(regionText(['BUSAN', 'GWANGJU', 'JEONBUK', 'JEONNAM'])).toBe('전라 · 부산');
    expect(regionText([])).toBe('');
  });
});

describe('가능한 날짜 칩', () => {
  it('평일은 닷새, 일요일 · 공휴일은 일요일로 바꾼다', () => {
    const weekdays = toggleChip<DayOfWeek>([], day('평일'));
    expect(weekdays).toEqual(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']);
    expect(toggleChip(weekdays, day('일요일 · 공휴일'))).toEqual([...weekdays, 'SUNDAY']);
  });

  it('요약에는 저장된 요일만 적고 공휴일은 적지 않는다', () => {
    expect(dayText(['SATURDAY', ...day('평일').values, 'SUNDAY'])).toBe('평일 · 토요일 · 일요일');
    expect(dayText(['MONDAY', 'WEDNESDAY'])).toBe('월요일 · 수요일');
  });
});

describe('트럭 칩', () => {
  it('새로 켜면 1대, 끄면 0대로 바꾼다', () => {
    const on = toggleTruck(emptyServiceInfo, 'twoPointFiveTonTruckCount');
    expect(on.twoPointFiveTonTruckCount).toBe(1);
    expect(hasTruck(on)).toBe(true);
    expect(hasTruck(toggleTruck(on, 'twoPointFiveTonTruckCount'))).toBe(false);
  });

  it('등록된 대수는 다른 칩을 누르거나 껐다 켜도 유지한다', () => {
    expect(toggleTruck(saved, 'fiveTonTruckCount', saved)).toMatchObject({ oneTonTruckCount: 3, fiveTonTruckCount: 0 });
    const off = toggleTruck(saved, 'oneTonTruckCount', saved);
    expect(off.oneTonTruckCount).toBe(0);
    expect(toggleTruck(off, 'oneTonTruckCount', saved).oneTonTruckCount).toBe(3);
  });

  it('두 대 이상일 때만 대수를 적는다', () => {
    expect(truckText(saved)).toBe('1톤 3대 · 5톤');
  });
});

it('고른 이사 규모를 서버 값과 표시 이름으로 바꾼다', () => {
  expect(scaleOf('소형 이사')).toBe('SMALL');
  expect(scaleOf('가정 이사')).toBe('FAMILY');
  expect(scaleText(['SMALL', 'FAMILY'])).toBe('소형 이사 · 가정 이사');
});
