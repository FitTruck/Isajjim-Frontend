/** @jest-environment jsdom */
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment } from '../../testing/screen';

const canGoBack = jest.fn<() => boolean>();
const goBack = jest.fn();
const replace = jest.fn();

function open() {
  jest.resetModules();
  const navigation = { ...mockNavigation(), canGoBack, goBack, replace } as never;
  mockScreenEnvironment(navigation);
  jest.doMock('../../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false, isLoading: false }) }));
  jest.doMock('expo-web-browser', () => ({ openBrowserAsync: async () => {} }));
  jest.doMock('../../components/common/Brand', () => ({ BrandMark: () => null, Wordmark: () => null }));
  jest.doMock('../../auth/kakaoApp', () => ({ loginWithKakaoApp: async () => 'unavailable' }));
  const LoginPage = require('../LoginPage').default;
  render(<LoginPage navigation={navigation} route={{ key: 'Login', name: 'Login' }} />);
  return require('../../auth/tokenStorage') as typeof import('../../auth/tokenStorage');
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

it('Apple 로그인은 누르기 전에도 준비 중이라고 보여 준다', () => {
  open();
  expect(screen.getByText('Apple로 시작하기 (준비 중)')).toBeTruthy();
});
