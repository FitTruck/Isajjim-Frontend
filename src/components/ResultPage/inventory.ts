import { packMultiTruck } from '../../binPacking/packer';
import { SimulationFurniture } from '../../types/simulation';
import { translateLabel } from '../../utils/Translator';

export interface Entry extends SimulationFurniture {
  centerX?: number;
  centerY?: number;
  displayName?: string;
}

export interface InventoryImage {
  imageUrl: string;
  furnitureList: Entry[];
}

export interface Row {
  name: string;
  entries: Entry[];
  quantity: number;
  number: number;
  color: string;
}

function badgeColor(label: string) {
  if (/TV|MONITOR|REFRIGERATOR|WASHER|DRYER|AIR_CONDITIONER/.test(label)) return '#0088ff';
  if (/PLANT|FLOWER|TREE/.test(label)) return '#34c759';
  if (/COMPUTER|ELECTRONIC|LAPTOP|MICROWAVE/.test(label)) return '#6155f5';
  return '#ac7f5e';
}

export function rowsFor(items: Entry[], grouped: boolean) {
  const rows: Row[] = [];
  for (const item of items) {
    const name = item.displayName || translateLabel(item.label) || '이삿짐';
    const existing = grouped && rows.find(row => row.name === name);
    if (existing) {
      existing.quantity += item.quantity;
      existing.entries.push(item);
    } else {
      rows.push({ name, entries: [item], quantity: item.quantity, number: rows.length + 1, color: badgeColor(item.label) });
    }
  }
  return rows;
}

export function addedBox(): Entry {
  return {
    furnitureId: `added-${Date.now()}`, quantity: 1, label: 'box', type: 'box',
    displayName: '박스', width: 500, height: 350, depth: 300,
  };
}

export function truckEstimate(entries: Entry[]) {
  // Space3D also uses the project's packer. Compute here so the estimate works without WebGL.
  const items = entries.flatMap(entry => Array.from({ length: entry.quantity }, (_, n) => ({
    id: `${entry.furnitureId}_${n}`,
    width: Math.max(entry.width / 1000, 0.001) * 100,
    height: Math.max(entry.height / 1000, 0.001) * 100,
    depth: Math.max(entry.depth / 1000, 0.001) * 100,
  })));
  const result = packMultiTruck(items);
  const counts = new Map<string, number>();
  for (const truck of result.trucks) counts.set(truck.type, (counts.get(truck.type) ?? 0) + 1);
  return {
    trucks: Array.from(counts, ([type, quantity]) => ({ type, quantity })),
    unplaced: result.unplacedItems.length,
    packing: result,
  };
}

export const truckLabel = (type: string) => type.replace('ton', '톤 트럭');
