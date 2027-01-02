import { type BoxType, DEFAULT_BOX_TYPE } from '../../domain/packing/boxSpecs';
import { splitsBed } from '../../domain/packing/transport';
import type { PlantSpot, SimulationFurniture } from '../../domain/truck/simulation';
import { boxTypeOf } from './boxSize';
import type { Shape } from './furnitureShapes';
import type { RoundShape } from './roundShapes';
import { baseIdOf } from './sceneLayout';

export type ImageFace = 'front' | 'side' | 'top';

interface Kind {
  /** 이미지를 입힐 모양. 둥근 모양은 이미지 대신 색을 칠하고, 선풍기 날개에만 이미지를 쓴다. */
  shape: Shape | RoundShape;
  /** 이미지가 없는 면과 이미지를 불러오기 전에 칠하는 색 */
  fill: string;
  line: string;
  /** 뒷면에도 정면 이미지를 쓴다. */
  sameBack?: boolean;
  labels: string;
}

const kinds = {
  sofa: { shape: 'sofa', fill: '#8FA3A8', line: '#64787D', labels: 'SOFA SOFA_BED LOVESEAT FUTON CHAISE_LONGUE' },
  armchair: { shape: 'sofa', fill: '#D59A6A', line: '#9C6A40', labels: 'ARMCHAIR RECLINER' },
  chair: {
    shape: 'chair',
    fill: '#D9AE78',
    line: '#A87A44',
    labels: 'CHAIR ROCKING_CHAIR FOLDING_CHAIR DECK_CHAIR HIGHCHAIR',
  },
  stool: { shape: 'table', fill: '#E8C795', line: '#B98F57', labels: 'STOOL STEP_STOOL FOOTSTOOL OTTOMAN BENCH' },
  bed: { shape: 'bed', fill: '#D9AE78', line: '#A08A6A', labels: 'BED CRIB' },
  bunkBed: { shape: 'bunkBed', fill: '#E8C795', line: '#B98F57', labels: 'BUNK_BED' },
  mattress: { shape: 'block', fill: '#EFEAE0', line: '#B9B2A2', labels: 'MATTRESS' },
  table: { shape: 'table', fill: '#D9AE78', line: '#A87A44', labels: 'TABLE DINING_TABLE COFFEE_TABLE KITCHEN_TABLE' },
  desk: { shape: 'table', fill: '#F4F1EB', line: '#B8B0A2', labels: 'DESK' },
  wardrobe: { shape: 'block', fill: '#96674A', line: '#623E2A', labels: 'WARDROBE ARMOIRE LOCKER' },
  cabinet: { shape: 'block', fill: '#F4F1EB', line: '#B8B0A2', labels: 'CUPBOARD CABINET' },
  drawers: { shape: 'block', fill: '#D9AE78', line: '#A87A44', labels: 'DRESSER DRAWER FILE_CABINET NIGHTSTAND' },
  shelf: { shape: 'block', fill: '#D9AE78', line: '#A87A44', labels: 'BOOKCASE SHELF' },
  piano: { shape: 'piano', fill: '#3A2A22', line: '#1F1511', labels: 'PIANO' },
  fridge: { shape: 'block', fill: '#DDE1E4', line: '#8C969D', labels: 'REFRIGERATOR' },
  washer: { shape: 'block', fill: '#EEF1F3', line: '#AAB3BA', labels: 'AUTOMATIC_WASHER WASHER_DRYER DISHWASHER' },
  oven: { shape: 'block', fill: '#4A5259', line: '#22282C', labels: 'OVEN STOVE MICROWAVE_OVEN TOASTER_OVEN' },
  aircon: { shape: 'block', fill: '#F0F1F1', line: '#AAB3BA', labels: 'AIR_CONDITIONER' },
  tv: { shape: 'tv', fill: '#2A2F34', line: '#14181B', labels: 'TELEVISION_SET TV COMPUTER_MONITOR' },
  fan: { shape: 'fan', fill: '#E8EBED', line: '#AAB3BA', labels: 'FAN' },
  plant: { shape: 'plant', fill: '#6B9C6C', line: '#4F8058', labels: 'PLANT FLOWERPOT TREE' },
  lamp: { shape: 'lamp', fill: '#F6E3B8', line: '#8A6A45', labels: 'LAMP TABLE_LAMP' },
  mirror: { shape: 'block', fill: '#D9AE78', line: '#A87A44', labels: 'MIRROR' },
  painting: { shape: 'block', fill: '#3B332D', line: '#241E1A', labels: 'PAINTING POSTER' },
  bedding: {
    shape: 'bedding',
    fill: '#E8D9C5',
    line: '#A79A88',
    labels: 'BLANKET QUILT BEDSPREAD PILLOW CUSHION CURTAIN CLOTHING',
  },
  postBox: { shape: 'block', fill: '#C99B68', line: '#8A6238', sameBack: true, labels: '' },
  danplaBox: { shape: 'block', fill: '#2E7CC4', line: '#1B5288', sameBack: true, labels: '' },
  plain: { shape: 'plain', fill: '#D3D7DB', line: '#8F969D', labels: '' },
} satisfies Record<string, Kind>;

export type FurnitureKind = keyof typeof kinds;
export const FURNITURE_KINDS: Record<FurnitureKind, Kind> = kinds;

const kindOfLabel = new Map(
  (Object.keys(kinds) as FurnitureKind[]).flatMap(kind =>
    kinds[kind].labels
      .split(' ')
      .filter(Boolean)
      .map(label => [label, kind] as const),
  ),
);

export const BOX_KINDS = { BOX_5: 'postBox', DAN_PLASTIC_BOX_5: 'danplaBox' } as const satisfies Record<
  BoxType,
  FurnitureKind
>;

interface Item {
  label: string;
  type?: string | null;
  transportChoice?: string;
  width: number;
  depth: number;
}

/** 박스 그림은 규격 박스 두 가지에만 쓴다. 목록에 없는 물건과 분해하거나 접은 짐은 박스로 보이지 않게 단순한 모양으로 그린다. */
export function kindOf({ label, type, transportChoice, width, depth }: Item): FurnitureKind {
  if (type === 'box') return BOX_KINDS[boxTypeOf(width, depth) ?? DEFAULT_BOX_TYPE];
  // 이불과 커튼은 접어도 박스로 보이지 않게 천 모양으로 그린다.
  const kind = kindOfLabel.get(label);
  if (kind === 'bedding') return kind;
  if (transportChoice && !['WHOLE', 'ALLOW_SIDE', 'FLAT_MIRROR'].includes(transportChoice)) return 'plain';
  return kind ?? 'plain';
}

export interface Look {
  kind: FurnitureKind;
  /** 화분을 담은 박스라면 박스 대신 그릴 화분 */
  plants?: PlantSpot[];
}

/** 실은 짐의 ID로 그릴 모양을 찾는 함수. 목록에 없는 짐이면 undefined를 준다. */
export function looksOf(entries: readonly SimulationFurniture[]) {
  const looks = new Map<string, Look>();
  for (const entry of entries) {
    looks.set(String(entry.furnitureId), { kind: kindOf(entry) });
    // 나눠 실은 침대는 짝수 번호가 매트리스, 홀수 번호가 분해한 프레임이다.
    if (entry.type !== 'box' && splitsBed(entry)) {
      for (let copy = 0; copy < entry.quantity * 2; copy++) {
        looks.set(`${entry.furnitureId}_${copy}`, { kind: copy % 2 ? 'plain' : 'mattress' });
      }
    }
    for (const [copy, plants] of Object.entries(entry.plants ?? {})) {
      looks.set(`${entry.furnitureId}_${copy}`, { kind: 'plant', plants });
    }
  }
  return (itemId: string) => looks.get(itemId) ?? looks.get(baseIdOf(itemId));
}
