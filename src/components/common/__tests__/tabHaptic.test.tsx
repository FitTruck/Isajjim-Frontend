import { expect, it, jest } from '@jest/globals';
import { readdirSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const mockPress: Record<string, () => void> = {};
const mockHaptic = jest.fn();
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
jest.mock('expo-glass-effect', () => ({ GlassView: ({ children }: any) => children }));
jest.mock('expo-blur', () => ({ BlurView: ({ children }: any) => children }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../liquidGlass', () => ({ liquidGlass: false }));
jest.mock('../MobileUI', () => ({ brand: '#FF480E', useStartEstimate: () => jest.fn() }));
jest.mock('../../../utils/haptics', () => ({ tabHaptic: () => mockHaptic() }));
const assets = join(__dirname, '../../../../assets/figma');
readdirSync(assets).forEach(file => jest.doMock(join(assets, file), () => file));

it('다른 메뉴로 넘어갈 때만 울리고, 보고 있는 메뉴를 다시 누르면 울리지 않는다', () => {
  const BottomTabBar = require('../BottomTabBar').default;
  const onTabPress = jest.fn();
  renderToStaticMarkup(<BottomTabBar activeTab="home" onTabPress={onTabPress} />);

  mockPress['홈']();
  expect([mockHaptic.mock.calls.length, onTabPress.mock.calls]).toEqual([0, []]);
  mockPress['채팅']();
  expect([mockHaptic.mock.calls.length, onTabPress.mock.calls]).toEqual([1, [['chat']]]);
});
