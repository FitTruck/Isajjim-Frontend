// 가구 모양을 네모난 부품으로 나눈다. 적재 그림(SVG)과 3D 화면이 같은 부품을 쓴다.
export const SHAPES = [
  'block', 'carton', 'sofa', 'chair', 'table', 'bed', 'bunkBed', 'cabinet', 'drawers', 'shelf',
  'fridge', 'appliance', 'tv', 'plant', 'lamp', 'frame', 'piano',
] as const;
export type Shape = typeof SHAPES[number];
export type ColorGroup = 'sofa' | 'wood' | 'appliance' | 'other' | 'carton' | 'plant';
export type Tone = 'main' | 'soft' | 'detail';

export interface Bounds { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Part extends Bounds { tone: Tone; round?: boolean }

const labels: [Shape, ColorGroup, string][] = [
  ['sofa', 'sofa', 'SOFA SOFA_BED LOVESEAT FUTON CHAISE_LONGUE ARMCHAIR RECLINER'],
  ['block', 'sofa', 'OTTOMAN'],
  ['chair', 'wood', 'CHAIR ROCKING_CHAIR FOLDING_CHAIR DECK_CHAIR HIGHCHAIR'],
  ['table', 'wood', 'STOOL STEP_STOOL FOOTSTOOL BENCH TABLE DINING_TABLE COFFEE_TABLE KITCHEN_TABLE DESK'],
  ['bed', 'wood', 'BED CRIB'],
  ['bunkBed', 'wood', 'BUNK_BED'],
  ['cabinet', 'wood', 'CUPBOARD WARDROBE CABINET ARMOIRE LOCKER'],
  ['drawers', 'wood', 'DRESSER DRAWER FILE_CABINET NIGHTSTAND'],
  ['shelf', 'wood', 'BOOKCASE SHELF'],
  ['piano', 'wood', 'PIANO'],
  ['block', 'wood', 'HEADBOARD'],
  ['fridge', 'appliance', 'REFRIGERATOR'],
  ['appliance', 'appliance', 'MICROWAVE_OVEN OVEN STOVE DISHWASHER AUTOMATIC_WASHER WASHER_DRYER AIR_CONDITIONER TOASTER_OVEN'],
  ['tv', 'appliance', 'TELEVISION_SET TV COMPUTER_MONITOR'],
  ['block', 'appliance', 'WATER_HEATER HEATER FAN VACUUM_CLEANER SEWING_MACHINE TOASTER BLENDER COFFEE_MAKER FOOD_PROCESSOR '
    + 'KETTLE TEAKETTLE LAPTOP_COMPUTER PRINTER SPEAKER_STERO_EQUIPMENT STEREO_SOUND_SYSTEM SUBWOOFER TELEPHONE CELLULAR_TELEPHONE'],
  ['plant', 'plant', 'PLANT FLOWERPOT TREE'],
  ['lamp', 'other', 'LAMP TABLE_LAMP'],
  ['frame', 'other', 'MIRROR PAINTING POSTER CLOCK WALL_CLOCK'],
];
const appearances = new Map(labels.flatMap(([shape, color, names]) =>
  names.split(' ').map(name => [name, { shape, color }] as const)));

interface Item { label: string; type?: string | null; transportChoice?: string }

export function appearanceOf({ label, type, transportChoice }: Item): { shape: Shape; color: ColorGroup } {
  if (type === 'box') return { shape: 'carton', color: 'carton' };
  const found = appearances.get(label) ?? { shape: 'block', color: 'other' };
  // 접거나 분해한 짐은 원래 가구 모양이 아니다.
  return transportChoice && transportChoice !== 'WHOLE' ? { shape: 'block', color: found.color } : found;
}

const CONTACT = 0.1; // 적재기의 좌표 오차(cm)
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

function part(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tone: Tone = 'main', round?: boolean): Part {
  return { x0, x1, y0, y1, z0, z1, tone, ...(round && { round }) };
}

function legs(w: number, h: number, d: number, size: number) {
  const x = Math.min(size, w * 0.15), z = Math.min(size, d * 0.15);
  return [0, w - x].flatMap(x0 => [0, d - z].map(z0 => part(x0, x0 + x, 0, h, z0, z0 + z)));
}

// 앞면 문이나 서랍. 손잡이까지 가구의 실제 깊이 안에 넣는다.
function fronts(w: number, h: number, d: number, columns: number, rows: number) {
  const thick = Math.min(4, d * 0.12), panel = d - thick / 2;
  const gapX = w * 0.02, gapY = h * 0.02;
  const cellW = (w - gapX) / columns, cellH = (h - gapY) / rows;
  return [
    part(0, w, 0, h, 0, d - thick),
    ...range(columns).flatMap(c => range(rows).flatMap(r => {
      const x0 = gapX + c * cellW, x1 = x0 + cellW - gapX;
      const y0 = gapY + r * cellH, y1 = y0 + cellH - gapY;
      const width = x1 - x0, height = y1 - y0;
      // 문은 세로 손잡이를 가운데로 모으고, 서랍은 가로 손잡이를 단다.
      const handle = rows > 1
        ? part(x0 + width * 0.38, x1 - width * 0.38, y0 + height * 0.55, y0 + height * 0.7, panel, d, 'detail')
        : c % 2 ? part(x0 + width * 0.08, x0 + width * 0.14, y0 + height * 0.4, y0 + height * 0.6, panel, d, 'detail')
          : part(x1 - width * 0.14, x1 - width * 0.08, y0 + height * 0.4, y0 + height * 0.6, panel, d, 'detail');
      return [part(x0, x1, y0, y1, d - thick, panel), handle];
    })),
  ];
}

function mattress(x0: number, x1: number, y0: number, y1: number, d: number) {
  const top = y0 + (y1 - y0) * 0.7, width = x1 - x0;
  const pillows = d > 120 ? [[0.08, 0.47], [0.53, 0.92]] : [[0.15, 0.85]];
  return [
    part(x0, x1, y0, top, d * 0.03, d * 0.97, 'soft'),
    ...pillows.map(([a, b]) => part(x0 + width * 0.03, x0 + width * 0.2, top, y1, d * a, d * b, 'soft')),
  ];
}

const builders: Record<Shape, (w: number, h: number, d: number) => Part[]> = {
  block: (w, h, d) => [part(0, w, 0, h, 0, d)],
  carton: (w, h, d) => {
    const tape = h - Math.min(0.6, h * 0.02);
    return [part(0, w, 0, tape, 0, d), part(0, w, tape, h, d * 0.43, d * 0.57, 'detail')];
  },
  sofa: (w, h, d) => {
    const arm = Math.min(22, w * 0.14), back = d * 0.27, inner = w - arm * 2;
    const seats = w > 170 ? 3 : w > 110 ? 2 : 1, seat = inner / seats;
    return [
      part(0, w, 0, h, 0, back),
      part(0, arm, 0, h * 0.7, back, d), part(w - arm, w, 0, h * 0.7, back, d),
      part(arm, w - arm, 0, h * 0.34, back, d * 0.97),
      ...range(seats).map(i => part(arm + seat * i, arm + seat * (i + 1), h * 0.34, h * 0.54, back, d)),
    ];
  },
  chair: (w, h, d) => [
    ...legs(w, h * 0.46, d, 4), part(0, w, h * 0.46, h * 0.52, 0, d), part(0, w, h * 0.52, h, 0, Math.min(6, d * 0.12)),
  ],
  table: (w, h, d) => {
    const top = h - Math.min(5, h * 0.12);
    return [...legs(w, top, d, 6), part(0, w, top, h, 0, d)];
  },
  bed: (w, h, d) => {
    const head = Math.min(6, w * 0.05);
    return [part(0, head, 0, h, 0, d), part(head, w, 0, h * 0.4, 0, d), ...mattress(head, w * 0.985, h * 0.4, h * 0.88, d)];
  },
  bunkBed: (w, h, d) => {
    const post = Math.min(6, w * 0.05);
    const level = (y: number) => [
      part(post, w - post, h * y, h * (y + 0.07), 0, d), ...mattress(post, w - post, h * (y + 0.07), h * (y + 0.18), d),
    ];
    return [...[0, w - post].map(x => part(x, x + post, 0, h, 0, d)), ...level(0.12), ...level(0.6)];
  },
  cabinet: (w, h, d) => fronts(w, h, d, clamp(Math.round(w / 50), 1, 4), 1),
  drawers: (w, h, d) => fronts(w, h, d, 1, clamp(Math.round(h / 25), 2, 5)),
  shelf: (w, h, d) => {
    const thick = Math.min(3, w * 0.05, h * 0.04), back = d * 0.06, levels = clamp(Math.round(h / 35), 2, 6);
    const step = (h - thick) / levels;
    return [
      part(0, w, 0, h, 0, back), part(0, thick, 0, h, back, d), part(w - thick, w, 0, h, back, d),
      ...range(levels + 1).map(i => part(thick, w - thick, step * i, step * i + thick, back, d)),
    ];
  },
  fridge: (w, h, d) => {
    const door = d * 0.88, face = d * 0.96;
    const handle = (y0: number, y1: number) => part(w * 0.08, w * 0.12, h * y0, h * y1, face, d, 'detail');
    return [
      part(0, w, 0, h, 0, door),
      part(0, w, 0, h * 0.57, door, face), part(0, w, h * 0.58, h, door, face), handle(0.33, 0.52), handle(0.63, 0.8),
    ];
  },
  appliance: (w, h, d) => {
    const body = d * 0.95;
    return [
      part(0, w, 0, h, 0, body),
      part(w * 0.15, w * 0.85, h * 0.18, h * 0.72, body, d, 'detail'), part(w * 0.6, w * 0.92, h * 0.82, h * 0.92, body, d, 'detail'),
    ];
  },
  tv: (w, h, d) => [
    part(w * 0.3, w * 0.7, 0, h * 0.03, 0, d, 'detail'), part(w * 0.46, w * 0.54, h * 0.03, h * 0.1, d * 0.3, d * 0.6, 'detail'),
    part(0, w, h * 0.1, h, d * 0.2, d * 0.65), part(w * 0.02, w * 0.98, h * 0.14, h * 0.97, d * 0.65, d * 0.75, 'detail'),
  ],
  plant: (w, h, d) => [
    part(w * 0.22, w * 0.78, 0, h * 0.34, d * 0.22, d * 0.78),
    part(0, w * 0.62, h * 0.34, h * 0.8, d * 0.1, d * 0.72, 'detail', true),
    part(w * 0.38, w, h * 0.32, h * 0.78, d * 0.1, d * 0.72, 'detail', true),
    part(w * 0.16, w * 0.84, h * 0.42, h, 0, d, 'detail', true),
  ],
  lamp: (w, h, d) => [
    part(w * 0.25, w * 0.75, 0, h * 0.05, d * 0.25, d * 0.75, 'detail'),
    part(w * 0.46, w * 0.54, h * 0.05, h * 0.6, d * 0.46, d * 0.54, 'detail'), part(0, w, h * 0.6, h, 0, d, 'soft'),
  ],
  frame: (w, h, d) => [part(0, w, 0, h, 0, d * 0.6), part(w * 0.07, w * 0.93, h * 0.07, h * 0.93, d * 0.6, d, 'soft')],
  piano: (w, h, d) => {
    const body = d * 0.5, leg = w * 0.05;
    return [
      part(0, w, 0, h, 0, body), part(0, w, h * 0.5, h * 0.6, body, d),
      part(0, leg, 0, h * 0.5, d * 0.85, d), part(w - leg, w, 0, h * 0.5, d * 0.85, d),
      part(w * 0.04, w * 0.96, h * 0.6, h * 0.63, d * 0.62, d * 0.94, 'soft'),
    ];
  },
};

// 적재기는 가구를 꽉 찬 상자로 본다. 위가 빈 가구에 짐을 올리면 그 높이까지 이불이나 포장재로 채워 그린다.
const covers: Partial<Record<Shape, (w: number, h: number, d: number) => Part>> = {
  bed: (w, h, d) => part(Math.min(6, w * 0.05), w, h * 0.736, h, 0, d, 'soft'),
  bunkBed: (w, h, d) => {
    const post = Math.min(6, w * 0.05);
    return part(post, w - post, h * 0.747, h, 0, d, 'soft');
  },
  sofa: (w, h, d) => part(0, w, h * 0.7, h, d * 0.27, d, 'soft'),
  chair: (w, h, d) => part(0, w, h * 0.52, h, Math.min(6, d * 0.12), d, 'soft'),
  piano: (w, h, d) => part(0, w, h * 0.63, h, d * 0.5, d, 'soft'),
};

const overlaps = (a: Bounds, b: Bounds) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;

/** x는 긴 변, z는 뒤에서 앞, y는 바닥에서 위. 부품 전체가 주어진 크기를 정확히 채운다. */
export function buildParts(shape: Shape, width: number, height: number, depth: number, loaded = false): Part[] {
  const parts = builders[shape](width, height, depth);
  const cover = loaded && covers[shape]?.(width, height, depth);
  return cover ? [...parts.filter(p => !overlaps(p, cover)), cover] : parts;
}

export interface Placement { x: number; y: number; z: number; width: number; height: number; depth: number }

/** 바로 위에 다른 짐이 놓인 짐의 ID (cm). */
export function loadedItems(placements: readonly (Placement & { itemId: string })[]): Set<string> {
  return new Set(placements.filter(below => placements.some(above =>
    Math.abs(below.y + below.height - above.y) < CONTACT
    && Math.abs(below.x - above.x) < (below.width + above.width) / 2 - CONTACT
    && Math.abs(below.z - above.z) < (below.depth + above.depth) / 2 - CONTACT)).map(item => item.itemId));
}

// 적재기의 x와 z는 중심, y는 바닥이다. 긴 변을 가구의 너비로 보고 앞면이 화면 쪽을 향하게 한다.
export function placeParts(shape: Shape, { x, y, z, width, height, depth }: Placement, loaded = false): Part[] {
  const left = x - width / 2, back = z - depth / 2;
  const alongX = width >= depth;
  return buildParts(shape, Math.max(width, depth), height, Math.min(width, depth), loaded).map(p => {
    const across = { from: p.x0, to: p.x1 }, front = { from: p.z0, to: p.z1 };
    const [onX, onZ] = alongX ? [across, front] : [front, across];
    return {
      ...p,
      x0: left + onX.from, x1: left + onX.to, y0: y + p.y0, y1: y + p.y1, z0: back + onZ.from, z1: back + onZ.to,
    };
  });
}
