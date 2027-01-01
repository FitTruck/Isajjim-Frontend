import { describe, expect, it } from '@jest/globals';
import type { RequestData } from '../../../context/EstimateContext';
import { addedBox, truckEstimate } from '../../ResultPage/inventory';
import { canReview, dateKey, emptyLocation, estimateItems, hasLocation, isAvailable, locationPayload, MoveLocation, timesText } from '../moveDetails';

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
    const moving = new Date();
    moving.setDate(moving.getDate() + 2);
    const ready = {
      ...draft, endLocation: { ...start, address: '테스트로 2' },
      movingDate: dateKey(moving), movingTimes: ['오전 9시'],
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

  it('답하지 않은 항목이 있으면 넘어갈 수 없고, 모른다고 답하면 넘어가서 null로 보낸다', () => {
    const unknown = { ...start, roomSize: null, elevator: null, parking: null };
    expect(hasLocation(unknown)).toBe(true);
    expect(locationPayload(unknown)).toMatchObject({ roomSize: null, elevator: null, parking: null });
    for (const field of ['roomSize', 'elevator', 'parking'] as const) {
      expect(hasLocation({ ...unknown, [field]: emptyLocation[field] })).toBe(false);
    }
  });

  it('견적은 이사 이틀 전까지만 요청할 수 있다', () => {
    expect(locationPayload()).toBeUndefined();
    const now = new Date(2026, 11, 20, 10);
    expect(isAvailable('2026-12-20', '오전 10시', now)).toBe(false);
    expect(isAvailable('2026-12-21', '오후 1시', now)).toBe(false);
    expect(isAvailable('2026-12-22', '오전 9시', now)).toBe(true);
    expect(isAvailable('2027-01-01', '오전 9시', new Date(2026, 11, 31, 10))).toBe(false);
    expect(isAvailable('2027-01-02', '오전 9시', new Date(2026, 11, 31, 10))).toBe(true);
    expect(isAvailable('2026-12-22', '미정', now)).toBe(false);
  });

  it('희망 시간은 되풀이되는 오전과 오후를 줄여 보여 준다', () => {
    expect(timesText(['오전 9시', '오전 10시', '오후 1시', '오후 2시'])).toBe('오전 9시 · 10시 · 오후 1시 · 2시');
    expect(timesText([])).toBe('');
  });
});
