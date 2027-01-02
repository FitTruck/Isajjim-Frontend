import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as Label } from 'react-native-svg';
import { journeyGeometry, truckPosition, type Point, type Tile } from '../lib/journeyGeometry';
import { loadTile, tileTemplate } from '../lib/journeyTiles';

type Geometry = ReturnType<typeof journeyGeometry>;
type Drawing = Awaited<ReturnType<typeof loadTile>>;
const orange = '#ff682d';

const Background = memo(function Background({ tiles }: { tiles: Tile[] }) {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => controller.abort(), 10000);
    async function draw() {
      const url = await tileTemplate(signal);
      const queue = tiles.slice();
      async function next() {
        while (!signal.aborted && queue.length) {
          const data = await loadTile(url, queue.shift()!, signal).catch(() => null);
          if (data && !signal.aborted) setDrawings(old => [...old, data]);
        }
      }
      await Promise.all([next(), next()]);
    }
    // 배경 지도가 늦거나 없어도 카카오 경로와 주행은 유지한다.
    draw()
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tiles]);
  return (
    <G>
      {drawings.map((d, i) => (
        <G key={i}>
          {!!d.park && <Path d={d.park} fill="#dcebd9" />}
          {!!d.water && <Path d={d.water} fill="#b1d9f7" />}
          {!!d.river && <Path d={d.river} fill="none" stroke="#b1d9f7" strokeWidth={1.6} />}
          {!!d.street && <Path d={d.street} fill="none" stroke="#fff" strokeWidth={1} />}
          {!!d.road && <Path d={d.road} fill="none" stroke="#fff" strokeWidth={2.5} />}
        </G>
      ))}
    </G>
  );
});

function Flag({ route, end, above }: { route: Geometry; end: boolean; above: boolean }) {
  const [x, y] = route.line[end ? route.line.length - 1 : 0];
  const vertical = above ? -34 : 34;
  const horizontal = x < 200 ? -51 : 51;
  const crowded = route.line.some(([px, py]) => Math.abs(px - x) < 32 && Math.abs(py - y - vertical) < 20);
  const side = crowded && x > 80 && x < 320;
  const dx = side ? horizontal : 0;
  const offset = side ? 0 : vertical;
  return (
    <G x={x} y={y}>
      <Circle r={7} fill={end ? orange : '#fff'} stroke="#312e30" strokeWidth={3} />
      <Rect x={dx - 25} y={offset - 13} width={50} height={26} rx={9} fill="#27292b" />
      <Label x={dx} y={offset + 5} fontSize={14} fontWeight="bold" textAnchor="middle" fill="#fff">
        {end ? '도착' : '출발'}
      </Label>
    </G>
  );
}

function Drive({ route, playing, onFinish }: { route: Geometry; playing: boolean; onFinish: () => void }) {
  const [progress, setProgress] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      const value = Math.min(elapsed.current / 8500, 1);
      setProgress(value);
      if (value === 1) {
        clearInterval(timer);
        onFinish();
      }
    }, 1000 / 30);
    return () => clearInterval(timer);
  }, [playing, onFinish]);
  const { x, y, angle } = truckPosition(route, progress);
  return (
    <G>
      <Path
        d={route.path}
        fill="none"
        stroke={orange}
        strokeWidth={6}
        strokeLinejoin="round"
        strokeDasharray={[route.length, route.length]}
        strokeDashoffset={(1 - progress) * route.length}
      />
      <G transform={`translate(${x} ${y}) rotate(${angle})`}>
        <Rect x={-18} y={-9} width={38} height={19} rx={5} fill="#302720" opacity={0.32} />
        <Rect x={5} y={-8} width={14} height={16} rx={4} fill="white" stroke="#574235" />
        <Rect x={11} y={-6} width={4} height={12} rx={1} fill="#344050" />
        <Rect x={-18} y={-9} width={25} height={18} rx={3} fill={orange} stroke="white" strokeWidth={2} />
        <Path d="M-12 0H0M-4 -4L0 0L-4 4" fill="none" stroke="white" strokeWidth={2} />
      </G>
    </G>
  );
}

export default function JourneyMap({
  points,
  playing,
  replay,
  onFinish,
}: {
  points: Point[];
  playing: boolean;
  replay: number;
  onFinish: () => void;
}) {
  const route = useMemo(() => journeyGeometry(points), [points]);
  const start = route.line[0],
    end = route.line[route.line.length - 1];
  const startAbove = start[1] < end[1];
  return (
    <View style={styles.map}>
      <Svg width="100%" height="100%" viewBox="0 0 400 300" accessibilityLabel="출발지에서 도착지까지 자동차 추천 경로">
        <Background tiles={route.tiles} />
        <Path d={route.path} stroke="#675248" strokeWidth={9} fill="none" strokeLinejoin="round" />
        <Path d={route.path} stroke="#ffceb7" strokeWidth={6} fill="none" strokeLinejoin="round" />
        {!!route.length && <Drive key={replay} route={route} playing={playing} onFinish={onFinish} />}
        <Flag route={route} end={false} above={startAbove} />
        <Flag route={route} end above={!startAbove} />
      </Svg>
      <View style={styles.credit}>
        <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL('https://openfreemap.org/')}>
          OpenFreeMap
        </Text>
        <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL('https://openmaptiles.org/')}>
          {' '}
          © OpenMapTiles
        </Text>
        <Text
          accessibilityRole="link"
          style={styles.link}
          onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
        >
          {' '}
          © OpenStreetMap
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, backgroundColor: '#edf0f2' },
  credit: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: '#ffffffeb',
    paddingHorizontal: 4,
  },
  link: { fontSize: 10, lineHeight: 14, color: '#475360' },
});
