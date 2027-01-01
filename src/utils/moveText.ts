import { type EstimateData, formatTruckType } from '../api/estimateApi';
import { furnitureTranslations } from './Translator';

export function district(address?: string | null) {
  const parts = address?.trim().split(/\s+/);
  return parts?.find(word => /[동읍면리]$/.test(word)) || parts?.find(word => /[구군시]$/.test(word)) || address || '';
}

function parseDay(date?: string | null) {
  if (!date) return null;
  const day = new Date(date.slice(0, 10) + 'T00:00:00');
  return Number.isNaN(day.getTime()) ? null : day;
}

const weekday = (day: Date) => '일월화수목금토'[day.getDay()] + '요일';

/** "11월 24일 화요일". 날짜가 없으면 빈 문자열 */
export function dayText(date?: string | null) {
  const day = parseDay(date);
  return day ? `${day.getMonth() + 1}월 ${day.getDate()}일 ${weekday(day)}` : '';
}

/** "2026년 11월 24일 화요일" */
export function fullDayText(date?: string | null) {
  const day = parseDay(date);
  return day ? `${day.getFullYear()}년 ${dayText(date)}` : '';
}

/** "11월 24일 오후 6시", 정각이 아니면 "11월 24일 오후 6시 30분" */
export function dateTimeText(date: string) {
  const time = new Date(date);
  if (Number.isNaN(time.getTime())) return '';
  const hour = time.getHours();
  const minute = time.getMinutes();
  return `${time.getMonth() + 1}월 ${time.getDate()}일 ${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${minute ? ` ${minute}분` : ''}`;
}

export const wonText = (price: number) => `${price.toLocaleString('ko-KR')}원`;

export function vehicleText(items: EstimateData['items']) {
  return items.filter(item => item.category === 'TRUCK' && item.quantity > 0)
    .map(item => `${formatTruckType(item.itemType)} ${item.quantity}대`).join(' · ');
}

export function belongingsOf(estimate: Pick<EstimateData, 'images'>) {
  const counts = new Map<string, number>();
  for (const { label, quantity } of estimate.images.flatMap(image => image.furnitureList ?? [])) {
    if (quantity <= 0) continue;
    const name = furnitureTranslations[label] ?? label;
    counts.set(name, (counts.get(name) ?? 0) + quantity);
  }
  return Array.from(counts, ([name, quantity]) => ({ name, quantity }));
}

/** "8종 · 13개" */
export function belongingsText(items: { quantity: number }[]) {
  return `${items.length}종 · ${items.reduce((sum, item) => sum + item.quantity, 0)}개`;
}
