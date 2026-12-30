import type { ColorGroup, Tone } from './furnitureShapes';

type Faces = readonly [top: string, side: string, end: string];
export type Colors = Readonly<Record<Tone, Faces> & { line: string }>;

export const DIMMED_OPACITY = 0.18;
export const TRUCK_COLORS = { floor: '#EAF0F6', side: '#F4F7FA', back: '#EDF2F7', line: '#BAC9D6', front: '#8FA3B8' };
export const TRUCK_BODY = {
  body: ['#FFFFFF', '#F1F4F7', '#DDE4EB'], frame: ['#7C8B99', '#6B7986', '#586571'],
  glass: '#6F879B', stripe: '#FF7A4D', tire: '#4A5561', hub: '#D5DDE5', lamp: '#FFE6A8', tail: '#F0584A',
  shadow: '#EEF1F5', line: '#A9B8C6',
} as const;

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
