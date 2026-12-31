export const DIMMED_OPACITY = 0.18;
/** 이미지를 입힌 면을 방향마다 어둡게 하는 정도 */
export const shadeOf = ([x, , z]: readonly [number, number, number]) => x * x * 0.06 + z * z * 0.14;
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
