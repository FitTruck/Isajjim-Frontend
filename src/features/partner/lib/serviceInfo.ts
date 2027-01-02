import type { DayOfWeek, MovingScale, PartnerServiceInfo, ServiceRegion } from '../../../domain/partner/partner';

export interface ChipGroup<T> {
  label: string;
  values: readonly T[];
}

export const regionChips: readonly ChipGroup<ServiceRegion>[] = [
  { label: '서울', values: ['SEOUL'] },
  { label: '경기', values: ['GYEONGGI'] },
  { label: '인천', values: ['INCHEON'] },
  { label: '강원', values: ['GANGWON'] },
  { label: '충청', values: ['DAEJEON', 'SEJONG', 'CHUNGBUK', 'CHUNGNAM'] },
  { label: '전라', values: ['GWANGJU', 'JEONBUK', 'JEONNAM'] },
  { label: '경상', values: ['BUSAN', 'DAEGU', 'ULSAN', 'GYEONGBUK', 'GYEONGNAM'] },
  { label: '제주', values: ['JEJU'] },
];

const regionNames: Record<ServiceRegion, string> = {
  SEOUL: '서울', BUSAN: '부산', DAEGU: '대구', INCHEON: '인천', GWANGJU: '광주', DAEJEON: '대전',
  ULSAN: '울산', SEJONG: '세종', GYEONGGI: '경기', GANGWON: '강원', CHUNGBUK: '충북', CHUNGNAM: '충남',
  JEONBUK: '전북', JEONNAM: '전남', GYEONGBUK: '경북', GYEONGNAM: '경남', JEJU: '제주',
};

const weekdays: ChipGroup<DayOfWeek> = { label: '평일', values: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] };
const saturday: ChipGroup<DayOfWeek> = { label: '토요일', values: ['SATURDAY'] };

export const dayChips: readonly ChipGroup<DayOfWeek>[] = [
  weekdays, saturday, { label: '일요일 · 공휴일', values: ['SUNDAY'] },
];

// 서버에는 공휴일 값이 없어 일요일만 저장된다. 저장된 내용을 보여 줄 때는 공휴일을 빼고 적는다.
const savedDays: readonly ChipGroup<DayOfWeek>[] = [weekdays, saturday, { label: '일요일', values: ['SUNDAY'] }];

const dayNames: Record<DayOfWeek, string> = {
  MONDAY: '월요일', TUESDAY: '화요일', WEDNESDAY: '수요일', THURSDAY: '목요일', FRIDAY: '금요일',
  SATURDAY: '토요일', SUNDAY: '일요일',
};

export const truckChips = [
  { label: '1톤', key: 'oneTonTruckCount' },
  { label: '2.5톤', key: 'twoPointFiveTonTruckCount' },
  { label: '5톤', key: 'fiveTonTruckCount' },
] as const;
export type TruckKey = typeof truckChips[number]['key'];

export const scaleNames = { SMALL: '소형 이사', FAMILY: '가정 이사' } as const satisfies Record<MovingScale, string>;
export type ServiceType = typeof scaleNames[MovingScale];

export const scaleOf = (serviceType: ServiceType): MovingScale => serviceType === scaleNames.SMALL ? 'SMALL' : 'FAMILY';

export const emptyServiceInfo: PartnerServiceInfo = {
  regions: [], oneTonTruckCount: 0, twoPointFiveTonTruckCount: 0, fiveTonTruckCount: 0, availableDays: [],
};

/** 일부 값만 등록된 칩도 선택된 것으로 본다. 누르지 않으면 등록된 값이 그대로 남는다. */
export const isChipOn = <T>(selected: readonly T[], { values }: ChipGroup<T>) => values.some(value => selected.includes(value));

export function toggleChip<T>(selected: readonly T[], chip: ChipGroup<T>): T[] {
  const others = selected.filter(value => !chip.values.includes(value));
  return isChipOn(selected, chip) ? others : [...others, ...chip.values];
}

/** 칩을 껐다 켜도 이미 등록한 대수가 1대로 줄지 않게 한다. */
export function toggleTruck(info: PartnerServiceInfo, key: TruckKey, saved?: PartnerServiceInfo | null): PartnerServiceInfo {
  return { ...info, [key]: info[key] > 0 ? 0 : saved?.[key] || 1 };
}

export const hasTruck = (info: PartnerServiceInfo) => truckChips.some(({ key }) => info[key] > 0);

function summarize<T extends string>(selected: readonly T[], chips: readonly ChipGroup<T>[], names: Record<T, string>) {
  return chips.flatMap(({ label, values }) => {
    const chosen = values.filter(value => selected.includes(value));
    return chosen.length === values.length ? [label] : chosen.map(value => names[value]);
  }).join(' · ');
}

export const regionText = (regions: readonly ServiceRegion[]) => summarize(regions, regionChips, regionNames);
export const dayText = (days: readonly DayOfWeek[]) => summarize(days, savedDays, dayNames);
export const scaleText = (scales: readonly MovingScale[]) => scales.map(scale => scaleNames[scale]).join(' · ');
export const truckText = (info: PartnerServiceInfo) => truckChips
  .filter(({ key }) => info[key] > 0)
  .map(({ label, key }) => info[key] > 1 ? `${label} ${info[key]}대` : label)
  .join(' · ');
