import { UPRIGHT } from '../binPacking/orientation';
import { Orientation } from '../binPacking/types';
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
}

export const BOX_TARE_G = 1000;
export const BOX_HANDLING: Handling = { weightG: 11000, maxTopLoadG: 22000, canRideOnTop: true };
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
register(['CHAIR', 'DECK_CHAIR', 'FOLDING_CHAIR', 'STOOL', 'HIGHCHAIR', 'FOOTSTOOL'], { weightG: 10000 });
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
register(['PLANT', 'FLOWERPOT', 'TREE'], { weightG: 15000, loadLast: true });
register(['PILLOW', 'CUSHION'], { weightG: 1500, canRideOnTop: true, boxGroup: 'textile' });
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
