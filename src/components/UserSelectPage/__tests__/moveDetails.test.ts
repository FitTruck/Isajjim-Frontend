import { describe, expect, it } from '@jest/globals';
import type { RequestData } from '../../../context/EstimateContext';
import { addedBox, truckEstimate } from '../../ResultPage/inventory';
import { canReview, dateKey, estimateItems, isAvailable, locationPayload, MoveLocation } from '../moveDetails';

const start: MoveLocation = {
  address: '테스트로 1', alternateAddress: '별칭', detailAddress: '101호', floorNumber: '1',
  buildingType: 'APARTMENT', roomSize: 'UNDER_10', roomType: 'STUDIO', floor: 'FL_1',
  elevator: false, parking: true, ladderTruck: 'NOT_REQUIRED', duplex: false, groundStair: false,
};

describe('최종 접수 정보', () => {
  it('주소와 일정을 수정해도 선택한 박스와 트럭을 유지하고 주소 UI 전용 필드는 빼고 보낸다', () => {
    const loadPlan = truckEstimate([{ ...addedBox(), quantity: 2 }], 'BOX_5');
    const draft: RequestData = { estimateId: 1, loadPlan, startLocation: start };
    expect(canReview(draft)).toBe(false);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const ready = {
      ...draft, endLocation: { ...start, address: '테스트로 2' },
      movingDate: dateKey(tomorrow), movingTimes: ['오전 9시'],
    };
    expect(canReview(ready)).toBe(true);
    const address = locationPayload(ready.startLocation);
    expect(address).toMatchObject({ address: '테스트로 1', floor: 'FL_1', elevator: false });
    expect(address).not.toHaveProperty('alternateAddress');
    expect(address).not.toHaveProperty('floorNumber');
    expect(estimateItems(ready.loadPlan!)).toEqual([
      { category: 'TRUCK', type: 'TRUCK_1_TON', quantity: 1 },
      { category: 'BOX', type: 'BOX_5', quantity: 2 },
    ]);
  });

  it('미입력 주소와 이미 지난 시간은 접수할 수 없다', () => {
    expect(locationPayload()).toBeUndefined();
    const now = new Date(2026, 11, 20, 10);
    expect(isAvailable('2026-12-20', '오전 10시', now)).toBe(false);
    expect(isAvailable('2026-12-20', '오후 1시', now)).toBe(true);
    expect(isAvailable('2026-12-21', '미정', now)).toBe(false);
  });
});
