import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMyUserId } from '../../../shared/session/tokenStorage';

export const defaultNotifications = {
  enabled: true, offer: true, estimate: true, chat: true, marketing: false,
};
export type NotificationPreferences = typeof defaultNotifications;

const key = (id: number | null) => 'notifications:' + (id ?? 'guest');

export async function getPreferences(id = getMyUserId()): Promise<NotificationPreferences> {
  try {
    const saved = await AsyncStorage.getItem(key(id));
    return saved ? { ...defaultNotifications, ...JSON.parse(saved) } : defaultNotifications;
  } catch {
    return defaultNotifications;
  }
}

export function savePreferences(preferences: NotificationPreferences, id = getMyUserId()) {
  return AsyncStorage.setItem(key(id), JSON.stringify(preferences));
}

export function shouldNotify(preferences: NotificationPreferences, data: Record<string, unknown> | null) {
  if (!preferences.enabled || data?.target === 'PARTNER') return false;
  // iOS는 payload에 body가 없으면 data를 null로 넘긴다.
  if (!data) return true;
  if (data.roomId) return preferences.chat;
  if (data.type === 'MARKETING') return preferences.marketing;
  if (data.type === 'OFFER' || data.type === 'QUOTE_SENT' || data.type === 'PRICE_CHANGE_PROPOSED') return preferences.offer;
  if (data.estimateId || data.quoteRequestId) return preferences.estimate;
  return true;
}
