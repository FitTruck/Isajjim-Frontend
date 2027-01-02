import { describe, expect, it } from '@jest/globals';
import { emptyPhotoNotice } from '../lib/emptyPhotos';
import type { InventoryImage } from '../../../domain/inventory/inventory';
import { entriesByPhoto } from '../lib/observations';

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

  it('counts belongings the server stores under another photo', () => {
    const sofa = { furnitureId: 1, label: 'SOFA', type: null, quantity: 1, evidence: { objectId: '1:0', observations: [
      { imageId: 1, measurementStatus: 'MEASURED' }, { imageId: 2, measurementStatus: 'MEASURED' },
    ] } };
    const images = [1, 2, 3].map(imageId => ({
      imageId, imageUrl: 'https://photo', furnitureList: imageId === 1 ? [sofa] : [],
    })) as InventoryImage[];
    expect(emptyPhotoNotice(entriesByPhoto(images))).toContain('사진 3장 중 3번째 사진에서');
  });
});
