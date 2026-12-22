import type { Entry, Row } from './inventory';

interface PhotoFrame {
  width: number;
  height: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

interface Marker {
  row: Row;
  left: number;
  top: number;
  width: number;
  showName: boolean;
}

const HEIGHT = 24;
const GAP = 4;
const STEP = HEIGHT + GAP;

// Keep compact badges within two steps of the actual observation.
const offsets = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0],
  [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [-2, 0], [2, 0]];

function overlaps(a: Marker, b: Marker) {
  return Math.abs(a.top - b.top) < STEP
    && a.left < b.left + b.width + GAP && b.left < a.left + a.width + GAP;
}

export function photoMarkers(
  rows: Row[],
  { width, height, sourceWidth, sourceHeight }: PhotoFrame,
  selected: Entry['furnitureId'] | null,
) {
  const marks: Marker[] = [];
  if (!sourceWidth || !sourceHeight || width <= 0 || height <= 0) return marks;
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const isSelected = (row: Row) => row.entries[0].furnitureId === selected;
  // Reserve the selected label's original position before placing nearby numbers.
  const ordered = selected === null ? rows : [...rows].sort((a, b) => +isSelected(b) - +isSelected(a));
  for (const row of ordered) {
    const { centerX, centerY } = row.entries[0];
    if (centerX == null || centerY == null || !Number.isFinite(centerX) || !Number.isFinite(centerY)) continue;
    const x = (width - sourceWidth * scale) / 2 + centerX * scale;
    const y = (height - sourceHeight * scale) / 2 + centerY * scale;
    const badgeWidth = Math.max(24, String(row.number).length * 9 + 6);
    const candidate = (showName: boolean, dx = 0, dy = 0): Marker => {
      const size = Math.min(width, showName ? Math.min(150, badgeWidth + row.name.length * 15 + 12) : badgeWidth);
      return {
        row, width: size, showName,
        left: Math.max(0, Math.min(width - size, x + dx * STEP - size / 2)),
        top: Math.max(0, Math.min(height - HEIGHT, y + dy * STEP - HEIGHT / 2)),
      };
    };
    const fits = (mark: Marker) => !marks.some(other => overlaps(mark, other));
    if (selected === null || isSelected(row)) {
      const label = candidate(true);
      if (fits(label)) {
        marks.push(label);
        continue;
      }
    }
    // In a very dense area keep the number anchored. The list can still select it.
    let badge = candidate(false);
    for (const [dx, dy] of offsets) {
      const next = candidate(false, dx, dy);
      if (fits(next)) {
        badge = next;
        break;
      }
    }
    marks.push(badge);
  }
  return marks;
}
