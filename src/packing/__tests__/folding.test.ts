import { describe, expect, it } from '@jest/globals';
import { BOX_SPECS } from '../boxSpecs';
import { foldCurtain, textilePlan } from '../folding';

const dan = BOX_SPECS.DAN_PLASTIC_BOX_5.innerMm;
const post = BOX_SPECS.BOX_5.innerMm;
const blanket = { width: 2000, depth: 1500, height: 10 };

describe('사진에서 찾은 침구와 커튼의 접기·포장', () => {
  it('펼친 담요를 단프라에는 네 번, 우체국에는 다섯 번 접어 담는다', () => {
    const original = Object.freeze({ ...blanket });
    const first = textilePlan('BLANKET', original, dan);
    expect(first).toEqual({
      sizeMm: { width: 500, depth: 375, height: 160 }, folded: true, fits: true, weightG: 2000,
    });
    expect(textilePlan('BLANKET', original, post)).toEqual({
      sizeMm: { width: 250, depth: 375, height: 320 }, folded: true, fits: true, weightG: 2000,
    });
    expect(textilePlan('BLANKET', original, dan)).toEqual(first);
  });

  it('긴 상자에 짧은 변만 한 번 접어서 넣는다', () => {
    const size = { width: 800, depth: 400, height: 100 };
    expect(textilePlan('BEDSPREAD', size, { width: 800, depth: 300, height: 200 })).toEqual({
      sizeMm: { width: 800, depth: 200, height: 200 }, folded: true, fits: true, weightG: 1500,
    });
  });

  it('단프라에 맞아도 우체국 상자에서 한 번 더 접으면 두께가 넘치는 담요는 따로 싣는다', () => {
    const size = { width: 2000, depth: 20, height: 1500 };
    const sizeMm = { width: 500, depth: 375, height: 320 };
    expect(textilePlan('BLANKET', size, dan)).toMatchObject({ sizeMm, fits: true });
    expect(textilePlan('BLANKET', size, post)).toMatchObject({ sizeMm, fits: false, folded: true });
  });

  it.each(['BLANKET', 'BEDSPREAD', 'QUILT'])('%s는 돌려서 들어가면 원래 치수를 유지한다', label => {
    const sizeMm = { width: 180, depth: 380, height: 500 };
    const source = { ...sizeMm, furnitureId: 5 };
    const plan = textilePlan(label, source, dan);
    expect(plan).toMatchObject({ fits: true, folded: false });
    expect(plan?.sizeMm).toEqual(sizeMm);
  });

  it('두꺼운 이불은 부피를 줄이지 않고 접어서 별도로 싣는다', () => {
    const size = { width: 2000.1, depth: 1500.3, height: 80 };
    const plan = textilePlan('QUILT', size, dan)!;
    const { width, depth, height } = plan.sizeMm;
    expect(plan).toMatchObject({ folded: true, fits: false, weightG: 3000 });
    expect(width * depth * height).toBeGreaterThanOrEqual(size.width * size.depth * size.height);
    expect(Math.max(width, depth, height)).toBeLessThan(1000);
    const compact = { width: 600, depth: 500, height: 300 };
    expect(textilePlan('QUILT', compact, dan)).toMatchObject({ sizeMm: compact, folded: false, fits: false });
  });

  it('걸린 커튼은 두께를 긴 변과 구분해 접고 내경에 맞지 않으면 기존 운반 치수를 쓴다', () => {
    const curtain = { width: 800, depth: 120, height: 2147.9 };
    const sizeMm = { width: 800, depth: 537, height: 480 };
    expect(foldCurtain(curtain)).toEqual(sizeMm);
    expect(textilePlan('CURTAIN', curtain, dan)).toEqual({ sizeMm, folded: true, fits: false, weightG: 2000 });
    const thin = textilePlan('CURTAIN', { width: 10, depth: 800, height: 900 }, dan)!;
    expect(thin).toMatchObject({ folded: true, fits: true });
    expect(thin.sizeMm.width * thin.sizeMm.depth * thin.sizeMm.height).toBeGreaterThanOrEqual(800 * 900 * 10);
  });

  it('커튼이 기준을 벗어나거나 침구 측정값이 불완전하면 자동 포장하지 않는다', () => {
    for (const size of [
      { width: 799, depth: 100, height: 1200 },
      { width: 1000, depth: 121, height: 1200 },
      { width: 1000, depth: 50, height: 899 },
    ]) {
      expect(textilePlan('CURTAIN', size, dan)).toBeNull();
    }
    const bundle = { width: 300, depth: 300, height: 100 };
    expect(textilePlan('CURTAIN', bundle, dan)).toMatchObject({ sizeMm: bundle, folded: false, fits: true });
    for (const height of [0, NaN, Infinity, -1]) {
      expect(textilePlan('QUILT', { ...blanket, height }, dan)).toBeNull();
      expect(textilePlan('QUILT', blanket, { ...dan, height })).toBeNull();
    }
  });

  it.each(['SOFA', 'CUSHION', 'PILLOW', 'MATTRESS', 'CLOTHING', 'UNKNOWN'])(
    '%s는 작아도 침구로 자동 포장하지 않는다', label => {
      expect(textilePlan(label, { width: 300, depth: 200, height: 100 }, dan)).toBeNull();
    },
  );
});
