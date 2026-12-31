import type { ColorGroup, Tone } from './furnitureShapes';

type Faces = readonly [top: string, side: string, end: string];
export type Colors = Readonly<Record<Tone, Faces> & { line: string }>;

export const DIMMED_OPACITY = 0.18;
export const TRUCK_COLORS = { floor: '#EAF0F6', side: '#F4F7FA', back: '#EDF2F7', line: '#BAC9D6', front: '#8FA3B8' };

export interface Paint { dark: string; light: string }
/** 피그마 "가정 이사" 그림의 트럭 색 */
export const TRUCK_BODY = {
  body: { dark: '#B9B1A4', light: '#FBF8F2' }, dark: { dark: '#2C2D30', light: '#5C5D62' }, tire: { dark: '#29292B', light: '#55555A' },
  rim: { dark: '#A19C95', light: '#E2DED7' },
  glass: '#34373C', glare: '#4A4F56', seam: '#C4BCAF', lamp: '#FFF3DC', signal: '#FF9A1F', tail: '#F0522D', tailLit: '#FF2D16',
  shadow: ['#FAFAFA', '#F5F5F5', '#EFEFEF', '#E8E8E9'],
};

export function mixColor(from: string, to: string, t: number): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(at(from, i) + (at(to, i) - at(from, i)) * t).toString(16).padStart(2, '0')).join('');
}

export const BASE_COLORS: Colors = {
  main: ['#F3F6F9', '#DCE4EC', '#C9D4DF'],
  soft: ['#FFFFFF', '#EDF2F6', '#DFE7EE'],
  detail: ['#AEBDCB', '#8FA3B6', '#7F94A8'],
  line: '#9FB1C3',
};
const cream: Faces = ['#FBF7F0', '#EFE7DA', '#E2D7C6'];

const picked: Record<Exclude<ColorGroup, 'carton' | 'plant'>, Colors> = {
  sofa: { main: ['#CF9F78', '#B07F57', '#946543'], soft: cream, detail: ['#946543', '#7D5335', '#69442B'], line: '#75492D' },
  wood: { main: ['#E6C48F', '#CFA667', '#B58A4D'], soft: cream, detail: ['#9C7440', '#85602F', '#6E4E24'], line: '#8A6633' },
  appliance: { main: ['#8C99A6', '#6B7986', '#55626E'], soft: cream, detail: ['#4A5661', '#3B4650', '#2F3942'], line: '#434E59' },
  other: { main: ['#A8C3D9', '#7FA3C0', '#658AA8'], soft: cream, detail: ['#5D83A1', '#4C708D', '#3D5E79'], line: '#4F748F' },
};
const always = {
  carton: { main: ['#F1E4D3', '#E3CFB4', '#D3BA99'], soft: cream, detail: ['#FBF4EA', '#F3E8D8', '#E8D9C3'], line: '#B79D7B' },
  plant: { main: ['#E6D9CF', '#D9C7B9', '#CBB5A4'], soft: cream, detail: ['#E3EFE7', '#C6DCCD', '#B2CDBB'], line: '#93B3A0' },
} satisfies Record<'carton' | 'plant', Colors>;

export function colorsFor(group: ColorGroup, highlighted: boolean): Colors {
  if (group === 'carton' || group === 'plant') return always[group];
  return highlighted ? picked[group] : BASE_COLORS;
}
