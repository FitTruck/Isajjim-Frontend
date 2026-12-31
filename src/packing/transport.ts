import type { CarryMode, OBBItem, Orientation } from '../binPacking/types';
import type { SimulationFurniture } from '../types/simulation';
import { BOX_SPECS, DEFAULT_BOX_TYPE, type SizeMm } from './boxSpecs';
import { textilePlan, textileWeightsG } from './folding';
import { allowedOrientations, BOX_HANDLING, boxedItem, handlingFor, transportSize } from './handling';
import { fitsInBox, measured, type SmallItem } from './packSmallItems';

export { foldCurtain } from './folding';

export const TRANSPORT_RULE_VERSION = 6;

export type TransportChoice = 'WHOLE' | 'FOLDED_CURTAIN' | 'FOLDED_TEXTILE' | 'BOXED'
  | 'ALLOW_SIDE' | 'FLAT_MIRROR' | '094.167.59' | '802.177.98';

export interface HandlingInput {
  dimensionSource?: 'CATEGORY_DEFAULT' | 'PACKING';
  weightG?: number;
  maxTopLoadG?: number;
  packing?: Pick<SmallItem, 'group' | 'weightG' | 'rotation'> & { sizeMm?: SizeMm };
}

interface TransportSource extends SimulationFurniture, HandlingInput {}

interface Part {
  name: string;
  count: number;
  sizeMm: SizeMm;
  maxTopLoadG?: number;
}

interface Method {
  id: TransportChoice;
  name: string;
  parts: Part[];
  orientations?: readonly Orientation[];
  pack?: Pick<SmallItem, 'group' | 'rotation' | 'weightG' | 'sizeMm'>;
}

interface TransportUnit {
  id: string;
  sourceId: TransportSource['furnitureId'];
  copyIndex: number;
  partIndex: number;
  sizeMm: SizeMm;
  stackable: boolean;
  floorOnly: boolean;
  orientations: readonly Orientation[];
  weightG: number;
  maxTopLoadG: number;
  loadLast: boolean;
  carry?: CarryMode;
}

const packages = new Map<string, Method>([
  ['DESK', {
    id: '094.167.59', name: '이케아 락캅텐/아딜스 120×60 분해',
    parts: [
      { name: '상판', count: 1, sizeMm: { width: 1200, depth: 600, height: 30 }, maxTopLoadG: 10000 },
      { name: '다리', count: 4, sizeMm: { width: 750, depth: 120, height: 60 } },
    ],
  }],
  ['FOLDING_CHAIR', {
    id: '802.177.98', name: '이케아 군데 접기',
    parts: [{ name: '접은 의자', count: 1, sizeMm: { width: 900, depth: 420, height: 70 } }],
  }],
]);

function methodsFor(entry: TransportSource, inner: SizeMm): Method[] {
  const { width, depth, height, label, packing } = entry;
  const rule = entry.type === 'box' ? BOX_HANDLING : handlingFor(label, entry.type);
  const sizeMm = transportSize({ width, depth, height }, rule.form);
  const whole: Method = {
    id: 'WHOLE', name: rule.form === 'mattress' ? '눕혀 싣기' : '그대로 싣기',
    parts: [{ name: '원래 크기', count: 1, sizeMm }],
  };
  if (entry.type === 'box') return [whole];
  const boxed = boxedItem(rule, sizeMm, inner);
  const boxedWeightG = entry.weightG ?? boxed.weightG;
  const fitsBox = !packing && !textileWeightsG.has(label) && Object.values(BOX_SPECS).some(spec =>
    boxedWeightG <= spec.maxWeightG && fitsInBox(boxedItem(rule, sizeMm, spec.innerMm).sizeMm, spec.innerMm, boxed.rotation));
  if (fitsBox) {
    return [{ ...whole, id: 'BOXED', name: '박스에 담기', pack: { ...boxed, weightG: boxedWeightG } }, whole];
  }
  if (rule.loadLast && !packing) {
    if (rule.side?.pose === 'flat-mirror') {
      const methods: Method[] = [];
      if (sizeMm.height !== Math.max(sizeMm.width, sizeMm.depth)) {
        methods.push({
          ...whole, id: 'ALLOW_SIDE', name: '세우는 방향 자동 선택',
          orientations: allowedOrientations(sizeMm, 'end'),
        });
      }
      return [...methods, { ...whole, name: '기본 방향으로 고정' }, {
        ...whole, id: 'FLAT_MIRROR', name: '보호 포장 후 눕혀 싣기',
        orientations: allowedOrientations(sizeMm, 'flat-mirror'),
      }];
    }
    return [whole];
  }

  const supplied = packing?.sizeMm;
  const hasPackedSize = supplied && (entry.dimensionSource === 'PACKING'
    || supplied.width !== width || supplied.depth !== depth || supplied.height !== height);
  const folded = label === 'CURTAIN' ? 'FOLDED_CURTAIN' : 'FOLDED_TEXTILE';
  if (packing && hasPackedSize && measured(supplied) && textileWeightsG.has(label)) {
    if (entry.transportChoice === 'WHOLE') return [whole];
    return [{
      id: folded, name: '입력한 포장 크기로 싣기',
      parts: [{ name: '포장 크기', count: 1, sizeMm: supplied }],
      pack: { ...packing, weightG: entry.weightG ?? packing.weightG, sizeMm: supplied },
    }];
  }
  const textile = !hasPackedSize && textilePlan(label, sizeMm, inner, packing?.rotation);
  if (textile) {
    const pack = {
      group: packing?.group ?? 'textile', weightG: entry.weightG ?? packing?.weightG ?? textile.weightG,
      rotation: packing?.rotation, sizeMm: textile.sizeMm,
    };
    if (!textile.folded && !textile.fits) return [{ ...whole, pack }];
    return [{
      id: textile.folded ? folded : 'BOXED', name: textile.folded ? '접어서 싣기' : '박스에 담기',
      parts: [{ name: textile.folded ? '접은 크기' : '원래 크기', count: 1, sizeMm: textile.sizeMm }],
      pack,
    }, whole];
  }
  if (packing) return [{ ...whole, pack: {
    ...packing, weightG: entry.weightG ?? packing.weightG, sizeMm: packing.sizeMm ?? sizeMm,
  } }];
  if (label === 'DESK' && !rule.side) return [whole];
  let options = [whole];
  if (rule.side) {
    const auto = rule.side.mode === 'auto';
    const side: Method = {
      ...whole, id: 'ALLOW_SIDE', name: auto ? '적재 방향 자동 선택' : '다른 면으로 세우기 허용',
      orientations: allowedOrientations(sizeMm, rule.side.pose),
    };
    const name = rule.form === 'mattress' ? '눕혀 싣기로 고정' : '기본 방향으로 고정';
    options = auto ? [side, { ...whole, name }] : [whole, side];
  }
  const packaged = packages.get(label);
  if (packaged) options.push(packaged);
  return options;
}

function handling(entry: TransportSource, selected: Method, part: Part) {
  const box = entry.type === 'box';
  const rule = box ? BOX_HANDLING : handlingFor(entry.label, entry.type);
  const { width, depth, height } = part.sizeMm;
  const padding = (rule.paddingMm ?? 0) * 2;
  const loadLast = !!rule.loadLast || entry.packing?.group === 'fragile';
  const carry: CarryMode | undefined = loadLast ? (rule.form === 'screen' ? 'panel' : 'fragile') : undefined;
  const softBundle = textileWeightsG.has(entry.label) && !!selected.pack;
  const packaged = selected.id === '094.167.59' || selected.id === '802.177.98';
  const weight = entry.weightG ?? selected.pack?.weightG ?? entry.packing?.weightG
    ?? (!box ? textileWeightsG.get(entry.label) : undefined);
  const totalG = weight && Number.isFinite(weight) && weight > 0 ? weight : rule.weightG;
  const weightG = selected.id === '094.167.59'
    ? Math.ceil(totalG * (part.count === 1 ? 0.6 : 0.1)) : totalG;
  const topLimit = packaged ? part.maxTopLoadG : rule.maxTopLoadG;
  const maxTopLoadG = loadLast || !topLimit ? 0 : Math.min(topLimit, entry.maxTopLoadG ?? topLimit);
  return {
    sizeMm: { width: width + padding, depth: depth + padding, height: height + padding },
    weightG, loadLast, carry, maxTopLoadG, stackable: maxTopLoadG > 0,
    floorOnly: loadLast || !(rule.canRideOnTop || softBundle || packaged),
    orientations: selected.orientations ?? allowedOrientations(part.sizeMm),
  };
}

export function planTransport(cargo: readonly TransportSource[], inner: SizeMm = BOX_SPECS[DEFAULT_BOX_TYPE].innerMm) {
  const units: TransportUnit[] = [];
  const choices: { sourceId: TransportUnit['sourceId']; selected: Method; options: Method[] }[] = [];
  const small: SmallItem[] = [];
  const ids = new Set<string>();
  for (const entry of cargo) {
    const sourceId = entry.furnitureId;
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 0) {
      throw new RangeError('운반 수량은 0 이상의 정수여야 합니다.');
    }
    if (!entry.quantity) continue;
    if (ids.has(String(sourceId))) throw new Error('중복된 짐 ID는 한 번만 입력해야 합니다.');
    ids.add(String(sourceId));
    const options = methodsFor(entry, inner);
    const selected = options.find(method => method.id === entry.transportChoice) ?? options[0];
    if (options.length > 1 || (entry.type !== 'box' && handlingFor(entry.label, entry.type).maxTopLoadG)) {
      choices.push({ sourceId, selected, options });
    }
    if (selected.pack) small.push({ ...selected.pack, sourceId, quantity: entry.quantity });

    let serial = 0;
    for (let copyIndex = 0; copyIndex < entry.quantity; copyIndex++) {
      let partIndex = 0;
      for (const part of selected.parts) {
        const policy = handling(entry, selected, part);
        for (let n = 0; n < part.count; n++) {
          units.push({ id: `${sourceId}_${serial++}`, sourceId, copyIndex, partIndex: partIndex++, ...policy });
        }
      }
    }
  }
  return { units, choices, small };
}

export function toTruckItems(units: readonly TransportUnit[]): OBBItem[] {
  return units.map(({ id, sizeMm, stackable, floorOnly, weightG, maxTopLoadG, orientations, loadLast, carry }) => ({
    id, stackable, floorOnly, weightG, maxTopLoadG, orientations, loadLast, carry,
    width: sizeMm.width / 10, depth: sizeMm.depth / 10, height: sizeMm.height / 10,
  }));
}
