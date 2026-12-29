import api from './axiosInstance';
import type { FurnitureEvidence } from '../types/observation';

export interface FurnitureItem {
  furnitureId: number;
  label: string;
  fixedFixture?: boolean;
  type?: string | null;
  quantity: number;
  centerX?: number;
  centerY?: number;
  width?: number;
  height?: number;
  depth?: number;
  evidence?: FurnitureEvidence;
}

export interface EstimateImage {
  imageId: number;
  imageUrl: string;
  furnitureList: FurnitureItem[];
}

export interface EstimateTruckItem {
  category: string;
  itemType: string;
  quantity: number;
}

export interface EstimateLocation {
  address: string;
  detailAddress: string;
  buildingType: string;
  roomSize: string;
  floor: string;
  elevator: boolean;
  ladderTruck: string;
  roomType: string;
  duplex: boolean;
  groundStair: boolean;
  parking: boolean;
}

export type AiStatus = 'PENDING' | 'PROCESSING' | 'FAILED' | 'ACTIVE' | 'MOVING' | 'COMPLETED' | 'CANCELLED';

export interface EstimateData {
  estimateId: number;
  aiStatus: AiStatus;
  progress?: { completed: number; total: number };
  createdDate?: string;
  startLocation?: EstimateLocation;
  endLocation?: EstimateLocation;
  preferredMovingDate?: string;
  images: EstimateImage[];
  items: EstimateTruckItem[];
}

export const getEstimates = async (): Promise<EstimateData[]> => {
  const res = await api.get('/api/v1/estimates');
  return res.data?.data?.items ?? [];
};

export async function updateFurnitureQuantity(estimateId: number, furnitureId: number, quantity: number) {
  const { data } = await api.patch(`/api/v1/estimates/${estimateId}/furniture`, { furnitureId, quantity });
  if (data?.code && data.code !== 'OK') throw new Error('Quantity rejected');
}

export function mapAiStatus(aiStatus: AiStatus) {
  const map = {
    PENDING: 'pending',
    PROCESSING: 'pending',
    FAILED: 'failed',
    ACTIVE: 'active',
    MOVING: 'moving',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
  } as const satisfies Record<AiStatus, string>;
  return map[aiStatus] ?? 'pending';
}

export function formatTruckType(itemType: string): string {
  const map: Record<string, string> = {
    TRUCK_1_TON: '1톤 트럭',
    TRUCK_2_5_TON: '2.5톤 트럭',
    TRUCK_5_TON: '5톤 트럭',
  };
  return map[itemType] ?? itemType;
}
