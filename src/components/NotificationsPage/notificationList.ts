import type { AppNotification } from '../../api/notificationApi';
import type { IconName } from '../common/Icon';

interface Kind {
  icon: IconName;
  forPartner?: boolean;
}

// 백엔드 QuoteNotificationType의 값과 대상.
const kinds: Record<string, Kind> = {
  REQUEST_RECEIVED: { icon: 'list20', forPartner: true },
  QUOTE_SENT: { icon: 'receipt20' },
  QUOTE_WITHDRAWN: { icon: 'receipt20' },
  QUOTE_UNAVAILABLE: { icon: 'receipt20' },
  QUOTE_SELECTED: { icon: 'calendarCheck20', forPartner: true },
  QUOTE_NOT_SELECTED: { icon: 'receipt20', forPartner: true },
  PRICE_CHANGE_PROPOSED: { icon: 'receipt20' },
  PRICE_CHANGE_ANSWERED: { icon: 'receipt20', forPartner: true },
  CANCELED_BY_CUSTOMER: { icon: 'calendarCheck20', forPartner: true },
  CANCELED_BY_PARTNER: { icon: 'calendarCheck20' },
  COMPLETION_REQUESTED: { icon: 'calendarCheck20' },
  MOVING_COMPLETED: { icon: 'calendarCheck20', forPartner: true },
  PAYMENT_DUE_SOON: { icon: 'receipt20' },
  AUTO_COMPLETED: { icon: 'calendarCheck20' },
  ISSUE_REPORTED: { icon: 'calendarCheck20', forPartner: true },
  PAYMENT_COMPLETED: { icon: 'receipt20', forPartner: true },
  REFUND_COMPLETED: { icon: 'receipt20' },
  SETTLEMENT_PAID: { icon: 'receipt20', forPartner: true },
};

export const iconFor = ({ type }: AppNotification): IconName => kinds[type]?.icon ?? 'alert20';

/** 눌렀을 때 고객용 견적 상세로 열 견적 요청. 열 곳이 없으면 null. */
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
