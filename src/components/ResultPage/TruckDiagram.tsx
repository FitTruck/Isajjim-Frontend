import React, { useMemo } from 'react';
import Svg, { Ellipse, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { TRUCK_PRESETS } from '../../binPacking/constants';
import type { TruckPlacement } from '../../binPacking/types';
import type { SimulationFurniture } from '../../types/simulation';
import { colorsFor, DIMMED_OPACITY, TRUCK_BODY, TRUCK_COLORS } from '../Space/furnitureColors';
import { appearanceOf, loadedItems, type Part, placeParts } from '../Space/furnitureShapes';
import { truckShape } from '../Space/truckShape';
import { boundsOf, facesViewer, paintOrder, project } from './isometric';

const cos30 = Math.sqrt(3) / 2;
const point = (x: number, y: number, z: number) => project(x, y, z).map(n => n.toFixed(1)).join(',');

function PartFaces({ part, faces }: { part: Part; faces: readonly [string, string, string] }) {
  const { x0, x1, y0, y1, z0, z1 } = part;
  if (part.round) {
    const [cx, cy] = project((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const x = (x1 - x0) / 2, y = (y1 - y0) / 2, z = (z1 - z0) / 2;
    return <Ellipse cx={cx} cy={cy} rx={Math.hypot(x, z) * cos30} ry={Math.hypot(x / 2, z / 2, y)} fill={faces[1]} />;
  }
  return (
    <>
      <Polygon points={[point(x0, y1, z0), point(x1, y1, z0), point(x1, y1, z1), point(x0, y1, z1)].join(' ')} fill={faces[0]} />
      <Polygon points={[point(x1, y1, z0), point(x1, y1, z1), point(x1, y0, z1), point(x1, y0, z0)].join(' ')} fill={faces[1]} />
      <Polygon points={[point(x0, y1, z1), point(x1, y1, z1), point(x1, y0, z1), point(x0, y0, z1)].join(' ')} fill={faces[2]} />
    </>
  );
}

/** 색이 같은 면이 이어지면 한 도형으로 묶어 그릴 개수를 줄인다. */
function bodyPaths(type: string) {
  const paths: { d: string; color: string; outlined: boolean }[] = [];
  for (const { points, normal, color, outlined } of truckShape(type).faces) {
    if (!facesViewer(normal)) continue;
    const d = `M${points.map(p => point(...p)).join(' L')} Z`;
    const last = paths[paths.length - 1];
    if (last?.color === color && last.outlined === outlined) last.d += ' ' + d;
    else paths.push({ d, color, outlined });
  }
  return paths;
}

function frameOf(type: string) {
  const { width: w, depth: d, height: h } = TRUCK_PRESETS[type];
  const corners = truckShape(type).faces.flatMap(face => face.points.map(p => project(...p)));
  corners.push(project(-w / 2, h, -d / 2), project(-w / 2, h, d / 2), project(w / 2, h, -d / 2));
  const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

interface Props {
  truck: TruckPlacement;
  entries: SimulationFurniture[];
  highlight?: Set<string> | null;
  pins?: Map<string, string>;
}

export default function TruckDiagram({ truck, entries, highlight, pins }: Props) {
  const { width: w, depth: d, height: h } = TRUCK_PRESETS[truck.type];
  const cargo = useMemo(() => {
    const looks = new Map(entries.map(entry => [String(entry.furnitureId), appearanceOf(entry)]));
    const loaded = loadedItems(truck.placements);
    return paintOrder(truck.placements.map(boundsOf)).map(index => {
      const item = truck.placements[index];
      const { shape, color } = looks.get(item.itemId.replace(/_\d+$/, '')) ?? appearanceOf({ label: '' });
      const parts = placeParts(shape, item, loaded.has(item.itemId));
      return { item, color, parts: paintOrder(parts).map(i => parts[i]) };
    });
  }, [truck, entries]);

  const body = useMemo(() => bodyPaths(truck.type), [truck.type]);
  const { left, top, width, height } = useMemo(() => frameOf(truck.type), [truck.type]);
  const line = width / 330;
  const margin = line * 5;
  const viewBox = [left - margin, top - margin, width + 2 * margin, height + 2 * margin];
  const at = (x: number, y: number, z: number) => point(x * w / 2, y * h, z * d / 2);

  return (
    <Svg width="100%" height="100%" viewBox={viewBox.join(' ')} pointerEvents="none">
      <G strokeLinejoin="round">
        {body.map(({ d: path, color, outlined }, i) => (
          <Path key={i} d={path} fill={color} stroke={outlined ? TRUCK_BODY.line : color} strokeWidth={line * (outlined ? 0.8 : 0.2)} />
        ))}
      </G>
      <G stroke={TRUCK_COLORS.line} strokeWidth={line} strokeLinejoin="round">
        <Polygon points={[at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)].join(' ')} fill={TRUCK_COLORS.floor} />
        <Polygon points={[at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1)].join(' ')} fill={TRUCK_COLORS.side} />
        <Polygon points={[at(-1, 0, -1), at(1, 0, -1), at(1, 1, -1), at(-1, 1, -1)].join(' ')} fill={TRUCK_COLORS.back} />
      </G>
      {cargo.map(({ item, color, parts }) => {
        const lit = !!highlight?.has(item.itemId);
        const colors = colorsFor(color, lit);
        return (
          <G key={item.itemId} opacity={highlight && !lit ? DIMMED_OPACITY : 1}
            stroke={colors.line} strokeWidth={line * 0.7} strokeLinejoin="round">
            {parts.map((part, i) => <PartFaces key={i} part={part} faces={colors[part.tone]} />)}
          </G>
        );
      })}
      <Path d={`M${at(-1, 0, 1)} L${at(-1, 1, 1)} L${at(1, 1, 1)} L${at(1, 1, -1)} L${at(1, 0, -1)} M${at(1, 1, 1)} L${at(1, 0, 1)}`}
        fill="none" stroke={TRUCK_COLORS.front} strokeOpacity={0.8} strokeWidth={line} />
      {!!pins?.size && cargo.map(({ item }) => {
        const label = pins.get(item.itemId);
        if (!label) return null;
        const [x, y] = project(item.x, item.y + item.height, item.z);
        const half = line * (label.length * 4 + 6);
        return (
          <G key={item.itemId}>
            <Path d={`M${x},${y} V${y - line * 22}`} stroke="#333" strokeWidth={line} />
            <Rect x={x - half} y={y - line * 40} width={half * 2} height={line * 20} rx={line * 10} fill="#333" />
            <SvgText x={x} y={y - line * 26} fontSize={line * 11} fontFamily="Pretendard-SemiBold" fill="#fff" textAnchor="middle">{label}</SvgText>
          </G>
        );
      })}
    </Svg>
  );
}
