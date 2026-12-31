import { finish, type Steps } from '../utils/steps';
import { canLoadInOrder, loadingRoom, requiredWidth } from './access';
import {
  DEFAULT_TRUCK_COSTS, EXTRA_ROOM_CM, MERGE_ITEMS, MERGE_TRIES, REORDER_FLOOR_RATIO, REORDER_TRIES, TOLERANCE, TRUCK_ORDER, TRUCK_PRESETS,
  WORK_CLEARANCE_CM, WORK_SUPPORT_RATIO, WORK_VOLUME_RATIO,
} from './constants';
import { extremePointsPack, fittingPoses, loadingKey, sideWallPose } from './loadTruck';
import { rotatedSize, UPRIGHT } from './orientation';
import { floorNeed, reorderLoad } from './reorder';
import { retryFloor } from './retryFloor';
import { uniformPattern } from './uniform';
import {
  type MultiTruckResult, type OBBItem, type PackingOptions,
  type PackingResult, type TruckPlacement, type TruckPreset,
} from './types';

export { extremePointsPack } from './loadTruck';

const volume = (size: TruckPreset) => size.width * size.depth * size.height;

function vehicle(type: string, options: PackingOptions, tight = false) {
  const actual = TRUCK_PRESETS[type];
  const cost = options.truckCosts?.[type] ?? DEFAULT_TRUCK_COSTS[type];
  if (!Number.isFinite(cost) || cost <= 0) throw new RangeError('차량 비교 비용은 양수여야 합니다.');
  const margin = options.practical && !tight ? WORK_CLEARANCE_CM : 0;
  const door = options.rearDoors?.[type];
  if (door && (!(door.width > 0 && door.height > 0) || !Number.isFinite(door.width) || !Number.isFinite(door.height))) {
    throw new RangeError('후문 폭과 높이는 양수여야 합니다.');
  }
  const space = {
    width: Math.min(actual.width - margin, door?.width ?? actual.width),
    depth: actual.depth - margin,
    height: Math.min(actual.height - margin, door?.height ?? actual.height),
    payloadG: actual.payloadG,
  };
  const ratio = tight ? 1 : options.maxUtilization ?? (options.practical ? WORK_VOLUME_RATIO : 1);
  if (!(ratio > 0 && ratio <= 1)) throw new RangeError('적재율 한도는 0 초과 1 이하여야 합니다.');
  const capacity = Math.min(volume(space), volume(actual) * ratio);
  return {
    type, cost, actual, space, capacity,
    rules: {
      ...options, maxUtilization: capacity / volume(space),
      supportRatio: options.supportRatio ?? (options.practical ? WORK_SUPPORT_RATIO : undefined),
    },
  };
}

type Vehicle = ReturnType<typeof vehicle>;

function fitsAlone(item: OBBItem, { space, capacity, rules }: Vehicle) {
  if (item.weightG != null && (!Number.isFinite(item.weightG) || item.weightG < 0 || item.weightG > (space.payloadG ?? Infinity))) return false;
  if (volume(item) > capacity) return false;
  return fittingPoses(item, space).some(p => !rules.practical
    || requiredWidth(item.carry, p.width, p.depth) <= space.width + TOLERANCE);
}

interface HeightChoice {
  index: number;
  variants: OBBItem[];
}

function heightGroups(alternatives: HeightChoice[], limit: number) {
  let groups = Math.min(alternatives.length, Math.floor(Math.log2(limit)));
  while (true) {
    const sizes = Array<number>(groups).fill(1);
    for (const [i, { variants }] of alternatives.entries()) {
      const group = i % groups;
      sizes[group] = Math.max(sizes[group], variants.length);
    }
    const combinations = sizes.reduce((total, size) => total * size, 1);
    if (combinations <= limit || groups === 1) return { sizes, combinations };
    groups--;
  }
}

function* heightCombinations(items: OBBItem[], alternatives: HeightChoice[], limit: number) {
  const { sizes, combinations } = heightGroups(alternatives, limit);
  for (let mask = 0; mask < combinations; mask++) {
    const load = items.slice();
    let code = mask;
    for (const [group, size] of sizes.entries()) {
      const choice = code % size;
      code = Math.floor(code / size);
      for (let i = group; i < alternatives.length; i += sizes.length) {
        const { index, variants } = alternatives[i];
        load[index] = variants[Math.min(choice, variants.length - 1)];
      }
    }
    yield load;
  }
}

function* loadVariants(items: OBBItem[], { rules, space }: Vehicle) {
  const orders = rules.practical && !rules.order ? ['volume', 'footprint', 'longest'] as const : [rules.order];
  yield { load: items, orders };
  if (!rules.practical) return;
  const alternatives: HeightChoice[] = [];
  for (const [index, item] of items.entries()) {
    if (!item.orientations?.some(o => !UPRIGHT.includes(o))) continue;
    const poses = fittingPoses(item, space);
    const heights = [...new Set(poses.map(p => p.height))];
    if (heights.length < 2) continue;
    const variants = heights.sort((a, b) => a - b).map(height => ({
      ...item, orientations: poses.filter(p => p.height === height).map(p => p.orientation),
    }));
    alternatives.push({ index, variants });
  }
  if (!alternatives.length) return;
  const last = alternatives.filter(({ index }) => items[index].loadLast);
  if (last.length) {
    for (const load of heightCombinations(items, last, 8)) yield { load, orders };
    if (last.length === alternatives.length) return;
  }
  if (items.length > 40) {
    const compact = items.slice();
    for (const { index, variants } of alternatives) compact[index] = variants[variants.length - 1];
    yield { load: compact, orders };
    const first = alternatives.find(({ index }) => !items[index].loadLast);
    if (first && alternatives.length > 1) {
      for (const load of heightCombinations(items, [first], 3)) yield { load, orders: [orders[0]] };
    }
    return;
  }
  const limit = items.length <= 12 ? 81 : 9;
  for (const load of heightCombinations(items, alternatives, limit)) {
    yield { load, orders };
  }
}

function* strategies(load: OBBItem[], orders: readonly PackingOptions['order'][], truck: Vehicle, mayFit: boolean) {
  const { rules, space } = truck;
  const hasEdge = rules.practical && !rules.order && load.some(item =>
    !item.loadLast && item.orientations?.some(o => !UPRIGHT.includes(o)) && fittingPoses(item, space).some(sideWallPose));
  const carried = rules.practical && !rules.order ? load.filter(item => item.loadLast && item.carry) : [];
  const extra = carried.length > 0 && mayFit;
  if (extra) yield { order: orders[0], rear: 'lane' as const, extraRoom: EXTRA_ROOM_CM };
  for (const order of orders) {
    if (extra && order === 'longest') yield { order, extraRoom: EXTRA_ROOM_CM };
    if (hasEdge && order !== 'longest') yield { order, preferWall: true };
    yield { order };
  }
  if (!carried.length) return;
  if (!mayFit && carried.length < load.length && load.every(i => !i.loadLast || i.carry)) {
    yield { order: 'volume' as const, normalFirst: true };
    yield { order: 'longest' as const, normalFirst: true };
  }

  yield { order: orders[0], rear: 'lane' as const };
  if (!mayFit && load.length > 40) return;
  if (carried.length > 1) yield { order: 'footprint' as const, rear: 'lane' as const };
  yield { order: orders[0], rear: 'lane' as const, wideFirst: true };
  const panels = carried.filter(item => item.carry === 'panel').length;
  if (panels && panels < carried.length) yield { order: orders[0], rear: 'inline' as const };
  if (panels > 1) yield { order: orders[0], rear: 'parallel' as const, wideFirst: true };
}

function fitsTotals(items: OBBItem[], truck: Vehicle) {
  let remaining = truck.capacity, payload = truck.space.payloadG ?? Infinity;
  let floor = truck.space.width * truck.space.depth;
  for (const item of items) {
    if (!fitsAlone(item, truck)) return false;
    remaining -= volume(item);
    payload -= item.weightG ?? 0;
    if (item.floorOnly) {
      const poses = fittingPoses(item, truck.space);
      floor -= Math.min(...poses.map(p => p.width * p.depth));
    }
    if (remaining < -TOLERANCE || payload < 0 || floor < -TOLERANCE) return false;
  }
  return true;
}

// 배치를 찾을 때마다 결과를 내고, 배치를 시도하는 사이에는 undefined를 내어 계산을 멈출 틈을 준다.
function* arrangements(items: OBBItem[], truck: Vehicle, allowFloorRetry = true): Generator<PackingResult | void, void, void> {
  const { rules, space, actual, type } = truck;
  const carry = !!rules.practical && items.some(item => item.loadLast && item.carry);
  const mayFit = carry && fitsTotals(items, truck);
  let selected: PackingResult | undefined;
  let score = -Infinity;
  let mostPlaced = 0;
  for (const { load, orders } of loadVariants(items, truck)) {
    for (const strategy of strategies(load, orders, truck, mayFit)) {
      yield;
      const corner = !strategy.wideFirst && !strategy.normalFirst && strategy.order !== 'longest';
      const result = extremePointsPack(load, space, {
        ...rules, ...strategy, cornerFirst: rules.cornerFirst ?? corner,
      });
      result.truckType = type;
      const used = result.placedItems.reduce((sum, box) => sum + volume(box), 0);
      result.volumeUtilization = Math.round(used / volume(actual) * 1000) / 10;
      if (result.success && carry) {
        const room = loadingRoom(result.placedItems, space);
        if (room < -TOLERANCE) continue;
        if (room > score) {
          selected = result;
          score = room;
        }
        if (score >= EXTRA_ROOM_CM - TOLERANCE) break;
      } else if (!selected) {
        mostPlaced = Math.max(mostPlaced, result.placedItems.length);
        yield result;
        if (result.success || (items.length === 1 && !carry)) return;
      }
    }
    if (selected) {
      yield selected;
      return;
    }
    if (carry && !mayFit && items.length > 40) return;
  }
  let placedItems;
  if (rules.practical && !rules.order && items.length >= 2 && items.length <= 40
    && (carry ? mayFit : fitsTotals(items, truck))) {
    if (carry) placedItems = retryFloor(items, space, rules);
    yield;
    const first = loadingKey(items[0]);
    if (!placedItems && items.length >= 3 && items.some(item => loadingKey(item) !== first)) {
      const projected = extremePointsPack(items, space, { ...rules, projectPoints: true });
      yield;
      if (projected.success) {
        placedItems = projected.placedItems;
      } else if (items.some(item => !item.floorOnly && !item.loadLast)) {
        const lengthwise = extremePointsPack(items, space, { ...rules, alongDepth: true });
        if (lengthwise.success) placedItems = lengthwise.placedItems;
      } else if (allowFloorRetry && items.length <= 6 && items.every(item => item.floorOnly && !item.loadLast && !item.carry)) {
        placedItems = retryFloor(items, space, rules, 32);
      }
    }
  }
  placedItems ??= uniformPattern(items, truck, mostPlaced);
  if (!placedItems || !canLoadInOrder(placedItems, space)) return;
  const unplacedItems = items.slice(placedItems.length).map(item => item.id);
  yield {
    success: !unplacedItems.length, truckType: type, placedItems, unplacedItems,
    volumeUtilization: Math.round(placedItems.reduce((v, b) => v + volume(b), 0) / volume(actual) * 1000) / 10,
  };
}

function* bestSingle(items: OBBItem[], truck: Vehicle): Steps<PackingResult> {
  let best: PackingResult | undefined;
  for (const result of arrangements(items, truck)) {
    if (!result) {
      yield;
      continue;
    }
    if (result.success) return result;
    if (!best || result.placedItems.length > best.placedItems.length) best = result;
  }
  return best!;
}

export function selectSmallestFittingTruck(items: OBBItem[], options: PackingOptions = {}) {
  for (const truckType of TRUCK_ORDER.slice(0, -1)) {
    const truck = vehicle(truckType, options);
    if (!items.every(item => fitsAlone(item, truck))) continue;
    const result = finish(bestSingle(items, truck));
    if (result.success) return { truckType, result };
  }
  const truckType = TRUCK_ORDER[TRUCK_ORDER.length - 1];
  return { truckType, result: finish(bestSingle(items, vehicle(truckType, options))) };
}

export function optimizeOBB(items: OBBItem[], truckType?: string, options: PackingOptions = {}): PackingResult {
  return truckType && TRUCK_ORDER.includes(truckType)
    ? finish(bestSingle(items, vehicle(truckType, options)))
    : selectSmallestFittingTruck(items, options).result;
}

interface Fleet {
  trucks: TruckPlacement[];
  remaining: OBBItem[];
  cost: number;
  bound: number;
}

function compare(a: Fleet, b: Fleet) {
  return a.bound - b.bound || a.trucks.length - b.trucks.length || a.remaining.length - b.remaining.length;
}

interface Pattern {
  truck: Vehicle;
  slots: PackingResult['placedItems'];
}

function* patternsFor(items: OBBItem[], vehicles: Vehicle[]): Steps<Pattern[]> {
  const patterns: Pattern[] = [];
  for (const truck of vehicles) {
    if (!fitsAlone(items[0], truck)) continue;
    const { placedItems } = yield* bestSingle(items, truck);
    if (!placedItems.length) continue;
    patterns.push({ truck, slots: placedItems });
    if (placedItems.length === items.length && truck.cost <= vehicles[0].cost * 2) break;
  }
  return patterns;
}

// 같은 짐은 검증한 배치의 앞부분만 사용해도 원래 받침과 반입 순서를 유지한다.
function packBatch(items: OBBItem[], patterns: Pattern[]) {
  const costs = [0], counts = [0], chosen: number[] = [];
  for (let n = 1; n <= items.length; n++) {
    costs[n] = Infinity;
    for (const [index, { truck, slots }] of patterns.entries()) {
      const left = Math.max(0, n - slots.length);
      const price = truck.cost + costs[left];
      if (price < costs[n] || (price === costs[n] && counts[left] + 1 < counts[n])) {
        chosen[n] = index;
        costs[n] = price;
        counts[n] = counts[left] + 1;
      }
    }
  }
  const trucks: TruckPlacement[] = [];
  for (let n = items.length; n > 0;) {
    const { truck, slots } = patterns[chosen[n]];
    const used = Math.min(slots.length, n);
    const start = items[0].loadLast ? slots.length - used : 0;
    const placements = slots.slice(start, start + used).map((slot, i) => ({
      ...slot, itemId: items[items.length - n + i].id,
    }));
    const utilization = Math.round(used * volume(items[0]) / volume(truck.actual) * 1000) / 10;
    trucks.push({ type: truck.type, placements, utilization });
    n -= used;
  }
  return { cost: costs[items.length], trucks };
}

type Alternatives = { items: OBBItem[]; hasCarry: boolean };

function* tryVehicle(state: Fleet, truck: Vehicle, alternatives?: Alternatives): Generator<PackingResult | void, void, void> {
  // 기본 자세만 시험하는 동안에는 옆면을 허용한 기존 배치보다 바닥 재탐색을 앞세우지 않는다.
  for (const result of arrangements(state.remaining, truck, !alternatives)) {
    yield result;
    if (result?.success) return;
  }
  if (!state.trucks.length && alternatives?.hasCarry && fitsTotals(alternatives.items, truck)) {
    const retry = yield* bestSingle(alternatives.items, truck);
    if (retry.success) yield retry;
  }
}

function* search(items: OBBItem[], vehicles: Vehicle[], best?: Fleet, alternatives?: Alternatives): Steps<Fleet> {
  const canImprove = (bound: number, minTrucks: number) =>
    !best || bound < best.cost || (bound === best.cost && minTrucks < best.trucks.length);
  const cheapest = vehicles[0].cost;
  const perVolume = Math.min(...vehicles.map(t => t.cost / t.capacity));
  const perGram = Math.min(...vehicles.map(t => t.cost / t.space.payloadG!));
  const perArea = Math.min(...vehicles.map(t => t.cost / (t.space.width * t.space.depth)));
  const area = new Map(items.map(item => {
    const orientations = item.orientations ?? UPRIGHT;
    return [item, item.floorOnly ? Math.min(...orientations.map(o => {
      const size = rotatedSize(item, o);
      return size.width * size.depth;
    })) : 0];
  }));
  function remainingCost(load: OBBItem[], truck?: Vehicle) {
    let space = 0, weight = 0, floor = 0;
    for (const item of load) {
      space += volume(item);
      weight += item.weightG ?? 0;
      floor += area.get(item)!;
    }
    if (truck) {
      space -= truck.capacity;
      weight -= truck.space.payloadG!;
      floor -= truck.space.width * truck.space.depth;
      if (space <= TOLERANCE && weight <= 0 && floor <= TOLERANCE) return 0;
    }
    return Math.max(cheapest, space * perVolume, weight * perGram, floor * perArea);
  }
  const keys = new Map(items.map(item => [item, loadingKey(item)]));
  const batches = new Map<string, Pattern[]>();
  const width = items.length > 200 ? 3 : 6;
  let frontier: Fleet[] = [{ trucks: [], remaining: items, cost: 0, bound: 0 }];
  let largestFirst: Fleet | undefined = frontier[0];
  const largest = TRUCK_ORDER[TRUCK_ORDER.length - 1];
  while (frontier.length) {
    const next = new Map<string, Fleet>();
    let largestKey: string | undefined;
    let mostLoaded = 0;
    for (const state of frontier) {
      if (!state.remaining.length) return state;
      const key = keys.get(state.remaining[0])!;
      if (state.remaining.length > 1 && state.remaining.every(item => keys.get(item) === key)) {
        if (!batches.has(key)) batches.set(key, yield* patternsFor(items.filter(i => keys.get(i) === key), vehicles));
        const batch = packBatch(state.remaining, batches.get(key)!);
        const cost = state.cost + batch.cost;
        const complete = { trucks: [...state.trucks, ...batch.trucks], remaining: [], cost, bound: cost };
        if (!best || compare(complete, best) < 0) best = complete;
        continue;
      }
      for (const truck of vehicles) {
        const cost = state.cost + truck.cost;
        if (!canImprove(cost, state.trucks.length + 1)) break;
        if (best) {
          const extra = remainingCost(state.remaining, truck);
          if (extra && !canImprove(cost + extra, state.trucks.length + 2)) continue;
        }
        for (const result of tryVehicle(state, truck, alternatives)) {
          if (!result) {
            yield;
            continue;
          }
          if (!result.placedItems.length) continue;
          const placed = new Set(result.placedItems.map(p => p.itemId));
          const remaining = state.remaining.filter(item => !placed.has(item.id));
          const trucks = [...state.trucks, {
            type: truck.type, placements: result.placedItems, utilization: result.volumeUtilization,
          }];
          if (!remaining.length) {
            const complete = { trucks, remaining, cost, bound: cost };
            if (!best || compare(complete, best) < 0) best = complete;
            break;
          }
          const bound = cost + remainingCost(remaining);
          if (!canImprove(bound, trucks.length + 1)) continue;
          const key = JSON.stringify(remaining.map(item => item.id));
          const existing = next.get(key);
          if (!existing || cost < existing.cost) next.set(key, { trucks, remaining, cost, bound });
          if (state === largestFirst && truck.type === largest && placed.size > mostLoaded) {
            largestKey = key;
            mostLoaded = placed.size;
          }
        }
      }
    }
    const candidates = [...next.values()].filter(state => canImprove(state.bound, state.trucks.length + 1));
    frontier = candidates.sort(compare).slice(0, width);
    // 최대 차종부터 채우고 마지막 남은 짐에 맞춰 줄이는 방법도 끝까지 비교한다.
    largestFirst = largestKey ? next.get(largestKey) : undefined;
    if (largestFirst && canImprove(largestFirst.bound, largestFirst.trucks.length + 1) && !frontier.includes(largestFirst)) {
      frontier.push(largestFirst);
    }
    if (candidates.length > width) {
      // 작은 차 위주로 후보가 몰려도 남은 짐을 가장 많이 줄인 조합은 다음 단계까지 비교한다.
      const fullest = candidates.sort((a, b) => (a.bound - a.cost) - (b.bound - b.cost)
        || a.remaining.length - b.remaining.length)[0];
      if (!frontier.includes(fullest)) frontier.push(fullest);
    }
  }
  if (best) return best;
  return { trucks: [], remaining: items, cost: 0, bound: 0 };
}

function combinations(vehicles: Vehicle[], cost: number) {
  const options: Vehicle[][] = [];
  for (const first of vehicles) {
    options.push([first]);
    for (const second of vehicles) if (second.cost <= first.cost) options.push([first, second]);
  }
  const price = (trucks: Vehicle[]) => trucks.reduce((sum, truck) => sum + truck.cost, 0);
  return options.filter(trucks => price(trucks) < cost)
    .sort((a, b) => price(a) - price(b) || a.length - b.length);
}

// 부피, 무게, 바닥 면적만으로도 실을 수 없는 조합은 배치를 시도하지 않는다.
function mayHold(items: OBBItem[], trucks: Vehicle[]) {
  const [first] = trucks;
  if (!items.every(item => trucks.some(truck => fitsAlone(item, truck)))) return false;
  const total = (value: (item: OBBItem) => number) => items.reduce((sum, item) => sum + value(item), 0);
  const room = (value: (truck: Vehicle) => number) => trucks.reduce((sum, truck) => sum + value(truck), 0);
  return total(volume) <= room(t => t.capacity)
    && total(item => item.weightG ?? 0) <= room(t => t.space.payloadG!)
    && total(item => item.floorOnly && fitsAlone(item, first) ? floorNeed(item, first.space) : 0)
      <= room(t => t.space.width * t.space.depth) * REORDER_FLOOR_RATIO;
}

function placedIn(truck: Vehicle, { placedItems }: PackingResult): TruckPlacement {
  const used = placedItems.reduce((sum, box) => sum + volume(box), 0);
  return { type: truck.type, placements: placedItems, utilization: Math.round(used / volume(truck.actual) * 1000) / 10 };
}

// 한두 대에 나눠 실은 짐을 다시 섞어 더 싼 차로 옮길 수 있는지 확인한다.
function* repack(items: OBBItem[], choices: Vehicle[][], budget: { tries: number }, merging = false): Steps<TruckPlacement[] | undefined> {
  const options = choices.filter(trucks => mayHold(items, trucks));
  for (const [i, [first, second]] of options.entries()) {
    const tries = Math.ceil(budget.tries / (options.length - i));
    let found: TruckPlacement[] | undefined;
    let attempts = 4;
    const load = items.filter(item => fitsAlone(item, first));
    const oversized = items.filter(item => !load.includes(item));
    budget.tries -= yield* reorderLoad(load, first.space, { ...first.rules, order: undefined }, tries, function* (result) {
      const missing = new Set(result.unplacedItems);
      const rest = oversized.concat(load.filter(item => missing.has(item.id)));
      if (!rest.length) {
        found = [placedIn(first, result)];
        return true;
      }
      if (!second || !attempts || !fitsTotals(rest, second)) return false;
      attempts--;
      const other = yield* bestSingle(rest, second);
      if (!other.success) return false;
      found = [placedIn(first, result), placedIn(second, other)];
      return true;
    }, merging);
    if (found) return found;
    if (budget.tries <= 0) return;
  }
}

function* improveFleet(original: TruckPlacement[], items: OBBItem[], vehicles: Vehicle[]): Steps<TruckPlacement[]> {
  const byId = new Map(items.map(item => [item.id, item]));
  const costOf = (trucks: TruckPlacement[]) =>
    trucks.reduce((sum, t) => sum + vehicles.find(v => v.type === t.type)!.cost, 0);
  if (original.length > 1 && new Set(items.map(loadingKey)).size > 1) {
    // 여러 대로 나뉘었으면 더 싼 큰 차 한 대로 합칠 수 있는지부터 넉넉히 찾아본다.
    const singles = vehicles.filter(truck => truck.cost < costOf(original)).map(truck => [truck]);
    const merged = yield* repack(items, singles, { tries: Math.min(MERGE_TRIES, Math.ceil(MERGE_ITEMS / items.length)) }, true);
    if (merged) return merged;
  }
  const budget = { tries: REORDER_TRIES };
  let trucks = original;
  let improved = true;
  while (improved && budget.tries > 0) {
    improved = false;
    const groups = trucks.length === 1 ? [[0]]
      : trucks.flatMap((_, a) => trucks.slice(a + 1).map((_, i) => [a, a + 1 + i]));
    for (const group of groups) {
      const current = group.map(i => trucks[i]);
      const cargo = current.flatMap(t => t.placements.map(p => byId.get(p.itemId)!));
      if (cargo.length < 2 || new Set(cargo.map(loadingKey)).size < 2) continue;
      const replacement = yield* repack(cargo, combinations(vehicles, costOf(current)), budget);
      if (replacement) {
        trucks = trucks.filter((_, i) => !group.includes(i)).concat(replacement);
        improved = true;
        break;
      }
      if (budget.tries <= 0) break;
    }
  }
  return trucks;
}

export function* cheaperSingleTruck(
  items: OBBItem[], cost: number, options: PackingOptions, tight = false,
): Steps<(PackingResult & { cost: number }) | undefined> {
  if (!options.practical || !items.length) return;
  const weight = items.reduce((sum, item) => sum + (item.weightG ?? 0), 0);
  const space = items.reduce((sum, item) => sum + volume(item), 0);
  const vehicles = vehiclesFor(options, tight);
  for (const truck of vehicles) {
    if (truck.cost >= cost || space > truck.capacity || weight > truck.space.payloadG!) continue;
    if (!items.every(item => fitsAlone(item, truck))) continue;
    const result = yield* bestSingle(items, truck);
    if (result.success) return { ...result, cost: truck.cost };
  }
}

const vehiclesFor = (options: PackingOptions, tight = false) =>
  TRUCK_ORDER.map(type => vehicle(type, options, tight)).sort((a, b) => a.cost - b.cost);

function fleetResult(items: OBBItem[], fleet: TruckPlacement[], vehicles: Vehicle[], practical?: boolean): MultiTruckResult {
  const vehicleOf = (truck: TruckPlacement) => vehicles.find(v => v.type === truck.type)!;
  const trucks = fleet
    .filter(t => !practical || canLoadInOrder(t.placements, vehicleOf(t).space))
    .sort((a, b) => TRUCK_ORDER.indexOf(b.type) - TRUCK_ORDER.indexOf(a.type));
  const loaded = new Set(trucks.flatMap(t => t.placements.map(p => p.itemId)));
  const unplacedItems = items.filter(item => !loaded.has(item.id)).map(item => item.id);
  return {
    success: !unplacedItems.length, trucks, totalTrucks: trucks.length, unplacedItems,
    cost: trucks.reduce((total, t) => total + vehicleOf(t).cost, 0),
  };
}

/** 차량 조합을 빠르게 하나 찾는다. 더 싼 조합은 improveTrucks로 찾는다. */
export function* draftTrucks(items: OBBItem[], options: PackingOptions = {}): Steps<MultiTruckResult> {
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error('짐 ID가 중복되었습니다.');
  const vehicles = vehiclesFor(options);
  const eligible = items.filter(item => vehicles.some(t => fitsAlone(item, t)));
  const defaults = options.practical ? eligible.map(item => {
    if (item.loadLast || !item.orientations) return item;
    const orientations = item.orientations.filter(o => UPRIGHT.includes(o));
    if (!orientations.length || orientations.length === item.orientations.length) return item;
    const upright = { ...item, orientations };
    return vehicles.some(truck => fitsAlone(upright, truck)) ? upright : item;
  }) : eligible;
  const hasAlternatives = defaults.some((item, i) => item !== eligible[i]);
  const alternatives = hasAlternatives ? { items: eligible, hasCarry: eligible.some(item => item.carry) } : undefined;
  let fleet = yield* search(defaults, vehicles, undefined, alternatives);
  const singleCompared = alternatives?.hasCarry && fleet.trucks.length === 1 && fleet.cost <= vehicles[0].cost * 2;
  if (hasAlternatives && fleet.cost > vehicles[0].cost && !singleCompared) {
    fleet = yield* search(eligible, vehicles, fleet);
  }
  return fleetResult(items, fleet.trucks, vehicles, options.practical);
}

/** 찾은 조합의 짐을 다시 섞어 더 싼 차에 실을 수 있는지, 여유 없이 실으면 더 작은 차로 되는지 확인한다. */
export function* improveTrucks(
  items: OBBItem[], draft: MultiTruckResult, options: PackingOptions = {},
): Steps<MultiTruckResult> {
  const vehicles = vehiclesFor(options);
  const missing = new Set(draft.unplacedItems);
  const loaded = items.filter(item => !missing.has(item.id));
  const improvable = options.practical && !options.order
    && !items.some(item => missing.has(item.id) && vehicles.some(t => fitsAlone(item, t)));
  const trucks = improvable ? yield* improveFleet(draft.trucks, loaded, vehicles) : draft.trucks;
  const result = trucks === draft.trucks ? draft : fleetResult(items, trucks, vehicles, true);
  const tight = yield* cheaperSingleTruck(items, result.success ? result.cost : Infinity, options, true);
  return { ...result, tightFit: tight?.truckType };
}

export function packMultiTruck(items: OBBItem[], options: PackingOptions = {}): MultiTruckResult {
  return finish(improveTrucks(items, finish(draftTrucks(items, options)), options));
}
