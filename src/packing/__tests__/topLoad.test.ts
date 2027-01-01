import { describe, expect, it } from '@jest/globals';
import { addedBox, truckEstimate } from '../../components/ResultPage/inventory';

const item = (label: string, type?: string) =>
  ({ furnitureId: 'f', label, type, width: 1600, depth: 2700, height: 700, quantity: 1 });
const riders = (label: string, quantity: number, extra = {}) => {
  const plan = truckEstimate([{ ...item(label), ...extra }, { ...addedBox('BOX_5'), quantity }], 'BOX_5');
  return plan.packing.trucks.flatMap(t => t.placements).filter(p => p.y > 0);
};

describe('가구 위에 박스 싣기', () => {
  it.each([
    'BUNK_BED', 'DRAWER', 'WARDROBE', 'BOOKCASE', 'PIANO', 'OVEN', 'AUTOMATIC_WASHER',
  ])('%s 위에는 22kg까지만 싣는다', label => {
    const loaded = riders(label, 2);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.reduce((sum, p) => sum + p.weightG!, 0)).toBeLessThanOrEqual(22000);
    expect(riders(label, 1, { maxTopLoadG: 0 })).toHaveLength(0);
  });

  it('통째로 싣는 침대 위에는 22kg까지 싣고, 나눠 실은 침대 위에는 싣지 않는다', () => {
    expect(riders('BED', 2, { transportChoice: 'WHOLE' }).reduce((sum, p) => sum + p.weightG!, 0)).toBe(22000);
    expect(riders('BED', 2)).toHaveLength(0);
  });

  it.each([
    ['REFRIGERATOR', undefined], ['SOFA', undefined], ['CHAIR', undefined],
    ['CRIB', undefined], ['WARDROBE', 'SYSTEM_HANGER'],
  ])('%s %s 위에는 싣지 않는다', (label, type) => {
    expect(riders(label, 1, { type })).toHaveLength(0);
  });
});
