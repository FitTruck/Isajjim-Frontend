import { describe, expect, it, jest } from '@jest/globals';
import type { RootStackParamList } from '../../../shared/navigation/navigation';

jest.mock('react-native', () => ({ StyleSheet: { create: (x: unknown) => x }, Platform: {}, Animated: {} }));
jest.mock('@react-navigation/native', () => ({}));
jest.mock('../../../shared/session/tokenStorage', () => ({}));
jest.mock('../../../shared/session/AuthContext', () => ({}));
jest.mock('../../../features/chat/hooks/useChatRooms', () => ({}));
jest.mock('../../../widgets/app-shell/BottomTabBar', () => ({}));

const { tabs } = require('../MainTabBar') as typeof import('../MainTabBar');

describe('하단 메뉴바', () => {
  it.each<[keyof RootStackParamList, string | undefined]>([
    ['Main', 'home'], ['PartnerSearch', undefined], ['MyEstimate', 'estimate'], ['MyChat', 'chat'],
    ['Settings', 'settings'], ['PersonalInfo', 'settings'], ['NotificationSettings', 'settings'],
    ['Splash', undefined], ['ChatRoom', undefined], ['Upload', undefined], ['Login', undefined],
    ['Notifications', undefined], ['EstimateDetail', undefined],
  ])('%s 화면에서는 %s 탭을 표시한다', (route, tab) => {
    expect(tabs[route]).toBe(tab);
  });
});
