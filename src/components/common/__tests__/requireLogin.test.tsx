/**
 * @jest-environment jsdom
 */
import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../../testing/screen';

const setRedirectPath = jest.fn();
let navigation: Navigation;

function prepare(isAuthenticated: boolean) {
  jest.resetModules();
  setRedirectPath.mockReset();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../../../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated }) }));
  jest.doMock('../../../auth/tokenStorage', () => ({ setRedirectPath }));
  jest.doMock('../../../api/notificationApi', () => ({ getUnreadNotificationCount: async () => 3 }));
  jest.doMock('../../MyChatPage/useChatRooms', () => ({
    ChatRoomsContext: React.createContext(null),
    useRoomList: () => ({ visible: [] }),
  }));
  jest.doMock('../Brand', () => ({ Brand: () => null }));
  jest.doMock('../BottomTabBar', () => ({
    __esModule: true,
    default: ({ onTabPress }: { onTabPress: (tab: string) => void }) =>
      ['home', 'estimate', 'chat', 'settings'].map(tab => (
        <button key={tab} onClick={() => onTabPress(tab)}>
          {tab}
        </button>
      )),
  }));
}

const screens: Record<string, () => React.ReactElement> = {
  '견적 시작': () => {
    const { useStartEstimate } = require('../MobileUI');
    const Start = () => <button onClick={useStartEstimate()}>시작</button>;
    return <Start />;
  },
  알림: () => {
    const { NotificationBell } = require('../MobileUI');
    return <NotificationBell />;
  },
  메뉴바: () => {
    const Tabs = require('../MainTabBar').default;
    return <Tabs route="Main" />;
  },
  '업체 신청': () => {
    const Page = require('../../../Pages/PartnerSelectPage').default;
    return <Page navigation={navigation} />;
  },
};

describe('로그인이 필요한 화면 열기', () => {
  const cases: [string, string | RegExp, string, unknown[]][] = [
    ['견적 시작', '시작', 'Upload', ['Upload']],
    ['알림', /^알림/, 'Notifications', ['Notifications']],
    ['메뉴바', 'estimate', 'MyEstimate', ['MyEstimate', undefined, { pop: true }]],
    ['메뉴바', 'chat', 'MyChat', ['MyChat', undefined, { pop: true }]],
    ['업체 신청', /소형 이사/, 'PartnerSelect', ['PartnerApplication', { serviceType: '소형 이사' }]],
  ];
  const press = async (place: string, name: string | RegExp) => {
    render(screens[place]());
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name }));
  };

  it.each(cases)('로그인하지 않았으면 %s(%s)에서 로그인으로 가고 돌아올 화면을 남긴다', async (place, name, path) => {
    prepare(false);
    await press(place, name);
    expect(setRedirectPath.mock.calls).toEqual([[path]]);
    expect(navigation.navigate.mock.calls).toEqual([['Login']]);
  });

  it.each(cases)('로그인했으면 %s(%s)에서 바로 연다', async (place, name, _path, opened) => {
    prepare(true);
    await press(place, name);
    expect(setRedirectPath).not.toHaveBeenCalled();
    expect(navigation.navigate.mock.calls).toEqual([opened]);
  });

  it('마이페이지는 로그인하지 않아도 연다', async () => {
    prepare(false);
    await press('메뉴바', 'settings');
    expect(navigation.navigate.mock.calls).toEqual([['Settings', undefined, { pop: true }]]);
  });
});
