import api from './axiosInstance';
import type { PaymentOrder, QuoteRequest } from '../types/quote';

const base = '/api/v1/quote-requests';
const PAGE_SIZE = 100;

export const requestQuotes = async (estimateId: number): Promise<QuoteRequest> =>
  (await api.post(`/api/v1/estimates/${estimateId}/quote-requests`)).data.data;

export async function getQuoteRequests(estimateId?: number): Promise<QuoteRequest[]> {
  const requests: QuoteRequest[] = [];
  for (let page = 0; ; page++) {
    const { content, totalPages } = (await api.get(base, { params: { estimateId, page, size: PAGE_SIZE } })).data.data;
    requests.push(...content);
    if (!content.length || !totalPages || page + 1 >= totalPages) return requests;
  }
}

export const getQuoteRequest = async (id: number): Promise<QuoteRequest> =>
  (await api.get(`${base}/${id}`)).data.data;

/** 업체를 고르면 예약이 확정된다. 보던 금액과 다르면 QUOTE-009로 거절된다. */
export const selectQuote = async (id: number, quoteId: number, price: number): Promise<QuoteRequest> =>
  (await api.post(`${base}/${id}/select`, { quoteId, price })).data.data;

/** 화면에서 본 상태를 함께 보내면, 그사이 상태가 바뀌었을 때 취소하지 않고 QUOTE-008로 거절된다. */
export const cancelQuoteRequest = async (
  id: number, reason: string, expectedStatus?: QuoteRequest['status'],
): Promise<QuoteRequest> =>
  (await api.post(`${base}/${id}/cancel`, { reason, expectedStatus })).data.data;

export const answerPriceChange = async (id: number, price: number, accepted: boolean): Promise<QuoteRequest> =>
  (await api.post(`${base}/${id}/price-change/answer`, { price, accepted })).data.data;

export const completeMove = async (id: number): Promise<QuoteRequest> =>
  (await api.post(`${base}/${id}/complete`)).data.data;

/** 관리자가 확인할 때까지 이사가 자동으로 완료되지 않는다. */
export const reportIssue = async (id: number, detail: string): Promise<QuoteRequest> =>
  (await api.post(`${base}/${id}/issue`, { detail })).data.data;

export const createPayment = async (id: number): Promise<PaymentOrder> =>
  (await api.post(`${base}/${id}/payments`)).data.data;

export const confirmPayment = async (
  id: number, payment: { paymentKey: string; orderId: string; amount: number },
): Promise<void> => {
  await api.post(`${base}/${id}/payments/confirm`, payment);
};

interface ApiFailure {
  response?: { data?: { code?: string; message?: string } };
}

export const errorCode = (error: unknown) => (error as ApiFailure)?.response?.data?.code;

/** 서버가 이유를 알려 준 업무 오류(QUOTE-, PAYMENT-)만 그대로 보여 준다. */
export function quoteErrorText(error: unknown, fallback: string) {
  const { code, message } = (error as ApiFailure)?.response?.data ?? {};
  return message && /^(QUOTE|PAYMENT)-/.test(code ?? '') ? message : fallback;
}
