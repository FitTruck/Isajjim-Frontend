import { cancelQuoteRequest, getQuoteRequest } from '../api/quoteApi';
import type { QuoteRequest } from '../../../domain/quote/quote';

const REASON = '업체를 고르기 전에 취소했어요';

export async function cancelOpenRequest(id: number): Promise<QuoteRequest> {
  try {
    return await cancelQuoteRequest(id, REASON, 'OPEN');
  } catch (failure) {
    // 응답만 놓쳤을 수 있으므로 실제로 취소됐는지 확인한다.
    const latest = await getQuoteRequest(id).catch(() => undefined);
    if (latest?.status === 'CANCELED') return latest;
    throw failure;
  }
}
