import type { SimulationFurniture } from '../types/simulation';
import type { SizeMm } from './boxSpecs';
import { measured } from './packSmallItems';

export const TRANSPORT_RULE_VERSION = 1;

export type TransportChoice = 'WHOLE' | 'FOLDED_CURTAIN' | '094.167.59' | '802.177.98';

interface TransportSource extends SimulationFurniture {
  transportChoice?: TransportChoice;
  packing?: { sizeMm?: SizeMm };
}

interface Part {
  name: string;
  count: number;
  sizeMm: SizeMm;
  stackable: boolean;
}

interface Method {
  id: TransportChoice;
  name: string;
  parts: Part[];
}

interface TransportUnit {
  id: string;
  sourceId: TransportSource['furnitureId'];
  copyIndex: number;
  partIndex: number;
  sizeMm: SizeMm;
  stackable: boolean;
  floorOnly: boolean;
}

const floorOnly = new Set([
  'SOFA', 'SOFA_BED', 'LOVESEAT', 'FUTON', 'CHAISE_LONGUE', 'ARMCHAIR', 'RECLINER',
  'BED', 'BUNK_BED', 'CRIB', 'TABLE', 'DINING_TABLE', 'COFFEE_TABLE', 'KITCHEN_TABLE', 'DESK',
  'BOOKCASE', 'CUPBOARD', 'WARDROBE', 'DRESSER', 'DRAWER', 'FILE_CABINET', 'CABINET', 'ARMOIRE',
  'LOCKER', 'SHELF', 'PIANO', 'REFRIGERATOR', 'OVEN', 'STOVE', 'DISHWASHER', 'AUTOMATIC_WASHER', 'WASHER_DRYER',
]);
const noTopLoad = new Set([
  'CURTAIN', 'PILLOW', 'CUSHION', 'BLANKET', 'BEDSPREAD', 'QUILT', 'LAMP', 'TABLE_LAMP', 'CHANDELIER',
  'VASE', 'MIRROR', 'TELEVISION_SET', 'TV', 'COMPUTER_MONITOR', 'PLANT', 'FLOWERPOT', 'TREE',
  'SOFA', 'SOFA_BED', 'LOVESEAT', 'ARMCHAIR', 'RECLINER', 'CHAIR', 'FOLDING_CHAIR',
]);

const packages = new Map<string, Method>([
  ['DESK', {
    id: '094.167.59', name: '이케아 락캅텐/아딜스 120×60 분해',
    parts: [
      { name: '상판', count: 1, sizeMm: { width: 1200, depth: 600, height: 30 }, stackable: true },
      { name: '다리', count: 4, sizeMm: { width: 750, depth: 120, height: 60 }, stackable: false },
    ],
  }],
  ['FOLDING_CHAIR', {
    id: '802.177.98', name: '이케아 군데 접기',
    parts: [{ name: '접은 의자', count: 1, sizeMm: { width: 900, depth: 420, height: 70 }, stackable: false }],
  }],
]);

export function foldCurtain(size: SizeMm): SizeMm | null {
  if (!measured(size)) return null;
  let width = Math.max(size.width, size.depth);
  let depth = size.height;
  let height = Math.min(size.width, size.depth);
  if (width < 800 || width > 4000 || depth < 900 || depth > 2800 || height < 10 || height > 120) return null;
  while (Math.max(width, depth) > height * 2) {
    if (width >= depth) width = Math.ceil(width / 2);
    else depth = Math.ceil(depth / 2);
    height *= 2;
  }
  return { width, depth, height };
}

function methodsFor(entry: TransportSource): Method[] {
  const { width, depth, height, label, packing } = entry;
  const sizeMm = { width, depth, height };
  const whole: Method = {
    id: 'WHOLE', name: '그대로 싣기',
    parts: [{ name: '원래 크기', count: 1, sizeMm, stackable: entry.type === 'box' || !noTopLoad.has(label) }],
  };
  if (entry.type === 'box' || packing) return [whole];
  if (label === 'DESK' && entry.type && entry.type !== 'DESK_NO_DRAWER') return [whole];
  if (label === 'CURTAIN') {
    const folded = foldCurtain(sizeMm);
    if (folded) return [{
      id: 'FOLDED_CURTAIN', name: '접어서 싣기',
      parts: [{ name: '접은 커튼', count: 1, sizeMm: folded, stackable: false }],
    }, whole];
  }
  const packaged = packages.get(label);
  return packaged ? [whole, packaged] : [whole];
}

export function planTransport(cargo: readonly TransportSource[]) {
  const units: TransportUnit[] = [];
  const choices: { sourceId: TransportUnit['sourceId']; selected: Method; options: Method[] }[] = [];
  const ids = new Set<string>();
  for (const entry of cargo) {
    const sourceId = entry.furnitureId;
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 0) {
      throw new RangeError('운반 수량은 0 이상의 정수여야 합니다.');
    }
    if (!entry.quantity) continue;
    if (ids.has(String(sourceId))) throw new Error('중복된 짐 ID는 한 번만 입력해야 합니다.');
    ids.add(String(sourceId));
    const options = methodsFor(entry);
    const selected = options.find(method => method.id === entry.transportChoice) ?? options[0];
    if (options.length > 1) choices.push({ sourceId, selected, options });

    let serial = 0;
    for (let copyIndex = 0; copyIndex < entry.quantity; copyIndex++) {
      let partIndex = 0;
      for (const part of selected.parts) {
        for (let n = 0; n < part.count; n++) {
          units.push({
            id: `${sourceId}_${serial++}`, sourceId, copyIndex, partIndex: partIndex++,
            sizeMm: part.sizeMm, stackable: part.stackable,
            floorOnly: selected.id === 'WHOLE' && entry.type !== 'box' && floorOnly.has(entry.label),
          });
        }
      }
    }
  }
  return { units, choices };
}
