/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';

const mockPost = jest.fn<(url: string, body?: object) => Promise<unknown>>();
jest.mock('../../../api/axiosInstance', () => ({ __esModule: true, default: { post: mockPost } }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

const { usePayment } = require('../usePayment') as typeof import('../usePayment');

const plan = { kind: 'payable' as const, amount: 500_000, needsBooking: true };
const order = { orderId: 'order-1', orderName: '이사', amount: 500_000, clientKey: 'key', successUrl: '', failUrl: '' };
const onBooked = jest.fn();

const setup = () => renderHook(() => usePayment({ quoteRequestId: 9, quoteId: 1, reload: async () => null, onBooked }));

describe('결제 시작', () => {
  beforeEach(() => {
    onBooked.mockReset();
    mockPost.mockReset();
    mockPost.mockImplementation(async url => ({ data: { data: url.endsWith('/payments') ? order : {} } }));
  });

  it('연달아 눌러도 예약과 결제를 한 번씩만 요청한다', async () => {
    const { result } = setup();
    await act(async () => {
      void result.current.pay(plan);
      void result.current.pay(plan);
    });
    expect(mockPost.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/quote-requests/9/select',
      '/api/v1/quote-requests/9/payments',
    ]);
    expect(result.current.phase.step).toBe('checkout');
  });

  it('실패하면 결제 전으로 돌아가고 다시 결제할 수 있다', async () => {
    mockPost.mockRejectedValueOnce(new Error('offline'));
    const { result } = setup();
    await act(async () => {
      await result.current.pay(plan);
    });
    expect(result.current.phase.step).toBe('review');
    expect(result.current.notice).toMatch('결제를 시작하지 못했어요');
    await act(async () => {
      await result.current.pay(plan);
    });
    expect(result.current.phase.step).toBe('checkout');
  });

  it('예약하는 중에 화면을 떠나면 결제를 만들지 않는다', async () => {
    let finish = (_: unknown) => {};
    mockPost.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
    const { result, unmount } = setup();
    await act(async () => {
      void result.current.pay(plan);
    });
    unmount();
    await act(async () => finish({ data: { data: {} } }));
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(onBooked).not.toHaveBeenCalled();
  });
});
