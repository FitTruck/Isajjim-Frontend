import type { ClothingAmount } from '../types/observation';
import type { BoxType } from './boxSpecs';

interface Bundle {
  sourceId: number | string;
  quantity: number;
  prediction: ClothingAmount;
}

// Model output is the number of closed boxes plus the height fraction of the last one.
// Keep these estimates separate from measured, weight-constrained solid objects.
export function packClothing(bundles: readonly Bundle[], type: BoxType) {
  const boxes: { sourceId: Bundle['sourceId']; fraction: number }[][] = [];
  const missing = new Set<Bundle['sourceId']>();
  const models = new Set<string>();
  let amount = 0;
  for (const { sourceId, quantity, prediction } of bundles) {
    const perBundle = type === 'DAN_PLASTIC_BOX_5' ? prediction.dan5 : prediction.post5;
    if (quantity === 0) continue;
    if (!perBundle || !Number.isFinite(perBundle) || perBundle < 1e-6 || perBundle > 100
        || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 100) {
      missing.add(sourceId);
      continue;
    }
    models.add(prediction.model);
    // Use millionths, matching AI serialization. Avoid an extra box for 0.1 + 0.2 + 0.7.
    const end = amount + Math.round(perBundle * 1e6) * quantity;
    while (amount < end) {
      const index = Math.floor(amount / 1e6);
      const next = Math.min(end, (index + 1) * 1e6);
      (boxes[index] ??= []).push({ sourceId, fraction: (next - amount) / 1e6 });
      amount = next;
    }
  }
  return { boxes, amount: amount / 1e6, models: [...models], missing: [...missing] };
}
