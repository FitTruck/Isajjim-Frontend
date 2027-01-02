import api from '../../../shared/api/axiosInstance';

export interface AppNotification {
  notificationId: number;
  type: string;
  title: string;
  body: string;
  quoteRequestId?: number | null;
  read: boolean;
  createdDate: string;
}

export const getNotifications = async (
  page = 0, size = 30,
): Promise<{ notifications: AppNotification[]; hasNext: boolean }> =>
  (await api.get('/api/v1/notifications', { params: { page, size } })).data.data;

export const getUnreadNotificationCount = async (): Promise<number> =>
  (await api.get('/api/v1/notifications/unread-count')).data.data.unreadCount;

export const markNotificationRead = async (id: number): Promise<void> => {
  await api.put(`/api/v1/notifications/${id}/read`);
};
