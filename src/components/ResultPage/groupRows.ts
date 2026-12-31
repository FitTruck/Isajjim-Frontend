import type { Row } from './inventory';

const FIXTURES = '고정 시설물';
const BOXES = '박스';
const OTHERS = '기타';

/** 위에서부터 보여 줄 순서. minor는 개수가 많아도 트럭 크기에 영향이 작아 처음에는 접어 둔다. */
const categories: { name: string; color: string; minor?: boolean; labels: string }[] = [
  {
    name: '침대·소파·의자',
    color: '#ac7f5e',
    labels: `BED BUNK_BED CRIB MATTRESS HEADBOARD SOFA SOFA_BED LOVESEAT FUTON CHAISE_LONGUE ARMCHAIR CHAIR
      ROCKING_CHAIR RECLINER FOLDING_CHAIR DECK_CHAIR HIGHCHAIR STOOL STEP_STOOL FOOTSTOOL OTTOMAN BENCH`,
  },
  {
    name: '책상·식탁·수납장',
    color: '#6155f5',
    labels: `TABLE DINING_TABLE COFFEE_TABLE KITCHEN_TABLE DESK BOOKCASE CUPBOARD WARDROBE DRESSER DRAWER
      FILE_CABINET CABINET ARMOIRE LOCKER SHELF PIANO`,
  },
  {
    name: '가전제품',
    color: '#0088ff',
    labels: `REFRIGERATOR MICROWAVE_OVEN OVEN STOVE DISHWASHER AUTOMATIC_WASHER WASHER_DRYER WATER_HEATER
      AIR_CONDITIONER HEATER FAN VACUUM_CLEANER SEWING_MACHINE TOASTER TOASTER_OVEN BLENDER COFFEE_MAKER
      FOOD_PROCESSOR KETTLE TEAKETTLE TELEVISION_SET TV COMPUTER_MONITOR LAPTOP_COMPUTER PRINTER
      SPEAKER_STERO_EQUIPMENT STEREO_SOUND_SYSTEM SUBWOOFER TELEPHONE CELLULAR_TELEPHONE`,
  },
  { name: BOXES, color: '#ff8d28', labels: 'box' },
  { name: OTHERS, color: '#00a3a3', labels: '' },
  {
    name: '조명·장식',
    color: '#34c759',
    minor: true,
    labels: `LAMP TABLE_LAMP CHANDELIER LANTERN MIRROR PAINTING POSTER SCULPTURE FIGURINE CLOCK WALL_CLOCK VASE
      FLOWERPOT PLANT TREE`,
  },
  { name: '옷·침구', color: '#ff2d55', minor: true, labels: 'CLOTHING PILLOW CUSHION BLANKET BEDSPREAD QUILT CURTAIN' },
  { name: FIXTURES, color: '#8e8e93', minor: true, labels: 'BATHTUB TOILET SINK KITCHEN_SINK WASHBASIN FIREPLACE' },
];

const nameOf = new Map(categories.flatMap(({ name, labels }) => labels.split(/\s+/).map(label => [label, name])));

export interface RowGroup {
  name: string;
  /** 번호표의 색. 묶음 제목에도 같은 색을 보여 준다. */
  color: string;
  rows: Row[];
  quantity: number;
  /** 처음부터 펼쳐 보여 줄지 */
  open: boolean;
}

export function categoryOf({ entries: [entry] }: Pick<Row, 'entries'>) {
  if (entry.fixedFixture) return FIXTURES;
  return nameOf.get(entry.type === 'box' ? 'box' : entry.label) ?? OTHERS;
}

/** 전체 목록을 종류별로 묶고, 보이는 순서대로 번호를 다시 매긴다. */
export function groupRows(rows: readonly Row[]): RowGroup[] {
  let number = 0;
  const groups = categories.flatMap(({ name, color, minor }) => {
    const members = rows.filter(row => categoryOf(row) === name).map(row => ({ ...row, number: ++number }));
    if (!members.length) return [];
    return [{ name, color, rows: members, quantity: members.reduce((sum, row) => sum + row.quantity, 0), open: !minor }];
  });
  // 접어 둘 것만 있으면 화면이 비어 보이므로 모두 펼친다.
  return groups.some(group => group.open) ? groups : groups.map(group => ({ ...group, open: true }));
}
