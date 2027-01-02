import type { InventoryImage } from '../../../domain/inventory/inventory';

export function entriesByPhoto<T extends InventoryImage>(images: readonly T[]): T[] {
  const views: T[] = images.map(image => ({ ...image, furnitureList: [] }));
  const byId = new Map(views.map(image => [image.imageId, image]));
  const entries = images.flatMap((image, i) =>
    (image.furnitureList ?? []).map(entry => ({ entry, owner: views[i] })));
  const detected = entries.filter(({ entry }) => entry.type !== 'box');
  const manual = entries.filter(({ entry }) => entry.type === 'box');
  [...detected, ...manual].forEach(({ entry, owner }, index) => {
    const numbered = { ...entry, photoNumber: index + 1 };
    owner.furnitureList.push(numbered);
    for (const view of entry.evidence?.observations ?? []) {
      if (view.imageId === owner.imageId) continue;
      byId.get(view.imageId)?.furnitureList.push({ ...numbered, centerX: view.centerX, centerY: view.centerY });
    }
  });
  return views;
}
