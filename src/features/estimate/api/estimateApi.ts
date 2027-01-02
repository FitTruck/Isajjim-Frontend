import api from '../../../shared/api/axiosInstance';
import type { EstimateData } from '../../../domain/estimate/estimate';
export * from '../../../domain/estimate/estimate';

export const getEstimates = async (): Promise<EstimateData[]> => {
  const res = await api.get('/api/v1/estimates');
  return res.data?.data?.items ?? [];
};
