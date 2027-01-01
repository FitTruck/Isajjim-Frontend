import type { LocationInfo, RequestData } from '../../context/EstimateContext';
import type { LoadPlan } from '../ResultPage/inventory';

export interface MoveLocation extends LocationInfo {
  alternateAddress?: string;
  floorNumber?: string;
}

export function locationPayload(location?: MoveLocation) {
  if (!location) return;
  const { alternateAddress, floorNumber, ...fields } = location;
  return fields;
}

export const emptyLocation: LocationInfo = {
  address: null, detailAddress: null, buildingType: null, roomSize: undefined,
  floor: null, elevator: undefined, ladderTruck: null, roomType: null,
  parking: undefined, groundStair: false, duplex: false,
};

/** 서버가 준 주소. 비어 있는 항목은 고객이 모른다고 답한 것이다. */
export function savedLocation(location?: LocationInfo): LocationInfo | undefined {
  return location && {
    ...location,
    roomSize: location.roomSize ?? null, elevator: location.elevator ?? null, parking: location.parking ?? null,
  };
}

export function hasLocation(location?: LocationInfo) {
  return Boolean(location?.address?.trim() && location.detailAddress?.trim()
    && location.buildingType && location.roomSize !== undefined && location.roomType && location.floor
    && location.ladderTruck && location.elevator !== undefined && location.parking !== undefined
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
  // 업체가 답할 24시간을 남기려고 견적은 이사 이틀 전까지만 요청할 수 있다.
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return timeSlots.includes(slot) && date > dateKey(tomorrow);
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

/** 업체에 보낸 차량을 차종별로 센다. */
export function sentTrucks(items: { category: string; itemType: string; quantity: number }[]): LoadPlan['trucks'] {
  return Object.entries(truckTypes).flatMap(([type, itemType]) => {
    const quantity = items.filter(item => item.category === 'TRUCK' && item.itemType === itemType)
      .reduce((sum, item) => sum + item.quantity, 0);
    return quantity > 0 ? [{ type, quantity }] : [];
  });
}

export function estimateItems({ ready, trucks, box }: Pick<LoadPlan, 'ready' | 'trucks' | 'box'>) {
  if (!ready) return [];
  const items = trucks
    .filter(truck => truck.quantity > 0 && truckTypes[truck.type])
    .map(({ type, quantity }) => ({ category: 'TRUCK', type: truckTypes[type], quantity }));
  if (box.quantity > 0) items.push({ category: 'BOX', type: box.type, quantity: box.quantity });
  return items;
}
