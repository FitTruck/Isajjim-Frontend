/** @jest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { mockScreenEnvironment } from '../../../testing/screen';

type MapProps = { latitude: number; longitude: number; onMove: () => void; onAddress: (address: string) => void; onError: () => void };

describe('지도에서 위치 고르기', () => {
  let root: Root, map: MapProps;
  const onSelect = jest.fn();
  const text = () => document.body.textContent ?? '';
  const button = (name: string) => [...document.querySelectorAll<HTMLElement>('[role=button],button')]
    .find(node => node.textContent === name || node.getAttribute('aria-label') === name);

  beforeEach(async () => {
    jest.resetModules();
    onSelect.mockReset();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mockScreenEnvironment();
    jest.doMock('expo-location', () => ({
      Accuracy: { High: 4 },
      requestForegroundPermissionsAsync: async () => ({ granted: true }),
      getCurrentPositionAsync: async () => ({ coords: { latitude: 37.5, longitude: 127 } }),
    }));
    jest.doMock('../components/KakaoMap', () => ({ __esModule: true, default: (props: MapProps) => { map = props; return <div>지도</div>; } }));
    const LocationSheet = require('../components/LocationSheet').default;
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(<LocationSheet label="출발지" onClose={() => {}} onSelect={onSelect} />));
    await act(async () => button('위치 확인하기')!.click());
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.replaceChildren();
    jest.restoreAllMocks();
  });

  it('지도를 움직이는 동안에는 고를 수 없고, 멈추면 새 주소로 고른다', async () => {
    expect([map.latitude, map.longitude]).toEqual([37.5, 127]);
    await act(async () => map.onAddress('서울 강남구 테헤란로 1'));
    expect(text()).toContain('서울 강남구 테헤란로 1');

    await act(async () => map.onMove());
    expect(text()).toContain('주소를 찾고 있어요');
    await act(async () => button('이 위치로 출발지 선택')!.click());
    expect(onSelect).not.toHaveBeenCalled();

    await act(async () => map.onAddress('서울 강남구 테헤란로 2'));
    await act(async () => button('이 위치로 출발지 선택')!.click());
    expect(onSelect).toHaveBeenCalledWith('서울 강남구 테헤란로 2');
  });

  it('주소가 없는 곳이면 고를 수 없다', async () => {
    await act(async () => map.onAddress(''));
    expect(text()).toContain('주소가 없는 곳이에요');
    await act(async () => button('이 위치로 출발지 선택')!.click());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('지도를 불러오지 못하면 알리고 다시 시도할 수 있다', async () => {
    await act(async () => map.onError());
    expect(text()).toContain('지도를 불러오지 못했어요');
    expect(button('다시 시도하기')).toBeTruthy();
  });

  it('지도가 응답하지 않으면 기다리다 멈추지 않고 알린다', async () => {
    await act(async () => root.unmount());
    jest.useFakeTimers();
    try {
      const LocationSheet = require('../components/LocationSheet').default;
      root = createRoot(document.body.appendChild(document.createElement('div')));
      await act(async () => root.render(<LocationSheet label="출발지" onClose={() => {}} onSelect={onSelect} />));
      await act(async () => button('위치 확인하기')!.click());
      expect(text()).toContain('주소를 찾고 있어요');
      await act(async () => { jest.advanceTimersByTime(10_000); });
      expect(text()).toContain('지도를 불러오지 못했어요');
    } finally {
      jest.useRealTimers();
    }
  });

  it('주소를 한 번 찾은 뒤에는 오래 움직여도 지도를 닫지 않는다', async () => {
    await act(async () => root.unmount());
    jest.useFakeTimers();
    try {
      const LocationSheet = require('../components/LocationSheet').default;
      root = createRoot(document.body.appendChild(document.createElement('div')));
      await act(async () => root.render(<LocationSheet label="출발지" onClose={() => {}} onSelect={onSelect} />));
      await act(async () => button('위치 확인하기')!.click());
      await act(async () => map.onAddress('서울 강남구 테헤란로 1'));
      await act(async () => map.onMove());
      await act(async () => { jest.advanceTimersByTime(20_000); });
      expect(text()).toContain('주소를 찾고 있어요');
    } finally {
      jest.useRealTimers();
    }
  });
});
