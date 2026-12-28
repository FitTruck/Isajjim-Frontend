import { expect, it, jest } from '@jest/globals';
import api from '../axiosInstance';
import {
  getNotifications, getUnreadNotificationCount, markNotificationRead, getNotificationEstimate,
} from '../notificationApi';

jest.mock('../axiosInstance', () => ({ get: jest.fn(), put: jest.fn() }));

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

it('알림의 견적 요청 번호로 실제 견적서 번호를 찾는다', async () => {
  const quotes = [{ quoteId: 12, companyName: '이사 업체', price: 450000 }];
  const estimate = { estimateId: 87 };
  jest.mocked(api.get)
    .mockResolvedValueOnce({ data: { data: { estimateId: 87, quotes, status: 'OPEN', acceptingQuotes: false } } })
    .mockResolvedValueOnce({ data: { data: estimate } });
  expect(await getNotificationEstimate(39)).toEqual({ estimate, quotes, requestStatus: 'OPEN', acceptingQuotes: false });
  expect(api.get).toHaveBeenCalledWith('/api/v1/quote-requests/39');
  expect(api.get).toHaveBeenCalledWith('/api/v1/estimates/87');
});
