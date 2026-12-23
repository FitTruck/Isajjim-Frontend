import { entryName, type LoadPlan, type Row } from './inventory';

const MAX_PINS = 3;

export interface Highlight {
  itemIds: Set<string>;
  pins: Map<string, string>;
  message: string;
}

// 받침이 있으면 '은', 없거나 한글이 아니면 '는'을 붙인다.
function topic(name: string) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (code >= 0 && code < 11172 && code % 28 ? '은' : '는');
}

/** 목록에서 누른 짐이 그림의 어느 상자나 가구인지 찾는다. */
export function highlightFor(
  row: Row, { boxes, clothing, transport, packing }: Pick<LoadPlan, 'boxes' | 'clothing' | 'transport' | 'packing'>,
): Highlight {
  const sources = new Set(row.entries.map(entry => String(entry.furnitureId)));
  const placed = new Set(packing.trucks.flatMap(truck => truck.placements.map(item => item.itemId)));
  const holds = (contents: readonly { sourceId: string | number }[]) => contents.some(c => sources.has(String(c.sourceId)));

  // truckEstimate가 붙인 ID와 같다. 옷 상자의 번호는 다른 상자 다음부터 이어진다.
  const packed = [
    ...boxes.map((box, n) => ({ id: `packed-box_${n}`, contents: box.contents })),
    ...clothing.boxes.map((contents, n) => ({ id: `clothing-box_${n}`, contents })),
  ].flatMap(({ id, contents }, n) => holds(contents) && placed.has(id) ? [{ id, number: n + 1 }] : []);
  const units = transport.units.filter(unit => sources.has(String(unit.sourceId)) && placed.has(unit.id));

  const name = row.name || entryName(row.entries[0]);
  const count = new Set(units.map(unit => `${unit.sourceId}:${unit.copyIndex}`)).size;
  const where = packed.length > MAX_PINS
    ? `박스 ${packed.length}개에 나눠 담겨 있어요`
    : `박스 ${packed.map(box => box.number).join(', ')}에 담겨 있어요`;
  const message = packed.length && count ? `${name} ${count}개는 따로 싣고 나머지는 ${where}`
    : packed.length ? `${topic(name)} ${where}`
      : count ? `${name} ${count}개를 표시하고 있어요`
        : `${topic(name)} 그림에 표시할 수 없어요`;

  return {
    itemIds: new Set([...packed.map(box => box.id), ...units.map(unit => unit.id)]),
    pins: new Map(packed.length > MAX_PINS ? [] : packed.map(box => [box.id, `박스 ${box.number}`])),
    message,
  };
}
