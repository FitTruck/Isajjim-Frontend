import { expect, it, jest } from '@jest/globals';
import api from '../../../../shared/api/axiosInstance';
import { getNotifications, getUnreadNotificationCount, markNotificationRead } from '../notificationApi';

jest.mock('../../../../shared/api/axiosInstance', () => ({ get: jest.fn(), put: jest.fn() }));

it('고객 알림 목록은 페이지별로 가져오고 미확인 개수와 읽음 처리는 각각 요청한다', async () => {
  const page = { notifications: [{ notificationId: 42, read: false }], hasNext: true };
  jest.mocked(api.get)
    .mockResolvedValueOnce({ data: { data: page } })
    .mockResolvedValueOnce({ data: { data: { unreadCount: 7 } } });
  expect(await getNotifications(1)).toEqual(page);
  expect(api.get).toHaveBeenCalledWith('/api/v1/notifications', { params: { page: 1, size: 30 } });
  expect(await getUnreadNotificationCount()).toBe(7);
  expect(api.get).toHaveBeenCalledWith('/api/v1/notifications/unread-count');
  await markNotificationRead(42);
  expect(api.put).toHaveBeenCalledWith('/api/v1/notifications/42/read');
});
