import { InventoryImage } from './inventory';

/**
 * A photo the AI could not read comes back like an empty room, with no belongings.
 * Tell the user which photos those are so nothing is left out of the estimate unnoticed.
 */
export function emptyPhotoNotice(images: InventoryImage[]): string | null {
  const empty = images.flatMap((image, index) => image.furnitureList?.length ? [] : [index + 1]);
  if (!empty.length) return null;
  if (empty.length === images.length) return '사진에서 짐을 찾지 못했어요. 밝고 선명한 사진으로 다시 올리거나 짐을 직접 추가해 주세요.';
  return `사진 ${images.length}장 중 ${empty.join(', ')}번째 사진에서 짐을 찾지 못했어요. 빠진 짐이 있으면 직접 추가해 주세요.`;
}
