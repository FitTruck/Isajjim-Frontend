import api from '../../../shared/api/axiosInstance';
import { type EstimateData, getEstimates } from './estimateApi';
import { errorCode, getQuoteRequest, getQuoteRequests, requestQuotes } from './quoteApi';
import type { RequestData } from '../../../domain/estimate/request';
import { estimateItems, locationPayload } from '../../../domain/moving/moveDetails';
import { joinMoves, type Move } from '../lib/moves';

export type MoveTarget = { estimateId: number } | { quoteRequestId: number };

export const getEstimate = async (id: number): Promise<EstimateData> =>
  (await api.get(`/api/v1/estimates/${id}`)).data.data;

/** 견적 요청을 읽지 못하면 진행 상태를 알 수 없으므로 전체가 실패한다. */
export async function loadMoves(): Promise<Move[]> {
  const [estimates, requests] = await Promise.all([getEstimates(), getQuoteRequests()]);
  return joinMoves(estimates, requests);
}

export async function loadMove(target: MoveTarget): Promise<Move> {
  if ('quoteRequestId' in target) {
    const request = await getQuoteRequest(target.quoteRequestId);
    return { estimate: await getEstimate(request.estimateId), request };
  }
  const { estimateId } = target;
  const [estimate, requests] = await Promise.all([getEstimate(estimateId), getQuoteRequests(estimateId)]);
  return joinMoves([estimate], requests)[0];
}

const ALREADY_REQUESTED = ['QUOTE-006', 'QUOTE-010'];

/** 이사 정보를 저장하고 견적을 요청한다. 이미 요청한 견적서라 이번 내용을 저장하지 않았으면 false. */
export async function submitMove(
  { estimateId, movingDate, startLocation, endLocation, loadPlan }: RequestData,
): Promise<boolean> {
  if (!estimateId || !loadPlan) throw new Error('Incomplete move');
  const path = `/api/v1/estimates/${estimateId}`;
  try {
    const details = await api.patch(path, {
      date: movingDate, startLocation: locationPayload(startLocation), endLocation: locationPayload(endLocation),
    });
    if (details.data?.code && details.data.code !== 'OK') throw new Error('Estimate rejected');
    const items = await api.patch(`${path}/items`, { items: estimateItems(loadPlan) });
    if (items.data?.code && items.data.code !== 'OK') throw new Error('Items rejected');
    await requestQuotes(estimateId);
    return true;
  } catch (error) {
    if (ALREADY_REQUESTED.includes(errorCode(error) ?? '')) return false;
    throw error;
  }
}
