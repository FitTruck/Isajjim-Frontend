import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { canLoadInOrder } from '../../src/domain/bin-packing/access';
import { DEFAULT_TRUCK_COSTS, TRUCK_PRESETS } from '../../src/domain/bin-packing/constants';
import { rotatedSize, UPRIGHT } from '../../src/domain/bin-packing/orientation';
import { findSupports } from '../../src/domain/bin-packing/support';
import type { PlacedBox } from '../../src/domain/bin-packing/types';
import type { LoadPlan } from '../../src/domain/inventory/inventory';
import { BOX_SPECS } from '../../src/domain/packing/boxSpecs';
import { BOX_HANDLING, BOX_TARE_G, boxedItem, handlingFor } from '../../src/domain/packing/handling';
import { toTruckItems } from '../../src/domain/packing/transport';
import type { Sample } from './samples';

export function verify({ entries, optimum, boxType }: Sample, plan: LoadPlan) {
  ok(plan.ready && !plan.unplaced && !plan.separate.length);
  if (boxType) strictEqual(plan.box.type, boxType);
  const pending = new Map(toTruckItems(plan.transport.units).map(item => [item.id, item]));
  const copies = entries.flatMap(e => Array.from({ length: e.quantity }, (_, i) => e.furnitureId + '_' + i));
  const loose = plan.transport.units.filter(u => u.sourceId !== 'packed-box');
  // 나눠 싣는 짐은 부분이 여러 개여도 한 개로 센다.
  const source = [...new Set(loose.map(u => u.sourceId + '_' + u.copyIndex))];
  const manualBoxes = entries.filter(e => e.type === 'box');
  const manual = manualBoxes.reduce((n, e) => n + e.quantity, 0);
  strictEqual(plan.box.quantity, manual + plan.boxes.length);
  const packed = plan.transport.units.filter(u => u.sourceId === 'packed-box');
  deepStrictEqual(packed.map(u => u.copyIndex).sort(), plan.boxes.map((_, i) => i).sort());
  const { innerMm, outerMm, maxWeightG } = BOX_SPECS[plan.box.type];
  for (const entry of manualBoxes) {
    const units = plan.transport.units.filter(u => u.sourceId === entry.furnitureId);
    strictEqual(units.length, entry.quantity);
    for (const unit of units) {
      deepStrictEqual(unit.sizeMm, outerMm);
      strictEqual(unit.weightG, entry.weightG ?? BOX_HANDLING.weightG);
    }
  }
  for (const unit of packed) {
    deepStrictEqual(unit.sizeMm, outerMm);
    strictEqual(unit.weightG, plan.boxes[unit.copyIndex].weightG + BOX_TARE_G);
  }
  for (const { contents, weightG } of plan.boxes) {
    ok(contents.length && weightG <= maxWeightG);
    let totalG = 0;
    for (const [i, p] of contents.entries()) {
      source.push(p.sourceId + '_' + p.copyIndex);
      const original = entries.find(e => e.furnitureId === p.sourceId)!;
      const size = { width: original.width!, depth: original.depth!, height: original.height! };
      totalG += original.weightG ?? boxedItem(handlingFor(original.label, original.type), size, innerMm).weightG;
      strictEqual(p.height, original.height);
      deepStrictEqual([p.width, p.depth].sort(), [original.width, original.depth].sort());
      ok(
        p.x >= 0 &&
          p.y >= 0 &&
          p.z >= 0 &&
          p.x + p.width <= innerMm.width &&
          p.y + p.height <= innerMm.height &&
          p.z + p.depth <= innerMm.depth,
      );
      ok(
        p.y === 0 ||
          contents.some(
            q =>
              q.y + q.height === p.y &&
              q.x <= p.x &&
              q.x + q.width >= p.x + p.width &&
              q.z <= p.z &&
              q.z + q.depth >= p.z + p.depth,
          ),
      );
      ok(
        contents
          .slice(0, i)
          .every(
            q =>
              q.x + q.width <= p.x ||
              p.x + p.width <= q.x ||
              q.y + q.height <= p.y ||
              p.y + p.height <= q.y ||
              q.z + q.depth <= p.z ||
              p.z + p.depth <= q.z,
          ),
      );
    }
    strictEqual(weightG, totalG);
  }
  deepStrictEqual(source.sort(), copies.sort());
  let cost = plan.box.quantity;
  for (const { type, placements } of plan.packing.trucks) {
    const { width, depth, height, payloadG } = TRUCK_PRESETS[type];
    cost += DEFAULT_TRUCK_COSTS[type];
    ok(canLoadInOrder(placements, { width: width - 2, depth: depth - 2, height: height - 2 }));
    const loads = new Map<PlacedBox, number>();
    const bases = new Map<PlacedBox, Set<PlacedBox>>();
    let volume = 0,
      weight = 0;
    for (const [i, p] of placements.entries()) {
      const u = pending.get(p.itemId);
      ok(u && pending.delete(p.itemId) && u.orientations?.includes(p.orientation));
      strictEqual(p.weightG, u.weightG);
      strictEqual(p.carry, u.carry);
      strictEqual(!!p.loadLast, !!u.loadLast);
      strictEqual(p.stackable, !!u.stackable && UPRIGHT.includes(p.orientation));
      deepStrictEqual(rotatedSize(u, p.orientation), { width: p.width, height: p.height, depth: p.depth });
      if (u.floorOnly || !UPRIGHT.includes(p.orientation)) strictEqual(p.y, 0);
      volume += p.width * p.depth * p.height;
      weight += u.weightG!;
      const supports = findSupports(p.x, p.y, p.z, p.width, p.depth, placements.slice(0, i), 0.9);
      ok(supports);
      const below = new Set(supports.flatMap(q => [q, ...bases.get(q)!]));
      for (const q of below) {
        const left = loads.get(q)! - u.weightG!;
        ok(left >= 0);
        loads.set(q, left);
      }
      bases.set(p, below);
      loads.set(p, u.maxTopLoadG ?? 0);
    }
    ok(weight <= payloadG! && volume <= width * depth * height * 0.8 + 1e-8);
  }
  strictEqual(pending.size, 0);
  strictEqual(plan.comparisonCost, cost);
  // 최저비용은 가구를 바닥에만 놓는다고 보고 구했다. 다른 짐 위에 올릴 수 있는 의자가 있으면 더 쌀 수 있다.
  const canRide = entries.some(({ label, type }) => handlingFor(label, type).canRideOnTop);
  if (optimum !== undefined && !canRide) ok(cost >= optimum);
  return cost;
}
