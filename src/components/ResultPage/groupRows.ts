import type { Row } from './inventory';

const FIXTURES = '고정 시설물';
const OTHERS = '박스·기타';

/** 위에서부터 보여 줄 순서. minor는 개수가 많아도 트럭 크기에 영향이 작아 처음에는 접어 둔다. */
const categories: { name: string; minor?: boolean; labels: string }[] = [
  {
    name: '침대·소파·의자',
    labels: `BED BUNK_BED CRIB MATTRESS HEADBOARD SOFA SOFA_BED LOVESEAT FUTON CHAISE_LONGUE ARMCHAIR CHAIR
      ROCKING_CHAIR RECLINER FOLDING_CHAIR DECK_CHAIR HIGHCHAIR STOOL STEP_STOOL FOOTSTOOL OTTOMAN BENCH`,
  },
  {
    name: '책상·식탁·수납장',
    labels: `TABLE DINING_TABLE COFFEE_TABLE KITCHEN_TABLE DESK BOOKCASE CUPBOARD WARDROBE DRESSER DRAWER
      FILE_CABINET CABINET ARMOIRE LOCKER SHELF PIANO`,
  },
  {
    name: '가전제품',
    labels: `REFRIGERATOR MICROWAVE_OVEN OVEN STOVE DISHWASHER AUTOMATIC_WASHER WASHER_DRYER WATER_HEATER
      AIR_CONDITIONER HEATER FAN VACUUM_CLEANER SEWING_MACHINE TOASTER TOASTER_OVEN BLENDER COFFEE_MAKER
      FOOD_PROCESSOR KETTLE TEAKETTLE TELEVISION_SET TV COMPUTER_MONITOR LAPTOP_COMPUTER PRINTER
      SPEAKER_STERO_EQUIPMENT STEREO_SOUND_SYSTEM SUBWOOFER TELEPHONE CELLULAR_TELEPHONE`,
  },
  { name: OTHERS, labels: 'box' },
  {
    name: '조명·장식',
    minor: true,
    labels: `LAMP TABLE_LAMP CHANDELIER LANTERN MIRROR PAINTING POSTER SCULPTURE FIGURINE CLOCK WALL_CLOCK VASE
      FLOWERPOT PLANT TREE`,
  },
  { name: '옷·침구', minor: true, labels: 'CLOTHING PILLOW CUSHION BLANKET BEDSPREAD QUILT CURTAIN' },
  { name: FIXTURES, minor: true, labels: 'BATHTUB TOILET SINK KITCHEN_SINK WASHBASIN FIREPLACE' },
];

const nameOf = new Map(categories.flatMap(({ name, labels }) => labels.split(/\s+/).map(label => [label, name])));

export interface RowGroup {
  name: string;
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
  const groups = categories.flatMap(({ name, minor }) => {
    const members = rows.filter(row => categoryOf(row) === name).map(row => ({ ...row, number: ++number }));
    if (!members.length) return [];
    return [{ name, rows: members, quantity: members.reduce((sum, row) => sum + row.quantity, 0), open: !minor }];
  });
  // 접어 둘 것만 있으면 화면이 비어 보이므로 모두 펼친다.
  return groups.some(group => group.open) ? groups : groups.map(group => ({ ...group, open: true }));
}
