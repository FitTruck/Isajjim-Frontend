import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGet = jest.fn<(url: string) => Promise<unknown>>();
const mockPost = jest.fn<(url: string, body: object) => Promise<unknown>>();
jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { get: mockGet, post: mockPost } }));

const { cancelOpenRequest } = require('../lib/cancelOpenRequest') as typeof import('../lib/cancelOpenRequest');

const answer = (status: string) => ({ data: { data: { quoteRequestId: 9, status } } });
const lost = new Error('Network Error');

beforeEach(() => { [mockGet, mockPost].forEach(mock => mock.mockReset()); });

describe('업체를 고르기 전 취소', () => {
  it('정해 둔 이유, 화면에서 본 상태와 함께 취소하고 바뀐 요청을 돌려준다', async () => {
    mockPost.mockResolvedValue(answer('CANCELED'));
    await expect(cancelOpenRequest(9)).resolves.toEqual({ quoteRequestId: 9, status: 'CANCELED' });
    expect(mockPost.mock.calls).toEqual([
      ['/api/v1/quote-requests/9/cancel', { reason: '업체를 고르기 전에 취소했어요', expectedStatus: 'OPEN' }],
    ]);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('응답만 놓치고 실제로 취소됐으면 성공으로 본다', async () => {
    mockPost.mockRejectedValue(lost);
    mockGet.mockResolvedValue(answer('CANCELED'));
    await expect(cancelOpenRequest(9)).resolves.toEqual({ quoteRequestId: 9, status: 'CANCELED' });
    expect(mockGet.mock.calls).toEqual([['/api/v1/quote-requests/9']]);
  });

  it('취소되지 않았으면 처음 오류를 알린다', async () => {
    mockPost.mockRejectedValue(lost);
    mockGet.mockResolvedValue(answer('OPEN'));
    await expect(cancelOpenRequest(9)).rejects.toBe(lost);
  });

  it('다시 읽지 못해도 처음 오류를 알린다', async () => {
    mockPost.mockRejectedValue(lost);
    mockGet.mockRejectedValue(new Error('다시 읽기 실패'));
    await expect(cancelOpenRequest(9)).rejects.toBe(lost);
  });
});
