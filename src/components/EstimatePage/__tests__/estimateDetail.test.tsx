import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EstimateData } from '../../../api/estimateApi';
import type { QuoteRequest } from '../../../types/quote';
import type { Move } from '../moves';

const mockState: { move?: Move; failed: boolean } = { failed: false };
let mockLoad: { plan: object | null; calculating: boolean };
jest.mock('react-native', () => require('react-native-web/dist/cjs'));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native-web/dist/cjs').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native-web/dist/cjs').View }));
jest.mock('../../../api/axiosInstance', () => ({}));
jest.mock('../../Home/useHomeLoad', () => ({ useHomeLoad: () => mockLoad }));
jest.mock('../../ResultPage/PackingPreview', () => ({
  PackingPreview: () => require('react').createElement('p', null, '3D 배치 그림'),
}));
jest.mock('../../common/Icon', () => ({ Icon: () => null }));
jest.mock('../../common/ImageViewerModal', () => () => null);
jest.mock('../../common/MobileUI', () => {
  const { Text } = require('react-native-web/dist/cjs');
  const { createElement } = require('react');
  return {
    brand: '#FF480E',
    PrimaryButton: ({ label, disabled }: { label: string; disabled?: boolean }) =>
      createElement(Text, null, `[${label}]${disabled ? ' 비활성' : ''}`),
    MobileHeader: ({ title }: { title: string }) => createElement(Text, null, title),
  };
});
jest.mock('../../../context/EstimateContext', () => ({ useEstimate: () => ({ requestData: null }) }));
jest.mock('../useResume', () => ({ useResume: () => () => {} }));
jest.mock('../useMove', () => ({ useMove: () => ({ ...mockState, loading: false }) }));

const EstimateDetailPage = require('../../../Pages/EstimateDetailPage').default;

const estimate: EstimateData = {
  estimateId: 1, aiStatus: 'COMPLETED', items: [{ category: 'TRUCK', itemType: 'TRUCK_1_TON', quantity: 1 }],
  images: [{ imageId: 1, imageUrl: 'https://photo/1', furnitureList: [{ furnitureId: 1, label: 'SOFA', quantity: 1 }] }],
};
const booked = (patch: Partial<QuoteRequest>, quote = {}): QuoteRequest => ({
  quoteRequestId: 10, estimateId: 1, status: 'RESERVED', movingDate: '2026-11-24', movingScale: 'SMALL',
  startArea: '', endArea: '', partnerCount: 1, expiresAt: '', acceptingQuotes: false, createdDate: '',
  quotes: [{ quoteId: 1, partnerId: 7, companyName: '한결익스프레스', status: 'SELECTED', price: 1000, ...quote }],
  payment: { paidAmount: 0, unpaidAmount: 1000, refundAmount: 0, confirming: false }, ...patch,
});
const paid = { paidAmount: 1000, unpaidAmount: 0, refundAmount: 0, confirming: false };

function render(move?: Move, failed = false, params: object = { estimateId: 1 }) {
  Object.assign(mockState, { move, failed });
  const route = { params };
  return renderToStaticMarkup(React.createElement(EstimateDetailPage, { navigation: {}, route }));
}

describe('견적 상세', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 10, 23, 12));
    mockLoad = { plan: null, calculating: false };
  });
  afterEach(() => { jest.useRealTimers(); });

  it('결제 전에는 결제하기를, 결제 뒤에는 이사 완료를 보여 준다', () => {
    const unpaid = render({ estimate, request: booked({}) });
    expect(unpaid).toContain('[결제하기]');
    expect(unpaid).toContain('예약 취소하기');
    expect(unpaid).not.toMatch(/>이사 완료<|\[이사 완료\]/);
    const done = render({ estimate, request: booked({ payment: paid }) });
    expect(done).toContain('[이사 완료]');
    expect(done).toContain('[이사 완료] 비활성');
    expect(done).toContain('결제 취소하기');
    expect(done).not.toContain('[결제하기]');
  });

  it('이사 당일부터 취소 대신 앱 결제 미지원 예약의 완료를 요청할 수 있다', () => {
    jest.setSystemTime(new Date(2026, 10, 24, 0));
    const unpaid = render({ estimate, request: booked({}) });
    expect(unpaid).toContain('[결제하기]');
    expect(unpaid).not.toContain('취소하기');
    expect(unpaid).toContain('>이사 완료<');
    const done = render({ estimate, request: booked({ payment: paid }) });
    expect(done).toContain('[이사 완료]');
    expect(done).not.toMatch(/비활성|취소하기/);
  });

  it('이사 당일이라도 일부만 결제했다면 잔액을 결제해야 한다', () => {
    jest.setSystemTime(new Date(2026, 10, 24, 12));
    const payment = { ...paid, paidAmount: 600, unpaidAmount: 400 };
    const partial = render({ estimate, request: booked({ payment }) });
    expect(partial).toContain('[결제하기]');
    expect(partial).not.toMatch(/취소하기|>이사 완료<|\[이사 완료\]/);
  });

  it('승인을 확인하는 동안에는 다시 결제하거나 완료할 수 없다', () => {
    const html = render({ estimate, request: booked({ payment: { ...paid, confirming: true } }) });
    expect(html).toContain('[결제 상태 다시 확인]');
    expect(html).not.toMatch(/\[결제하기\]|\[이사 완료\]/);
  });

  it('업체가 요청한 금액 변경을 예약 중에만 보여 준다', () => {
    const proposal = { proposedPrice: 2000, proposedReason: '짐이 늘었어요' };
    const html = render({ estimate, request: booked({}, proposal) });
    expect(html).toContain('2,000원');
    expect(html).toContain('이유: 짐이 늘었어요');
    expect(html).toContain('[금액 변경 요청 확인]');
    expect(html).not.toContain('[결제하기]');
    const reduction = render({ estimate, request: booked({ payment: paid }, { proposedPrice: 800 }) });
    expect(reduction).toContain('[금액 변경 요청 확인]');
    expect(reduction).not.toContain('[이사 완료]');
    expect(render({ estimate, request: booked({ status: 'CANCELED' }, { ...proposal, status: 'CANCELED' }) }))
      .not.toContain('2,000원');
  });

  it('끝난 이사는 버튼 없이 사진과 이삿짐, 취소 이유를 보여 준다', () => {
    for (const status of ['COMPLETED', 'CANCELED'] as const) {
      const html = render({ estimate, request: booked({ status, cancelReason: '일정 변경' }, { status }) });
      expect(html).toContain('올린 사진');
      expect(html).toContain('이삿짐 정보');
      expect(html).not.toMatch(/\[|채팅하기|취소하기/);
      expect(html.includes('취소 이유: 일정 변경')).toBe(status === 'CANCELED');
    }
  });

  it('지난 견적에도 3D 배치 그림을 보여 주고, 그릴 수 없으면 자리를 비우지 않는다', () => {
    const move = { estimate, request: booked({ status: 'COMPLETED' }) };
    expect(render(move)).not.toMatch(/3D 배치 그림|예상 적재 모습/);
    mockLoad = { plan: null, calculating: true };
    expect(render(move)).toContain('예상 적재 모습');
    mockLoad = { plan: { packing: { trucks: [{}] } }, calculating: false };
    expect(render(move)).toContain('3D 배치 그림');
    mockLoad = { plan: { packing: { trucks: [] } }, calculating: false };
    expect(render(move)).not.toContain('3D 배치 그림');
  });

  it('도착한 견적마다 금액과 채팅하기를 보여 준다', () => {
    const html = render({ estimate, request: booked({ status: 'OPEN', acceptingQuotes: true }, { status: 'SENT' }) });
    expect(html).toContain('도착한 견적');
    expect(html).toContain('1,000원');
    expect(html).toContain('채팅하기');
    expect(html).not.toContain('결제 정보');
  });

  it('그날 예약할 수 없는 업체의 견적은 표시하고 뒤에 보여 준다', () => {
    const offer = booked({}).quotes[0];
    const html = render({ estimate, request: booked({ status: 'OPEN', quotes: [
      { ...offer, status: 'SENT', dayBooked: true },
      { ...offer, quoteId: 2, companyName: '하늘이사', status: 'SENT' },
    ] }) });
    expect(html.split('예약 불가')).toHaveLength(2);
    expect(html.indexOf('하늘이사')).toBeLessThan(html.indexOf('한결익스프레스'));
  });

  it('업체를 고르기 전에만 견적 요청을 취소할 수 있다', () => {
    const waiting = { status: 'OPEN', acceptingQuotes: true } as const;
    for (const request of [booked(waiting, { status: 'SENT' }), booked({ ...waiting, quotes: [] })]) {
      const html = render({ estimate, request });
      expect(html).toContain('견적 요청 취소하기');
      expect(html).not.toMatch(/예약 취소하기|결제 취소하기/);
    }
    expect(render({ estimate, request: booked({}) })).not.toContain('견적 요청 취소하기');
  });

  it('업체를 고르기 전에 취소한 견적은 이어서 작성할 수 있다', () => {
    const canceled = booked({ status: 'CANCELED', canceledBy: 'CUSTOMER', quotes: [] });
    expect(render({ estimate, request: canceled })).toContain('[이어서 작성하기]');
    // 알림으로 연 지난 요청은 이미 다시 요청한 견적일 수 있다.
    expect(render({ estimate, request: canceled }, false, { quoteRequestId: 10 })).not.toContain('이어서 작성하기');
    const reservation = booked({ status: 'CANCELED', canceledBy: 'CUSTOMER' }, { status: 'CANCELED' });
    expect(render({ estimate, request: reservation })).not.toContain('이어서 작성하기');
  });

  it('처음부터 읽지 못하면 오류를, 보던 내용이 있으면 내용과 안내를 함께 보여 준다', () => {
    expect(render(undefined, true)).toContain('견적을 불러오지 못했어요');
    const stale = render({ estimate, request: booked({}) }, true);
    expect(stale).toContain('최신 상태를 불러오지 못했어요');
    expect(stale).toContain('한결익스프레스');
  });
});
