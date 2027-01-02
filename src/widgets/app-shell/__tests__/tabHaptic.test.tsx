import { expect, it, jest } from '@jest/globals';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const mockPress: Record<string, () => void> = {};
const mockHaptic = jest.fn();
let mockNative: any;
jest.mock('react-native', () => {
  const RN = jest.requireActual<any>('react-native-web/dist/cjs');
  return {
    ...RN,
    Pressable: ({ accessibilityLabel, onPress }: any) => {
      mockPress[accessibilityLabel] = onPress;
      return null;
    },
  };
});
jest.mock('expo-blur', () => ({ BlurView: ({ children }: any) => children }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
const mockNativeBar = { on: false };
jest.mock('../GlassTabBar', () => ({
  get GlassTabBar() {
    return mockNativeBar.on
      ? (props: any) => {
          mockNative = props;
          return null;
        }
      : null;
  },
}));
jest.mock('../MobileUI', () => ({ brand: '#FF480E', useStartEstimate: () => jest.fn() }));
jest.mock('../../../shared/lib/haptics', () => ({ tabHaptic: () => mockHaptic() }));
const assets = join(__dirname, '../../../../assets/figma');
readdirSync(assets).forEach(file => jest.doMock(join(assets, file), () => file));

function press(title: string) {
  if (!mockNativeBar.on) return mockPress[title]();
  const index = mockNative.tabs.findIndex((tab: any) => tab.title === title);
  mockNative.onSelectTab({ nativeEvent: { index } });
}

it.each([false, true])(
  '다른 메뉴로 넘어갈 때만 울리고, 보고 있는 메뉴를 다시 누르면 울리지 않는다 (iOS 기본 메뉴바: %s)',
  native => {
    mockNativeBar.on = native;
    mockHaptic.mockClear();
    const BottomTabBar = require('../BottomTabBar').default;
    const onTabPress = jest.fn();
    renderToStaticMarkup(<BottomTabBar activeTab="home" onTabPress={onTabPress} />);

    press('홈');
    expect([mockHaptic.mock.calls.length, onTabPress.mock.calls]).toEqual([0, []]);
    press('채팅');
    expect([mockHaptic.mock.calls.length, onTabPress.mock.calls]).toEqual([1, [['chat']]]);
  },
);

it('iOS 기본 메뉴바에 넘기는 아이콘이 모두 있다', () => {
  const icons = join(__dirname, '../../../../modules/glass-tab-bar/ios/icons');
  const missing = mockNative.tabs.filter(({ icon }: any) => !existsSync(join(icons, `${icon}@3x.png`)));
  expect(missing).toEqual([]);
});
