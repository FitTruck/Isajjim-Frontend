/**
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import { cleanup, render } from '@testing-library/react';

const mockRedraw = jest.fn();
const mockWait = jest.fn();
const mockGl = { getContext: () => ({ getError: mockWait }) };
jest.mock('react-native', () => jest.requireActual<any>('react-native-web/dist/cjs'));
jest.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: any) => <div>{children}</div>,
  useFrame: () => {},
  useThree: (pick: any) =>
    pick({ invalidate: mockRedraw, gl: mockGl, camera: { position: { set: () => {} }, lookAt: () => {} } }),
}));
jest.mock('../../Space/MultiTruckScene', () => ({ MultiTruckScene: () => null }));

const { AppState } = require('react-native') as typeof import('react-native');
const HomeTruckScene = require('../HomeTruckScene').default as typeof import('../HomeTruckScene').default;
const TruckMotion = require('../TruckMotion').default as typeof import('../TruckMotion').default;
const truck = { type: '1ton', placements: [], utilization: 0 } as any;

describe('홈의 3D 트럭', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockRedraw.mockReset();
    mockWait.mockReset();
  });
  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('그리기가 빠르면 1초에 한 번만 기다린다', () => {
    render(<TruckMotion type="1ton" moving />);
    jest.advanceTimersByTime(3000);
    expect(mockWait.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it.each([50, 100, 300])('장면 하나에 %sms가 걸려도 밀린 장면이 쌓이지 않는다', cost => {
    let drawnUntil = Date.now();
    let behind = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => Date.now());
    mockRedraw.mockImplementation(() => {
      drawnUntil = Math.max(Date.now(), drawnUntil) + cost;
      behind = Math.max(behind, drawnUntil - Date.now());
    });
    mockWait.mockImplementation(() => {
      if (drawnUntil > Date.now()) jest.setSystemTime(drawnUntil);
    });
    render(<TruckMotion type="1ton" moving />);
    jest.advanceTimersByTime(20_000);
    expect(mockRedraw.mock.calls.length).toBeGreaterThan(10);
    expect(behind).toBeLessThanOrEqual(cost);
  });

  it('앱이 가려지면 기다리지도 그리지도 않는다', () => {
    jest.spyOn(AppState, 'currentState', 'get').mockReturnValue('background');
    render(<TruckMotion type="1ton" moving />);
    mockRedraw.mockClear();
    jest.advanceTimersByTime(3000);
    expect(mockWait).not.toHaveBeenCalled();
    expect(mockRedraw).not.toHaveBeenCalled();
  });

  it('앱을 오래 떠나 있다 돌아와도 1초 안에 다시 움직인다', () => {
    jest.spyOn(performance, 'now').mockImplementation(() => Date.now());
    mockWait.mockImplementationOnce(() => jest.setSystemTime(Date.now() + 60_000));
    render(<TruckMotion type="1ton" moving />);
    jest.advanceTimersByTime(50);
    mockRedraw.mockClear();
    jest.advanceTimersByTime(1000);
    expect(mockRedraw).toHaveBeenCalled();
  });

  it('움직일 때만 1초에 30번 그리고, 멈추거나 사라지면 그리지 않는다', () => {
    const drawn = () => {
      mockRedraw.mockClear();
      jest.advanceTimersByTime(1000);
      return mockRedraw.mock.calls.length;
    };
    const view = render(<TruckMotion type="1ton" moving />);
    expect(drawn()).toBeGreaterThanOrEqual(28);
    expect(drawn()).toBeLessThanOrEqual(31);
    view.rerender(<TruckMotion type="1ton" moving={false} />);
    expect(drawn()).toBe(0);
    view.rerender(<TruckMotion type="1ton" moving />);
    view.unmount();
    expect(drawn()).toBe(0);
  });

  it('새 3D 화면이 준비된 뒤 이전 화면이 정리돼도 드래그로 다시 그릴 수 있다', () => {
    const turn = { current: { angle: 0 } as { angle: number; redraw?: () => void } };
    const scene = <HomeTruckScene truck={truck} entries={[]} turn={turn} moving={false} />;
    const before = render(scene);
    const after = render(scene);
    before.unmount();
    mockRedraw.mockClear();
    turn.current.redraw?.();
    expect(mockRedraw).toHaveBeenCalledTimes(1);
    after.unmount();
    expect(turn.current.redraw).toBeUndefined();
  });
});
