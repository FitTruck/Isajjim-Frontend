import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React, { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { QuoteRequest } from '../../../domain/quote/quote';

interface Sheet { title: string; confirm: string; cancel: string; onClose: () => void; onConfirm: () => Promise<void> }
const mockScreen: { states: unknown[]; cursor: number; press: Record<string, () => void>; sheet?: Sheet } = {
  states: [], cursor: 0, press: {},
};
const mockUseMove = jest.fn<() => object>();
const mockGet = jest.fn<(url: string) => Promise<unknown>>();
const mockPost = jest.fn<(url: string, body: object) => Promise<unknown>>();

// 정적 렌더는 상태를 버리므로 다시 그릴 때 이어지게 한다. 아래 자식들은 useState를 쓰지 않는 모형이다.
jest.mock('react', () => ({
  ...jest.requireActual<object>('react'),
  useState: (initial: unknown) => {
    const at = mockScreen.cursor++;
    if (!(at in mockScreen.states)) mockScreen.states[at] = initial;
    return [mockScreen.states[at], (value: unknown) => { mockScreen.states[at] = value; }];
  },
}));
jest.mock('react-native', () => ({ View: 'div', Text: 'span' }));
jest.mock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { get: mockGet, post: mockPost } }));
jest.mock('../model/EstimateContext', () => ({ useEstimate: () => ({ requestData: null }) }));
jest.mock('../hooks/useResume', () => ({ useResume: () => () => {} }));
jest.mock('../hooks/useMove', () => ({ useMove: mockUseMove }));
jest.mock('../../inventory/hooks/useHomeLoad', () => ({ useHomeLoad: () => ({ plan: null, calculating: false }) }));
jest.mock('../../../widgets/truck-preview/PackingPreview', () => ({ PackingPreview: () => null }));
jest.mock('../components/MoveCards', () => ({ SummaryCard: () => null, OfferCard: () => null, CompanyCard: () => null, PaymentCard: () => null }));
jest.mock('../components/PriceReceipt', () => ({ PriceReceipt: () => null }));
jest.mock('../../../shared/theme/typography', () => ({ font: () => undefined }));
jest.mock('../../../shared/ui/PageState', () => ({}));
jest.mock('../../../widgets/app-shell/MobileUI', () => ({ PrimaryButton: () => null }));
jest.mock('../../../shared/ui/Toast', () => ({ Toast: ({ message }: { message: string }) => message }));
jest.mock('../../../widgets/app-shell/Cards', () => ({
  CardScreen: ({ footer, children }: { footer: ReactNode; children: ReactNode }) =>
    require('react').createElement('div', null, footer, children),
  Card: () => null, Notice: () => null,
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => {
    mockScreen.press[label] = onPress;
    return null;
  },
}));
jest.mock('../../../shared/ui/AccountUI', () => ({ ActionSheet: (props: Sheet) => { mockScreen.sheet = props; return null; } }));

const EstimateDetailPage = require('../screens/EstimateDetailScreen').default;

const open = { quoteRequestId: 9, status: 'OPEN', movingDate: '2099-01-01', acceptingQuotes: true, quotes: [] } as unknown as QuoteRequest;
const canceled = { ...open, status: 'CANCELED' };
const navigation = { isFocused: () => true, popTo: jest.fn() };
const update = jest.fn(), reload = jest.fn();

function render(request = open) {
  Object.assign(mockScreen, { cursor: 0, press: {}, sheet: undefined });
  mockUseMove.mockReturnValue({
    move: { estimate: { estimateId: 1, images: [], items: [] }, request }, loading: false, failed: false, update, reload,
  });
  return renderToStaticMarkup(React.createElement(EstimateDetailPage, { navigation, route: { params: { quoteRequestId: 9 } } }));
}

function openSheet() {
  render();
  mockScreen.press['견적 요청 취소하기']();
  render();
  return mockScreen.sheet!;
}

beforeEach(() => {
  jest.resetAllMocks();
  mockScreen.states = [];
});

describe('견적 요청 취소', () => {
  it('확인하기 전에는 요청을 보내지 않는다', () => {
    const sheet = openSheet();
    expect(sheet).toMatchObject({ title: '견적 요청을 취소할까요?', confirm: '요청 취소하기', cancel: '닫기' });
    sheet.onClose();
    render();
    expect(mockScreen.sheet).toBeUndefined();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('확인하면 취소하고 내 견적으로 돌아간다', async () => {
    mockPost.mockResolvedValue({ data: { data: canceled } });
    await openSheet().onConfirm();
    expect(mockPost.mock.calls.map(([url]) => url)).toEqual(['/api/v1/quote-requests/9/cancel']);
    expect(mockPost.mock.calls[0][1]).toMatchObject({ expectedStatus: 'OPEN' });
    expect(update).toHaveBeenCalledWith(canceled);
    expect(navigation.popTo.mock.calls).toEqual([['MyEstimate']]);
  });

  it('실패하면 이유를 알리고 화면에 남는다', async () => {
    mockPost.mockRejectedValue(new Error('Network Error'));
    mockGet.mockResolvedValue({ data: { data: open } });
    await openSheet().onConfirm();
    expect(render()).toContain('견적 요청을 취소하지 못했어요');
    expect(mockScreen.sheet).toBeUndefined();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(navigation.popTo).not.toHaveBeenCalled();
  });

  it('다른 기기에서 예약돼 서버가 거절하면 이유를 알리고 최신 상태를 불러온다', async () => {
    const message = '현재 상태에서는 처리할 수 없습니다. 새로고침 후 다시 확인해주세요.';
    mockPost.mockRejectedValue({ response: { data: { code: 'QUOTE-008', message } } });
    mockGet.mockResolvedValue({ data: { data: { ...open, status: 'RESERVED' } } });
    await openSheet().onConfirm();
    expect(render()).toContain(message);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(navigation.popTo).not.toHaveBeenCalled();
  });

  it('그사이 예약됐으면 확인 창을 닫아 예약을 취소하지 못하게 한다', () => {
    openSheet();
    render({ ...open, status: 'RESERVED' });
    expect(mockScreen.sheet).toBeUndefined();
  });
});
