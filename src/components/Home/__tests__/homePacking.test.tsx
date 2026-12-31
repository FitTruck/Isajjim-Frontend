/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';

const WIDTH = 300;
const mockScrollTo = jest.fn();
let mockFocused = true;
let mockReduced = false;

jest.mock('react-native', () => {
  const actual = jest.requireActual<any>('react-native-web/dist/cjs');
  const { useEffect, useImperativeHandle, forwardRef } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    View: ({ onLayout, ...props }: any) => {
      useEffect(() => {
        onLayout?.({ nativeEvent: { layout: { width: 300, height: 225 } } });
      }, []);
      return <actual.View {...props} />;
    },
    ScrollView: forwardRef(function ScrollView({ children, onScroll, scrollEnabled }: any, ref) {
      const move = (x: number) => onScroll({ nativeEvent: { contentOffset: { x } } });
      useImperativeHandle(ref, () => ({
        scrollTo: (target: any) => {
          mockScrollTo(target);
          move(target.x);
        },
      }));
      return (
        <div data-testid="pages" data-enabled={scrollEnabled} onClick={event => move(event.clientX)}>
          {children}
        </div>
      );
    }),
  };
});
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('../../../../assets/figma/6fb48191d15a671b.svg', () => 'chevron');
jest.mock('../../common/MobileUI', () => ({ brand: 'red' }));
jest.mock('../../common/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));
jest.mock('../../ResultPage/TruckDiagram', () => ({ __esModule: true, default: () => null }));
jest.mock('../TruckMotion', () => ({
  __esModule: true,
  default: (props: any) => <i data-type={props.type} data-moving={props.moving} />,
}));

const HomePacking = require('../HomePacking').default as typeof import('../HomePacking').default;

const planOf = (...types: string[]) =>
  ({ cargo: [], packing: { trucks: types.map(type => ({ type, placements: [] })) } }) as any;
const show = (plan: any) => render(<HomePacking plan={plan} calculating={false} />);
const moving = (view: ReturnType<typeof show>) =>
  [...view.container.querySelectorAll('i')]
    .filter(node => node.dataset.moving === 'true')
    .map(node => node.dataset.type);

describe('홈에서 트럭 넘겨 보기', () => {
  beforeEach(() => {
    cleanup();
    mockScrollTo.mockClear();
    mockFocused = true;
    mockReduced = false;
  });

  it('버튼으로 다음 트럭과 이전 트럭을 보여 준다', () => {
    const view = show(planOf('1ton', '5ton'));
    expect(view.getByText('1번 트럭 · 전체 2대')).toBeTruthy();
    fireEvent.click(view.getByLabelText('다음 트럭 보기'));
    expect(mockScrollTo).toHaveBeenLastCalledWith({ x: WIDTH, animated: true });
    expect(view.getByText('2번 트럭 · 전체 2대')).toBeTruthy();
    fireEvent.click(view.getByLabelText('이전 트럭 보기'));
    expect(view.getByText('1번 트럭 · 전체 2대')).toBeTruthy();
  });

  it('손으로 밀어도 트럭 번호가 바뀌고, 보이는 트럭만 움직인다', () => {
    const view = show(planOf('1ton', '2.5ton', '5ton'));
    expect(moving(view)).toEqual(['1ton']);
    act(() => {
      fireEvent.click(view.getByTestId('pages'), { clientX: WIDTH * 2 });
    });
    expect(view.getByText('3번 트럭 · 전체 3대')).toBeTruthy();
    expect(moving(view)).toEqual(['5ton']);
  });

  it('트럭이 1대면 넘기는 버튼을 두지 않는다', () => {
    const view = show(planOf('1ton'));
    expect(view.queryByLabelText('다음 트럭 보기')).toBeNull();
    expect(view.getByTestId('pages').dataset.enabled).toBe('false');
  });

  it('짐이 바뀌면 첫 번째 트럭부터 보여 준다', () => {
    const view = show(planOf('1ton', '5ton'));
    fireEvent.click(view.getByLabelText('다음 트럭 보기'));
    view.rerender(<HomePacking plan={planOf('5ton', '5ton', '1ton')} calculating={false} />);
    expect(mockScrollTo).toHaveBeenLastCalledWith({ x: 0, animated: false });
    expect(view.getByText('1번 트럭 · 전체 3대')).toBeTruthy();
  });

  it('다른 화면을 보고 있거나 동작 줄이기를 켰으면 멈춘다', () => {
    mockFocused = false;
    expect(moving(show(planOf('1ton')))).toEqual([]);
    cleanup();
    mockFocused = true;
    mockReduced = true;
    expect(moving(show(planOf('1ton')))).toEqual([]);
  });
});
