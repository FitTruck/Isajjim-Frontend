import { cheaperSingleTruck, packMultiTruck } from '../../binPacking/packer';
import type { PackingOptions } from '../../binPacking/types';
import { DEFAULT_TRUCK_COSTS, TRUCK_ORDER, TRUCK_PRESETS } from '../../binPacking/constants';
import { BOX_SPECS, BOX_SPEC_VERSION, BOX_TYPES, BoxType, DEFAULT_BOX_TYPE, SizeMm } from '../../packing/boxSpecs';
import { categorySize, CATEGORY_SIZE_VERSION } from '../../packing/categorySizes';
import { measured, packSmallItems, PACKING_RULE_VERSION } from '../../packing/packSmallItems';
import type { UploadedImage } from '../../types/common';
import type { FurnitureEvidence } from '../../types/observation';
import { packClothing } from '../../packing/packClothing';
import { planTransport, toTruckItems, TRANSPORT_RULE_VERSION, type HandlingInput, type TransportChoice } from '../../packing/transport';
import { BOX_TARE_G } from '../../packing/handling';
import { textileWeightsG } from '../../packing/folding';
import { SimulationFurniture } from '../../types/simulation';
import { translateLabel } from '../../utils/Translator';

export interface Entry extends Omit<SimulationFurniture, keyof SizeMm>, Partial<SizeMm>, HandlingInput {
  evidence?: FurnitureEvidence;
  fixedFixture?: boolean;
  photoNumber?: number;
  centerX?: number;
  centerY?: number;
  displayName?: string;
  transportChoice?: TransportChoice;
}

export interface InventoryImage {
  imageId?: number;
  imageUrl: string;
  furnitureList: Entry[];
}

export type PhotoSource = Pick<UploadedImage, 'localUri' | 'firebaseUri'>
  & Partial<Pick<UploadedImage, 'width' | 'height'>>;

export interface Row {
  name: string;
  entries: Entry[];
  quantity: number;
  number: number;
  color: string;
}

export const entryName = (item: Entry) => item.displayName || translateLabel(item.label) || '이삿짐';

function packedTextileSize(entry: Entry) {
  const size = entry.packing?.sizeMm;
  return size && measured(size) && textileWeightsG.has(entry.label) ? size : undefined;
}

function withEstimateSize(entry: Entry): Entry {
  if (entry.fixedFixture && entry.quantity === 0) return entry;
  if (entry.type === 'box' || entry.label === 'CLOTHING' || measured(entry)) return entry;

  const views = entry.evidence?.observations ?? [];
  for (const view of views) {
    if (view.measurementStatus === 'MEASURED' && measured(view)) {
      const { width, depth, height } = view;
      return { ...entry, width, depth, height };
    }
  }

  if (packedTextileSize(entry)) return entry;
  const unmeasured = views.length
    ? views.some(view => view.measurementStatus === 'UNMEASURED')
    : [entry.width, entry.depth, entry.height].every(axis => axis == null || axis === 0);
  const size = unmeasured && categorySize(entry.label);
  return size ? { ...entry, ...size, dimensionSource: 'CATEGORY_DEFAULT' } : entry;
}

function badgeColor(label: string) {
  if (/TV|MONITOR|REFRIGERATOR|WASHER|DRYER|AIR_CONDITIONER/.test(label)) return '#0088ff';
  if (/PLANT|FLOWER|TREE/.test(label)) return '#34c759';
  if (/COMPUTER|ELECTRONIC|LAPTOP|MICROWAVE/.test(label)) return '#6155f5';
  return '#ac7f5e';
}

function sameUnit(a: Entry, b: Entry) {
  if (a.fixedFixture || b.fixedFixture) return false;
  if (a.label !== b.label || a.type !== b.type || a.dimensionSource !== b.dimensionSource) return false;
  if (a.weightG !== b.weightG || a.maxTopLoadG !== b.maxTopLoadG) return false;
  if (a.type === 'box') return true;
  if (a.transportChoice !== b.transportChoice || a.packing || b.packing || !measured(a) || !measured(b)) return false;
  return a.width === b.width && a.depth === b.depth && a.height === b.height;
}

export function rowsFor(items: Entry[], grouped: boolean, editing = false) {
  const rows: Row[] = [];
  for (const original of items) {
    const item = editing ? withEstimateSize(original) : original;
    const name = entryName(item);
    const existing = grouped && rows.find(row => row.name === name && (!editing || sameUnit(row.entries[0], item)));
    if (existing) {
      existing.quantity += item.quantity;
      existing.entries.push(item);
    } else {
      const number = grouped ? rows.length + 1 : item.photoNumber ?? rows.length + 1;
      rows.push({ name, entries: [item], quantity: item.quantity, number, color: badgeColor(item.label) });
    }
  }
  return rows;
}

function boxEntry(furnitureId: string, type: BoxType, quantity: number): Entry & SizeMm {
  return {
    furnitureId, quantity, label: 'box', type: 'box', displayName: '박스',
    ...BOX_SPECS[type].outerMm,
  };
}

let nextBoxId = 0;

export function addedBox(type: BoxType = DEFAULT_BOX_TYPE): Entry {
  return boxEntry(`added-${++nextBoxId}`, type, 1);
}

interface EstimateOptions extends Pick<PackingOptions, 'truckCosts' | 'rearDoors'> {
  boxCosts?: Partial<Record<BoxType, number>>;
}

function plansForBox(active: Entry[], type: BoxType, modelVersion: string | undefined, options: EstimateOptions) {
  const spec = BOX_SPECS[type];
  const price = options.boxCosts?.[type] ?? 1;
  if (!Number.isFinite(price) || price < 0) throw new RangeError('박스 비교 비용은 0 이상이어야 합니다.');
  const bundles = [];
  const measuredCargo: (Entry & SizeMm)[] = [];
  const unmeasured: Entry[] = [];
  let manualCount = 0;
  for (const entry of active) {
    const prediction = entry.evidence?.observations[0]?.clothing;
    if (entry.label === 'CLOTHING' && prediction) {
      bundles.push({ sourceId: entry.furnitureId, quantity: entry.quantity, prediction });
    } else if (entry.type === 'box') {
      manualCount += entry.quantity;
      measuredCargo.push({ ...entry, ...spec.outerMm });
    } else if (measured(entry)) {
      measuredCargo.push(entry);
    } else {
      const size = packedTextileSize(entry);
      if (size && entry.transportChoice !== 'WHOLE') {
        measuredCargo.push({ ...entry, ...size, dimensionSource: 'PACKING' });
      } else {
        unmeasured.push(entry);
      }
    }
  }
  const planned = planTransport(measuredCargo, spec.innerMm);
  for (const entry of unmeasured) {
    const { packing, furnitureId, quantity } = entry;
    if (entry.transportChoice !== 'WHOLE' && packing?.sizeMm && measured(packing.sizeMm)) {
      const candidate = planTransport([{ ...entry, ...packing.sizeMm }], spec.innerMm).small[0];
      if (candidate) planned.small.push({ ...candidate, sourceId: furnitureId, quantity });
    }
  }
  const { boxes: packedBoxes, previousBoxes, separate } = packSmallItems(planned.small, spec);
  const clothing = packClothing(bundles, type);
  const packed = new Set(packedBoxes.flatMap(box => box.contents.map(item => item.sourceId)));
  const loose = measuredCargo.filter(entry => !packed.has(entry.furnitureId));
  const fragile = new Set(planned.units.filter(unit => unit.loadLast).map(unit => unit.sourceId));
  const missing = unmeasured.filter(entry => !packed.has(entry.furnitureId))
    .concat(active.filter(entry => clothing.missing.includes(entry.furnitureId)));

  function load(boxes: typeof packedBoxes) {
    const containers = [];
    if (boxes.length) containers.push(boxEntry('packed-box', type, boxes.length));
    if (clothing.boxes.length) containers.push(boxEntry('clothing-box', type, clothing.boxes.length));
    const cargo = loose.concat(containers);
    const units = planned.units.filter(unit => !packed.has(unit.sourceId));
    for (const unit of planTransport(containers).units) {
      const contents = unit.sourceId === 'packed-box' ? boxes[unit.copyIndex] : undefined;
      const loadLast = contents?.group === 'fragile' || !!contents?.contents.some(c => fragile.has(c.sourceId));
      units.push({
        ...unit, weightG: (contents?.weightG ?? spec.maxWeightG) + BOX_TARE_G,
        loadLast, carry: loadLast ? 'fragile' : undefined,
        floorOnly: loadLast, stackable: !loadLast, maxTopLoadG: loadLast ? 0 : unit.maxTopLoadG,
      });
    }
    const transport = { choices: planned.choices, units };
    const result = packMultiTruck(toTruckItems(units), {
      practical: true, truckCosts: options.truckCosts, rearDoors: options.rearDoors,
    });
    const counts = new Map<string, number>();
    for (const truck of result.trucks) counts.set(truck.type, (counts.get(truck.type) ?? 0) + 1);
    const quantity = boxes.length + clothing.boxes.length + manualCount;
    return {
      box: { type, quantity }, comparisonCost: result.cost + quantity * price,
      belongings: active,
      boxes, clothing, separate, cargo, unmeasured: missing, transport,
      versions: { model: modelVersion ?? null, boxSpec: BOX_SPEC_VERSION, packing: PACKING_RULE_VERSION,
        transport: TRANSPORT_RULE_VERSION, categorySizes: CATEGORY_SIZE_VERSION },
      ready: result.success && result.trucks.length > 0 && missing.length === 0,
      rearDoorEstimated: result.trucks.some(truck => !options.rearDoors?.[truck.type]),
      trucks: Array.from(counts, ([type, quantity]) => ({ type, quantity })),
      unplaced: result.unplacedItems.length,
      packing: result,
    };
  }

  const compact = load(packedBoxes);
  if (!previousBoxes) return [compact];
  const cheapest = Math.min(...TRUCK_ORDER.map(t => options.truckCosts?.[t] ?? DEFAULT_TRUCK_COSTS[t]));
  const extra = (previousBoxes.length - packedBoxes.length) * price;
  if (compact.packing.success && compact.packing.cost <= cheapest + extra) return [compact];
  return [compact, load(previousBoxes)];
}

export function truckEstimate(entries: readonly Entry[], type?: BoxType, modelVersion?: string, options: EstimateOptions = {}) {
  const active = entries.filter(entry => entry.quantity > 0).map(withEstimateSize);
  if (new Set(active.map(entry => String(entry.furnitureId))).size !== active.length) {
    throw new Error('중복된 짐 ID는 한 번만 입력해야 합니다.');
  }
  const candidates = plansForBox(active, type ?? DEFAULT_BOX_TYPE, modelVersion, options);
  const first = candidates[0];
  if (!type && (first.box.quantity || first.separate.length || first.clothing.missing.length)) {
    for (const other of BOX_TYPES) {
      if (other !== first.box.type) candidates.push(...plansForBox(active, other, modelVersion, options));
    }
  }
  const plan = candidates.sort((a, b) =>
    Number(b.ready) - Number(a.ready)
    || a.unmeasured.length - b.unmeasured.length || a.unplaced - b.unplaced
    || a.separate.length - b.separate.length
    || a.comparisonCost - b.comparisonCost || a.box.quantity - b.box.quantity
  )[0];
  let suggestion = null;
  let ceiling = plan.ready ? plan.comparisonCost : Infinity;
  for (const candidate of candidates) {
    if (candidate.separate.length > plan.separate.length) continue;
    const option = sideSuggestion(candidate, options, ceiling);
    if (option) {
      suggestion = option;
      ceiling = option.comparisonCost;
    }
  }
  return { ...plan, sideSuggestion: suggestion };
}

function sideSuggestion(plan: ReturnType<typeof plansForBox>[number], settings: EstimateOptions, ceiling: number) {
  if (plan.unmeasured.length) return null;
  const { units, choices } = plan.transport;
  const confirmed = new Set(plan.belongings.filter(item => item.transportChoice).map(item => item.furnitureId));
  const side = new Map(choices.flatMap(({ sourceId, selected, options }) => {
    if (confirmed.has(sourceId) || selected.id === 'ALLOW_SIDE') return [];
    const poses = options.find(option => option.id === 'ALLOW_SIDE')?.orientations;
    return poses ? [[sourceId, poses] as const] : [];
  }));
  if (!side.size) return null;
  const items = toTruckItems(units.map(unit => ({
    ...unit, orientations: side.get(unit.sourceId) ?? unit.orientations,
  })));
  const boxCost = plan.comparisonCost - plan.packing.cost;
  const result = cheaperSingleTruck(items, ceiling - boxCost, {
    practical: true, truckCosts: settings.truckCosts, rearDoors: settings.rearDoors,
  });
  if (!result) return null;
  const poses = new Map(result.placedItems.map(item => [item.itemId, item.orientation]));
  const affected = new Set(units.filter(unit => side.has(unit.sourceId) &&
    !unit.orientations.includes(poses.get(unit.id)!)).map(unit => unit.sourceId));
  if (!affected.size) return null;
  return { type: result.truckType, sourceIds: [...affected], box: plan.box, comparisonCost: result.cost + boxCost };
}

export type LoadPlan = ReturnType<typeof truckEstimate>;

export function curtainNotice({ cargo, transport }: LoadPlan) {
  const hanging = new Set(cargo.filter(item => item.label === 'CURTAIN' && item.type !== 'box')
    .map(item => item.furnitureId));
  for (const { sourceId, selected } of transport.choices) {
    if (selected.id === 'FOLDED_CURTAIN') hanging.delete(sourceId);
  }
  const height = transport.units.reduce((highest, unit) => hanging.has(unit.sourceId)
    ? Math.max(highest, unit.sizeMm.height / 10) : highest, 0);
  const smaller = [...TRUCK_ORDER].reverse().find(type => TRUCK_PRESETS[type].height < height);
  if (!smaller) return null;
  const limit = TRUCK_PRESETS[smaller].height;
  const shown = Math.round(height * 10) / 10;
  const length = shown > limit ? ` ${shown}cm` : '';
  return `접지 않은 커튼의 높이${length}가 ${smaller.replace('ton', '톤')} 적재함 높이 ${limit}cm를 넘어요. 접은 크기에 따라 추천 차량이 달라질 수 있어요.`;
}

export const truckLabel = (type: string) => type.replace('ton', '톤 트럭');

export const describeTrucks = (trucks: LoadPlan['trucks']) =>
  trucks.map(({ type, quantity }) => `${truckLabel(type)} ${quantity}대`).join('와 ');
