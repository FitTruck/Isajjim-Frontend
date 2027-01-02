/** @jest-environment jsdom */
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment } from '../../../testing/screen';

const canGoBack = jest.fn<() => boolean>();
const goBack = jest.fn();
const replace = jest.fn();

function open() {
  jest.resetModules();
  const navigation = { ...mockNavigation(), canGoBack, goBack, replace } as never;
  mockScreenEnvironment(navigation);
  jest.doMock('../../../shared/session/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false, isLoading: false }) }));
  jest.doMock('expo-web-browser', () => ({ openBrowserAsync: async () => {} }));
  jest.doMock('../../../shared/ui/Brand', () => ({ BrandMark: () => null, Wordmark: () => null }));
  jest.doMock('../lib/appleApp', () => ({ loginWithAppleApp: async () => 'unavailable' }));
  jest.doMock('../lib/kakaoApp', () => ({ loginWithKakaoApp: async () => 'unavailable' }));
  const LoginPage = require('../screens/LoginScreen').default;
  render(<LoginPage navigation={navigation} route={{ key: 'Login', name: 'Login' }} />);
  return require('../../../shared/session/tokenStorage') as typeof import('../../../shared/session/tokenStorage');
}

beforeEach(() => [canGoBack, goBack, replace].forEach(mock => mock.mockReset()));
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

it('로그인하지 않고 보던 화면으로 돌아가면, 로그인 뒤 열려던 화면도 잊는다', () => {
  canGoBack.mockReturnValue(true);
  const { getRedirectPath, setRedirectPath } = open();
  setRedirectPath('Notifications');
  fireEvent.click(screen.getByRole('button', { name: '로그인하지 않고 돌아가기' }));
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(replace).not.toHaveBeenCalled();
  expect(getRedirectPath()).toBeNull();
});

it('로그아웃한 뒤처럼 돌아갈 화면이 없으면 홈으로 간다', () => {
  canGoBack.mockReturnValue(false);
  open();
  fireEvent.click(screen.getByRole('button', { name: '로그인하지 않고 돌아가기' }));
  expect(goBack).not.toHaveBeenCalled();
  expect(replace).toHaveBeenCalledWith('Main');
});

it('아이폰 앱이 아니면 Apple 로그인을 보여 주지 않는다', () => {
  open();
  expect(screen.queryByText('Apple로 시작하기')).toBeNull();
  expect(screen.getByText('카카오로 시작하기')).toBeTruthy();
});
