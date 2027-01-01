import { describe, expect, it, jest } from '@jest/globals';
import type { AiStatus, EstimateData, EstimateLocation } from '../../../api/estimateApi';
import type { RequestData } from '../../../context/EstimateContext';
import type { Quote, QuotePayment, QuoteRequest } from '../../../types/quote';

jest.mock('../../../api/axiosInstance', () => ({}));

const {
  canRequestAgain, canResume, chosenQuote, dateLabel, detailNote, draftSummary, joinMoves, listNote, paymentRows, paymentState,
  reservedNotice, resumeData, statusOf, summaryOf,
} = require('../moves') as typeof import('../moves');

const at = (address: string) => ({ address }) as EstimateLocation;

const estimate = (patch: Partial<EstimateData> = {}): EstimateData => ({
  estimateId: 1, aiStatus: 'COMPLETED', createdDate: '2026-11-01', items: [],
  images: [{ imageId: 1, imageUrl: 'https://photo/1', furnitureList: [
    { furnitureId: 1, label: 'SOFA', quantity: 2 }, { furnitureId: 2, label: 'TV', quantity: 1 },
  ] }],
  ...patch,
});

const quote = (patch: Partial<Quote> = {}): Quote => ({
  quoteId: 1, partnerId: 7, companyName: '한결익스프레스', status: 'SENT', price: 1150000, ...patch,
});

const request = (patch: Partial<QuoteRequest> = {}): QuoteRequest => ({
  quoteRequestId: 10, estimateId: 1, status: 'OPEN', movingDate: '2026-11-24', movingScale: 'SMALL',
  startArea: '서울 강남구', endArea: '서울 송파구', partnerCount: 3, expiresAt: '2026-11-02T10:00:00',
  acceptingQuotes: true, quotes: [], createdDate: '2026-11-01T10:00:00', ...patch,
});

const pay = (patch: Partial<QuotePayment> = {}): QuotePayment =>
  ({ paidAmount: 0, unpaidAmount: 0, refundAmount: 0, confirming: false, ...patch });

describe('견적서와 견적 요청 합치기', () => {
  it('요청이 여럿이면 순서와 상관없이 가장 최근 요청을 쓰고, 최근 견적서부터 보여 준다', () => {
    const estimates = [estimate(), estimate({ estimateId: 3 }), estimate({ estimateId: 2, createdDate: '2026-11-05' })];
    const moves = joinMoves(estimates, [
      request({ quoteRequestId: 12 }), request({ quoteRequestId: 11, status: 'CANCELED' }),
    ]);
    expect(moves.map(move => [move.estimate.estimateId, move.request?.quoteRequestId]))
      .toEqual([[2, undefined], [3, undefined], [1, 12]]);
    expect(moves.map(statusOf)).toEqual(['draft', 'draft', 'open']);
    expect(estimates.map(item => item.estimateId)).toEqual([1, 3, 2]);
  });
});

describe('작성 중인 견적의 문구', () => {
  const addressed = { startLocation: at('서울 강남구 역삼동 1'), endLocation: at('서울 송파구 잠실동 2') };
  it.each<[AiStatus, Partial<EstimateData>, string]>([
    ['PENDING', {}, '분석 중'], ['PROCESSING', addressed, '분석 중'], ['FAILED', {}, '분석 실패'],
    ['COMPLETED', {}, '주소 입력 전'], ['COMPLETED', { startLocation: addressed.startLocation }, '주소 입력 전'],
    ['COMPLETED', addressed, '견적 요청 전'],
  ])('%s %#', (aiStatus, patch, expected) => {
    const move = { estimate: estimate({ ...patch, aiStatus }) };
    expect(listNote(move)).toBe(expected);
    expect(detailNote(move)).toBe(expected);
  });

  it('앱에만 남은 같은 견적서의 주소를 반영하고 다른 견적서의 주소는 쓰지 않는다', () => {
    const draft: RequestData = {
      estimateId: 1, startLocation: at('서울 강남구 역삼동 1'), endLocation: at('서울 송파구 잠실동 2'), movingDate: '2026-11-24',
    };
    const move = { estimate: estimate() };
    expect(listNote(move, draft)).toBe('견적 요청 전');
    expect(summaryOf(move, draft)).toEqual({
      from: '역삼동', to: '잠실동', date: '11월 24일 화요일', belongings: '2종 · 3개', vehicles: '',
    });
    expect(listNote(move, { ...draft, estimateId: 2 })).toBe('주소 입력 전');
  });
});

describe('요청한 견적의 문구', () => {
  const cases: [Partial<QuoteRequest>, string, string][] = [
    [{}, '견적을 기다리고 있어요', '최대 5개까지 받아요'],
    [{ acceptingQuotes: false }, '견적 접수가 끝났어요', '견적 접수가 끝났어요'],
    [{ quotes: [quote(), quote({ quoteId: 2 })] }, '견적 2개 도착', '최대 5개까지 받아요'],
    [{ quotes: [quote(), quote({ quoteId: 2, dayBooked: true })] }, '견적 1개 도착', '최대 5개까지 받아요'],
    [{ quotes: [quote({ dayBooked: true })] }, '견적을 기다리고 있어요', '최대 5개까지 받아요'],
    [{ status: 'RESERVED', quotes: [quote({ status: 'SELECTED' })], payment: pay({ unpaidAmount: 1150000 }) }, '한결익스프레스', '결제 전'],
    [{ status: 'RESERVED', quotes: [quote({ status: 'SELECTED' })], payment: pay({ paidAmount: 1150000 }) }, '한결익스프레스', '결제 완료'],
    [{ status: 'COMPLETED', quotes: [quote({ status: 'COMPLETED' })] }, '한결익스프레스', ''],
    [{ status: 'CANCELED', canceledBy: 'PARTNER', quotes: [quote({ status: 'CANCELED' })] }, '한결익스프레스', '업체가 취소했어요'],
    [{ status: 'CANCELED', canceledBy: 'CUSTOMER' }, '', '내가 취소했어요'],
    [{ status: 'CANCELED', canceledBy: 'SYSTEM', quotes: [quote({ status: 'CANCELED' })] }, '한결익스프레스', '자동으로 취소됐어요'],
  ];
  it.each(cases)('%# %j', (patch, list, detail) => {
    const move = { estimate: estimate(), request: request(patch) };
    expect(listNote(move)).toBe(list);
    expect(detailNote(move)).toBe(detail);
  });

  it('요청한 날짜를 견적서 날짜와 앱의 작성 내용보다 먼저 쓴다', () => {
    const move = { estimate: estimate({ preferredMovingDate: '2026-12-01' }), request: request() };
    expect(summaryOf(move, { estimateId: 1, movingDate: '2026-12-25' }).date).toBe('11월 24일 화요일');
  });

  it('상태에 맞는 날짜 이름을 쓴다', () => {
    expect((['open', 'draft', 'canceled', 'reserved', 'completed'] as const).map(dateLabel))
      .toEqual(['이사 희망일', '이사 희망일', '이사 희망일', '이사 예정일', '이사한 날']);
  });
});

describe('결제 상태', () => {
  it('승인 확인 중이거나 결제 정보가 없으면 결제 완료로 보지 않는다', () => {
    expect(paymentState(request({ payment: pay({ confirming: true }) }))).toBe('confirming');
    expect(paymentState(request({ payment: null }))).toBe('unpaid');
    expect(paymentState(request({ payment: pay({ paidAmount: 100, unpaidAmount: 1 }) }))).toBe('unpaid');
  });

  it.each<[QuotePayment | null, string[]]>([
    [pay({ unpaidAmount: 1150000 }), ['결제할 금액 1,150,000원']],
    [pay({ paidAmount: 1150000 }), ['결제 금액 1,150,000원']],
    [pay({ paidAmount: 1000000, unpaidAmount: 150000 }), ['결제 금액 1,000,000원', '더 낼 금액 150,000원']],
    [pay({ refundAmount: 1150000 }), ['환불 금액 (처리 중 포함) 1,150,000원']],
    [null, ['견적 금액 1,150,000원']],
  ])('%j', (payment, expected) => {
    expect(paymentRows(request({ payment }), quote()).map(({ label, value }) => `${label} ${value}`)).toEqual(expected);
  });

  const unpaid = pay({ unpaidAmount: 1150000 });
  const paid = pay({ paidAmount: 1150000 });
  it.each<[string, Partial<QuoteRequest>, string]>([
    ['결제 기한', { payment: unpaid, paymentDueAt: '2026-11-23T18:00:00' }, '11월 23일 오후 6시까지 결제해 주세요'],
    ['기한이 없는 미결제', { payment: unpaid }, '이사 당일부터 이사 완료를 요청할 수 있어요'],
    ['이사 전 결제 완료', { payment: paid }, '이사 당일부터 이사를 완료할 수 있어요'],
    ['이사 당일 결제 완료', { payment: paid, movingDate: '2026-11-20' }, '이사가 끝나면'],
    ['자동 완료 예정', { payment: paid, autoCompleteAt: '2026-11-27T00:05:00' }, '11월 27일 오전 12시 5분까지 답이 없으면'],
    ['문제 접수', { payment: paid, issueReportedAt: '2026-11-24T10:00:00' }, '관리자가 확인하고 있어요'],
  ])('예약한 이사에 %s 안내를 보여 준다', (_, patch, expected) => {
    expect(reservedNotice(request({ status: 'RESERVED', ...patch }), '2026-11-20')).toContain(expected);
  });

  it('고르지 않은 견적은 예약한 업체로 보지 않는다', () => {
    expect(chosenQuote(request({ quotes: [quote()] }))).toBeUndefined();
    expect(chosenQuote()).toBeUndefined();
  });
});

describe('이어서 작성하기', () => {
  it('분석이 끝났고 아직 요청하지 않은 견적서만 이어서 작성한다', () => {
    expect(canResume({ estimate: estimate() })).toBe(true);
    expect(canResume({ estimate: estimate({ aiStatus: 'FAILED' }) })).toBe(false);
    expect(canResume({ estimate: estimate({ images: [] }) })).toBe(false);
    expect(canResume({ estimate: estimate(), request: request({ status: 'CANCELED' }) })).toBe(false);
  });

  it('업체를 고르기 전에 고객이 취소했거나 자동으로 취소된 견적서만 다시 요청한다', () => {
    const again = (patch: Partial<QuoteRequest>, saved: Partial<EstimateData> = {}) =>
      canRequestAgain({ estimate: estimate(saved), request: request({ status: 'CANCELED', canceledBy: 'CUSTOMER', ...patch }) });
    expect(again({})).toBe(true);
    expect(again({}, { images: [] })).toBe(false);
    expect(again({ status: 'OPEN', canceledBy: null })).toBe(false);
    expect(again({ canceledBy: 'SYSTEM', quotes: [quote({ status: 'CANCELED' })] })).toBe(true);
    expect(again({ canceledBy: 'PARTNER' })).toBe(false);
    expect(again({ quotes: [quote({ status: 'CANCELED' })] })).toBe(false);
    expect(canRequestAgain({ estimate: estimate() })).toBe(false);
  });

  it('앱에 입력한 주소와 분석 결과를 서버 값으로 덮지 않는다', () => {
    const saved = estimate({ startLocation: at('서버 주소'), preferredMovingDate: '2026-12-01' });
    const typed: RequestData = { estimateId: 1, startLocation: at('입력한 주소') };
    expect(resumeData(saved, typed)).toMatchObject({
      startLocation: { address: '입력한 주소' }, movingDate: '2026-12-01', analysisResult: { data: saved },
    });
    expect(resumeData(saved, null).images).toBeUndefined();
    // 서버가 보내지 않은 항목은 고객이 모른다고 답한 것이다.
    expect(resumeData(saved, null).startLocation).toMatchObject({ roomSize: null, elevator: null, parking: null });
    const edited: RequestData = { ...typed, analysisResult: { data: { images: [] } } };
    expect(resumeData(saved, edited).analysisResult).toBe(edited.analysisResult);
    expect(resumeData(saved, { ...typed, estimateId: 2 })).toEqual(resumeData(saved, null));
  });
});

it('방금 요청한 내용은 직접 추가한 상자를 빼고 센다', () => {
  expect(draftSummary({
    startLocation: at('서울 강남구 역삼동 1'),
    analysisResult: { data: { images: [{ imageUrl: '', furnitureList: [
      { furnitureId: 1, label: 'SOFA', quantity: 2 }, { furnitureId: 2, label: 'TV', quantity: 0 },
      { furnitureId: 'added-1', label: 'BOX', type: 'box', quantity: 3 },
    ] as never }] } },
    loadPlan: { trucks: [{ type: '5ton', quantity: 1 }] } as never,
  })).toEqual({ from: '역삼동', to: '', date: '', belongings: '1종 · 2개', vehicles: '5톤 트럭 1대' });
});
