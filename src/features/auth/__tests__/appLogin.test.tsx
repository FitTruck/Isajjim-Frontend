/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { AppLogin } from '../api/appLogin';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../../testing/screen';

let navigation: Navigation & { navigate: jest.Mock };
const openBrowser = jest.fn<(url: string, options?: object) => Promise<void>>();
type Result = AppLogin | 'canceled' | 'unavailable';
const kakao: AppLogin = { provider: 'KAKAO', idToken: 'id' };
const apple: AppLogin = { provider: 'APPLE', idToken: 'id', authCode: 'code', name: '홍길동' };
const kakaoApp = jest.fn<() => Promise<Result>>();
const appleApp = jest.fn<() => Promise<Result>>();
const postLogin = jest.fn<(credential: AppLogin, agreed: boolean) => Promise<object | null>>();
const login = jest.fn();
const session = { accessToken: 'access', refreshToken: 'refresh' };

function prepare(platform: 'ios' | 'web') {
  jest.resetModules();
  navigation = { ...mockNavigation(), navigate: jest.fn(), isFocused: () => true } as unknown as typeof navigation;
  mockScreenEnvironment(navigation);
  const web = require('react-native-web/dist/cjs');
  jest.doMock('react-native', () => ({ ...web, Platform: { ...web.Platform, OS: platform } }));
  jest.doMock('../../../shared/session/AuthContext', () => ({
    useAuth: () => ({ isAuthenticated: false, isLoading: false, login }),
  }));
  jest.doMock('expo-web-browser', () => ({ openBrowserAsync: openBrowser, dismissBrowser: async () => {} }));
  jest.doMock('../../../shared/ui/Brand', () => ({ BrandMark: () => null, Wordmark: () => null }));
  jest.doMock('../lib/appleApp', () => ({ loginWithAppleApp: appleApp }));
  jest.doMock('../lib/kakaoApp', () => ({ loginWithKakaoApp: kakaoApp }));
  jest.doMock('../api/appLogin', () => ({ postAppLogin: postLogin }));
  jest.doMock('../../notification/lib/fcm', () => ({ registerFCMToken: async () => {} }));
  jest.doMock('@react-native-async-storage/async-storage', () => ({
    __esModule: true,
    default: { getItem: async () => null, setItem: async () => {} },
  }));
  jest.doMock('../../legal/components/TermsModal', () => ({
    __esModule: true,
    default: ({ visible, onConfirm }: { visible: boolean; onConfirm: (options: object) => void }) =>
      visible ? <button onClick={() => onConfirm({ privacy: true, marketing: false })}>동의</button> : null,
  }));
}

async function press(label: string) {
  prepare('ios');
  const LoginPage = require('../screens/LoginScreen').default;
  render(<LoginPage navigation={navigation} route={{ key: 'Login', name: 'Login' }} />);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: `${label}로 시작하기` }));
  });
}

async function openCallback(appLogin: AppLogin) {
  prepare('ios');
  const AuthCallbackPage = require('../screens/AuthCallbackScreen').default;
  const route = { key: 'AuthCallback', name: 'AuthCallback', params: { appLogin } };
  render(<AuthCallbackPage navigation={navigation} route={route} />);
  await act(async () => {});
}

beforeEach(() => {
  [openBrowser, kakaoApp, appleApp, postLogin, login].forEach(mock => mock.mockReset());
  openBrowser.mockResolvedValue();
});

describe('카카오 버튼', () => {
  it('카카오톡 앱에서 로그인하면 인터넷 창을 열지 않고 넘어간다', async () => {
    kakaoApp.mockResolvedValue(kakao);
    await press('카카오');
    expect(navigation.navigate).toHaveBeenCalledWith('AuthCallback', { appLogin: kakao });
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('사용자가 그만두면 로그인 화면에 머문다', async () => {
    kakaoApp.mockResolvedValue('canceled');
    await press('카카오');
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('앱 로그인을 쓸 수 없으면 지금처럼 인터넷 창으로 로그인한다', async () => {
    kakaoApp.mockResolvedValue('unavailable');
    await press('카카오');
    expect(openBrowser.mock.calls[0][0]).toContain('/oauth2/authorization/kakao?');
  });
});

describe('Google 버튼', () => {
  it('구글 계정 화면이 떠도 닫히지 않게 인터넷 창을 앱 안에 연다', async () => {
    await press('Google');
    expect(openBrowser).toHaveBeenCalledWith(expect.stringContaining('/oauth2/authorization/google?'), { createTask: false });
  });
});

describe('Apple 버튼', () => {
  it('아이폰의 Apple 로그인 창에서 로그인하면 이름과 함께 넘어간다', async () => {
    appleApp.mockResolvedValue(apple);
    await press('Apple');
    expect(navigation.navigate).toHaveBeenCalledWith('AuthCallback', { appLogin: apple });
  });

  it('실패하면 인터넷 창을 열지 않고 다시 시도하라고 알린다', async () => {
    appleApp.mockResolvedValue('unavailable');
    await press('Apple');
    expect(openBrowser).not.toHaveBeenCalled();
    expect(screen.getByText(/Apple로 로그인하지 못했어요/)).toBeTruthy();
  });
});

describe('앱 로그인 뒤', () => {
  it('기존 회원은 바로 로그인한다', async () => {
    postLogin.mockResolvedValue(session);
    await openCallback(kakao);
    expect(login).toHaveBeenCalledWith('access', 'refresh');
    expect(postLogin.mock.calls).toEqual([[kakao, false]]);
  });

  it('새 회원은 약관에 동의해야 로그인한다', async () => {
    postLogin.mockImplementation(async (_, agreed) => (agreed ? session : null));
    await openCallback(apple);
    expect(login).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '동의' }));
    });
    expect(postLogin).toHaveBeenLastCalledWith(apple, true);
    expect(login).toHaveBeenCalledWith('access', 'refresh');
  });
});
