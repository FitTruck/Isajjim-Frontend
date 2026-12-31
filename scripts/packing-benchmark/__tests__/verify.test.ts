import { describe, expect, it } from '@jest/globals';
import { truckEstimate } from '../../../src/components/ResultPage/inventory';
import { verify } from '../verify';

describe('견적 검산', () => {
  it('직접 추가한 박스도 입력과 규격표에 기록된 무게를 확인한다', () => {
    const entries = [{ furnitureId: 'box', label: 'box', type: 'box', quantity: 1 }];
    const plan = truckEstimate(entries);
    expect(verify({ entries }, plan)).toBe(101);
    plan.transport.units[0].weightG = 0;
    plan.packing.trucks[0].placements[0].weightG = 0;
    expect(() => verify({ entries }, plan)).toThrow();
  });

  it('박스와 배치가 함께 잘못된 무게를 기록해도 내용물로 검출한다', () => {
    const entries = [{ furnitureId: 'k', label: 'KETTLE', quantity: 1, width: 200, depth: 200, height: 200 }];
    const plan = truckEstimate(entries);
    expect(verify({ entries }, plan)).toBe(101);
    plan.boxes[0].weightG = 0;
    plan.transport.units[0].weightG = 0;
    plan.packing.trucks[0].placements[0].weightG = 0;
    expect(() => verify({ entries }, plan)).toThrow();
  });

  it('TV를 반입할 때 필요한 통로 조건이 빠지면 거부한다', () => {
    const entries = [{ furnitureId: 'tv', label: 'TV', quantity: 1 }];
    const plan = truckEstimate(entries);
    expect(verify({ entries }, plan)).toBe(100);
    const tv = plan.packing.trucks[0].placements[0];
    tv.carry = undefined;
    tv.loadLast = false;
    expect(() => verify({ entries }, plan)).toThrow();
  });
});
