import { describe, expect, it } from '@jest/globals';
import { packMultiTruck } from '../packer';
import { Orientation } from '../types';

const practical = { practical: true };
const sofa = { id: 'sofa', width: 200, depth: 90, height: 85, floorOnly: true, weightG: 80000 };

describe('작업 여유를 먼저 확보하고 차량 조합을 비교한다', () => {
  it('폭이 정확히 맞을 때만 싣는 작은 차는 추천하지 않는다', () => {
    const result = packMultiTruck([sofa, { ...sofa, id: 'table', width: 160, depth: 80 }], practical);
    expect(result.trucks.map(t => t.type)).toEqual(['2.5ton']);
    expect(result.tightFit).toBe('1ton');
  });

  it('선택한 규격의 실제 적재함 기준 부피로 여유와 적재율을 계산한다', () => {
    const item = { ...sofa, width: 165, depth: 275, height: 142 };
    const fit = packMultiTruck([item], practical);
    expect(fit.trucks[0]).toMatchObject({ type: '1ton', utilization: 79.6 });
    const over = packMultiTruck([{ ...item, height: 145 }], practical);
    expect(over.trucks.map(t => t.type)).toEqual(['2.5ton']);
    expect(over.tightFit).toBe('1ton');
  });

  it('두 대가 더 저렴하면 나눠 싣고 운임을 바꾸면 한 대로 합친다', () => {
    const items = [sofa, { ...sofa, id: 'second' }];
    const truckCosts = { '1ton': 100, '2.5ton': 210, '5ton': 250 };
    expect(packMultiTruck(items, { ...practical, truckCosts }).trucks.map(t => t.type))
      .toEqual(['1ton', '1ton']);
    expect(packMultiTruck(items, practical).trucks.map(t => t.type)).toEqual(['2.5ton']);
  });

  it('비용을 줄이려고 중량 제한이나 자세를 무시하지 않는다', () => {
    const tooHeavy = { ...sofa, weightG: 1_000_001 };
    const heavyPlan = packMultiTruck([tooHeavy], practical);
    expect(heavyPlan.trucks.map(t => t.type)).toEqual(['2.5ton']);
    expect(heavyPlan.tightFit).toBeUndefined();
    const tall = { ...sofa, height: 250 };
    const result = packMultiTruck([tall, { ...sofa, id: 'other' }], practical);
    expect(result.success).toBe(false);
    expect(result.unplacedItems).toEqual(['sofa']);
    expect(result.trucks[0].type).toBe('1ton');
    expect(packMultiTruck([{ ...tall, orientations: [Orientation.LHW] }], practical).success).toBe(true);
  });

  it('비용이 같다면 대수가 적은 조합을 택한다', () => {
    const truckCosts = { '1ton': 100, '2.5ton': 200, '5ton': 250 };
    const result = packMultiTruck([sofa, { ...sofa, id: 'c' }], { ...practical, truckCosts });
    expect(result.trucks.map(t => t.type)).toEqual(['2.5ton']);
  });

  it('기본 자세로 찾은 3대와 비용이 같아도 가구를 세워 2대로 줄일 수 있으면 비교한다', () => {
    const items = [
      [120, 130, 70], [135, 100, 60], [170, 90, 90],
      [120, 130, 130], [160, 140, 130], [145, 120, 115],
    ].map(([width, depth, height], n) => ({
      id: String(n), width, depth, height, floorOnly: true, stackable: false, weightG: 40000,
      orientations: n === 1 ? [Orientation.LWH, Orientation.WLH, Orientation.WHL, Orientation.HWL] : undefined,
    }));
    const truckCosts = { '1ton': 100, '2.5ton': 200, '5ton': 510 };
    const result = packMultiTruck(items, { ...practical, truckCosts });
    expect(result.success).toBe(true);
    expect(result.cost).toBe(300);
    expect(result.trucks.map(t => t.type)).toEqual(['2.5ton', '1ton']);
  });

  it('혼합 짐 탐색에서 5톤 두 대와 1톤 한 대로 가능한 조합을 비용 상한으로 삼는다', () => {
    const items = [
      [170, 140, 40], [180, 230, 90], [130, 240, 100], [140, 230, 70],
      [90, 260, 80], [100, 230, 50], [130, 160, 60], [120, 250, 30],
    ].map(([width, depth, height], n) => ({
      id: String(n), width, depth, height, floorOnly: true, stackable: false, weightG: 80000,
    }));
    const plan = packMultiTruck(items, practical);
    expect(plan.success).toBe(true);
    expect(plan.cost).toBeLessThanOrEqual(600);
    expect(plan.trucks.flatMap(t => t.placements.map(p => p.itemId)).sort()).toEqual(items.map(i => i.id));
  });

  it('중량이 잘못된 항목만 제외하고 정상 짐은 보존한다', () => {
    const items = [sofa, { ...sofa, id: 'bad', weightG: -5 }, { ...sofa, id: 'unknown', weightG: NaN }];
    const plan = packMultiTruck(items, practical);
    expect(plan.unplacedItems).toEqual(['bad', 'unknown']);
    expect(plan.trucks[0].placements[0].itemId).toBe('sofa');
  });
});
