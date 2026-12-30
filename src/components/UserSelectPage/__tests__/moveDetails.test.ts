import { describe, expect, it } from '@jest/globals';
import type { RequestData } from '../../../context/EstimateContext';
import { addedBox, truckEstimate } from '../../ResultPage/inventory';
import { canReview, dateKey, estimateItems, hasLocation, hasUnknown, isAvailable, locationPayload, MoveLocation, timesText } from '../moveDetails';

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

  it('엘리베이터와 정차를 모른다고 골라도 넘어가고 서버에는 불가능으로 보낸다', () => {
    const blank = { ...start, elevator: null, parking: null };
    expect(hasLocation(blank)).toBe(false);
    expect(hasUnknown(blank)).toBe(false);
    expect(hasLocation({ ...blank, elevatorUnknown: true })).toBe(false);
    const unsure = { ...blank, elevatorUnknown: true, parkingUnknown: true };
    expect(hasLocation(unsure)).toBe(true);
    expect(hasUnknown(unsure)).toBe(true);
    const sent = locationPayload(unsure);
    expect(sent).toMatchObject({ elevator: false, parking: false });
    expect(sent).not.toHaveProperty('elevatorUnknown');
    expect(sent).not.toHaveProperty('parkingUnknown');
  });

  it('이사 당일은 남은 시간이 있어도 견적 접수가 불가능하다', () => {
    expect(locationPayload()).toBeUndefined();
    const now = new Date(2026, 11, 20, 10);
    expect(isAvailable('2026-12-20', '오전 10시', now)).toBe(false);
    expect(isAvailable('2026-12-20', '오후 1시', now)).toBe(false);
    expect(isAvailable('2026-12-21', '오전 9시', now)).toBe(true);
    expect(isAvailable('2026-12-21', '미정', now)).toBe(false);
  });

  it('희망 시간은 되풀이되는 오전과 오후를 줄여 보여 준다', () => {
    expect(timesText(['오전 9시', '오전 10시', '오후 1시', '오후 2시'])).toBe('오전 9시 · 10시 · 오후 1시 · 2시');
    expect(timesText([])).toBe('');
  });
});
