export interface SizeMm {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

// 포장 계산에는 내경과 내용물 무게만 필요하다. 시험용 내경은 주문 코드가 없다.
export interface BoxCapacity {
  readonly innerMm: SizeMm;
  readonly maxWeightG: number;
}

interface BoxSpec extends BoxCapacity {
  readonly name: string;
  readonly outerMm: SizeMm;
  readonly verification: {
    outer: 'supplier' | 'nominal';
    inner: 'assumed' | 'measured';
    maxWeight: 'assumed' | 'supplier';
  };
}

export const BOX_SPEC_VERSION = 1;

// 내경은 각 외경에서 10mm씩 뺀 실험값이다. 10kg은 계산용 가정이며 제품 보증 하중이 아니다.
// 외경 출처와 실측 전제는 docs/box-packing.md에 기록한다.
export const BOX_SPECS = {
  DAN_PLASTIC_BOX_5: {
    name: '단프라 5호',
    innerMm: { width: 540, depth: 390, height: 340 },
    outerMm: { width: 550, depth: 400, height: 350 },
    maxWeightG: 10000,
    verification: { outer: 'supplier', inner: 'assumed', maxWeight: 'assumed' },
  },
  BOX_5: {
    name: '우체국 5호',
    innerMm: { width: 470, depth: 370, height: 330 },
    outerMm: { width: 480, depth: 380, height: 340 },
    maxWeightG: 10000,
    verification: { outer: 'nominal', inner: 'assumed', maxWeight: 'assumed' },
  },
} as const satisfies Record<string, BoxSpec>;

export type BoxType = keyof typeof BOX_SPECS;
export const BOX_TYPES = Object.keys(BOX_SPECS) as BoxType[];
export const DEFAULT_BOX_TYPE: BoxType = 'DAN_PLASTIC_BOX_5';
