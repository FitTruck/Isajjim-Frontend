/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';

let mockFocused = true;
let mockReduced = false;
let mock3D = true;
let mockBroken = false;
let mockApp: (state: string) => void;
const mockPan: Record<string, unknown> = {};
let mockDrag: (event: { changeX: number }) => void;

jest.mock('react-native', () => {
  const actual = jest.requireActual<any>('react-native-web/dist/cjs');
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    AppState: {
      currentState: 'active',
      addEventListener: (_: string, listener: typeof mockApp) => {
        mockApp = listener;
        return { remove: jest.fn() };
      },
    },
    View: ({ onLayout, ...props }: any) => {
      useEffect(() => {
        onLayout?.({ nativeEvent: { layout: { width: 300, height: 225 } } });
      }, []);
      return <actual.View {...props} />;
    },
  };
});
jest.mock('react-native-gesture-handler', () => {
  const pan: any = {
    onChange: (handler: typeof mockDrag) => {
      mockDrag = handler;
      return pan;
    },
  };
  for (const name of ['runOnJS', 'maxPointers', 'activeOffsetX', 'failOffsetY']) {
    pan[name] = (value: unknown) => {
      mockPan[name] = value;
      return pan;
    };
  }
  return { Gesture: { Pan: () => pan }, GestureDetector: ({ children }: any) => children };
});
jest.mock('../../../widgets/truck-simulation/supports3D', () => ({ supports3D: () => mock3D }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('../../../../assets/figma/6fb48191d15a671b.svg', () => 'chevron');
jest.mock('../../../widgets/app-shell/MobileUI', () => ({ brand: 'red' }));
jest.mock('../../../shared/hooks/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));
jest.mock('../../../widgets/truck-preview/TruckPager', () => ({ __esModule: true, default: () => <b>그림</b> }));
let mockTurn: { current: { angle: number; redraw?: () => void } };
jest.mock('../../../widgets/truck-simulation/LazyHomeTruckScene', () => ({
  __esModule: true,
  default: ({ truck, moving, turn }: any) => {
    if (mockBroken) throw new Error('3D 오류');
    mockTurn = turn;
    return <i data-testid="scene" data-type={truck.type} data-moving={moving} />;
  },
}));

const HomePacking = require('../components/HomePacking').default as typeof import('../components/HomePacking').default;

const planOf = (...types: string[]) =>
  ({ cargo: [], packing: { trucks: types.map(type => ({ type, placements: [] })) } }) as any;
const show = (plan: any) => render(<HomePacking plan={plan} calculating={false} />);
const scene = (view: ReturnType<typeof show>) => ({ ...view.getByTestId('scene').dataset });

describe('홈에서 트럭 보기', () => {
  beforeEach(() => {
    cleanup();
    mockFocused = true;
    mockReduced = false;
    mock3D = true;
    mockBroken = false;
  });

  it('한 손가락으로 옆으로 밀 때만 돌리고, 세로로 밀면 스크롤에 맡긴다', () => {
    show(planOf('1ton'));
    expect(mockPan).toMatchObject({ maxPointers: 1, activeOffsetX: [-8, 8], failOffsetY: [-8, 8] });
  });

  it('앱이 가려지면 멈추고 돌아오면 다시 움직인다', () => {
    const view = show(planOf('1ton'));
    act(() => mockApp('inactive'));
    expect(scene(view).moving).toBe('false');
    act(() => mockApp('active'));
    expect(scene(view).moving).toBe('true');
  });

  it('3D를 그리다 오류가 나면 그림으로 바꾼다', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockBroken = true;
    expect(show(planOf('1ton')).getByText('그림')).toBeTruthy();
    log.mockRestore();
  });

  it('화면 폭만큼 밀면 한 바퀴 돌고, 다음 트럭으로 넘겨도 각도를 유지한다', () => {
    const view = show(planOf('1ton', '5ton'));
    const redraw = jest.fn();
    mockTurn.current.redraw = redraw;
    mockDrag({ changeX: 100 });
    mockDrag({ changeX: 200 });
    expect(mockTurn.current.angle).toBeCloseTo(2 * Math.PI);
    expect(redraw).toHaveBeenCalledTimes(2);
    mockDrag({ changeX: -150 });
    fireEvent.click(view.getByLabelText('다음 트럭 보기'));
    expect(mockTurn.current.angle).toBeCloseTo(Math.PI);
  });

  it('버튼으로 다음 트럭과 이전 트럭을 보여 준다', () => {
    const view = show(planOf('1ton', '5ton'));
    expect(view.getByText('1번 트럭 · 전체 2대')).toBeTruthy();
    fireEvent.click(view.getByLabelText('다음 트럭 보기'));
    expect(view.getByText('2번 트럭 · 전체 2대')).toBeTruthy();
    expect(scene(view).type).toBe('5ton');
    fireEvent.click(view.getByLabelText('이전 트럭 보기'));
    expect(scene(view).type).toBe('1ton');
  });

  it('트럭이 1대면 넘기는 버튼을 두지 않는다', () => {
    const view = show(planOf('1ton'));
    expect(view.queryByLabelText('다음 트럭 보기')).toBeNull();
  });

  it('짐이 바뀌면 첫 번째 트럭부터 보여 준다', () => {
    const view = show(planOf('1ton', '5ton'));
    fireEvent.click(view.getByLabelText('다음 트럭 보기'));
    view.rerender(<HomePacking plan={planOf('2.5ton', '5ton', '1ton')} calculating={false} />);
    expect(view.getByText('1번 트럭 · 전체 3대')).toBeTruthy();
    expect(scene(view).type).toBe('2.5ton');
  });

  it('다른 화면을 보고 있거나 동작 줄이기를 켰으면 멈춘다', () => {
    expect(scene(show(planOf('1ton'))).moving).toBe('true');
    cleanup();
    mockFocused = false;
    expect(scene(show(planOf('1ton'))).moving).toBe('false');
    cleanup();
    mockFocused = true;
    mockReduced = true;
    expect(scene(show(planOf('1ton'))).moving).toBe('false');
  });

  it('3D를 쓸 수 없으면 그림으로 보여 준다', () => {
    mock3D = false;
    const view = render(<HomePacking plan={planOf('1ton')} calculating={false} />);
    expect(view.getByText('그림')).toBeTruthy();
  });
});
