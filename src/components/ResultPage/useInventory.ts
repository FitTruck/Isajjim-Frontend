import { useMemo, useState } from 'react';
import api from '../../api/axiosInstance';
import { useEstimate } from '../../context/EstimateContext';
import type { BoxType } from '../../packing/boxSpecs';
import { useFreshPhotos } from '../EstimatePage/useFreshPhotos';
import { addedBox, type Entry, type InventoryImage, type LoadPlan, type Row, rowsFor, truckLabel } from './inventory';

const NO_IMAGES: InventoryImage[] = [];

/** 분석한 이삿짐과 그 수정. 짐이 바뀌면 전에 계산한 트럭은 버린다. */
export function useInventory() {
  const { requestData, setRequestData } = useEstimate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const estimateId = requestData?.estimateId;
  const boxType = requestData?.boxType;
  const images = requestData?.analysisResult?.data?.images ?? NO_IMAGES;
  const entries = useMemo(() => images.flatMap(img => img.furnitureList ?? []), [images]);
  const { urls: photoUrls, refresh: refreshPhotos } = useFreshPhotos(estimateId, images);

  function updateImages(change: (image: InventoryImage, index: number) => InventoryImage) {
    setRequestData(prev => {
      if (prev?.estimateId !== estimateId || !prev?.analysisResult) return prev;
      const original = prev.analysisResult;
      const next: InventoryImage[] = original.data.images.map(change);
      const items = next.flatMap(img => img.furnitureList ?? []).filter(entry => entry.quantity > 0);
      return {
        ...prev,
        analysisResult: { ...original, data: { ...original.data, images: next } },
        items: rowsFor(items, true).map(({ name, quantity }) => ({ name, quantity })),
        loadPlan: undefined,
        truckInfo: null,
      };
    });
  }

  function patchEntries(targets: Entry[], patch: Partial<Entry>) {
    const ids = new Set(targets.map(entry => entry.furnitureId));
    updateImages(img => ({
      ...img,
      furnitureList: (img.furnitureList ?? []).map(entry =>
        ids.has(entry.furnitureId) ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  async function changeQuantity(row: Row, delta: number) {
    if (busy || !estimateId) return;
    const target = row.entries.find(e => (delta > 0 ? e.quantity < 100 : e.quantity > 0));
    if (!target) return;
    const { furnitureId } = target;
    const quantity = target.quantity + delta;
    setError('');
    try {
      if (typeof furnitureId === 'number') {
        setBusy(true);
        const { data } = await api.patch(`/api/v1/estimates/${estimateId}/furniture`, { furnitureId, quantity });
        if (data?.code && data.code !== 'OK') throw new Error('Quantity rejected');
      }
      patchEntries([target], { quantity });
    } catch {
      setError('수량을 변경하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  function addBox(photoIndex: number) {
    const box = addedBox(boxType);
    updateImages((img, index) =>
      index === photoIndex ? { ...img, furnitureList: [...(img.furnitureList ?? []), box] } : img,
    );
    return box.furnitureId;
  }

  function changeBox(type?: BoxType) {
    if (type === boxType) return;
    setRequestData(prev =>
      prev && prev.estimateId === estimateId ? { ...prev, boxType: type, loadPlan: undefined, truckInfo: null } : prev,
    );
  }

  function rememberPlan(estimate: LoadPlan) {
    const truckInfo = {
      type: estimate.trucks.map(t => truckLabel(t.type)).join(' + '),
      quantity: estimate.trucks.reduce((sum, truck) => sum + truck.quantity, 0),
    };
    setRequestData(prev =>
      prev && prev.estimateId === estimateId ? { ...prev, loadPlan: estimate, truckInfo } : prev,
    );
  }

  return {
    images,
    photoUrls,
    refreshPhotos,
    entries,
    busy,
    error,
    hasBoxes: entries.some(entry => entry.type === 'box'),
    renamed: entries.some(entry => entry.displayName),
    patchEntries,
    changeQuantity,
    addBox,
    changeBox,
    rememberPlan,
  };
}

export type Inventory = ReturnType<typeof useInventory>;
