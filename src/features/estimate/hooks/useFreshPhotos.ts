import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { isExpired } from '../../../shared/lib/photoUrl';
import { useRetry } from '../../../shared/ui/RemotePhoto';
import type { InventoryImage } from '../../../domain/inventory/inventory';
import { getEstimate } from '../api/moveApi';

/** 작성 중인 견적의 사진 주소. 작성 내용은 오래 남아 있어 주소가 만료되면 서버에서 다시 받는다. */
export function useFreshPhotos(estimateId: number | null | undefined, images: InventoryImage[]) {
  const [fresh, setFresh] = useState<Record<number, string>>({});
  const refresh = useRetry(async () => {
    if (!estimateId) return;
    try {
      const estimate = await getEstimate(estimateId);
      setFresh(Object.fromEntries(estimate.images.map(({ imageId, imageUrl }) => [imageId, imageUrl])));
    } catch { /* 사진이 없어도 견적은 계속 작성할 수 있다. */ }
  });
  const urls = images.map(({ imageId, imageUrl }) => (imageId != null && fresh[imageId]) || imageUrl);

  const refreshExpired = useRef(() => {});
  refreshExpired.current = () => { if (urls.some(url => isExpired(url))) refresh(); };
  useFocusEffect(useCallback(() => refreshExpired.current(), []));

  return { urls, refresh };
}
