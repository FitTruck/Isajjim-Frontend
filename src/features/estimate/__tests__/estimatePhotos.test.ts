import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('react-native-sse', () => ({}));
jest.mock('../../../shared/api/uploadFile', () => ({}));
jest.mock('../../../shared/config/Server', () => ({ BACKEND_DOMAIN: 'http://localhost:8080' }));
jest.mock('../../../shared/session/tokenStorage', () => ({ getAccessToken: () => null }));
jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('@microsoft/fetch-event-source', () => ({ fetchEventSource: jest.fn(() => new Promise(() => {})) }));

const api = require('../../../shared/api/axiosInstance').default;
const { fetchEventSource } = require('@microsoft/fetch-event-source');
const { watchAnalysis } = require('../lib/estimatePhotos');
const detail = (aiStatus: string, ids: number[] = [1, 2]) => ({
  data: { data: { estimateId: 17, aiStatus, images: ids.map(imageId => ({ imageId, furnitureList: [] })) } },
});

describe('서버에서 확인한 사진 분석 상태', () => {
  const done = jest.fn();
  const error = jest.fn();
  const start = () => watchAnalysis(17, done, error, 2);

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    api.get.mockReset();
  });
  afterEach(() => { jest.useRealTimers(); });

  it('사진별 진행은 순서대로 표시하고 완료 알림이 올 때까지 견적을 확정하지 않는다', async () => {
    const progress = jest.fn();
    const stop = watchAnalysis(17, done, error, 2, progress);
    const emit = fetchEventSource.mock.calls[0][1].onmessage;
    emit({ event: 'progress', data: 'invalid' });
    for (const [completed, total] of [[1, 2], [0, 2], [1, 2], [1.5, 2], [3, 2], [2, 3], [2, 2]]) {
      emit({ event: 'progress', data: JSON.stringify({ completed, total }) });
    }
    expect(progress.mock.calls).toEqual([[1], [2]]);
    expect(api.get).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    api.get.mockResolvedValueOnce(detail('COMPLETED'));
    emit({ event: 'sse', data: 'COMPLETED' });
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it('3분 뒤에도 처리 중이면 같은 견적을 조회하고 모든 사진이 도착하면 한 번 완료한다', async () => {
    api.get.mockResolvedValueOnce(detail('PROCESSING')).mockResolvedValueOnce(detail('COMPLETED'));
    const stop = start();
    await jest.advanceTimersByTimeAsync(180_000);
    expect(error).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(10_000);
    expect(api.get.mock.calls.map(([url]: [string]) => url)).toEqual(Array(2).fill('/api/v1/estimates/17'));
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it('서버가 보내는 진행 건수는 연결이 끊긴 뒤 조회로도 갱신된다', async () => {
    const progress = jest.fn();
    const pending = detail('PROCESSING');
    Object.assign(pending.data.data, { progress: { completed: 1, total: 2 } });
    api.get.mockResolvedValueOnce(pending).mockResolvedValueOnce(detail('COMPLETED'));
    const stop = watchAnalysis(17, done, error, 2, progress);
    const stream = fetchEventSource.mock.calls[0][1];
    stream.onclose();
    await jest.advanceTimersByTimeAsync(1);
    expect(progress.mock.calls).toEqual([[1]]);
    stream.onmessage({ event: 'progress', data: '{"completed":2,"total":2}' });
    await jest.advanceTimersByTimeAsync(10_000);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it.each([{ ids: [1] }, { ids: [1, 1] }])('완료 알림이 와도 사진이 누락 또는 중복되면 완료하지 않는다 ($ids)', async ({ ids }) => {
    api.get.mockResolvedValueOnce(detail('COMPLETED', ids));
    const stop = start();
    fetchEventSource.mock.calls[0][1].onmessage({ event: 'sse', data: 'COMPLETED' });
    await jest.advanceTimersByTimeAsync(1);
    expect(done).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('incomplete');
    stop();
  });

  it('연결 종료와 오류가 겹쳐도 같은 견적을 한 번만 확인하고 뒤로 가면 멈춘다', async () => {
    api.get.mockResolvedValueOnce(detail('PENDING'));
    const stop = start();
    fetchEventSource.mock.calls[0][1].onclose();
    fetchEventSource.mock.calls[0][1].onclose();
    await jest.advanceTimersByTimeAsync(1);
    stop();
    await jest.advanceTimersByTimeAsync(20_000);
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('서버의 분석 실패와 일시적인 조회 오류를 구분한다', async () => {
    api.get.mockResolvedValueOnce(detail('FAILED'));
    const stop = start();
    fetchEventSource.mock.calls[0][1].onmessage({ event: 'sse', data: 'FAILED' });
    await jest.advanceTimersByTimeAsync(1);
    expect(done).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('failed');
    stop();
  });

  it('연결 오류 시 견적을 실패 상태로 단정하지 않는다', async () => {
    api.get.mockRejectedValueOnce(new Error('temporarily disconnected'));
    const stop = start();
    fetchEventSource.mock.calls[0][1].onclose();
    await jest.advanceTimersByTimeAsync(1);
    expect(error).toHaveBeenCalledWith('connection');
    expect(done).not.toHaveBeenCalled();
    stop();
  });
});
