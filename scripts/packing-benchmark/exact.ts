type Size = readonly [number, number, number];

export interface Parcel {
  size: Size;
  weightG: number;
}

export interface Bin {
  size: Size;
  payloadG: number;
  volumeLimit?: number;
  cost: number;
}

type Mode = 'floor' | 'box';
type Separation = { before: number; after: number; axis: number };

function fitsBase(sizes: Size[], limit: Size) {
  const edges: Separation[] = [];

  function search(): boolean {
    const position = sizes.map(() => [0, 0, 0]);
    // 축마다 선후 관계가 허용하는 가장 이른 좌표를 구한다. n번째에도 늘면 순환이다.
    for (let step = 0; step < sizes.length; step++) {
      let changed = false;
      for (const { before, after, axis } of edges) {
        const start = position[before][axis] + sizes[before][axis];
        if (start <= position[after][axis]) continue;
        if (start + sizes[after][axis] > limit[axis]) return false;
        position[after][axis] = start;
        changed = true;
      }
      if (!changed) break;
      if (step === sizes.length - 1) return false;
    }

    for (let i = 1; i < sizes.length; i++) {
      for (let j = 0; j < i; j++) {
        if (
          sizes[i].some(
            (length, k) => position[i][k] + length <= position[j][k] || position[j][k] + sizes[j][k] <= position[i][k],
          )
        )
          continue;

        // 겹친 두 짐은 적어도 한 축에서 분리해야 한다. 양방향을 모두 검사한다.
        for (let axis = 0; axis < 2; axis++) {
          if (sizes[i][axis] + sizes[j][axis] > limit[axis]) continue;
          for (const before of [i, j]) {
            edges.push({ before, after: before === i ? j : i, axis });
            const fits = search();
            edges.pop();
            if (fits) return true;
          }
        }
        return false;
      }
    }
    return true;
  }
  return search();
}

function fitsBox(poses: Size[], bin: Size) {
  // 한 물건이 윗짐의 밑면 전체를 받친다. 같은 받침 위에 놓인 짐끼리만 자리를 다툰다.
  const order = [...poses].sort(([w, d], [x, z]) => x * z - w * d);
  const surfaces = [{ base: bin, height: bin[2], cargo: [] as Size[] }];
  function assign(i: number): boolean {
    if (i === order.length) return true;
    const [w, d, h] = order[i];
    for (const { base, height, cargo } of surfaces) {
      if (w > base[0] || d > base[1] || h > height) continue;
      cargo.push(order[i]);
      if (fitsBase(cargo, base)) {
        surfaces.push({ base: order[i], height: height - h, cargo: [] });
        if (assign(i + 1)) return true;
        surfaces.pop();
      }
      cargo.pop();
    }
    return false;
  }
  return assign(0);
}

function fits(items: Parcel[], bin: Bin, mode: Mode) {
  const [width, depth, height] = bin.size;
  let volume = bin.volumeLimit ?? width * depth * height;
  let weight = bin.payloadG;
  let floor = width * depth;
  for (const {
    size: [w, d, h],
    weightG,
  } of items) {
    weight -= weightG;
    volume -= w * d * h;
    if (mode === 'floor') floor -= w * d;
    if (h > height || weight < 0 || volume < 0 || floor < 0) return false;
  }
  const poses: Size[] = [];
  function orient(i: number): boolean {
    if (i === items.length) return mode === 'floor' ? fitsBase(poses, bin.size) : fitsBox(poses, bin.size);
    const [w, d, h] = items[i].size;
    if (w <= width && d <= depth) {
      poses[i] = [w, d, h];
      if (orient(i + 1)) return true;
    }
    if (w === d || d > width || w > depth) return false;
    poses[i] = [d, w, h];
    return orient(i + 1);
  }
  return orient(0);
}

/** 수평 회전만 허용한다. 바닥 전용 차량 또는 단일 물품이 완전히 받치는 박스 한 그룹용이다. */
export function exactCost(items: Parcel[], bins: Bin[], mode: Mode): number {
  if (items.length > 6) throw new RangeError('정확해 검증은 최대 6개까지 지원합니다.');
  if (!bins.length) return items.length ? Infinity : 0;
  const sorted = [...bins].sort((a, b) => a.cost - b.cost);
  const costs = new Map([[0, 0]]);
  function solve(mask: number): number {
    const cached = costs.get(mask);
    if (cached !== undefined) return cached;
    let best = Infinity;
    const first = mask & -mask;
    for (let subset = mask; subset; subset = (subset - 1) & mask) {
      if (!(subset & first)) continue;
      if (subset !== mask && best <= 2 * sorted[0].cost) break;
      const load = items.filter((_, i) => subset & (1 << i));
      const bin = sorted.find(b => b.cost < best && fits(load, b, mode));
      if (bin) best = Math.min(best, bin.cost + solve(mask ^ subset));
    }
    costs.set(mask, best);
    return best;
  }
  return solve((1 << items.length) - 1);
}
