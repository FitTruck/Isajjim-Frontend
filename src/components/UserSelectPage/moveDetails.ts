import type { LocationInfo, RequestData } from '../../context/EstimateContext';
import type { LoadPlan } from '../ResultPage/inventory';

export interface MoveLocation extends LocationInfo {
  alternateAddress?: string;
  floorNumber?: string;
  /** '잘 모르겠어요'를 고른 항목. 값은 null로 두어 아직 고르지 않은 것과 구분한다. */
  elevatorUnknown?: boolean;
  parkingUnknown?: boolean;
}

export function locationPayload(location?: MoveLocation) {
  if (!location) return;
  const { alternateAddress, floorNumber, elevatorUnknown, parkingUnknown, ...fields } = location;
  // 서버에는 '모름' 값이 없고 빈 값은 거절한다. 업체가 쉬운 조건으로 잘못 알지 않도록 '불가능'으로 보낸다.
  return {
    ...fields,
    elevator: fields.elevator ?? (elevatorUnknown ? false : null),
    parking: fields.parking ?? (parkingUnknown ? false : null),
  };
}

export const emptyLocation: LocationInfo = {
  address: null, detailAddress: null, buildingType: null, roomSize: null,
  floor: null, elevator: null, ladderTruck: null, roomType: null,
  parking: null, groundStair: false, duplex: false,
};

export const hasUnknown = (location?: MoveLocation) =>
  !!location && ((location.elevator == null && !!location.elevatorUnknown) || (location.parking == null && !!location.parkingUnknown));

export function hasLocation(location?: MoveLocation) {
  return Boolean(location?.address?.trim() && location.detailAddress?.trim()
    && location.buildingType && location.roomSize && location.roomType && location.floor
    && location.ladderTruck && (location.elevator != null || location.elevatorUnknown)
    && (location.parking != null || location.parkingUnknown)
    && location.duplex != null && location.groundStair != null);
}

export const timeSlots = ['오전 9시', '오전 10시', '오후 1시', '오후 2시', '오후 4시'];

/** "오전 9시 · 10시 · 오후 1시". 앞과 같은 오전·오후는 줄인다. */
export function timesText(times: string[]) {
  return times.map((slot, i) => {
    const [half, hour] = slot.split(' ');
    return hour && times[i - 1]?.startsWith(half + ' ') ? hour : slot;
  }).join(' · ');
}

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(number => String(number).padStart(2, '0')).join('-');
}

export function isAvailable(date: string, slot: string, now = new Date()) {
  // 견적 접수는 이사 전날까지만 가능하다.
  return timeSlots.includes(slot) && date > dateKey(now);
}

export function hasSchedule(date?: string | null, times?: string[]) {
  return !!date && !!times?.length && times.every(slot => isAvailable(date, slot));
}

export function canReview(data?: RequestData | null) {
  return hasLocation(data?.startLocation) && hasLocation(data?.endLocation)
    && hasSchedule(data?.movingDate, data?.movingTimes);
}

const truckTypes: Record<string, string> = {
  '1ton': 'TRUCK_1_TON', '2.5ton': 'TRUCK_2_5_TON', '5ton': 'TRUCK_5_TON',
};

export function estimateItems({ ready, trucks, box }: Pick<LoadPlan, 'ready' | 'trucks' | 'box'>) {
  if (!ready) return [];
  const items = trucks
    .filter(truck => truck.quantity > 0 && truckTypes[truck.type])
    .map(({ type, quantity }) => ({ category: 'TRUCK', type: truckTypes[type], quantity }));
  if (box.quantity > 0) items.push({ category: 'BOX', type: box.type, quantity: box.quantity });
  return items;
}
