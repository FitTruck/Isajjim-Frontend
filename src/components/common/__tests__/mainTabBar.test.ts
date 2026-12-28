import { describe, expect, it, jest } from '@jest/globals';
import type { RootStackParamList } from '../../../types/navigation';

jest.mock('react-native', () => ({ StyleSheet: { create: (x: unknown) => x }, Platform: {}, Animated: {} }));
jest.mock('@react-navigation/native', () => ({}));
jest.mock('../../../auth/tokenStorage', () => ({}));
jest.mock('../../../context/AuthContext', () => ({}));
jest.mock('../../MyChatPage/useChatRooms', () => ({}));
jest.mock('../BottomTabBar', () => ({}));

const { tabFor } = require('../MainTabBar') as typeof import('../MainTabBar');

describe('하단 메뉴바', () => {
  it.each<[keyof RootStackParamList, string | undefined]>([
    ['Main', 'home'], ['PartnerSearch', 'partner'], ['MyEstimate', 'estimate'], ['MyChat', 'chat'],
    ['Settings', 'settings'], ['PersonalInfo', 'settings'], ['NotificationSettings', 'settings'],
    ['Splash', undefined], ['ChatRoom', undefined], ['Upload', undefined], ['Login', undefined],
    ['Notifications', undefined], ['EstimateDetail', undefined],
  ])('휴대폰의 %s 화면에서는 %s 탭을 표시한다', (route, tab) => {
    expect(tabFor(route, 390, 'ios')).toBe(tab);
  });

  it('넓은 웹 화면의 홈과 이력에서는 숨긴다', () => {
    expect(tabFor('Main', 1280, 'web')).toBeUndefined();
    expect(tabFor('MyEstimate', 1280, 'web')).toBeUndefined();
    expect(tabFor('MyChat', 1280, 'web')).toBe('chat');
  });

  it('가로로 돌린 앱의 홈에서는 계속 표시한다', () => {
    expect(tabFor('Main', 844, 'ios')).toBe('home');
  });
});
