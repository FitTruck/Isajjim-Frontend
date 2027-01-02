import { type EstimateData, mapAiStatus } from '../api/estimateApi';
import type { RequestData } from '../../../domain/estimate/request';
import type { Quote, QuoteRequest, QuoteRequestStatus } from '../../../domain/quote/quote';
import { belongingsOf, belongingsText, dayText, district, vehicleText, wonText } from '../../../domain/moving/moveText';
import type { MoveStatus } from '../../../widgets/app-shell/Cards';
import { savedLocation } from '../../../domain/moving/moveDetails';
import { rowsFor, truckLabel } from '../../../domain/inventory/inventory';

export interface Move {
  estimate: EstimateData;
  /** 견적서로 보낸 가장 최근 견적 요청. 아직 요청하지 않았으면 없다. */
  request?: QuoteRequest;
}

export interface MoveSummary {
  from: string;
  to: string;
  date: string;
  belongings: string;
  vehicles: string;
}

type Draft = RequestData | null;

export const UNSET = '아직 정하지 않았어요';
const CLOSED = '견적 접수가 끝났어요';

export function joinMoves(estimates: EstimateData[], requests: QuoteRequest[]): Move[] {
  const latest = new Map<number, QuoteRequest>();
  for (const request of requests) {
    const previous = latest.get(request.estimateId);
    if (!previous || request.quoteRequestId > previous.quoteRequestId) latest.set(request.estimateId, request);
  }
  return [...estimates]
    .sort((a, b) => (b.createdDate ?? '').localeCompare(a.createdDate ?? '') || b.estimateId - a.estimateId)
    .map(estimate => ({ estimate, request: latest.get(estimate.estimateId) }));
}

const statuses = {
  OPEN: 'open', RESERVED: 'reserved', COMPLETED: 'completed', CANCELED: 'canceled',
} as const satisfies Record<QuoteRequestStatus, MoveStatus>;

export const statusOf = ({ request }: Move): MoveStatus => request ? statuses[request.status] : 'draft';

const countText = (items: { quantity: number }[]) => items.length ? belongingsText(items) : '';

/** 앱에만 있는 작성 내용. 업체에 보내지 않는 직접 추가한 상자는 서버의 이삿짐처럼 세지 않는다. */
export function draftSummary({ startLocation, endLocation, movingDate, loadPlan, analysisResult }: RequestData): MoveSummary {
  const entries = (analysisResult?.data.images ?? []).flatMap(image => image.furnitureList ?? []);
  return {
    from: district(startLocation?.address),
    to: district(endLocation?.address),
    date: dayText(movingDate),
    belongings: countText(rowsFor(entries.filter(entry => entry.quantity > 0 && entry.type !== 'box'), true)),
    vehicles: (loadPlan?.trucks ?? []).map(({ type, quantity }) => `${truckLabel(type)} ${quantity}대`).join(' · '),
  };
}

/** 주소와 날짜는 견적을 요청할 때 서버에 저장되므로, 요청 전에는 앱에 남은 작성 내용을 먼저 보여 준다. */
export function summaryOf({ estimate, request }: Move, draft?: Draft): MoveSummary {
  const saved: MoveSummary = {
    from: district(estimate.startLocation?.address),
    to: district(estimate.endLocation?.address),
    date: dayText(request?.movingDate ?? estimate.preferredMovingDate),
    belongings: countText(belongingsOf(estimate)),
    vehicles: vehicleText(estimate.items),
  };
  if (request || draft?.estimateId !== estimate.estimateId) return saved;
  const local = draftSummary(draft);
  return {
    from: local.from || saved.from,
    to: local.to || saved.to,
    date: local.date || saved.date,
    belongings: local.belongings || saved.belongings,
    vehicles: local.vehicles || saved.vehicles,
  };
}

export function dateLabel(status: MoveStatus) {
  if (status === 'reserved') return '이사 예정일';
  return status === 'completed' ? '이사한 날' : '이사 희망일';
}

/** 예약했던 업체의 견적. 취소된 예약도 포함한다. */
export const chosenQuote = (request?: QuoteRequest): Quote | undefined =>
  request?.quotes.find(({ status }) => status !== 'SENT');

function draftNote(move: Move, draft?: Draft) {
  const analysis = mapAiStatus(move.estimate.aiStatus);
  if (analysis === 'pending') return '분석 중';
  if (analysis === 'failed') return '분석 실패';
  const { from, to } = summaryOf(move, draft);
  return from && to ? '견적 요청 전' : '주소 입력 전';
}

export function listNote(move: Move, draft?: Draft) {
  const { request } = move;
  if (!request) return draftNote(move, draft);
  if (request.status === 'OPEN') {
    if (request.quotes.length) return `견적 ${request.quotes.length}개 도착`;
    return request.acceptingQuotes ? '견적을 기다리고 있어요' : CLOSED;
  }
  return chosenQuote(request)?.companyName ?? '';
}

export type PaymentState = 'confirming' | 'unpaid' | 'paid';

export function paymentState({ payment }: QuoteRequest): PaymentState {
  if (payment?.confirming) return 'confirming';
  return payment?.unpaidAmount === 0 ? 'paid' : 'unpaid';
}

const paymentNotes: Record<PaymentState, string> = {
  confirming: '결제 확인 중', unpaid: '결제 전', paid: '결제 완료',
};

export function detailNote(move: Move, draft?: Draft) {
  const { request } = move;
  if (!request) return draftNote(move, draft);
  switch (request.status) {
    case 'OPEN': return request.acceptingQuotes ? '최대 5개까지 받아요' : CLOSED;
    case 'RESERVED': return paymentNotes[paymentState(request)];
    case 'COMPLETED': return '';
    case 'CANCELED':
      if (request.canceledBy === 'CUSTOMER') return '내가 취소했어요';
      return request.canceledBy === 'PARTNER' ? '업체가 취소했어요' : '';
  }
}

export function paymentRows({ payment }: QuoteRequest, { price }: Quote) {
  const { paidAmount = 0, unpaidAmount = 0, refundAmount = 0 } = payment ?? {};
  const rows = [
    { label: '결제 금액', amount: paidAmount },
    { label: paidAmount ? '더 낼 금액' : '결제할 금액', amount: unpaidAmount },
    { label: '환불 금액 (처리 중 포함)', amount: refundAmount },
  ].filter(({ amount }) => amount > 0);
  return (rows.length ? rows : [{ label: '견적 금액', amount: price }])
    .map(({ label, amount }) => ({ label, value: wonText(amount) }));
}

const isAnalyzed = ({ aiStatus, images }: EstimateData) => aiStatus === 'COMPLETED' && images.length > 0;

export const canResume = ({ estimate, request }: Move) => !request && isAnalyzed(estimate);

/** 업체를 고르기 전에 고객이 취소한 견적서는 고쳐서 다시 요청할 수 있다. */
export const canRequestAgain = ({ estimate, request }: Move) =>
  request?.status === 'CANCELED' && request.canceledBy === 'CUSTOMER' && !chosenQuote(request) && isAnalyzed(estimate);

/** 이어서 작성할 내용. 앱에 남아 있는 같은 견적서의 입력은 서버 값으로 덮지 않는다. */
export function resumeData(estimate: EstimateData, draft: Draft): RequestData {
  const saved: RequestData = {
    estimateId: estimate.estimateId,
    analysisResult: { data: estimate },
    startLocation: savedLocation(estimate.startLocation),
    endLocation: savedLocation(estimate.endLocation),
    movingDate: estimate.preferredMovingDate,
  };
  if (draft?.estimateId !== estimate.estimateId) return saved;
  return { ...saved, ...draft, analysisResult: draft.analysisResult ?? saved.analysisResult };
}
