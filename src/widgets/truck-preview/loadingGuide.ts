import { aisleForEstimate } from '../../domain/bin-packing/access';
import { loadingSequence } from '../truck-simulation/loadingMotion';
import { entryName, type LoadPlan } from '../../domain/inventory/inventory';

export function loadingGuide({ packing: { trucks }, cargo, transport, boxes }: LoadPlan) {
  if (!trucks.some(truck => truck.placements.some(item => item.loadLast))) return [];

  const names = new Map(cargo.map(entry => [entry.furnitureId, entryName(entry)]));
  const parts = new Map(transport.choices.filter(({ selected }) => selected.parts.length > 1)
    .map(({ sourceId, selected }) => [sourceId, selected.parts.flatMap(p => Array<string>(p.count).fill(p.name))]));
  const units = new Map(transport.units.map(unit => [unit.id, unit]));
  const placed = new Map(trucks.flatMap(truck => truck.placements.map(item => [item.itemId, item] as const)));
  const shapes = new Map<string, Set<string>>();
  for (const item of placed.values()) {
    const name = names.get(units.get(item.itemId)!.sourceId)!;
    if (!shapes.has(name)) shapes.set(name, new Set());
    shapes.get(name)!.add([item.width, item.depth, item.height].join(' × '));
  }

  const steps: { name: string; quantity: number; aisle: boolean }[] = [];
  let previousSource: string | number | undefined;
  for (const { itemId, truckIdx } of loadingSequence(trucks)) {
    const { sourceId, copyIndex, partIndex } = units.get(itemId)!;
    const part = parts.get(sourceId)?.[partIndex];
    let name = names.get(sourceId)!;
    const box = placed.get(itemId)!;
    if (box.carry === 'panel' && shapes.get(name)!.size > 1) {
      name += ` (${box.width} × ${box.depth} × ${box.height}cm)`;
    }
    if (part) name += ` ${part}`;
    if (sourceId === 'packed-box') name = `박스 ${copyIndex + 1}`;
    if (sourceId === 'clothing-box') name = `박스 ${boxes.length + copyIndex + 1}`;
    if (trucks.length > 1) name = `${truckIdx + 1}번 트럭 · ${name}`;

    const aisle = aisleForEstimate(box, trucks[truckIdx].type);
    const previous = steps.at(-1);
    if (previous && previousSource === sourceId && previous.name === name && previous.aisle === aisle) previous.quantity++;
    else steps.push({ name, quantity: 1, aisle });
    previousSource = sourceId;
  }
  return steps;
}
