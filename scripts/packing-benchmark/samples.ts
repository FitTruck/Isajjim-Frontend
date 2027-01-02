import type { Entry } from '../../src/domain/inventory/inventory';
import type { BoxType } from '../../src/domain/packing/boxSpecs';
import { categorySize } from '../../src/domain/packing/categorySizes';
import { handlingFor } from '../../src/domain/packing/handling';
import { exactCost, type Bin, type Parcel } from './exact';

export interface Sample {
  entries: Entry[];
  optimum?: number;
  boxType?: BoxType;
}

const trucks: Bin[] = [
  { size: [1680, 2780, 1680], cost: 100, payloadG: 1000000, volumeLimit: 1700 * 2800 * 1700 * 0.8 },
  { size: [1980, 4280, 1880], cost: 160, payloadG: 2500000, volumeLimit: 2000 * 4300 * 1900 * 0.8 },
  { size: [2280, 6180, 2380], cost: 250, payloadG: 5000000, volumeLimit: 2300 * 6200 * 2400 * 0.8 },
];
const plastic: Bin = { size: [540, 390, 340], cost: 1, payloadG: 10000 };

const labels = [
  'BED',
  'SOFA_BED',
  'ARMCHAIR',
  'CHAIR',
  'RECLINER',
  'FOLDING_CHAIR',
  'STOOL',
  'BENCH',
  'COFFEE_TABLE',
  'CRIB',
  'DRAWER',
  'REFRIGERATOR',
  'AUTOMATIC_WASHER',
  'DRESSER',
  'CABINET',
];

function* combinations(count: number, start = 0): Generator<string[]> {
  if (!count) {
    yield [];
    return;
  }
  for (let i = start; i <= labels.length - count; i++) {
    for (const tail of combinations(count - 1, i + 1)) yield [labels[i], ...tail];
  }
}

/** 침대를 나누지 않는 조건으로 최저비용을 구한 표본에 쓴다. */
export const wholeBed = (label: string): Pick<Entry, 'transportChoice'> =>
  label === 'BED' ? { transportChoice: 'WHOLE' } : {};

function entry(label: string, quantity = 1): Entry {
  return { label, furnitureId: label, quantity, ...wholeBed(label) };
}

function parcels(entries: Entry[]): Parcel[] {
  return entries.flatMap(item => {
    const { width, depth, height } = { ...categorySize(item.label), ...item };
    if (!width || !depth || !height) throw new Error(item.label);
    return Array<Parcel>(item.quantity).fill({
      size: [width, depth, height],
      weightG: handlingFor(item.label).weightG,
    });
  });
}

function sampler(seed: number) {
  let state = seed;
  return (n: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
}

function kitchenSample(entries: Entry[]) {
  // 두 규격의 비용이 같고 단프라 내경이 더 크다. 최대 여섯 상자는 1톤에 들어간다.
  return { entries, optimum: 100 + exactCost(parcels(entries), [plastic], 'box') };
}

export function validationSamples(seed: number, furnitureCount = 150, kitchenCount = 150) {
  const pick = sampler(seed);
  const vary = (mm: number) => Math.round((mm * (85 + pick(31))) / 100);
  const randomFurniture = Array.from({ length: furnitureCount }, () => {
    const pool = [...labels];
    const entries = Array.from({ length: 5 }, () => {
      const [name] = pool.splice(pick(pool.length), 1);
      const size = categorySize(name)!;
      return { ...entry(name), width: vary(size.width), depth: vary(size.depth), height: size.height };
    });
    return { entries, optimum: exactCost(parcels(entries), trucks, 'floor') };
  });
  const randomKitchen = Array.from({ length: kitchenCount }, () => {
    const entries = Array.from({ length: 4 }, (_, i) => ({
      ...entry(i % 2 ? 'TOASTER' : 'KETTLE'),
      furnitureId: 'kitchen-' + i,
      width: 200 + pick(201),
      depth: 120 + pick(151),
      height: 120 + pick(126),
    }));
    return kitchenSample(entries);
  });
  return { randomFurniture, randomKitchen };
}

export function expandedSamples(seed: number) {
  const { randomFurniture, randomKitchen } = validationSamples(seed, 1000, 5000);
  const pick = sampler(seed + 1);
  function varied(count: number) {
    return Array.from({ length: 1250 }, () =>
      kitchenSample(
        Array.from({ length: count }, (_, i) => ({
          ...entry(pick(2) ? 'TOASTER' : 'KETTLE'),
          furnitureId: 'appliance-' + i,
          width: 160 + pick(261),
          depth: 100 + pick(191),
          height: 110 + pick(151),
        })),
      ),
    );
  }
  return {
    randomFurniture,
    randomKitchen,
    varied3: varied(3),
    varied4: varied(4),
    varied5: varied(5),
    varied6: varied(6),
  };
}

// [품목, 최소 개수, 최대 개수]. 실제 이사 자료가 아니라 집 크기별로 있을 법한 짐을 가정했다.
type Room = [label: string, min: number, max: number][];

const homes: Record<string, Room> = {
  studio: [
    ['BED', 1, 1],
    ['DESK', 0, 1],
    ['CHAIR', 1, 1],
    ['REFRIGERATOR', 0, 1],
    ['AUTOMATIC_WASHER', 0, 1],
    ['DRAWER', 0, 1],
    ['SHELF', 0, 1],
    ['MICROWAVE_OVEN', 0, 1],
    ['TV', 0, 1],
    ['FAN', 0, 1],
    ['box', 6, 15],
  ],
  twoRooms: [
    ['BED', 1, 1],
    ['SOFA', 0, 1],
    ['DINING_TABLE', 0, 1],
    ['CHAIR', 2, 4],
    ['REFRIGERATOR', 1, 1],
    ['AUTOMATIC_WASHER', 1, 1],
    ['DRESSER', 0, 1],
    ['DRAWER', 1, 2],
    ['WARDROBE', 0, 1],
    ['DESK', 0, 1],
    ['BOOKCASE', 0, 1],
    ['TV', 1, 1],
    ['MICROWAVE_OVEN', 1, 1],
    ['AIR_CONDITIONER', 0, 1],
    ['box', 15, 30],
  ],
  threeRooms: [
    ['BED', 2, 2],
    ['SOFA', 1, 1],
    ['DINING_TABLE', 1, 1],
    ['CHAIR', 4, 5],
    ['REFRIGERATOR', 1, 2],
    ['AUTOMATIC_WASHER', 1, 1],
    ['WASHER_DRYER', 0, 1],
    ['DRESSER', 1, 1],
    ['DRAWER', 2, 3],
    ['WARDROBE', 1, 1],
    ['DESK', 1, 1],
    ['BOOKCASE', 1, 3],
    ['TV', 1, 1],
    ['MICROWAVE_OVEN', 1, 1],
    ['AIR_CONDITIONER', 1, 2],
    ['COFFEE_TABLE', 0, 1],
    ['box', 30, 50],
  ],
  family: [
    ['BED', 3, 3],
    ['SOFA', 1, 1],
    ['DINING_TABLE', 1, 1],
    ['CHAIR', 5, 7],
    ['REFRIGERATOR', 2, 2],
    ['AUTOMATIC_WASHER', 1, 1],
    ['WASHER_DRYER', 1, 1],
    ['DRESSER', 1, 1],
    ['DRAWER', 3, 5],
    ['WARDROBE', 1, 2],
    ['DESK', 2, 3],
    ['BOOKCASE', 2, 5],
    ['TV', 1, 2],
    ['MICROWAVE_OVEN', 1, 1],
    ['AIR_CONDITIONER', 1, 2],
    ['PIANO', 0, 1],
    ['COFFEE_TABLE', 1, 1],
    ['box', 50, 80],
  ],
};

/** 크기를 기본값의 88~112%로 바꾼 집 짐. 최저비용을 모르므로 이전 버전과 추천 차량을 비교하는 데만 쓴다. */
export function homeSamples(seed: number, count: number): Record<string, Sample[]> {
  const pick = sampler(seed);
  const vary = (mm: number) => Math.round((mm * (88 + pick(25))) / 100);
  const furnish = (room: Room): Entry[] =>
    room.flatMap(([label, min, max]): Entry[] => {
      const quantity = min + pick(max - min + 1);
      if (label === 'box') return [{ furnitureId: label, label, type: label, quantity }];
      return Array.from({ length: quantity }, (_, i) => {
        const { width, depth, height } = categorySize(label)!;
        const size = { width: vary(width), depth: vary(depth), height: vary(height) };
        return { furnitureId: label + i, label, quantity: 1, ...size };
      });
    });
  return Object.fromEntries(
    Object.entries(homes).map(([name, room]) => [
      name,
      Array.from({ length: count }, () => ({ entries: furnish(room) })),
    ]),
  );
}

export function supportSamples() {
  const fixedBoxes: Sample[] = [];
  const sharedSupport: Sample[] = [];
  for (let i = 0; i < 10; i++) {
    for (const quantity of [12, 13, 14]) {
      fixedBoxes.push({
        entries: [
          { ...entry('BED'), width: 1450 + i * 15, depth: 2050 + i * 20, height: 450 + i * 10 },
          { ...entry('box', quantity), type: 'box' },
        ],
        boxType: 'BOX_5',
        optimum: 100 + quantity,
      });
    }
    for (const width of [820, 830, 840]) {
      const depth = 1000 + i * 10;
      sharedSupport.push({
        entries: [
          { ...entry('COFFEE_TABLE', 2), width, depth, height: 500 },
          { ...entry('CUSHION'), width: 900, depth: depth * 2, height: 150 },
        ],
        optimum: 100,
      });
    }
  }
  return { fixedBoxes, sharedSupport };
}

export function samples(): Record<string, Sample[]> {
  const furniture = [...combinations(4)].map(names => {
    const entries = names.map(name => entry(name));
    return { entries, optimum: exactCost(parcels(entries), trucks, 'floor') };
  });
  const drawers: Sample[] = [];
  for (let width = 800; width <= 1300; width += 50) {
    for (let depth = 400; depth <= 750; depth += 50) {
      for (const quantity of [3, 4, 5]) {
        const entries = [{ ...entry('DRAWER', quantity), width, depth, height: 800 }];
        drawers.push({ entries, optimum: exactCost(parcels(entries), trucks, 'floor') });
      }
    }
  }

  const kitchen: Sample[] = [];
  for (const [w, d] of [
    [250, 150],
    [300, 200],
    [300, 275],
    [350, 200],
    [400, 150],
  ]) {
    for (const width of [200, 250, 300, 350]) {
      for (const depth of [150, 200, 220, 250]) {
        for (const [quantity, height] of [
          [1, 220],
          [2, 160],
          [2, 220],
        ]) {
          const entries = [
            { ...entry('TOASTER', quantity), width: w, depth: d, height },
            { ...entry('KETTLE', quantity), width, depth, height },
          ];
          kitchen.push(kitchenSample(entries));
        }
      }
    }
  }

  const boxes = (quantity: number) => ({ ...entry('box', quantity), type: 'box' });
  const cartons = Array.from({ length: 69 }, (_, i) => ({
    entries: [boxes(i + 1)],
    optimum: 100 + i + 1,
  }));

  const mixed: Sample[] = [];
  for (const quantity of [5, 15, 30, 60]) {
    for (const names of [
      ['DESK', 'CHAIR', 'DRAWER', 'TV'],
      ['SOFA', 'MATTRESS', 'REFRIGERATOR', 'AUTOMATIC_WASHER', 'MIRROR'],
      ['BED', 'CABINET', 'COFFEE_TABLE', 'BOOKCASE', 'STOOL', 'PLANT'],
    ])
      mixed.push({ entries: [...names.map(name => entry(name)), boxes(quantity)] });
  }
  return { furniture, drawers, kitchen, cartons, ...validationSamples(20261230), mixed };
}
