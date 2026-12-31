import type { Steps } from '../utils/steps';
import { canLoadInOrder } from './access';
import { extremePointsPack, fittingPoses, type LoadOptions } from './loadTruck';
import type { OBBItem, PackingResult, TruckPreset } from './types';

// 같은 짐에는 항상 같은 견적이 나오도록 고정된 난수열을 쓴다.
export function seededRandom(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    let t = state ^ (state >>> 15);
    t = Math.imul(t, 0x2c1b3c6d);
    return ((t ^ (t >>> 12)) >>> 0) / 4294967296;
  };
}

export function floorNeed(item: OBBItem, space: TruckPreset) {
  if (!item.floorOnly) return item.width * item.depth * item.height / space.height;
  return Math.min(...fittingPoses(item, space).map(p => p.width * p.depth));
}

/**
 * 싣는 순서와 자세를 조금씩 바꾸며 남는 짐이 줄어드는 방향으로 다시 싣는다.
 * missedFirst면 옮길 때 넷 중 하나는 싣지 못한 짐을 골라 앞당긴다. 짐이 많을 때 한 대로 합치는 배치를 더 잘 찾는다.
 * 더 나은 배치가 나올 때마다 accept를 부르고, true를 받으면 멈춘다.
 * 실제로 시도한 횟수를 돌려준다.
 */
export function* reorderLoad(
  items: OBBItem[], space: TruckPreset, rules: LoadOptions, tries: number,
  accept: (result: PackingResult) => Steps<boolean>, missedFirst = false,
): Steps<number> {
  const random = seededRandom();
  const pick = (n: number) => Math.floor(random() * n);
  const need = new Map(items.map(item => [item.id, floorNeed(item, space)]));
  const poses = items.map(item => [...new Set(fittingPoses(item, space).map(p => p.orientation))]);
  const movable = poses.flatMap((p, i) => p.length > 1 ? [i] : []);
  const group = (item: OBBItem) => item.floorOnly ? 0 : 1;
  let order = items.map((_, i) => i).sort((a, b) => group(items[a]) - group(items[b])
    || need.get(items[b].id)! - need.get(items[a].id)!);
  let load = items;
  const carried = items.some(item => item.carry);
  let layout: LoadOptions = { preferWall: true, rear: carried ? 'lane' : undefined };
  let left = Infinity;
  let missed: number[] = [];

  for (let n = 1; n <= tries; n++) {
    yield;
    const nextOrder = order.slice();
    let nextLoad = load, nextLayout = layout;
    if (n > 1) {
      for (let moves = 1 + pick(3); moves > 0; moves--) {
        const early = missedFirst && missed.length && random() < 0.25 ? missed[pick(missed.length)] : undefined;
        const from = early === undefined ? pick(nextOrder.length) : nextOrder.indexOf(early);
        const [moved] = nextOrder.splice(from, 1);
        nextOrder.splice(early === undefined ? pick(nextOrder.length + 1) : pick(from + 1), 0, moved);
      }
      if (movable.length && random() < 0.5) {
        const i = movable[pick(movable.length)];
        nextLoad = load.slice();
        nextLoad[i] = random() < 0.3 ? items[i] : { ...items[i], orientations: [poses[i][pick(poses[i].length)]] };
      }
      if (random() < 0.1) {
        nextLayout = { preferWall: random() < 0.5, rear: carried && random() < 0.5 ? 'lane' : undefined };
      }
    }
    const sequence = new Map(nextOrder.map((index, position) => [items[index].id, position]));
    const result = extremePointsPack(nextLoad, space, { ...rules, ...nextLayout, sequence });
    const nextLeft = result.unplacedItems.reduce((sum, id) => sum + need.get(id)!, 0);
    if (nextLeft > left) continue;
    const better = nextLeft < left;
    [order, load, layout, left] = [nextOrder, nextLoad, nextLayout, nextLeft];
    const unplaced = new Set(result.unplacedItems);
    missed = order.filter(index => unplaced.has(items[index].id));
    if (better && canLoadInOrder(result.placedItems, space) && (yield* accept(result))) return n;
  }
  return tries;
}
