/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as React from 'react';
import HomeJourney from '../components/HomeJourney';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

let mockFocused = true;
let mockActive = true;
let mockReduced = false;
const mockPost = jest.fn<(...args: unknown[]) => Promise<unknown>>();
jest.mock('react-native', () => jest.requireActual('react-native-web/dist/cjs'));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('../../../shared/hooks/useAppActive', () => ({ useAppActive: () => mockActive }));
jest.mock('../../../shared/hooks/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));
jest.mock('../../../shared/api/axiosInstance', () => ({ post: (...args: unknown[]) => mockPost(...args) }));
jest.mock('../components/HomePacking', () => () => <div>적재 화면</div>);
jest.mock('../components/JourneyMap', () => ({ playing, onFinish }: { playing: boolean; onFinish: () => void }) => (
  <button onClick={onFinish}>{playing ? '주행 중' : '정지'}</button>
));

const route = {
  distance: 421012,
  duration: 14430,
  points: [
    [126.9, 37.5],
    [129, 35.1],
  ],
};
const response = { data: { data: route } };
const origin = '서울시 영등포구 여의도동';
const destination = '부산시 중구';
const journey = (to = destination) => (
  <HomeJourney origin={origin} destination={to} load={{ calculating: false, plan: null }} />
);
const click = (name: string) => fireEvent.click(screen.getByText(name));

describe('홈 경로 미리보기', () => {
  beforeEach(() => {
    cleanup();
    mockPost.mockReset().mockResolvedValue(response);
    mockActive = mockFocused = true;
    mockReduced = false;
  });

  it('처음 눌렀을 때만 기본 주소를 보내고 재생과 다시 보기에는 받은 경로를 쓴다', async () => {
    render(journey());
    expect(mockPost).not.toHaveBeenCalled();
    click('경로 미리보기');
    expect(await screen.findByText('421.0km · 약 4시간 1분')).toBeTruthy();
    expect(mockPost).toHaveBeenCalledWith('/api/v1/moving-routes', { origin, destination }, expect.anything());
    click('일시정지');
    expect(screen.getByText('정지')).toBeTruthy();
    click('재생');
    const map = screen.getByText('주행 중');
    click('주행 중');
    click('다시 보기');
    expect(screen.getByText('주행 중')).toBe(map);
    click('지도 닫기');
    expect(screen.getByText('적재 화면')).toBeTruthy();
    click('경로 미리보기');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('주소를 변경하면 이전 요청을 취소하고 늦게 온 결과도 표시하지 않는다', async () => {
    let resolve!: (result: unknown) => void;
    mockPost.mockReturnValueOnce(
      new Promise(done => {
        resolve = done;
      }),
    );
    const view = render(journey());
    click('경로 미리보기');
    click('경로 찾는 중');
    expect(mockPost).toHaveBeenCalledTimes(1);
    view.rerender(journey('인천 남동구'));
    expect(mockPost.mock.calls[0][2]).toMatchObject({ signal: { aborted: true } });
    await act(async () => resolve(response));
    expect(screen.queryByText('주행 중')).toBeNull();
    expect(screen.getByText('남동구')).toBeTruthy();
  });

  it('동작 줄이기에서는 직접 재생하고, 앱이나 화면이 가려지면 멈춘다', async () => {
    mockReduced = true;
    const view = render(journey());
    click('경로 미리보기');
    expect(await screen.findByText('정지')).toBeTruthy();
    click('재생');
    expect(screen.getByText('주행 중')).toBeTruthy();
    mockActive = false;
    view.rerender(journey());
    expect(screen.getByText('정지')).toBeTruthy();
    mockActive = true;
    mockFocused = false;
    view.rerender(journey());
    expect(screen.getByText('정지')).toBeTruthy();
    mockFocused = true;
    view.rerender(journey());
    expect(screen.getByText('주행 중')).toBeTruthy();
  });

  it('조회 도중 동작 줄이기가 켜지면 지도에서 자동 재생하지 않는다', async () => {
    let resolve!: (result: unknown) => void;
    mockPost.mockReturnValueOnce(
      new Promise(done => {
        resolve = done;
      }),
    );
    const view = render(journey());
    click('경로 미리보기');
    mockReduced = true;
    view.rerender(journey());
    await act(async () => resolve(response));
    expect(screen.getByText('정지')).toBeTruthy();
  });

  it.each([
    [404, /경로를 찾지 못했어요/],
    [429, /요청이 많아요/],
    [503, /불러오지 못했어요/],
  ])('조회 실패(%s) 시 적재 화면에서 다시 시도할 수 있다', async (status, message) => {
    mockPost.mockRejectedValueOnce({ isAxiosError: true, response: { status } });
    render(journey());
    click('경로 미리보기');
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByText('적재 화면')).toBeTruthy();
    click('다시 시도');
    expect(await screen.findByText('주행 중')).toBeTruthy();
  });

  it('잘못된 좌표 응답으로 지도를 그리지 않는다', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        data: {
          ...route,
          points: [
            [null, 32],
            [126, 37],
          ],
        },
      },
    });
    render(journey());
    click('경로 미리보기');
    expect(await screen.findByText('다시 시도')).toBeTruthy();
    expect(screen.queryByText('주행 중')).toBeNull();
  });
});
