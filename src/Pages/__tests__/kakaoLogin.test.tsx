/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { KakaoLogin } from '../../auth/kakaoApp';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

let navigation: Navigation & { navigate: jest.Mock };
const openBrowser = jest.fn<(url: string) => Promise<void>>();
const kakaoApp = jest.fn<() => Promise<KakaoLogin>>();
const kakaoLogin = jest.fn<(idToken: string, agreed: boolean) => Promise<object | null>>();
const login = jest.fn();
const session = { accessToken: 'access', refreshToken: 'refresh' };

function prepare(platform: 'ios' | 'web') {
  jest.resetModules();
  navigation = { ...mockNavigation(), navigate: jest.fn(), isFocused: () => true } as unknown as typeof navigation;
  mockScreenEnvironment(navigation);
  const web = require('react-native-web/dist/cjs');
  jest.doMock('react-native', () => ({ ...web, Platform: { ...web.Platform, OS: platform } }));
  jest.doMock('../../context/AuthContext', () => ({
    useAuth: () => ({ isAuthenticated: false, isLoading: false, login }),
  }));
  jest.doMock('expo-web-browser', () => ({ openBrowserAsync: openBrowser, dismissBrowser: async () => {} }));
  jest.doMock('../../components/common/Brand', () => ({ BrandMark: () => null, Wordmark: () => null }));
  jest.doMock('../../auth/kakaoApp', () => ({ loginWithKakaoApp: kakaoApp }));
  jest.doMock('../../api/kakaoLogin', () => ({ postKakaoLogin: kakaoLogin }));
  jest.doMock('../../utils/fcm', () => ({ registerFCMToken: async () => {} }));
  jest.doMock('@react-native-async-storage/async-storage', () => ({
    __esModule: true,
    default: { getItem: async () => null, setItem: async () => {} },
  }));
  jest.doMock('../../components/common/TermsModal', () => ({
    __esModule: true,
    default: ({ visible, onConfirm }: { visible: boolean; onConfirm: (options: object) => void }) =>
      visible ? <button onClick={() => onConfirm({ privacy: true, marketing: false })}>동의</button> : null,
  }));
}

async function pressKakao() {
  prepare('ios');
  const LoginPage = require('../LoginPage').default;
  render(<LoginPage navigation={navigation} route={{ key: 'Login', name: 'Login' }} />);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '카카오로 시작하기' }));
  });
}

async function openCallback() {
  prepare('ios');
  const AuthCallbackPage = require('../AuthCallbackPage').default;
  const route = { key: 'AuthCallback', name: 'AuthCallback', params: { kakaoIdToken: 'id' } };
  render(<AuthCallbackPage navigation={navigation} route={route} />);
  await act(async () => {});
}

beforeEach(() => {
  [openBrowser, kakaoApp, kakaoLogin, login].forEach(mock => mock.mockReset());
  openBrowser.mockResolvedValue();
});

describe('카카오 버튼', () => {
  it('카카오톡 앱에서 로그인하면 인터넷 창을 열지 않고 넘어간다', async () => {
    kakaoApp.mockResolvedValue({ idToken: 'id' });
    await pressKakao();
    expect(navigation.navigate).toHaveBeenCalledWith('AuthCallback', { kakaoIdToken: 'id' });
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('사용자가 그만두면 로그인 화면에 머문다', async () => {
    kakaoApp.mockResolvedValue('canceled');
    await pressKakao();
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('앱 로그인을 쓸 수 없으면 지금처럼 인터넷 창으로 로그인한다', async () => {
    kakaoApp.mockResolvedValue('unavailable');
    await pressKakao();
    expect(openBrowser.mock.calls[0][0]).toContain('/oauth2/authorization/kakao?');
  });
});

describe('카카오톡 앱 로그인 뒤', () => {
  it('기존 회원은 바로 로그인한다', async () => {
    kakaoLogin.mockResolvedValue(session);
    await openCallback();
    expect(login).toHaveBeenCalledWith('access', 'refresh');
    expect(kakaoLogin.mock.calls).toEqual([['id', false]]);
  });

  it('새 회원은 약관에 동의해야 로그인한다', async () => {
    kakaoLogin.mockImplementation(async (_, agreed) => (agreed ? session : null));
    await openCallback();
    expect(login).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '동의' }));
    });
    expect(kakaoLogin).toHaveBeenLastCalledWith('id', true);
    expect(login).toHaveBeenCalledWith('access', 'refresh');
  });
});
