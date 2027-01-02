import React, { useId, useMemo } from 'react';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { TRUCK_PRESETS } from '../../domain/bin-packing/constants';
import type { TruckPlacement } from '../../domain/bin-packing/types';
import type { SimulationFurniture } from '../../domain/truck/simulation';
import { DIMMED_OPACITY, shadeOf, TRUCK_COLORS } from '../truck-simulation/furnitureColors';
import { type Face, type FacePart, furnitureFaces } from '../truck-simulation/furnitureFaces';
import { FURNITURE_IMAGES } from '../truck-simulation/furnitureImages';
import { FURNITURE_KINDS, type FurnitureKind, type Look, looksOf } from '../truck-simulation/furnitureKinds';
import { loadedItems } from '../truck-simulation/furnitureShapes';
import { truckShape } from '../truck-simulation/truckShape';
import { boundsOf, facesViewer, paintOrder, project } from './isometric';

const point = (x: number, y: number, z: number) => project(x, y, z).map(n => n.toFixed(1)).join(',');

const IMAGE_SIZE = 100;

/** 이미지의 세 꼭짓점이 그림에서 놓일 자리로 옮기고 기울이는 변환 */
function imageMatrix([origin, right, down]: Face['frame']) {
  const [ox, oy] = project(...origin), [rx, ry] = project(...right), [dx, dy] = project(...down);
  return [(rx - ox) / IMAGE_SIZE, (ry - oy) / IMAGE_SIZE, (dx - ox) / IMAGE_SIZE, (dy - oy) / IMAGE_SIZE, ox, oy];
}

const isWhole = ({ uvs }: Face) => uvs.every(([u, v], i) =>
  Math.abs(u - (i === 1 || i === 2 ? 1 : 0)) < 1e-6 && Math.abs(v - (i > 1 ? 1 : 0)) < 1e-6);

/** 테두리를 그릴 변만 잇는 선 */
const edgePath = ({ corners, edges = [] }: Face) =>
  edges.map(i => `M${point(...corners[i])} L${point(...corners[(i + 1) % corners.length])}`).join(' ');

/** 앞에 있는 면이 뒤에 있는 면을 가리도록 먼 면부터 늘어놓는다. */
const nearness = ({ corners }: Face) => corners.reduce((sum, [x, y, z]) => sum + x + y + z, 0) / corners.length;

function ImageFaces({ part, kind, id, strokeWidth }: { part: FacePart; kind: FurnitureKind; id: string; strokeWidth: number }) {
  const { fill, line } = FURNITURE_KINDS[kind];
  const visible = part.faces.filter(({ normal }) => !normal || facesViewer(normal)).sort((a, b) => nearness(a) - nearness(b));
  return visible.map((face, i) => {
    const points = face.corners.map(corner => point(...corner)).join(' ');
    const source = face.image && FURNITURE_IMAGES[kind][face.image];
    const clip = !isWhole(face) && `${id}-${i}`;
    if (face.color) {
      return (
        <React.Fragment key={i}>
          <Polygon points={points} fill={face.color} stroke={face.color} strokeWidth={strokeWidth * 0.5} strokeLinejoin="round" />
          {!!face.edges?.length && <Path d={edgePath(face)} fill="none" stroke={line} strokeWidth={strokeWidth} strokeLinecap="round" />}
        </React.Fragment>
      );
    }
    return (
      <React.Fragment key={i}>
        <Polygon points={points} fill={fill} />
        {!!clip && <Defs><ClipPath id={clip}><Polygon points={points} /></ClipPath></Defs>}
        {!!source && (
          <G clipPath={clip ? `url(#${clip})` : undefined}>
            <G transform={`matrix(${imageMatrix(face.frame).map(n => n.toFixed(4)).join(' ')})`}>
              <SvgImage href={source} width={IMAGE_SIZE} height={IMAGE_SIZE} preserveAspectRatio="none" />
            </G>
          </G>
        )}
        <Polygon points={points} fill="#000" fillOpacity={face.normal ? shadeOf(face.normal) : 0}
          stroke={line} strokeWidth={strokeWidth} strokeLinejoin="round" />
      </React.Fragment>
    );
  });
}

/** 색이 같은 면이 이어지면 한 도형으로 묶어 그릴 개수를 줄인다. */
function bodyPaths(type: string) {
  const paths: { d: string; color: string }[] = [];
  for (const { points, normal, color } of truckShape(type).faces) {
    if (!facesViewer(normal)) continue;
    const d = `M${points.map(p => point(...p)).join(' L')} Z`;
    const last = paths[paths.length - 1];
    if (last?.color === color) last.d += ' ' + d;
    else paths.push({ d, color });
  }
  return paths;
}

/** 트럭 한 대가 꽉 차게 들어가는 그림의 범위 */
function viewBoxOf(type: string) {
  const { width: w, depth: d, height: h } = TRUCK_PRESETS[type];
  const corners = truckShape(type).faces.flatMap(face => face.points.map(p => project(...p)));
  corners.push(project(-w / 2, h, -d / 2), project(-w / 2, h, d / 2), project(w / 2, h, -d / 2));
  const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y);
  const left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  const line = width / 330, margin = line * 5;
  return { line, left: left - margin, top: top - margin, width: width + 2 * margin, height: height + 2 * margin };
}

/**
 * 트럭 좌표로 그리는 그림판. react-native-svg는 viewBox가 0에서 시작하지 않으면 남는 공간의 가운데를 잘못 계산하므로,
 * viewBox는 0에서 시작하고 내용을 옮긴다.
 */
function TruckCanvas({ type, children }: React.PropsWithChildren<{ type: string }>) {
  const { left, top, width, height } = useMemo(() => viewBoxOf(type), [type]);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <G transform={`translate(${-left} ${-top})`}>{children}</G>
    </Svg>
  );
}

interface Props {
  truck: TruckPlacement;
  entries: SimulationFurniture[];
  highlight?: Set<string> | null;
  pins?: Map<string, string>;
}

export default function TruckDiagram({ truck, entries, highlight, pins }: Props) {
  const { width: w, depth: d, height: h } = TRUCK_PRESETS[truck.type];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const cargo = useMemo(() => {
    const lookOf = looksOf(entries);
    const loaded = loadedItems(truck.placements);
    return paintOrder(truck.placements.map(boundsOf)).map(index => {
      const item = truck.placements[index];
      const { kind, plants }: Look = lookOf(item.itemId) ?? { kind: 'plain' };
      const parts = furnitureFaces(kind, item, loaded.has(item.itemId), plants);
      return { item, kind, parts: paintOrder(parts).map(i => parts[i]) };
    });
  }, [truck, entries]);

  const body = useMemo(() => bodyPaths(truck.type), [truck.type]);
  const { line } = useMemo(() => viewBoxOf(truck.type), [truck.type]);
  const at = (x: number, y: number, z: number) => point(x * w / 2, y * h, z * d / 2);

  return (
    <TruckCanvas type={truck.type}>
      <G strokeLinejoin="round">
        {body.map(({ d: path, color }, i) => <Path key={i} d={path} fill={color} stroke={color} strokeWidth={line * 0.4} />)}
      </G>
      <G stroke={TRUCK_COLORS.line} strokeWidth={line} strokeLinejoin="round">
        <Polygon points={[at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)].join(' ')} fill={TRUCK_COLORS.floor} />
        <Polygon points={[at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1)].join(' ')} fill={TRUCK_COLORS.side} />
        <Polygon points={[at(-1, 0, -1), at(1, 0, -1), at(1, 1, -1), at(-1, 1, -1)].join(' ')} fill={TRUCK_COLORS.back} />
      </G>
      {cargo.map(({ item, kind, parts }, index) => {
        const lit = !!highlight?.has(item.itemId);
        return (
          <G key={item.itemId} opacity={highlight && !lit ? DIMMED_OPACITY : 1}>
            {parts.map((part, i) => <ImageFaces key={i} part={part} kind={kind} id={`${id}-${index}-${i}`} strokeWidth={line * 0.5} />)}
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
    </TruckCanvas>
  );
}
