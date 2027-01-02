import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockPost = jest.fn(async (_url: string, _body: unknown) => ({}));
const mockPlatform = { OS: 'ios' };
const mockPreferences = { enabled: true, chat: true, offer: true, estimate: true };

jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo', () => ({
  requireNativeModule: () => ({ fromApnsToken: async (apns: string) => `fcm-for-${apns}` }),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: {},
  setNotificationChannelAsync: () => {},
  setNotificationHandler: () => {},
  getPermissionsAsync: async () => ({ status: 'granted' }),
  getDevicePushTokenAsync: async () => ({ data: 'device-token' }),
  getExpoPushTokenAsync: async () => { throw new Error('No "projectId" found.'); },
}));
jest.mock('../notificationPreferences', () => ({ getPreferences: async () => mockPreferences }));
jest.mock('../../../../shared/api/axiosInstance', () => ({ post: mockPost }));
jest.mock('../../../../shared/navigation/navigationRef', () => ({}));
jest.mock('../../../../shared/session/tokenStorage', () => ({ getAccessToken: () => 'session' }));

const register = (os: string): Promise<boolean> => {
  jest.resetModules();
  mockPlatform.OS = os;
  return require('../fcm').registerFCMToken();
};

beforeEach(() => { mockPost.mockClear(); });

describe('알림 토큰 등록', () => {
  it.each([
    ['ios', 'fcm-for-device-token', 'IOS'],
    ['android', 'device-token', 'ANDROID'],
  ])('%s는 서버가 보낼 수 있는 FCM 토큰을 등록한다', async (os, token, deviceType) => {
    expect(await register(os)).toBe(true);
    expect(mockPost.mock.calls).toEqual([['/api/v1/users/device-token', {
      token, deviceType, chatEnabled: true, offerEnabled: true, estimateEnabled: true,
    }]]);
  });

  it('끈 알림 종류를 서버에 함께 알린다', async () => {
    mockPreferences.chat = false;
    try {
      expect(await register('ios')).toBe(true);
      expect(mockPost.mock.calls[0][1]).toMatchObject({
        chatEnabled: false, offerEnabled: true, estimateEnabled: true,
      });
    } finally {
      mockPreferences.chat = true;
    }
  });
});
