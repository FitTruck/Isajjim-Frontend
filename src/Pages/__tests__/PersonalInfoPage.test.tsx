/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

let navigation: Navigation;
const steps: string[] = [];

async function show() {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('expo-image-picker', () => ({}));
  jest.doMock('../../api/axiosInstance', () => ({
    __esModule: true,
    default: { get: async () => ({ data: { data: { name: '김이사', socialProvider: 'NAVER' } } }) },
  }));
  jest.doMock('../../auth/tokenStorage', () => ({
    getAccessToken: () => 'token', getLastProvider: () => 'kakao', getMyUserId: () => 1, setRedirectPath: () => {},
  }));
  jest.doMock('../../utils/fcm', () => ({ unregisterFCMToken: async () => { steps.push('알림 해제'); } }));
  jest.doMock('../../auth/signOut', () => ({ signOut: async () => { steps.push('로그아웃'); } }));
  const PersonalInfoPage = require('../PersonalInfoPage').default;
  render(<PersonalInfoPage navigation={navigation} route={{ key: 'PersonalInfo', name: 'PersonalInfo' }} />);
  await act(async () => {});
}

const press = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });

describe('로그인 계정', () => {
  beforeEach(() => { steps.length = 0; });

  it('마지막에 누른 버튼이 아니라 서버가 알려준 계정을 보여 준다', async () => {
    await show();
    expect(screen.getByText('네이버 계정 연결됨')).toBeTruthy();
    expect(screen.queryByText('카카오 계정 연결됨')).toBeNull();
  });

  it('로그아웃하면 알림을 해제하고 로그인 화면으로 간다', async () => {
    await show();
    await press(/로그인 계정/);
    await press('로그아웃');
    expect(steps).toEqual(['알림 해제', '로그아웃']);
    expect(navigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Login', params: undefined }] });
  });

  it('다른 계정으로 로그인하면 계정을 다시 고르도록 로그인 화면에 알린다', async () => {
    await show();
    await press(/로그인 계정/);
    await press('다른 계정으로 로그인');
    expect(steps).toEqual(['알림 해제', '로그아웃']);
    expect(navigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Login', params: { switchAccount: true } }] });
  });
});
