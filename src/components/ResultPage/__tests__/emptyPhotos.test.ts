import { describe, expect, it } from '@jest/globals';
import { emptyPhotoNotice } from '../emptyPhotos';
import type { InventoryImage } from '../inventory';

const photo = (...quantities: number[]) => ({
  imageUrl: 'https://photo', furnitureList: quantities.map((quantity, furnitureId) => ({ furnitureId, quantity })),
}) as InventoryImage;

describe('emptyPhotoNotice', () => {
  it('says nothing when every photo has belongings', () => {
    expect(emptyPhotoNotice([photo(1), photo(2, 1)])).toBeNull();
    expect(emptyPhotoNotice([])).toBeNull();
  });

  it('names the photos without belongings by their position', () => {
    expect(emptyPhotoNotice([photo(), photo(1), photo()])).toContain('사진 3장 중 1, 3번째 사진에서');
  });

  it('suggests new photos when nothing was found at all', () => {
    expect(emptyPhotoNotice([photo()])).toContain('다시 올리거나');
  });

  it('does not count a photo whose belongings the user removed', () => {
    expect(emptyPhotoNotice([photo(0), photo(1)])).toBeNull();
  });

  it('treats a missing list as empty', () => {
    expect(emptyPhotoNotice([{ imageUrl: 'https://photo' } as InventoryImage, photo(1)])).toContain('1번째');
  });
});
