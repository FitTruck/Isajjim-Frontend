import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import type { Tile } from './journeyGeometry';

const roads = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const smallRoads = new Set(['minor', 'service', 'residential', 'unclassified']);
const host = 'https://tiles.openfreemap.org/planet';

export async function tileTemplate(signal: AbortSignal): Promise<string> {
  const response = await fetch(host, { signal });
  if (!response.ok) throw Error('지도 정보 조회 실패');
  const url = (await response.json()).tiles?.[0];
  if (typeof url !== 'string' || !url.startsWith(host + '/')) throw Error('지도 주소 오류');
  return url;
}

export async function loadTile(url: string, tile: Tile, signal: AbortSignal) {
  const { x, y, z, size, left, top } = tile;
  const response = await fetch(url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)), {
    signal,
  });
  if (!response.ok) throw Error('지도 조회 실패');
  const { layers } = new VectorTile(new Pbf(new Uint8Array(await response.arrayBuffer())));
  const paths = { water: '', park: '', road: '', street: '', river: '' };
  for (const name of ['water', 'landcover', 'waterway', 'transportation']) {
    const layer = layers[name];
    if (!layer) continue;
    const scale = size / layer.extent;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      const kind = String(feature.properties.class);
      const group =
        name === 'water'
          ? 'water'
          : name === 'waterway'
            ? 'river'
            : name === 'landcover'
              ? ['wood', 'grass'].includes(kind)
                ? 'park'
                : null
              : roads.has(kind)
                ? 'road'
                : z >= 12 && smallRoads.has(kind)
                  ? 'street'
                  : null;
      if (!group || (feature.type !== 2 && feature.type !== 3)) continue;
      for (const ring of feature.loadGeometry()) {
        let d = '';
        let lastX = NaN,
          lastY = NaN;
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const p of ring) {
          const px = Math.round((left + scale * p.x) * 2) / 2;
          const py = Math.round((top + scale * p.y) * 2) / 2;
          if (px === lastX && py === lastY) continue;
          minX = Math.min(minX, px);
          maxX = Math.max(maxX, px);
          minY = Math.min(minY, py);
          maxY = Math.max(maxY, py);
          d += (d ? 'L' : 'M') + px + ',' + py;
          lastX = px;
          lastY = py;
        }
        if (maxX < 0 || minX > 400 || maxY < 0 || minY > 300 || Math.max(maxX - minX, maxY - minY) < 1) continue;
        paths[group] += d + (feature.type === 3 ? 'Z' : '');
      }
    }
  }
  return paths;
}
