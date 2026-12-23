export const furnitureTranslations: { [key: string]: string } = {
  "CLOTHING":      "옷 묶음",
  // 소파/의자류
  "SOFA":          "소파",
  "SOFA_BED":      "소파베드",
  "LOVESEAT":      "2인용소파",
  "FUTON":         "후톤",
  "CHAISE_LONGUE": "체이즈롱",
  "ARMCHAIR":      "안락의자",
  "CHAIR":         "의자",
  "ROCKING_CHAIR": "흔들의자",
  "RECLINER":      "리클라이너",
  "FOLDING_CHAIR": "접이식의자",
  "DECK_CHAIR":    "야외의자",
  "HIGHCHAIR":     "하이체어",
  "STOOL":         "스툴",
  "STEP_STOOL":    "발받침",
  "FOOTSTOOL":     "발받침",
  "OTTOMAN":       "오토만",
  "BENCH":         "벤치",

  // 침대/매트리스류
  "BED":      "침대",
  "BUNK_BED": "이층침대",
  "CRIB":     "유아침대",
  "MATTRESS": "매트리스",

  // 테이블/책상류
  "TABLE":         "테이블",
  "DINING_TABLE":  "식탁",
  "COFFEE_TABLE":  "커피테이블",
  "KITCHEN_TABLE": "주방테이블",
  "DESK":          "책상",

  // 수납/선반류
  "BOOKCASE":     "책장",
  "CUPBOARD":     "찬장",
  "WARDROBE":     "장롱/옷장",
  "DRESSER":      "드레서",
  "DRAWER":       "서랍장",
  "FILE_CABINET": "파일캐비닛",
  "CABINET":      "캐비닛",
  "ARMOIRE":      "옷장",
  "LOCKER":       "사물함",
  "SHELF":        "선반",

  // 기타 가구
  "PIANO":     "피아노",
  "HEADBOARD": "침대헤드",

  // 주방/생활가전
  "REFRIGERATOR":     "냉장고",
  "MICROWAVE_OVEN":   "전자레인지",
  "OVEN":             "오븐",
  "STOVE":            "가스레인지",
  "DISHWASHER":       "식기세척기",
  "AUTOMATIC_WASHER": "세탁기",
  "WASHER_DRYER":     "세탁건조기",
  "WATER_HEATER":     "온수기",
  "AIR_CONDITIONER":  "에어컨",
  "HEATER":           "히터",
  "FAN":              "선풍기",
  "VACUUM_CLEANER":   "청소기",
  "SEWING_MACHINE":   "재봉틀",
  "TOASTER":          "토스터",
  "TOASTER_OVEN":     "오븐토스터",
  "BLENDER":          "블렌더",
  "COFFEE_MAKER":     "커피메이커",
  "FOOD_PROCESSOR":   "푸드프로세서",
  "KETTLE":           "주전자",
  "TEAKETTLE":        "주전자",

  // 전자기기
  "TELEVISION_SET":          "TV",
  "TV":                      "TV",
  "COMPUTER_MONITOR":        "모니터",
  "LAPTOP_COMPUTER":         "노트북",
  "PRINTER":                 "프린터",
  "SPEAKER_STERO_EQUIPMENT": "스피커/오디오",
  "STEREO_SOUND_SYSTEM":     "오디오시스템",
  "SUBWOOFER":               "서브우퍼",
  "TELEPHONE":               "전화기",
  "CELLULAR_TELEPHONE":      "휴대폰",

  // 조명
  "LAMP":       "조명",
  "TABLE_LAMP": "스탠드조명",
  "CHANDELIER": "샹들리에",
  "LANTERN":    "랜턴",

  // 인테리어/소품
  "MIRROR":     "거울",
  "PAINTING":   "그림/액자",
  "POSTER":     "포스터",
  "SCULPTURE":  "조각품",
  "FIGURINE":   "피규어",
  "CLOCK":      "시계",
  "WALL_CLOCK": "벽시계",
  "VASE":       "꽃병",
  "FLOWERPOT":  "화분",
  "PLANT":      "식물",
  "TREE":       "나무",

  // 침구류
  "PILLOW":    "베개",
  "CUSHION":   "쿠션",
  "BLANKET":   "담요",
  "BEDSPREAD": "침대보",
  "QUILT":     "이불",
  "CURTAIN":   "커튼",

  // 욕실
  "BATHTUB":      "욕조",
  "TOILET":       "변기",
  "SINK":         "싱크대",
  "KITCHEN_SINK": "주방싱크대",
  "WASHBASIN":    "세면대",

  // 기타
  "FIREPLACE": "벽난로",
};

export function translateLabel(label: string): string {
  if (label) return furnitureTranslations[label] || label;
  else return '';
}
