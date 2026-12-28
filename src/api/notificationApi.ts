import api from './axiosInstance';
import type { EstimateData } from './estimateApi';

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

export interface NotificationEstimateData {
  estimate: EstimateData;
  requestStatus: 'OPEN' | 'RESERVED' | 'COMPLETED' | 'CANCELED';
  acceptingQuotes: boolean;
  quotes: { quoteId: number; companyName: string; price: number; proposedPrice?: number | null }[];
}

export async function getNotificationEstimate(quoteRequestId: number): Promise<NotificationEstimateData> {
  const { estimateId, quotes, status, acceptingQuotes } = (await api.get(`/api/v1/quote-requests/${quoteRequestId}`)).data.data;
  const estimate = (await api.get(`/api/v1/estimates/${estimateId}`)).data.data;
  return { estimate, quotes, requestStatus: status, acceptingQuotes };
}
