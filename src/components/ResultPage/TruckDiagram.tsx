import React from 'react';
import Svg, { G, Path, Polygon } from 'react-native-svg';
import { TRUCK_PRESETS } from '../../binPacking/constants';
import type { PlacedBox, TruckPlacement } from '../../binPacking/types';
import type { SimulationFurniture } from '../../types/simulation';

// 적재기의 cm 좌표를 그대로 투영한다. x와 z는 중심, y는 바닥이며 회전은 이미 반영돼 있다.
const cos30 = Math.sqrt(3) / 2;
function corners({ x, y, z, width, depth }: Omit<PlacedBox, 'itemId' | 'orientation' | 'height'>) {
  const point = (a: number, b: number) => `${(a - b) * cos30},${(a + b) / 2 - y}`;
  const x0 = x - width / 2, x1 = x + width / 2;
  const z0 = z - depth / 2, z1 = z + depth / 2;
  return [point(x0, z0), point(x1, z0), point(x1, z1), point(x0, z1)];
}

interface Props {
  truck: TruckPlacement;
  entries: SimulationFurniture[];
  highlight?: Set<string> | null;
}

export default function TruckDiagram({ truck, entries, highlight }: Props) {
  const dims = TRUCK_PRESETS[truck.type];
  const span = dims.width + dims.depth;
  const width = span * cos30;
  const height = span / 2 + dims.height;
  const floor = corners({ ...dims, x: 0, y: 0, z: 0 });
  const roof = corners({ ...dims, x: 0, y: dims.height, z: 0 });
  const boxes = new Set(entries.filter(item => item.type === 'box').map(item => String(item.furnitureId)));
  // 원래 적재 순서를 보존하면서 뒤쪽과 아래쪽부터 그린다.
  const cargo = [...truck.placements].sort((a, b) => a.y - b.y || (a.x + a.z) - (b.x + b.z));
  const line = width / 330;
  const margin = line * 5;
  const viewBox = [-width / 2 - margin, -span / 4 - dims.height - margin, width + 2 * margin, height + 2 * margin];

  return (
    <Svg width="100%" height="100%" viewBox={viewBox.join(' ')} pointerEvents="none">
      <Path d={`M${floor.join(' L')} Z`} fill="#f2f5f8" stroke="#bac9d6" strokeWidth={line} />
      <Path d={`M${roof[3]} L${roof[0]} L${roof[1]} M${roof[0]} L${floor[0]}`}
        fill="none" stroke="#c7d4df" strokeWidth={line} />
      {cargo.map(item => {
        const id = item.itemId.replace(/_\d+$/, '');
        const box = boxes.has(id);
        const top = corners({ ...item, y: item.y + item.height });
        const base = corners(item);
        return (
          <G key={item.itemId} opacity={highlight && !highlight.has(id) ? 0.2 : 1}
            stroke={box ? '#ad6835' : '#8ca3b8'} strokeWidth={line * 0.85} strokeLinejoin="round">
            <Polygon points={top.join(' ')} fill={box ? '#ffce91' : '#e0ecf4'} />
            <Polygon points={[top[3], top[2], base[2], base[3]].join(' ')} fill={box ? '#edaa62' : '#becfdd'} />
            <Polygon points={[top[2], top[1], base[1], base[2]].join(' ')} fill={box ? '#d78a48' : '#a3b9cd'} />
          </G>
        );
      })}
      <Path d={`M${floor[3]} L${roof[3]} L${roof[2]} L${roof[1]} L${floor[1]} M${roof[2]} L${floor[2]}`}
        fill="none" stroke="#99adbf" strokeOpacity={0.7} strokeWidth={line} />
    </Svg>
  );
}
