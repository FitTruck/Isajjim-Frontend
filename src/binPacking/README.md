# 이삿짐 적재 계산

사용자가 보는 견적은 [truckEstimate](../components/ResultPage/inventory.ts)에서 시작한다. 입력 단위는 mm와 g이다. 원래 물건 목록, 박스별 내용물, 운반 단위, 트럭별 배치를 한 번에 만든다. 그림과 주문은 이 계산 결과를 공유한다.

## 견적 계산 예시

```ts
import { truckEstimate } from '../components/ResultPage/inventory';

const plan = truckEstimate([
  { furnitureId: 1, label: 'SOFA', width: 2000, depth: 900, height: 850, quantity: 1 },
  { furnitureId: 2, label: 'BLANKET', width: 2000, depth: 1500, height: 10, quantity: 1 },
]);

// plan.trucks → [{ type: '1ton', quantity: 1 }]
// plan.box → { type: 'DAN_PLASTIC_BOX_5', quantity: 1 }
```

두 번째 인자로 박스 규격을 지정하면 해당 규격을 고정한다. 생략하면 두 규격에서 포장 가능한 물건과 차량을 비교한다. 세 번째 인자는 모델 버전이다. 네 번째 인자로 비교 비용과 후문 실측치를 지정할 수 있다.

일반 매트리스, 일자 소파, 일반 책상·탁자, 책장·선반, 침대 헤드와 독립형 거울은 `transportChoice`를 생략해도 [품목별 허용 자세](ALGORITHM.md#자세와-적층)를 비교한다. 세우면 안 되는 제품은 `WHOLE`로 고정한다. `ALLOW_SIDE`를 명시하면 해당 품목에 허용된 다른 면도 다시 검토한다. 침대는 생략하면 매트리스와 프레임으로 나누고(`SPLIT_BED`), `WHOLE`이면 통째로 싣는다. 실제로 세운 방향은 각 운반 단위의 `placement.orientation`에서 읽는다.

```ts
const plan = truckEstimate(entries, undefined, modelVersion, {
  truckCosts: { '1ton': 100, '2.5ton': 160, '5ton': 250 },
  boxCosts: { DAN_PLASTIC_BOX_5: 1, BOX_5: 1 },
  rearDoors: { '1ton': { width: 152, height: 160 } },
});
```

예시의 비용은 기본 상대 비용이다. 실제 운임표를 사용할 때는 차량과 박스 모두 같은 단위로 넣는다. 차량 비용은 양수, 박스 비용은 0 이상이어야 한다. `comparisonCost`는 차량 비용과 박스 비용의 합이다. 작업 인원, 거리, 사다리차 요금은 포함하지 않는다.

`rearDoors`는 선택 사항이다. 후문을 완전히 열었을 때 통과 가능한 폭과 높이를 cm 단위의 양수로 넣는다. 152 × 160cm는 사용 예시다. 값이 없는 차종은 작업 여유를 뺀 적재함 폭과 높이로 추정한다.

## 결과 읽기

| 필드 | 의미 |
|---|---|
| `belongings` | 원본 ID와 실제 수량을 유지한 물건 목록 |
| `boxes`, `clothing` | 박스별 물건 ID와 복제 번호, 의류의 경우 추정 분량 |
| `cargo` | 박스 밖의 물건과 완성 박스 |
| `transport.choices`, `transport.units` | 선택한 운반 방법과 선택지, 실제 적재할 단위와 제약 |
| `sideSuggestion` | 확인한 제품에 한해 다른 면으로 세울 때 작업 여유를 지키고 비용을 줄일 수 있는 단일 차량과 대상 ID. 선택 전에 견적에 반영하지 않음 |
| `packing.trucks[].placements` | 실제 반입 순서의 배치 좌표, 자세, 중량, 상부 적재 가능 여부 |
| `rearDoorEstimated` | 선택한 차량 중 후문 실측치가 없는 차종이 있는지 표시 |
| `packing.tightFit` | 작업 여유를 빼고 시험할 때만 찾은 더 저렴한 단일 차량 후보. 추천·주문에 사용하지 않음 |
| `separate` | 박스에 넣지 못해 별도로 운반하는 이유 |
| `unmeasured`, `packing.unplacedItems` | 치수·의류 분량이 부족한 물건, 실을 수 없었던 운반 단위 ID |
| `ready` | 한 대 이상에 모든 짐을 실을 수 있고 미확인 항목이 없을 때만 참 |

## 계산 모듈과 단위

| 모듈 | 역할 |
|---|---|
| [handling.ts](../packing/handling.ts) | 품목·세부 유형별 자세, 지지 하중, 무게와 완충재 가정 |
| [transport.ts](../packing/transport.ts) | 원본에서 박스 후보와 운반 단위 생성, mm를 cm로 변환 |
| [orientation.ts](orientation.ts) | 여섯 축 순열을 적재와 가구 그림에 공통 적용 |
| [loadTruck.ts](loadTruck.ts) | `extremePointsPack(items, space, options)`로 주어진 공간에 한 대 분량 배치 |
| [uniform.ts](uniform.ts) | 같은 규격의 짐을 두세 구역에 서로 직각으로 배치 |
| [access.ts](access.ts) | 후문에서 목표 위치까지 손 간격과 작업 통로 검사 |
| [retryFloor.ts](retryFloor.ts) | 한 대에 다 실리지 않은 소량 짐의 바닥 배치와 순서 재탐색 |
| [packer.ts](packer.ts) | `optimizeOBB`로 단일 차종 시험, `packMultiTruck`으로 차량 조합 비교 |
| [support.ts](support.ts) | 받침, 충돌, 후문에서 들어오는 경로와 경계 검사 |
| [constants.ts](constants.ts) | 실제 규격, 여유, 지지율, 기본 비교 비용 |

차량 입력과 `PlacedBox` 좌표의 단위는 cm다. 원점은 바닥 중앙이다. `x`와 `z`는 짐의 중심이고 `y`는 짐의 바닥이다. +X는 오른쪽, +Y는 천장, +Z는 후문을 향한다. 3D 뷰어는 좌표를 m로 바꾼다.

앱은 `packMultiTruck(items, { practical: true })`를 호출한다. 직접 `practical`을 생략한 기하 실험은 원래 적재함과 기본 지지율 70%를 사용한다. 저수준 함수 `extremePointsPack`에는 호출자가 이미 여유를 뺀 공간을 넣는다.

[적재 규칙과 탐색 한계](ALGORITHM.md) · [포장 과정과 주문 검증](../../docs/box-packing.md)

## 검사

[정확도와 계산 시간 비교](../../scripts/packing-benchmark/README.md)에서 기준 버전과 같은 입력을 사용하는 방법을 확인할 수 있다.

```sh
npm run typecheck
npm test
```
