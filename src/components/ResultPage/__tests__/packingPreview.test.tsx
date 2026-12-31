/**
 * @jest-environment jsdom
 */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const WIDTH = 300;
const mockMotion = { slow: false };

jest.mock('react-native', () => {
  const actual = jest.requireActual<any>('react-native-web/dist/cjs');
  const { useEffect, useImperativeHandle, forwardRef } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    Platform: { ...actual.Platform, OS: 'ios' },
    View: ({ onLayout, ...props }: any) => {
      useEffect(() => {
        onLayout?.({ nativeEvent: { layout: { width: 300, height: 300 } } });
      }, []);
      return <actual.View {...props} />;
    },
    ScrollView: forwardRef(function ScrollView({ children, onScroll, scrollEnabled }: any, ref) {
      const move = (x: number) => onScroll({ nativeEvent: { contentOffset: { x } } });
      useImperativeHandle(ref, () => ({ scrollTo: ({ x }: { x: number }) => move(mockMotion.slow ? 0 : x) }));
      return (
        <div data-testid="pages" data-enabled={scrollEnabled} onScroll={() => move(300)}>
          {children}
        </div>
      );
    }),
    Modal: ({ children }: any) => <div>{children}</div>,
  };
});
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('../../../../assets/figma/6fb48191d15a671b.svg', () => 'chevron');
jest.mock('../../../../assets/figma/70b1089bace216b1.svg', () => 'expand');
jest.mock('../TruckDiagram', () => ({ __esModule: true, default: ({ truck }: any) => <i>{truck.type}</i> }));
jest.mock('../PackingViewer', () => ({ __esModule: true, default: () => <p>크게 보기</p> }));

const { PackingPreview } = require('../PackingPreview') as typeof import('../PackingPreview');
const show = (...types: string[]) =>
  render(
    <PackingPreview
      plan={{ belongings: [], cargo: [], packing: { trucks: types.map(type => ({ type, placements: [] })) } } as any}
    />,
  );
const OPEN = '내 이삿짐 3D 적재 시뮬레이션 열기';

describe('견적 결과의 예상 적재 모습', () => {
  afterEach(() => {
    cleanup();
    mockMotion.slow = false;
  });

  it('트럭이 여러 대면 밀거나 버튼을 눌러 넘겨 본다', () => {
    show('2.5ton', '1ton');
    expect(screen.getByTestId('pages').dataset.enabled).toBe('true');
    expect(screen.getByText('1번 트럭 · 전체 2대')).toBeTruthy();
    act(() => {
      fireEvent.scroll(screen.getByTestId('pages'), { target: { scrollLeft: WIDTH } });
    });
    expect(screen.getByText('2번 트럭 · 전체 2대')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('이전 트럭 보기'));
    expect(screen.getByText('1번 트럭 · 전체 2대')).toBeTruthy();
  });

  it('화면이 다 넘어가기 전에 다시 눌러도 누른 만큼 넘어간다', () => {
    show('5ton', '2.5ton', '1ton');
    mockMotion.slow = true;
    fireEvent.click(screen.getByLabelText('다음 트럭 보기'));
    fireEvent.click(screen.getByLabelText('다음 트럭 보기'));
    expect(screen.getByText('3번 트럭 · 전체 3대')).toBeTruthy();
    expect(screen.queryByLabelText('다음 트럭 보기')).toBeNull();
  });

  it('어느 트럭을 눌러도 크게 볼 수 있다', () => {
    show('2.5ton', '1ton');
    fireEvent.click(screen.getByLabelText(`${OPEN}, 2번 트럭`));
    expect(screen.getByText('크게 보기')).toBeTruthy();
  });

  it('트럭이 한 대면 넘기는 버튼이 없다', () => {
    show('5ton');
    expect(screen.getByLabelText(OPEN)).toBeTruthy();
    expect(screen.getByTestId('pages').dataset.enabled).toBe('false');
    expect(screen.queryByLabelText('다음 트럭 보기')).toBeNull();
  });
});
