import { describe, expect, it } from '@jest/globals';
import type { AppNotification } from '../../../api/notificationApi';
import { appendPage, groupByDay, iconFor, linkedQuote, refreshPage, setRead } from '../notificationList';

const notification = (id: number, fields: Partial<AppNotification> = {}): AppNotification => ({
  notificationId: id, type: 'QUOTE_SENT', title: '견적 도착', body: '', quoteRequestId: 5, read: false,
  createdDate: '2026-12-28T09:00:00', ...fields,
});
const ids = (items: AppNotification[]) => items.map(item => item.notificationId);

it('새로고침 중 읽은 알림과 다른 기기에서 읽은 알림을 모두 유지한다', () => {
  const current = [notification(3, { read: true }), notification(2), notification(1)];
  const response = [notification(4), notification(3), notification(2, { read: true })];
  const refreshed = refreshPage(current, response);
  expect(ids(refreshed)).toEqual([4, 3, 2]);
  expect(refreshed.map(item => item.read)).toEqual([false, true, true]);
  expect(setRead(refreshed, 3, false).map(item => item.read)).toEqual([false, false, true]);
});

describe('알림 묶음', () => {
  const now = new Date('2026-12-28T10:00:00');

  it('자정을 기준으로 오늘과 지난 알림을 나눈다', () => {
    const sections = groupByDay([
      notification(3), notification(2, { createdDate: '2026-12-28T00:00:00' }),
      notification(1, { createdDate: '2026-12-27T23:59:59.123456' }),
    ], now);
    expect(sections.map(({ title, data }) => [title, ids(data)])).toEqual([['오늘', [3, 2]], ['지난 알림', [1]]]);
  });

  it('비어 있는 묶음은 만들지 않는다', () => {
    expect(groupByDay([], now)).toEqual([]);
    expect(groupByDay([notification(1)], now).map(section => section.title)).toEqual(['오늘']);
  });
});

it('밀린 페이지에 다시 온 알림은 한 번만 남긴다', () => {
  expect(ids(appendPage([notification(4), notification(3)], [notification(3), notification(2)]))).toEqual([4, 3, 2]);
});

it('누른 알림만 읽음으로 바꾼다', () => {
  const items = [notification(2), notification(1)];
  expect(setRead(items, 1, true).map(item => item.read)).toEqual([false, true]);
  expect(items[1].read).toBe(false);
});

describe('알림을 눌렀을 때 열 견적', () => {
  it.each(['QUOTE_SENT', 'QUOTE_WITHDRAWN', 'QUOTE_UNAVAILABLE', 'PRICE_CHANGE_PROPOSED', 'CANCELED_BY_PARTNER', 'COMPLETION_REQUESTED', 'REFUND_COMPLETED', 'PAYMENT_DUE_SOON', 'AUTO_COMPLETED', 'NEW_TYPE'])(
    '%s는 견적 상세를 연다', type => expect(linkedQuote(notification(1, { type }))).toBe(5));

  it.each(['REQUEST_RECEIVED', 'QUOTE_SELECTED', 'QUOTE_NOT_SELECTED', 'PRICE_CHANGE_ANSWERED', 'CANCELED_BY_CUSTOMER', 'ISSUE_REPORTED',
    'MOVING_COMPLETED', 'PAYMENT_COMPLETED', 'SETTLEMENT_PAID'])(
    '업체용 %s는 고객 견적 상세를 열지 않는다', type => expect(linkedQuote(notification(1, { type }))).toBeNull());

  it('견적과 관계없는 알림은 열 곳이 없다', () => {
    const approved = notification(1, { type: 'PARTNER_APPROVED', quoteRequestId: null });
    expect(linkedQuote(approved)).toBeNull();
    expect(iconFor(approved)).toBe('alert20');
  });
});
