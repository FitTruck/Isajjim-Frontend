import { UPRIGHT } from '../bin-packing/orientation';
import { Orientation } from '../bin-packing/types';
import type { SizeMm } from './boxSpecs';

type SidePose = 'long-edge' | 'end' | 'both-edges' | 'flat-mirror';

interface Handling {
  weightG: number;
  form?: 'screen' | 'mattress';
  maxTopLoadG?: number;
  canRideOnTop?: boolean;
  side?: {
    pose: SidePose;
    mode: 'auto' | 'confirm';
    types?: readonly string[];
  };
  loadLast?: boolean;
  paddingMm?: number;
  boxGroup?: string;
  boxRotation?: 'any';
}

export const BOX_TARE_G = 1000;

// 화분은 뚜껑을 연 박스에 담아 잎이 위로 나오게 한다. 절반 이상이 박스에 잠겨야 쓰러지지 않는다.
export const PLANT_GROUP = 'plant', OPEN_TOP_RATIO = 2;
// 최대 11kg인 박스를 4단까지 쌓는다고 가정한다.
export const BOX_HANDLING: Handling = { weightG: 11000, maxTopLoadG: 33000, canRideOnTop: true };
// 윗면이 평평하고 단단한 가구에 올릴 수 있다고 가정한 무게. 냉장고에는 적용하지 않는다.
const TOP_LOAD_G = 22000;
const unknown: Handling = { weightG: 30000 };
const rules = new Map<string, Handling>();

function register(labels: string[], rule: Handling) {
  for (const label of labels) rules.set(label, rule);
}

register(['SOFA', 'LOVESEAT'], {
  weightG: 80000,
  side: { pose: 'end', mode: 'auto', types: ['SINGLE_SOFA', 'TWIN_SOFA', 'THREE_SEATER_SOFA'] },
});
register(['CHAISE_LONGUE', 'FUTON'], { weightG: 80000, side: { pose: 'end', mode: 'confirm' } });
register(['SOFA_BED', 'RECLINER'], { weightG: 95000 });
register(['BED', 'BUNK_BED'], { weightG: 90000, maxTopLoadG: TOP_LOAD_G });
register(['CRIB'], { weightG: 90000 });
register(['MATTRESS'], { weightG: 40000, form: 'mattress', side: { pose: 'long-edge', mode: 'auto' } });
register(['HEADBOARD'], { weightG: 20000, side: { pose: 'end', mode: 'auto' } });
// 가벼운 의자와 소형 가전은 단단한 가구 위에 올려 싣는다.
register(['CHAIR', 'DECK_CHAIR', 'FOLDING_CHAIR', 'HIGHCHAIR'], { weightG: 6000, canRideOnTop: true, boxRotation: 'any' });
register(['STOOL', 'STEP_STOOL', 'FOOTSTOOL'], { weightG: 4000, canRideOnTop: true, boxRotation: 'any' });
register(['FAN', 'HEATER', 'VACUUM_CLEANER'], { weightG: 8000, canRideOnTop: true });
register(['MICROWAVE_OVEN', 'TOASTER_OVEN', 'PRINTER', 'SPEAKER_STERO_EQUIPMENT', 'STEREO_SOUND_SYSTEM', 'SUBWOOFER'], {
  weightG: 12000, canRideOnTop: true,
});
register(['BLENDER', 'COFFEE_MAKER', 'FOOD_PROCESSOR'], { weightG: 5000, canRideOnTop: true, boxRotation: 'any' });
register(['LAPTOP_COMPUTER', 'CLOCK', 'LANTERN', 'POSTER'], { weightG: 3000, canRideOnTop: true, boxRotation: 'any' });
register(['SEWING_MACHINE'], { weightG: 10000, canRideOnTop: true });
register(['TABLE', 'DINING_TABLE', 'KITCHEN_TABLE'], {
  weightG: 50000, maxTopLoadG: 15000, side: { pose: 'both-edges', mode: 'auto' },
});
register(['DESK'], {
  weightG: 50000, maxTopLoadG: 15000, side: { pose: 'both-edges', mode: 'auto', types: ['DESK_NO_DRAWER'] },
});
register(['COFFEE_TABLE', 'BENCH'], { weightG: 25000, maxTopLoadG: 10000 });
register(['BOOKCASE', 'SHELF'], {
  weightG: 80000, maxTopLoadG: TOP_LOAD_G, side: { pose: 'end', mode: 'auto' },
});
register(['CUPBOARD', 'DRESSER', 'DRAWER', 'FILE_CABINET', 'CABINET', 'ARMOIRE', 'LOCKER'], {
  weightG: 80000, maxTopLoadG: TOP_LOAD_G, side: { pose: 'long-edge', mode: 'confirm' },
});
register(['WARDROBE'], {
  weightG: 80000, maxTopLoadG: TOP_LOAD_G, side: { pose: 'long-edge', mode: 'confirm', types: ['MOVABLE_WARDROBE'] },
});
register(['PIANO'], { weightG: 300000, maxTopLoadG: TOP_LOAD_G });
register(['REFRIGERATOR'], { weightG: 130000 });
register(['OVEN', 'STOVE', 'DISHWASHER', 'AUTOMATIC_WASHER', 'WASHER_DRYER'], {
  weightG: 90000, maxTopLoadG: TOP_LOAD_G,
});
register(['TV', 'TELEVISION_SET', 'COMPUTER_MONITOR'], { weightG: 25000, form: 'screen', loadLast: true, paddingMm: 20 });
register(['MIRROR'], {
  weightG: 20000, form: 'screen', loadLast: true, paddingMm: 20, side: { pose: 'flat-mirror', mode: 'confirm' },
});
register(['PAINTING', 'VASE', 'LAMP', 'TABLE_LAMP', 'CHANDELIER', 'SCULPTURE', 'FIGURINE',
  'GLASS', 'GLASS_TABLE', 'WALL_CLOCK'], { weightG: 10000, loadLast: true, paddingMm: 20 });
register(['PLANT', 'FLOWERPOT', 'TREE'], { weightG: 15000, loadLast: true, boxGroup: PLANT_GROUP });
register(['PILLOW', 'CUSHION'], { weightG: 1500, canRideOnTop: true, boxGroup: 'textile', boxRotation: 'any' });
register(['KETTLE', 'TEAKETTLE', 'TOASTER'], { weightG: 2500, boxGroup: 'kitchen' });
register(['TELEPHONE', 'CELLULAR_TELEPHONE'], { weightG: 1000, boxGroup: 'fragile', loadLast: true });
register(['BOOK'], { weightG: 1000, boxGroup: 'books' });

export function handlingFor(label: string, type?: string | null): Handling {
  if (type === 'VANITY_TABLE_WITH_ATTACHED_MIRROR') {
    return { weightG: 80000, loadLast: true, paddingMm: 20 };
  }
  // 행거는 짐을 받칠 윗면이 없다.
  if (type === 'SYSTEM_HANGER') return { weightG: 80000 };
  if (type === 'L_SHAPED_SOFA') return { weightG: 110000 };
  if (type === 'L_SHAPED_DESK') return { weightG: 70000 };
  const rule = rules.get(label) ?? unknown;
  if (type != null && rule.side && !rule.side.types?.includes(type)) return { ...rule, side: undefined };
  return rule;
}

// 무거운 기본 무게는 보통 크기를 기준으로 한 값이라, 박스에 들어갈 만큼 작은 짐은 부피로 추정한다.
const SMALL_ITEM_G = 5000, SMALL_ITEM_G_PER_L = 200;

/** 담은 짐이 위로 나온 만큼 높아진 박스의 높이 */
export const openBoxHeight = (heights: readonly number[], inner: SizeMm, outer: SizeMm) =>
  Math.max(inner.height, ...heights) + outer.height - inner.height;

/** 박스에 담을 때의 그룹, 방향, 포장 여유를 더한 크기와 무게 */
export function boxedItem({ boxGroup, boxRotation, loadLast, paddingMm = 0, weightG }: Handling, size: SizeMm, inner: SizeMm) {
  const [width, depth, full] = [size.width, size.depth, size.height].map(side => side + 2 * paddingMm);
  const openTop = boxGroup === PLANT_GROUP && full <= inner.height * OPEN_TOP_RATIO;
  // 화분 위에는 다른 화분을 쌓지 않도록 박스 높이를 모두 쓴다. 박스 위로 나온 잎은 무게에 넣지 않는다.
  const height = openTop ? inner.height : full;
  const estimatedG = Math.ceil(width * depth * Math.min(full, height) / 1e6 * SMALL_ITEM_G_PER_L);
  return {
    group: boxGroup ?? (loadLast ? 'fragile' : 'general'),
    rotation: boxRotation ?? 'upright' as const,
    weightG: weightG <= SMALL_ITEM_G ? weightG : Math.min(weightG, estimatedG),
    sizeMm: { width, depth, height },
  };
}

const depthUp = [Orientation.LHW, Orientation.HLW];
const widthUp = [Orientation.WHL, Orientation.HWL];

export function transportSize(size: SizeMm, form?: Handling['form']): SizeMm {
  const { width, depth, height } = size;
  if (form === 'screen' && height < Math.min(width, depth)) {
    return { width: Math.max(width, depth), depth: height, height: Math.min(width, depth) };
  }
  if (form === 'mattress' && height > Math.min(width, depth)) {
    const [long, short, thickness] = [width, depth, height].sort((a, b) => b - a);
    return { width: long, depth: short, height: thickness };
  }
  return size;
}

function sidePoses(size: SizeMm) {
  return size.width >= size.depth ? { longEdge: depthUp, end: widthUp } : { longEdge: widthUp, end: depthUp };
}

export function floorEdge(size: SizeMm, orientation: Orientation) {
  if (UPRIGHT.includes(orientation)) return 'base';
  return sidePoses(size).longEdge.includes(orientation) ? 'long-edge' : 'end';
}

export function allowedOrientations(size: SizeMm, side?: SidePose) {
  if (!side) return UPRIGHT;
  const { longEdge, end } = sidePoses(size);
  if (side === 'flat-mirror') return longEdge;
  if (side === 'both-edges') return [...UPRIGHT, ...longEdge, ...end];
  return [...UPRIGHT, ...(side === 'end' ? end : longEdge)];
}
