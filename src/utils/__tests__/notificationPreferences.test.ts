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
});
