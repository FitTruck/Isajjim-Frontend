import { expect, it, jest } from '@jest/globals';

jest.mock('@react-native-async-storage/async-storage', () => ({}));
jest.mock('../../auth/tokenStorage', () => ({}));

const { defaultNotifications, shouldNotify } =
  require('../notificationPreferences') as typeof import('../notificationPreferences');

it('data가 없는 알림도 알림이 켜져 있으면 표시한다', () => {
  expect(shouldNotify(defaultNotifications, null)).toBe(true);
  expect(shouldNotify({ ...defaultNotifications, enabled: false }, null)).toBe(false);
});

it('채팅 알림을 끄면 채팅만 표시하지 않는다', () => {
  const chatOff = { ...defaultNotifications, chat: false };
  expect(shouldNotify(chatOff, { roomId: '3' })).toBe(false);
  expect(shouldNotify(chatOff, { type: 'OFFER' })).toBe(true);
  expect(shouldNotify(chatOff, { type: 'QUOTE_SENT', quoteRequestId: '1' })).toBe(true);
});

it.each(['QUOTE_SENT', 'PRICE_CHANGE_PROPOSED'])('%s는 새로운 견적 설정을 따른다', type => {
  const data = { type, target: 'CUSTOMER', quoteRequestId: '1' };
  expect(shouldNotify({ ...defaultNotifications, offer: false }, data)).toBe(false);
  expect(shouldNotify({ ...defaultNotifications, estimate: false }, data)).toBe(true);
});

it.each(['QUOTE_WITHDRAWN', 'QUOTE_UNAVAILABLE', 'CANCELED_BY_PARTNER', 'COMPLETION_REQUESTED', 'REFUND_COMPLETED'])('%s는 견적 요청 현황 설정을 따른다', type => {
  const data = { type, target: 'CUSTOMER', quoteRequestId: '1' };
  expect(shouldNotify({ ...defaultNotifications, estimate: false }, data)).toBe(false);
  expect(shouldNotify({ ...defaultNotifications, offer: false }, data)).toBe(true);
});

it('고객 앱에서는 업체용 채팅과 견적 알림을 표시하지 않는다', () => {
  expect(shouldNotify(defaultNotifications, { target: 'PARTNER', roomId: '3' })).toBe(false);
  expect(shouldNotify(defaultNotifications, { target: 'PARTNER', quoteRequestId: '1' })).toBe(false);
  expect(shouldNotify(defaultNotifications, { target: 'CUSTOMER', roomId: '3' })).toBe(true);
});
