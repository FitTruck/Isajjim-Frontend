import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { RequestData } from '../model/EstimateContext';

const mockGet = jest.fn<(url: string, config?: object) => Promise<unknown>>();
const mockPatch = jest.fn<(url: string, body: object) => Promise<unknown>>();
const mockPost = jest.fn<(url: string) => Promise<unknown>>();
jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { get: mockGet, patch: mockPatch, post: mockPost } }));

const { loadMove, loadMoves, submitMove } = require('../api/moveApi') as typeof import('../api/moveApi');

const draft = {
  estimateId: 5, movingDate: '2026-11-24',
  loadPlan: { trucks: [{ type: '1ton', quantity: 1 }], box: { type: 'BOX_5', quantity: 0 } },
} as unknown as RequestData;
const rejection = (code: string) => ({ response: { data: { code, message: '거절' } } });

beforeEach(() => {
  [mockGet, mockPatch, mockPost].forEach(mock => mock.mockReset());
  mockPatch.mockResolvedValue({ data: { code: 'OK' } });
  mockPost.mockResolvedValue({ data: { data: {} } });
});

describe('견적 요청', () => {
  it('이사 정보와 차량을 저장한 뒤 요청한다', async () => {
    await expect(submitMove(draft)).resolves.toBe(true);
    expect(mockPatch.mock.calls.map(([url]) => url)).toEqual(['/api/v1/estimates/5', '/api/v1/estimates/5/items']);
    expect(mockPost.mock.calls).toEqual([['/api/v1/estimates/5/quote-requests']]);
  });

  it('이미 요청한 견적서면 오류로 보지 않는다', async () => {
    mockPatch.mockRejectedValueOnce(rejection('QUOTE-010'));
    await expect(submitMove(draft)).resolves.toBe(false);
    expect(mockPost).not.toHaveBeenCalled();
    mockPost.mockRejectedValueOnce(rejection('QUOTE-006'));
    await expect(submitMove(draft)).resolves.toBe(false);
  });

  it('맞는 업체가 없거나 저장이 거절되면 실패한다', async () => {
    mockPost.mockRejectedValueOnce(rejection('QUOTE-005'));
    await expect(submitMove(draft)).rejects.toEqual(rejection('QUOTE-005'));
    mockPatch.mockResolvedValueOnce({ data: { code: 'FAIL' } });
    await expect(submitMove(draft)).rejects.toThrow('Estimate rejected');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});

describe('내역 불러오기', () => {
  const estimate = { estimateId: 5, images: [], items: [] };
  const request = { quoteRequestId: 9, estimateId: 5 };

  it('다음 페이지에 있는 예약도 작성 중인 견적으로 잘못 표시하지 않는다', async () => {
    const reserved = { ...request, status: 'RESERVED' };
    mockGet.mockResolvedValueOnce({ data: { data: { items: [estimate] } } })
      .mockResolvedValueOnce({ data: { data: { content: [{ estimateId: 10 }], totalPages: 2 } } })
      .mockResolvedValueOnce({ data: { data: { content: [reserved], totalPages: 2 } } });
    await expect(loadMoves()).resolves.toEqual([{ estimate, request: reserved }]);
    expect(mockGet).toHaveBeenCalledWith('/api/v1/quote-requests', expect.objectContaining({
      params: expect.objectContaining({ page: 1 }),
    }));
  });

  it('견적 요청만 읽지 못해도 전체를 실패로 처리한다', async () => {
    mockGet.mockImplementation(async url => {
      if (url.includes('quote-requests')) throw new Error('offline');
      return { data: { data: { items: [estimate] } } };
    });
    await expect(loadMoves()).rejects.toThrow('offline');
  });

  it('견적서 번호나 요청 번호로 같은 이사를 찾는다', async () => {
    mockGet.mockImplementation(async url => ({ data: { data:
      url.endsWith('/quote-requests') ? { content: [request] } : url.endsWith('/quote-requests/9') ? request : estimate } }));
    await expect(loadMove({ estimateId: 5 })).resolves.toEqual({ estimate, request });
    await expect(loadMove({ quoteRequestId: 9 })).resolves.toEqual({ estimate, request });
  });
});
