import { Platform } from 'react-native';
import { requireNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
import { getPreferences, shouldNotify } from './notificationPreferences';
import { getAccessToken } from '../../../shared/session/tokenStorage';
import api from '../../../shared/api/axiosInstance';
import { getNotifications, markNotificationRead } from '../api/notificationApi';
import { openRoute } from '../../../shared/navigation/navigationRef';

if (Platform.OS === 'android') {
  Notifications.setNotificationChannelAsync('default', {
    name: '기본 알림',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#F36845',
    showBadge: true,
  });
}

Notifications.setNotificationHandler({
  handleNotification: async notification => {
    const prefs = await getPreferences();
    const show = !!getAccessToken() && shouldNotify(prefs, notification.request.content.data);
    return {
      shouldShowAlert: show,
      shouldPlaySound: show,
      shouldSetBadge: show,
      shouldShowBanner: show,
      shouldShowList: show,
    };
  },
});

let _token: string | null = null;

let pending = Promise.resolve(true);
let generation = 0;

function enqueue(operation: () => Promise<boolean>) {
  pending = pending.then(operation, operation);
  return pending;
}

export function unregisterFCMToken(): Promise<boolean> {
  generation += 1;
  return enqueue(unregisterDevice);
}

export async function registerFCMToken(): Promise<boolean> {
  const attempt = ++generation;
  const session = getAccessToken();
  const stale = () => attempt !== generation || session !== getAccessToken();
  try {
    if (!session || !(await getPreferences()).enabled || stale()) return false;
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;

    if (stale()) return false;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[FCM] 알림 권한 거부됨');
      return false;
    }

    if (stale()) return false;
    const { data: deviceToken } = await Notifications.getDevicePushTokenAsync();
    if (stale()) return false;
    // iOS 기기 토큰은 APNs용이라, 서버가 쓰는 FCM 토큰으로 바꾼다.
    const token: string = Platform.OS === 'ios'
      ? await requireNativeModule('FcmToken').fromApnsToken(deviceToken)
      : deviceToken;
    if (!token || stale()) return false;

    return await enqueue(async () => {
      if (stale()) return false;
      // 앱이 꺼져 있을 때는 서버가 종류별 설정을 보고 걸러야 한다.
      const { chat, offer, estimate } = await getPreferences();
      await api.post('/api/v1/users/device-token', {
        token,
        deviceType: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
        chatEnabled: chat,
        offerEnabled: offer,
        estimateEnabled: estimate,
      });
      _token = token;
      return true;
    });
  } catch {
    console.error('[FCM] 토큰 등록 실패');
    return false;
  }
}

async function unregisterDevice(): Promise<boolean> {
  if (!_token) return true;
  try {
    await api.delete('/api/v1/users/device-token', {
      data: {
        token: _token,
        deviceType: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      },
    });
    console.log('[FCM] 토큰 해제 완료');
    _token = null;
    return true;
  } catch {
    console.error('[FCM] 토큰 해제 실패');
    return false;
  }
}

function readId(value: unknown) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// 푸시에는 알림 id가 없어 목록에서 같은 알림을 찾는다.
async function markTappedRead({ data, body }: Notifications.NotificationContent, quoteRequestId: number) {
  try {
    const { notifications } = await getNotifications();
    const same = notifications.filter(item => !item.read && item.type === data.type
      && item.quoteRequestId === quoteRequestId && (!body || item.body === body));
    // 내용을 모르면 같은 요청에 온 다른 업체의 견적과 구별할 수 없어 최근 것만 바꾼다.
    const targets = body ? same : same.slice(0, 1);
    await Promise.all(targets.map(item => markNotificationRead(item.notificationId)));
  } catch {
    console.warn('[FCM] 누른 알림을 읽음으로 바꾸지 못함');
  }
}

let handledResponse: string | null = null;

function openTapped({ notification }: Notifications.NotificationResponse) {
  Notifications.clearLastNotificationResponse();
  const { identifier, content } = notification.request;
  const key = `${identifier}:${notification.date}`;
  if (key === handledResponse) return;
  handledResponse = key;
  if (!getAccessToken() || content.data?.target === 'PARTNER') return;
  const roomId = readId(content.data?.roomId);
  const quoteRequestId = readId(content.data?.quoteRequestId);
  if (roomId) openRoute({ name: 'ChatRoom', params: { roomId, targetName: content.title ?? '채팅' } });
  else if (quoteRequestId) {
    openRoute({ name: 'EstimateDetail', params: { quoteRequestId } });
    void markTappedRead(content, quoteRequestId);
  }
}

export function setupNotificationTapHandler(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener(openTapped);
  // 앱을 켠 알림은 리스너를 등록하기 전에 도착해 이벤트로 오지 않는다.
  const launchResponse = Notifications.getLastNotificationResponse();
  if (launchResponse) openTapped(launchResponse);
  return () => sub.remove();
}
