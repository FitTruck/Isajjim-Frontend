export type Point = [number, number];
export interface Tile {
  z: number;
  x: number;
  y: number;
  left: number;
  top: number;
  size: number;
}

function world([lng, lat]: Point): Point {
  return [lng / 360 + 0.5, 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)];
}

export function journeyGeometry(points: Point[]) {
  const coords = points.map(world);
  const xs = coords.map(p => p[0]);
  const ys = coords.map(p => p[1]);
  const west = Math.min(...xs),
    east = Math.max(...xs);
  const north = Math.min(...ys),
    south = Math.max(...ys);
  // 400×300 화면 안에서 출발·도착 표지와 트럭이 잘리지 않도록 여백을 둔다.
  const scale = Math.min(304 / (east - west), 168 / (south - north), 256 * 2 ** 18);
  const left = (east + west) / 2 - 200 / scale;
  const top = (north + south) / 2 - 140 / scale;
  const line: Point[] = [];
  const lengths: number[] = [];
  let length = 0;
  for (const [x, y] of coords) {
    const p: Point = [(x - left) * scale, (y - top) * scale];
    const prev = line[line.length - 1];
    if (prev) {
      const step = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      if (!step) continue;
      length += step;
    }
    line.push(p);
    lengths.push(length);
  }
  const tiles: Tile[] = [];
  const z = Math.max(0, Math.min(14, Math.floor(Math.log2(scale / 256))));
  const n = 2 ** z;
  const size = scale / n;
  for (let x = Math.floor(left * n); x < (left + 400 / scale) * n; x++) {
    for (let y = Math.floor(top * n); y < (top + 300 / scale) * n; y++) {
      tiles.push({ z, x, y, size, left: (x / n - left) * scale, top: (y / n - top) * scale });
    }
  }
  return { tiles, line, lengths, length, path: 'M' + line.map(p => p.join(',')).join('L') };
}

export function truckPosition(route: ReturnType<typeof journeyGeometry>, progress: number) {
  const { line, lengths, length } = route;
  if (!length) return { x: line[0][0], y: line[0][1], angle: 0 };
  const d = progress * length;
  let lo = 1,
    hi = line.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const [ax, ay] = line[lo - 1],
    [bx, by] = line[lo];
  const t = (d - lengths[lo - 1]) / (lengths[lo] - lengths[lo - 1]);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI };
}
