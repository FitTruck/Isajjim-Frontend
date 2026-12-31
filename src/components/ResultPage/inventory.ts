import { cheaperSingleTruck, draftTrucks, improveTrucks } from '../../binPacking/packer';
import type { MultiTruckResult, PackingOptions } from '../../binPacking/types';
import { DEFAULT_TRUCK_COSTS, TRUCK_ORDER, TRUCK_PRESETS } from '../../binPacking/constants';
import { BOX_SPECS, BOX_SPEC_VERSION, BOX_TYPES, BoxType, DEFAULT_BOX_TYPE, SizeMm } from '../../packing/boxSpecs';
import { categorySize, CATEGORY_SIZE_VERSION } from '../../packing/categorySizes';
import { measured, packSmallItems, PACKING_RULE_VERSION } from '../../packing/packSmallItems';
import type { UploadedImage } from '../../types/common';
import type { FurnitureEvidence } from '../../types/observation';
import { packClothing } from '../../packing/packClothing';
import { planTransport, toTruckItems, TRANSPORT_RULE_VERSION, type HandlingInput, type TransportChoice } from '../../packing/transport';
import { BOX_TARE_G, openBoxHeight, PLANT_GROUP } from '../../packing/handling';
import { textileWeightsG } from '../../packing/folding';
import { SimulationFurniture } from '../../types/simulation';
import { finish, type Steps } from '../../utils/steps';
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

const rulesFor = ({ truckCosts, rearDoors }: EstimateOptions): PackingOptions => ({ practical: true, truckCosts, rearDoors });

interface Packed {
  box: { type: BoxType; quantity: number };
  boxCost: number;
  belongings: Entry[];
  boxes: ReturnType<typeof packSmallItems>['boxes'];
  clothing: ReturnType<typeof packClothing>;
  separate: ReturnType<typeof packSmallItems>['separate'];
  cargo: (Entry & SizeMm)[];
  unmeasured: Entry[];
  transport: Pick<ReturnType<typeof planTransport>, 'choices' | 'units'>;
  versions: { model: string | null; boxSpec: number; packing: number; transport: number; categorySizes: number };
}

/** 포장한 짐에 트럭 배치를 더한다. */
function withTrucks(packed: Packed, packing: MultiTruckResult, options: EstimateOptions) {
  const counts = new Map<string, number>();
  for (const truck of packing.trucks) counts.set(truck.type, (counts.get(truck.type) ?? 0) + 1);
  return {
    ...packed,
    comparisonCost: packing.cost + packed.boxCost,
    ready: packing.success && packing.trucks.length > 0 && packed.unmeasured.length === 0,
    rearDoorEstimated: packing.trucks.some(truck => !options.rearDoors?.[truck.type]),
    trucks: Array.from(counts, ([type, quantity]) => ({ type, quantity })),
    unplaced: packing.unplacedItems.length,
    packing,
  };
}

type TruckPlan = ReturnType<typeof withTrucks>;

function* plansForBox(active: Entry[], type: BoxType, modelVersion: string | undefined, options: EstimateOptions): Steps<TruckPlan[]> {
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
  const heights = new Map(measuredCargo.map(entry => [entry.furnitureId, entry.height]));
  const fragile = new Set(planned.units.filter(unit => unit.loadLast).map(unit => unit.sourceId));
  const missing = unmeasured.filter(entry => !packed.has(entry.furnitureId))
    .concat(active.filter(entry => clothing.missing.includes(entry.furnitureId)));

  function* load(boxes: typeof packedBoxes): Steps<TruckPlan> {
    const containers = [];
    if (boxes.length) containers.push(boxEntry('packed-box', type, boxes.length));
    if (clothing.boxes.length) containers.push(boxEntry('clothing-box', type, clothing.boxes.length));
    const cargo = loose.concat(containers);
    const units = planned.units.filter(unit => !packed.has(unit.sourceId));
    for (const unit of planTransport(containers).units) {
      const contents = unit.sourceId === 'packed-box' ? boxes[unit.copyIndex] : undefined;
      // 화분 박스는 뚜껑이 열려 있어 위를 비우지만, 튼튼한 가구 위에는 올릴 수 있다.
      const plants = contents?.group === PLANT_GROUP
        ? contents.contents.map(item => heights.get(item.sourceId) ?? 0) : [];
      const loadLast = !plants.length
        && (contents?.group === 'fragile' || !!contents?.contents.some(c => fragile.has(c.sourceId)));
      const clearTop = loadLast || plants.length > 0;
      units.push({
        ...unit, sizeMm: { ...unit.sizeMm, height: openBoxHeight(plants, spec.innerMm, spec.outerMm) },
        weightG: (contents?.weightG ?? spec.maxWeightG) + BOX_TARE_G,
        loadLast, carry: loadLast ? 'fragile' : undefined,
        floorOnly: loadLast, stackable: !clearTop, maxTopLoadG: clearTop ? 0 : unit.maxTopLoadG,
      });
    }
    const transport = { choices: planned.choices, units };
    const quantity = boxes.length + clothing.boxes.length + manualCount;
    const packing = yield* draftTrucks(toTruckItems(units), rulesFor(options));
    return withTrucks({
      box: { type, quantity }, boxCost: quantity * price,
      belongings: active,
      boxes, clothing, separate, cargo, unmeasured: missing, transport,
      versions: { model: modelVersion ?? null, boxSpec: BOX_SPEC_VERSION, packing: PACKING_RULE_VERSION,
        transport: TRANSPORT_RULE_VERSION, categorySizes: CATEGORY_SIZE_VERSION },
    }, packing, options);
  }

  const compact = yield* load(packedBoxes);
  if (!previousBoxes) return [compact];
  const cheapest = Math.min(...TRUCK_ORDER.map(t => options.truckCosts?.[t] ?? DEFAULT_TRUCK_COSTS[t]));
  const extra = (previousBoxes.length - packedBoxes.length) * price;
  if (compact.packing.success && compact.packing.cost <= cheapest + extra) return [compact];
  return [compact, yield* load(previousBoxes)];
}

/** 빠지거나 따로 싣는 짐이 적은 순서 */
const compareCoverage = (a: TruckPlan, b: TruckPlan) =>
  Number(b.ready) - Number(a.ready)
  || a.unmeasured.length - b.unmeasured.length || a.unplaced - b.unplaced
  || a.separate.length - b.separate.length;

const compareCost = (a: TruckPlan, b: TruckPlan) =>
  a.comparisonCost - b.comparisonCost || a.box.quantity - b.box.quantity;

export type EstimateInput = [entries: readonly Entry[], type?: BoxType, modelVersion?: string, options?: EstimateOptions];

export const truckEstimate = (...input: EstimateInput) => finish(truckEstimateSteps(...input));

/** 화면을 멈추지 않도록 나눠서 할 수 있는 견적 계산 */
export function* truckEstimateSteps(...[entries, type, modelVersion, options = {}]: EstimateInput): Steps<
  TruckPlan & { sideSuggestion: SideSuggestion | null }
> {
  const active = entries.filter(entry => entry.quantity > 0).map(withEstimateSize);
  if (new Set(active.map(entry => String(entry.furnitureId))).size !== active.length) {
    throw new Error('중복된 짐 ID는 한 번만 입력해야 합니다.');
  }
  const candidates = yield* plansForBox(active, type ?? DEFAULT_BOX_TYPE, modelVersion, options);
  const first = candidates[0];
  if (!type && (first.box.quantity || first.separate.length || first.clothing.missing.length)) {
    for (const other of BOX_TYPES) {
      if (other !== first.box.type) candidates.push(...yield* plansForBox(active, other, modelVersion, options));
    }
  }
  // 다시 실으면 비용 순서가 바뀔 수 있으므로, 비용만 다른 포장 방법은 모두 다시 실어 본 뒤 고른다.
  const [draft] = [...candidates].sort((a, b) => compareCoverage(a, b) || compareCost(a, b));
  const improved: TruckPlan[] = [];
  for (const candidate of candidates.filter(other => !compareCoverage(draft, other))) {
    const packing = yield* improveTrucks(
      toTruckItems(candidate.transport.units), candidate.packing, rulesFor(options));
    improved.push(withTrucks(candidate, packing, options));
  }
  const [plan] = improved.sort(compareCost);
  let suggestion: SideSuggestion | null = null;
  let ceiling = plan.ready ? plan.comparisonCost : Infinity;
  for (const candidate of candidates) {
    if (candidate.separate.length > plan.separate.length) continue;
    const option = yield* sideSuggestion(candidate, options, ceiling);
    if (option) {
      suggestion = option;
      ceiling = option.comparisonCost;
    }
  }
  return { ...plan, sideSuggestion: suggestion };
}

interface SideSuggestion {
  type: string;
  sourceIds: Entry['furnitureId'][];
  box: TruckPlan['box'];
  comparisonCost: number;
}

function* sideSuggestion(plan: TruckPlan, settings: EstimateOptions, ceiling: number): Steps<SideSuggestion | null> {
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
  const result = yield* cheaperSingleTruck(items, ceiling - plan.boxCost, rulesFor(settings));
  if (!result) return null;
  const poses = new Map(result.placedItems.map(item => [item.itemId, item.orientation]));
  const affected = new Set(units.filter(unit => side.has(unit.sourceId) &&
    !unit.orientations.includes(poses.get(unit.id)!)).map(unit => unit.sourceId));
  if (!affected.size) return null;
  return { type: result.truckType, sourceIds: [...affected], box: plan.box, comparisonCost: result.cost + plan.boxCost };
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
