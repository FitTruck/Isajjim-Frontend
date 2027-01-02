import { jest } from '@jest/globals';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import React from 'react';
import * as ReactDOM from 'react-dom';

const assets = join(__dirname, '../../assets');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

export type Navigation = ReturnType<typeof mockNavigation>;

export function mockScreenEnvironment(navigation: Navigation = mockNavigation()) {
  (globalThis as { __DEV__?: boolean }).__DEV__ = false;
  jest.doMock('../shared/api/axiosInstance', () => ({
    __esModule: true,
    default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  }));
  jest.doMock('react', () => React);
  jest.doMock('react-dom', () => ReactDOM);
  jest.doMock('react-native', () => ({
    ...require('react-native-web/dist/cjs'),
    BackHandler: { addEventListener: () => ({ remove: () => {} }) },
  }));
  for (const level of ['warn', 'error'] as const) {
    const original = console[level];
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      if (/style props are deprecated|props.pointerEvents is deprecated/.test(String(args[0]))) return;
      original(...args);
    });
  }
  jest.doMock('@react-navigation/native', () => ({
    useNavigation: () => navigation,
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, []),
    useRoute: () => ({ params: {} }),
  }));
  jest.doMock('../shared/session/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
  jest.doMock('../features/estimate/model/EstimateContext', () => ({ useEstimate: () => ({ requestData: null, submitted: null, setRequestData: () => {} }) }));
  jest.doMock('../features/chat/lib/roomList', () => ({
    readHiddenRooms: async () => ({}),
    filterRooms: <T,>(rooms: T[]) => rooms,
  }));
  jest.doMock('../features/chat/api/chatApi', () => ({ getRooms: async () => [] }));
  jest.doMock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
  jest.doMock('../widgets/truck-simulation/Space3D', () => ({ __esModule: true, default: () => <div>3D</div> }));
  jest.doMock('expo-linear-gradient', () => ({
    LinearGradient: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }));
  jest.doMock('expo-glass-effect', () => ({
    GlassView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
    isLiquidGlassAvailable: () => false,
    isGlassEffectAPIAvailable: () => false,
  }));
  jest.doMock('expo-image', () => ({
    Image: ({ source, accessibilityLabel }: { source: unknown; accessibilityLabel?: string }) =>
      <img src={typeof source === 'string' ? source : (source as { uri?: string })?.uri} alt={accessibilityLabel ?? ''} />,
  }));
  jest.doMock('expo-blur', () => ({
    BlurView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }));
  jest.doMock('react-native-safe-area-context', () => ({
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    SafeAreaView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }));
  jest.doMock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
  jest.doMock('expo/virtual/env', () => ({ env: process.env }));
  jest.doMock('react-native-svg', () => {
    const shape = () => null;
    const Svg = ({ children }: { children?: React.ReactNode }) => <svg>{children}</svg>;
    return { __esModule: true, default: Svg, Svg, G: shape, Path: shape, Polygon: shape, Rect: shape, Ellipse: shape, Circle: shape, Line: shape, Text: shape };
  });
  files(assets).forEach(file => jest.doMock(file, () => file.slice(assets.length + 1)));
}

export function mockNavigation() {
  return {
    navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), popTo: jest.fn(), reset: jest.fn(),
    canGoBack: jest.fn(() => true), isFocused: jest.fn(() => true), setOptions: jest.fn(), addListener: jest.fn(() => () => {}),
  };
}
