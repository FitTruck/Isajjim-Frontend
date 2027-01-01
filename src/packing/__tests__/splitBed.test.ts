import { describe, expect, it } from '@jest/globals';
import { addedBox, type Entry, truckEstimate } from '../../components/ResultPage/inventory';
import { looksOf } from '../../components/Space/furnitureKinds';

const bed: Entry = { furnitureId: 'b', label: 'BED', width: 1450, depth: 2050, height: 450, quantity: 1 };
const sizesOf = (entry: Entry) => truckEstimate([entry]).transport.units.map(unit => unit.sizeMm.height);

describe('침대를 매트리스와 프레임으로 나눠 싣기', () => {
  it('부피와 무게는 그대로 두고 둘로 나눈다', () => {
    const plan = truckEstimate([bed]);
    const { units } = plan.transport;
    expect(units.map(unit => unit.sizeMm)).toEqual([
      { width: 1450, depth: 2050, height: 225 },
      { width: 1450, depth: 2050, height: 225 },
    ]);
    expect(units.reduce((sum, unit) => sum + unit.weightG, 0)).toBe(90000);
    for (const item of plan.packing.trucks[0].placements) {
      expect(item).toMatchObject({ y: 0, stackable: false });
      expect([22.5, 145]).toContain(item.height);
    }
  });

  it('매트리스는 25cm까지만 떼고 나머지는 프레임으로 본다', () => {
    expect(sizesOf({ ...bed, height: 700 })).toEqual([250, 450]);
    expect(sizesOf({ ...bed, height: 300 })).toEqual([150, 150]);
  });

  it('나누지 않기로 고르거나 이층침대면 통째로 싣는다', () => {
    expect(sizesOf({ ...bed, transportChoice: 'WHOLE' })).toEqual([450]);
    expect(sizesOf({ ...bed, type: 'BUNK_BED', height: 1700 })).toEqual([1700]);
    expect(sizesOf({ ...bed, label: 'BUNK_BED', height: 1700 })).toEqual([1700]);
  });

  it('원룸 짐을 1톤 한 대에 싣는다', () => {
    const room: Entry[] = [
      bed,
      ...['DESK', 'CHAIR', 'REFRIGERATOR', 'DRAWER'].map(label => ({ furnitureId: label, label, quantity: 1 })),
      { ...addedBox(), quantity: 10 },
    ];
    const plan = truckEstimate(room);
    expect(plan.trucks).toEqual([{ type: '1ton', quantity: 1 }]);
    const parts = plan.packing.trucks[0].placements.filter(item => item.itemId.startsWith('b_'));
    expect(parts.map(item => item.height)).toEqual([145, 145]);
    const whole = room.map(entry => (entry === bed ? { ...bed, transportChoice: 'WHOLE' as const } : entry));
    expect(truckEstimate(whole).trucks).toEqual([{ type: '2.5ton', quantity: 1 }]);
  });

  it('실을 수 없는 침대는 부분이 아니라 한 개로 센다', () => {
    expect(truckEstimate([{ ...bed, width: 2500, depth: 7000 }]).unplaced).toBe(1);
  });

  it('포장 정보가 있는 침대는 통째로 싣고 침대로 그린다', () => {
    const packed = {
      ...bed,
      width: 1450,
      depth: 2050,
      height: 450,
      packing: { group: 'general' as const, weightG: 90000 },
    };
    expect(truckEstimate([packed]).transport.units).toHaveLength(1);
    expect(looksOf([packed])('b_0')?.kind).toBe('bed');
  });

  it('나눈 침대와 화분을 함께 실어도 각각의 모양으로 그린다', () => {
    const { cargo, transport } = truckEstimate([
      { ...bed, quantity: 2 },
      { furnitureId: 'p', label: 'PLANT', quantity: 1 },
    ]);
    const lookOf = looksOf(cargo);
    expect(transport.units.map(unit => lookOf(unit.id)?.kind)).toEqual([
      'mattress',
      'plain',
      'mattress',
      'plain',
      'plant',
    ]);
  });

  it('그림에서는 매트리스와 분해한 프레임으로 그린다', () => {
    const two: Entry = { ...bed, quantity: 2 };
    const ids = truckEstimate([two]).transport.units.map(unit => unit.id);
    const draw = (entry: Entry) => {
      const lookOf = looksOf([{ ...entry, width: 1450, depth: 2050, height: 450 }]);
      return ids.map(id => lookOf(id)?.kind);
    };
    expect(draw(two)).toEqual(['mattress', 'plain', 'mattress', 'plain']);
    expect(draw({ ...two, transportChoice: 'WHOLE' })).toEqual(['bed', 'bed', 'bed', 'bed']);
  });
});

describe('박스 쌓기', () => {
  it('박스는 4단까지 쌓는다', () => {
    const plan = truckEstimate([{ ...addedBox('BOX_5'), quantity: 200 }], 'BOX_5');
    const layers = plan.packing.trucks.flatMap(truck => truck.placements).map(item => Math.round(item.y / 34) + 1);
    expect(Math.max(...layers)).toBe(4);
  });

  it('박스 한도를 낮추면 앱이 포장한 박스에도 적용한다', () => {
    const toasters: Entry = { furnitureId: 't', label: 'TOASTER', width: 400, depth: 350, height: 300, quantity: 80 };
    const layersOf = (boxTopLoadG?: number) => {
      const plan = truckEstimate([toasters], 'BOX_5', undefined, { boxTopLoadG });
      expect(plan.boxes).toHaveLength(80);
      return Math.max(...plan.packing.trucks.flatMap(t => t.placements).map(item => Math.round(item.y / 34) + 1));
    };
    expect(layersOf(7000)).toBe(3);
    expect(layersOf()).toBe(4);
  });
});
