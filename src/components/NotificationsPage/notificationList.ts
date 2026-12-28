import type { AppNotification } from '../../api/notificationApi';

interface Kind {
  icon: 'list' | 'receipt' | 'calendar' | 'bell';
  forPartner?: boolean;
}

// 백엔드 QuoteNotificationType의 값과 대상.
const kinds: Record<string, Kind> = {
  REQUEST_RECEIVED: { icon: 'list', forPartner: true },
  QUOTE_SENT: { icon: 'receipt' },
  QUOTE_SELECTED: { icon: 'calendar', forPartner: true },
  QUOTE_NOT_SELECTED: { icon: 'receipt', forPartner: true },
  PRICE_CHANGE_PROPOSED: { icon: 'receipt' },
  PRICE_CHANGE_ANSWERED: { icon: 'receipt', forPartner: true },
  CANCELED_BY_CUSTOMER: { icon: 'calendar', forPartner: true },
  CANCELED_BY_PARTNER: { icon: 'calendar' },
  COMPLETION_REQUESTED: { icon: 'calendar' },
  MOVING_COMPLETED: { icon: 'calendar', forPartner: true },
  PAYMENT_COMPLETED: { icon: 'receipt', forPartner: true },
  REFUND_COMPLETED: { icon: 'receipt' },
  SETTLEMENT_PAID: { icon: 'receipt', forPartner: true },
};

export const iconFor = ({ type }: AppNotification): Kind['icon'] => kinds[type]?.icon ?? 'bell';

export const linkedQuote = ({ type, quoteRequestId }: AppNotification) =>
  quoteRequestId && !kinds[type]?.forPartner ? quoteRequestId : null;

/** 읽는 사이 새 알림이 오면 페이지가 밀려 같은 알림이 다시 온다. */
export function appendPage(loaded: AppNotification[], page: AppNotification[]) {
  const ids = new Set(loaded.map(item => item.notificationId));
  return [...loaded, ...page.filter(item => !ids.has(item.notificationId))];
}

export function refreshPage(current: AppNotification[], page: AppNotification[]) {
  const read = new Set(current.filter(item => item.read).map(item => item.notificationId));
  return page.map(item => read.has(item.notificationId) ? { ...item, read: true } : item);
}

export const setRead = (items: AppNotification[], id: number, read: boolean) =>
  items.map(item => item.notificationId === id ? { ...item, read } : item);

export function groupByDay(items: AppNotification[], now = new Date()) {
  const today = now.toDateString();
  const isToday = (item: AppNotification) => new Date(item.createdDate).toDateString() === today;
  return [
    { title: '오늘', data: items.filter(isToday) },
    { title: '지난 알림', data: items.filter(item => !isToday(item)) },
  ].filter(section => section.data.length > 0);
}
