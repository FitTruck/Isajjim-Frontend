/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

const post = jest.fn<(url: string, body: object) => Promise<unknown>>();
let navigation: Navigation;
let request: Record<string, unknown>;

async function show() {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../../api/axiosInstance', () => ({
    __esModule: true,
    default: { get: async () => ({ data: { data: request } }), post },
  }));
  jest.doMock('../../components/common/ImageViewerModal', () => ({ __esModule: true, default: () => null }));
  const Page = require('../PaymentCancelPage').default;
  render(<Page navigation={navigation} route={{ params: { quoteRequestId: 9 } }} />);
  await act(async () => {});
  fireEvent.click(screen.getByText('일정이 바뀌었어요'));
}

const cancelButton = () => screen.getByRole('button', { name: '예약 취소하기' });

describe('예약 취소 화면', () => {
  beforeEach(() => {
    post.mockReset();
    request = {
      quoteRequestId: 9,
      estimateId: 5,
      status: 'RESERVED',
      movingDate: '2999-01-01',
      payment: null,
      quotes: [{ quoteId: 1, partnerId: 2, companyName: '한결익스프레스', status: 'SELECTED', price: 500_000 }],
    };
  });

  it('연달아 눌러도 취소는 한 번만 요청하고 견적 내역으로 간다', async () => {
    post.mockResolvedValue({ data: { data: {} } });
    await show();
    const target = cancelButton();
    await act(async () => {
      target.click();
      target.click();
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(navigation.popTo).toHaveBeenCalledWith('EstimateDetail', { quoteRequestId: 9 });
  });

  it('실패하면 이유를 알리고 다시 취소할 수 있다', async () => {
    post.mockRejectedValue({ response: { data: { code: 'QUOTE-008', message: '업체가 먼저 취소했어요' } } });
    await show();
    await act(async () => {
      fireEvent.click(cancelButton());
    });
    expect(screen.getByText('업체가 먼저 취소했어요')).toBeTruthy();
    await act(async () => {
      fireEvent.click(cancelButton());
    });
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('취소하는 중에 화면을 떠나면 다른 화면으로 옮기지 않는다', async () => {
    let finish = (_: unknown) => {};
    post.mockImplementation(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
    await show();
    await act(async () => {
      fireEvent.click(cancelButton());
    });
    cleanup();
    await act(async () => finish({ data: { data: {} } }));
    expect(navigation.popTo).not.toHaveBeenCalled();
  });
});
