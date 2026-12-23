import { packMultiTruck } from '../../binPacking/packer';
import { TRUCK_ORDER, TRUCK_PRESETS } from '../../binPacking/constants';
import { BOX_SPECS, BOX_SPEC_VERSION, BoxType, DEFAULT_BOX_TYPE, SizeMm } from '../../packing/boxSpecs';
import { categorySize, CATEGORY_SIZE_VERSION } from '../../packing/categorySizes';
import { measured, packSmallItems, PACKING_RULE_VERSION, SmallItem } from '../../packing/packSmallItems';
import type { UploadedImage } from '../../types/common';
import type { FurnitureEvidence } from '../../types/observation';
import { packClothing } from '../../packing/packClothing';
import { planTransport, TRANSPORT_RULE_VERSION, type TransportChoice } from '../../packing/transport';
import { SimulationFurniture } from '../../types/simulation';
import { translateLabel } from '../../utils/Translator';

export interface Entry extends Omit<SimulationFurniture, keyof SizeMm>, Partial<SizeMm> {
  evidence?: FurnitureEvidence;
  fixedFixture?: boolean;
  dimensionSource?: 'CATEGORY_DEFAULT';
  photoNumber?: number;
  centerX?: number;
  centerY?: number;
  displayName?: string;
  transportChoice?: TransportChoice;
  packing?: Pick<SmallItem, 'group' | 'weightG' | 'rotation'> & { sizeMm?: SizeMm };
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

function withEstimateSize(entry: Entry): Entry {
  if (entry.fixedFixture && entry.quantity === 0) return entry;
  if (entry.type === 'box' || entry.packing || entry.label === 'CLOTHING' || measured(entry)) return entry;

  const views = entry.evidence?.observations ?? [];
  for (const view of views) {
    if (view.measurementStatus === 'MEASURED' && measured(view)) {
      const { width, depth, height } = view;
      return { ...entry, width, depth, height };
    }
  }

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

export function truckEstimate(entries: readonly Entry[], type: BoxType = DEFAULT_BOX_TYPE, modelVersion?: string) {
  const spec = BOX_SPECS[type];
  const active = entries.filter(entry => entry.quantity > 0).map(withEstimateSize);
  const small: SmallItem[] = [];
  const bundles = [];
  for (const entry of active) {
    const { furnitureId, quantity, width, depth, height, packing } = entry;
    const prediction = entry.evidence?.observations[0]?.clothing;
    if (entry.label === 'CLOTHING' && prediction) {
      bundles.push({ sourceId: furnitureId, quantity, prediction });
      continue;
    }
    if (!packing || entry.type === 'box') continue;
    small.push({
      ...packing, sourceId: furnitureId, quantity,
      sizeMm: packing.sizeMm ?? { width: width ?? 0, depth: depth ?? 0, height: height ?? 0 },
    });
  }
  const { boxes, separate } = packSmallItems(small, spec);
  const clothing = packClothing(bundles, type);
  const estimated = new Set(bundles.map(bundle => bundle.sourceId));
  const rejected = new Set(separate.map(item => item.sourceId));
  const cargo: (Entry & SizeMm)[] = [];
  let manualCount = 0;
  const unmeasured: Entry[] = [];
  for (const entry of active) {
    if (estimated.has(entry.furnitureId)) {
      if (clothing.missing.includes(entry.furnitureId)) unmeasured.push(entry);
    } else if (entry.type === 'box') {
      manualCount += entry.quantity;
      cargo.push({ ...entry, ...spec.outerMm });
    } else if (!entry.packing || rejected.has(entry.furnitureId)) {
      if (measured(entry)) cargo.push(entry);
      else unmeasured.push(entry);
    }
  }
  if (boxes.length) cargo.push(boxEntry('packed-box', type, boxes.length));
  if (clothing.boxes.length) cargo.push(boxEntry('clothing-box', type, clothing.boxes.length));

  const transport = planTransport(cargo);
  const items = transport.units.map(({ id, sizeMm, stackable, floorOnly }) => ({
    id, stackable, floorOnly, width: sizeMm.width / 10, height: sizeMm.height / 10, depth: sizeMm.depth / 10,
  }));
  const result = packMultiTruck(items);
  const counts = new Map<string, number>();
  for (const truck of result.trucks) counts.set(truck.type, (counts.get(truck.type) ?? 0) + 1);
  return {
    box: { type, quantity: boxes.length + clothing.boxes.length + manualCount },
    belongings: active,
    boxes, clothing, separate, cargo, unmeasured, transport,
    versions: { model: modelVersion ?? null, boxSpec: BOX_SPEC_VERSION, packing: PACKING_RULE_VERSION,
      transport: TRANSPORT_RULE_VERSION, categorySizes: CATEGORY_SIZE_VERSION },
    ready: result.success && result.trucks.length > 0 && unmeasured.length === 0,
    trucks: Array.from(counts, ([type, quantity]) => ({ type, quantity })),
    unplaced: result.unplacedItems.length,
    packing: result,
  };
}

export type LoadPlan = ReturnType<typeof truckEstimate>;

export function curtainNotice({ cargo, transport }: LoadPlan) {
  const hanging = new Set(cargo.filter(item => item.label === 'CURTAIN' && item.type !== 'box')
    .map(item => item.furnitureId));
  for (const { sourceId, selected } of transport.choices) {
    if (selected.id === 'FOLDED_CURTAIN') hanging.delete(sourceId);
  }
  const height = cargo.reduce((highest, item) => hanging.has(item.furnitureId)
    ? Math.max(highest, item.height / 10) : highest, 0);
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
