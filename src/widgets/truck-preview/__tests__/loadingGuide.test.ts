import { describe, expect, it } from '@jest/globals';
import { truckEstimate, type Entry } from '../../../domain/inventory/inventory';
import { loadingGuide } from '../loadingGuide';

const mirror = { furnitureId: 'm', label: 'MIRROR', width: 600, depth: 40, height: 1850, quantity: 1 };
const bed = { furnitureId: 'b', label: 'BED', width: 1500, depth: 2000, height: 600, quantity: 1, transportChoice: 'WHOLE' as const };

describe('적재 모습의 싣는 순서', () => {
  it('같은 거울을 다른 방향으로 세우면 실제 순서대로 치수를 구분한다', () => {
    const plan = truckEstimate([
      { ...mirror, width: 800, height: 1200, quantity: 2 },
      { ...bed, label: 'SOFA', width: 2630, depth: 1030, height: 850 },
      { ...bed, furnitureId: 'p', label: 'PLANT', width: 600, depth: 500, height: 650 },
    ]);
    const mirrors = plan.packing.trucks[0].placements.filter(b => b.carry === 'panel');
    const steps = loadingGuide(plan).filter(step => step.name.startsWith('거울'));
    expect(steps).toHaveLength(2);
    expect(steps.map(s => s.name)).toEqual(mirrors.map(p => `거울 (${p.width} × ${p.depth} × ${p.height}cm)`));
  });

  it('거울을 들일 때만 통로를 표시하고 뒤이어 싣는 화분을 묶는다', () => {
    const plan = truckEstimate([
      { ...bed, width: 1000, height: 650 },
      { furnitureId: 'd', label: 'DRAWER', width: 1300, depth: 400, height: 800, quantity: 1 },
      { furnitureId: 'p', label: 'PLANT', displayName: '화분', width: 400, depth: 500, height: 700, quantity: 2 },
      mirror,
    ]);
    expect(loadingGuide(plan).slice(-2)).toEqual([
      { name: '거울', quantity: 1, aisle: true },
      { name: '화분', quantity: 2, aisle: false },
    ]);
  });

  it('후문과 평행한 TV에는 통로를 표시하지 않고 일반 짐만 있으면 안내를 생략한다', () => {
    const tv = { furnitureId: 't', label: 'TV', width: 1500, depth: 110, height: 850, quantity: 1 };
    expect(loadingGuide(truckEstimate([tv, bed]))).toEqual([
      { name: '침대', quantity: 1, aisle: false },
      { name: 'TV', quantity: 1, aisle: false },
    ]);
    expect(loadingGuide(truckEstimate([bed]))).toEqual([]);
  });

  it('분해한 부품과 두 트럭에 나뉜 포장 박스를 실제 반입 순서로 구분한다', () => {
    const plan = truckEstimate([
      { furnitureId: 1, label: 'DESK', width: 1200, depth: 600, height: 750, quantity: 1, transportChoice: '094.167.59' },
      { furnitureId: 2, label: 'CLOTHING', quantity: 1,
        evidence: { observations: [{ clothing: { dan5: 0.4, post5: 0.6, model: 'm' } }] } as unknown as Entry['evidence'] },
      { furnitureId: 3, label: 'TELEPHONE', width: 220, depth: 180, height: 100, quantity: 1 },
    ]);
    const [truck] = plan.packing.trucks;
    const inTruck = (...ids: string[]) => ({
      ...truck, placements: ids.map(id => truck.placements.find(box => box.itemId === id)!),
    });
    plan.packing.trucks = [
      inTruck('1_0', '1_1', '1_2', 'packed-box_0'),
      inTruck('1_3', '1_4', 'clothing-box_0'),
    ];
    expect(loadingGuide(plan).map(({ name, quantity }) => [name, quantity])).toEqual([
      ['1번 트럭 · 책상 상판', 1], ['1번 트럭 · 책상 다리', 2],
      ['2번 트럭 · 책상 다리', 2], ['2번 트럭 · 박스 2', 1], ['1번 트럭 · 박스 1', 1],
    ]);
  });
});
