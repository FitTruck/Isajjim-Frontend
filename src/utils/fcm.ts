import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getPreferences, shouldNotify } from './notificationPreferences';
import { getAccessToken } from '../auth/tokenStorage';
import api from '../api/axiosInstance';
import { navigateTo } from '../auth/navigationRef';

// Android 헤즈업(플로팅) 알림을 위해 HIGH importance 채널 생성
if (Platform.OS === 'android') {
  Notifications.setNotificationChannelAsync('default', {
    name: '기본 알림',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#F36845',
    showBadge: true,
  });
}

// 알림 수신 시 배너 표시 설정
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

// Keep logout and notification settings in the same order as device-token requests.
let pending = Promise.resolve(true);
let generation = 0;

function enqueue(operation: () => Promise<boolean>) {
  pending = pending.then(operation, operation);
  return pending;
}

export function unregisterFCMToken(): Promise<boolean> {
  // Don't wait for a permission prompt or device-token lookup during logout.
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
    const { data: token } = Platform.OS === 'ios'
      ? await Notifications.getExpoPushTokenAsync()
      : await Notifications.getDevicePushTokenAsync();
    if (!token || stale()) return false;

    return await enqueue(async () => {
      if (stale()) return false;
      await api.post('/api/v1/users/device-token', {
        token,
        deviceType: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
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

// 알림 탭 시 ChatRoom으로 딥링크
export function setupNotificationTapHandler(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (!getAccessToken()) return;
    const roomId = Number(response.notification.request.content.data?.roomId);
    const title = response.notification.request.content.title ?? '채팅';
    if (Number.isSafeInteger(roomId) && roomId > 0) {
      navigateTo('ChatRoom', {
        roomId,
        targetName: title,
      });
    }
  });
  return () => sub.remove();
}
