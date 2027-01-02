# 이삿짐 (Isajjim) Frontend

AI 기반 이사 견적 산출 서비스 프론트엔드입니다. 사용자가 이삿짐 사진을 업로드하면 AI가 가구를 인식하고, 3D 적재 시뮬레이션을 통해 최적의 트럭 배치를 시각화합니다.

## 주요 기능

- 이삿짐 사진 업로드 및 AI 가구 인식
- [단프라 5호·우체국 5호 포장 계산과 접수 검증](docs/box-packing.md)
- 3D 적재 시뮬레이션
- 멀티트럭 자동 최적화 (Bin Packing 알고리즘)
- 실시간 견적 산출

---

## 모바일 빌드 및 배포

Android와 iOS는 각각 GitHub Actions에서 수동으로 빌드합니다. 배포할 때는 검토한 빌드의 GitHub Run ID를 지정합니다. [플랫폼별 설정과 실행 방법](docs/mobile-release.md)에서 Google Play 내부 테스트와 TestFlight 절차를 확인하세요.

## 환경 구성

카카오맵을 사용하려면 프로젝트 루트의 `.env.local`에 `EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY=카카오_JavaScript_키`를 설정하세요.
웹은 Vercel 환경 변수에, 모바일은 GitHub Actions 저장소 시크릿에 같은 이름으로 등록하세요.
이 값은 앱에 포함되므로 카카오 디벨로퍼스에서 허용 도메인을 제한하고 REST API 키는 서버에서만 사용하세요.

### 필수 요구 사항

- Node.js (LTS 버전 권장)
- npm

### 설치 방법

```bash
# 저장소 클론
git clone <repository-url>
cd Isajjim-Frontend

# 의존성 설치
npm install
```

### 실행 방법

```bash
# 웹 브라우저에서 실행
npm run web

# 또는
npx expo start --web --port 8081

# 안드로이드 앱
npx expo run:android
```

### 환경 변수

로컬 테스트 후 API 주소나 카카오 JavaScript 키를 변경했다면 `npm run build:web -- --clear`로 Metro 캐시를 비우고 다시 빌드하세요. 캐시된 번들에 이전 주소나 키가 남을 수 있습니다.

| 항목 | 값 | 위치 |
|------|-----|------|
| 웹 API | `EXPO_PUBLIC_BACKEND_DOMAIN` (기본값 `http://localhost:8080`) | `src/shared/config/Server.ts` |
| 네이티브 API | `https://isajjim-api.kro.kr` | `src/shared/config/Server.ts` |

---

## 시스템 아키텍처

### 견적 화면과 데이터 흐름

1. 홈(`Main`)에서 사진 업로드(`Upload`)를 연다. [사진 처리 모듈](src/features/estimate/lib/estimatePhotos.ts)이 이미지 업로드 후 `POST /api/v1/estimates`로 견적을 요청하고 SSE로 분석 상태를 받는다.
2. [결과 화면](src/features/estimate/screens/EstimateResultScreen.tsx)에서 짐을 확인하고 수정한다. 출발지·도착지와 날짜(`UserSelect`)는 분석 중에도 입력할 수 있다.
3. [최종 견적](src/features/estimate/screens/FinalEstimateScreen.tsx)에서 입력 내용과 적재 결과를 확인한다.

### 적재 계산과 시각화

[짐 목록 계산](src/domain/inventory/inventory.ts)에서 가구 치수와 수량을 바탕으로 포장 단위를 만들고 [차량 배치](src/domain/bin-packing/packer.ts)를 계산한다. [3D 화면](src/widgets/truck-simulation/Space3D.tsx)은 이 계획을 받아 차량과 가구를 그리고 후문에서 짐을 싣는 순서를 보여 준다.

---

## Backend API 응답 형식

### GET /api/v1/estimates/{estimateId}

```json
{
  "data": {
    "images": [
      {
        "furnitureList": [
          {
            "furnitureId": 1,
            "label": "BED",
            "type": "SINGLE_BED",
            "quantity": 1,
            "width": 2000, "depth": 1000, "height": 500
          },
          {
            "furnitureId": 2,
            "label": "SOFA",
            "type": "THREE_SEATER_SOFA",
            "quantity": 1,
            "width": 2200, "depth": 900, "height": 850
          }
        ]
      }
    ],
    "items": [
      {
        "category": "TRUCK",
        "itemType": "2.5ton",
        "quantity": 1
      }
    ]
  }
}
```

### 시뮬레이션에 필수인 필드

| 필드 | 설명 | 비고 |
|------|------|------|
| `furnitureId` | 가구 식별자 | 필수 |
| `label` | 가구 라벨 | UI 표시용 |
| `width`, `depth`, `height` | 가구 치수 (mm) | 적재 계산과 렌더링에 사용 |

---

## 트럭 사양

| 타입 | 너비 (cm) | 깊이 (cm) | 높이 (cm) |
|------|----------|----------|----------|
| 1ton | 170 | 280 | 170 |
| 2.5ton | 200 | 430 | 190 |
| 5ton | 230 | 620 | 240 |

---

## 프로젝트 구조

[진입점](index.js)에서 `App.tsx`를 통해 [앱 구성](src/app/App.tsx)을 불러온다. 작업별 시작 파일과 이동 시 점검할 경로는 [AGENTS.md](AGENTS.md)에 정리했다.

```text
src/
├── app/        # 앱 초기화, 화면 등록, 딥 링크
├── features/   # 기능별 화면, UI, 상태, API
│   ├── home/ auth/ estimate/ inventory/ moving/ partner/
│   └── chat/ payment/ notification/ settings/ legal/
├── widgets/    # 여러 기능이 함께 쓰는 화면 구성 요소
├── domain/     # 업무 타입과 순수 계산
├── shared/     # 공통 UI, 설정, HTTP, 세션
└── testing/    # 테스트에서만 사용하는 도구
```

### 변경 검증

```bash
npm run check:boundaries
npm run typecheck
npm test
npm run build:web
```

---

## 핵심 컴포넌트 상세

### Space3D.tsx

3D 시뮬레이션의 메인 컴포넌트입니다.

```typescript
interface Space3DProps {
  furniture: SimulationFurniture[];          // 가구 목록
  packing: MultiTruckResult;                 // 미리 계산한 적재 계획
  instantResult?: boolean;                   // 다 실은 모습부터 보여 주기
  highlightedItemIds?: Set<string> | null;   // 강조할 짐
  pins?: Map<string, string>;                // 짐 위에 꽂을 이름표
}
```

**주요 로직:**
1. 가구 치수(mm) → 가구별 모양과 색 결정
2. 받은 적재 계획(`packing`)대로 Three.js로 3D 렌더링
3. `useLoadingMotion()`으로 짐을 하나씩 싣는 순차 애니메이션

### packer.ts

Bin Packing 알고리즘 구현입니다.

| 함수 | 설명 |
|------|------|
| `extremePointsPack()` | Extreme Points 알고리즘으로 단일 트럭 배치 |
| `optimizeOBB()` | 지정한 트럭 한 대에 배치 |
| `packMultiTruck()` | 멀티트럭 자동 최적화 |

**알고리즘 특징:**
- Extreme Points (EP) 기반 배치
- 견적은 밑면의 90% 이상 지지 여부와 품목별 허용 자세를 확인한다. 자세한 기준은 [차량별 적재 규칙](src/domain/bin-packing/ALGORITHM.md)을 참고한다.

---

## 기술 스택

| 분류 | 기술 |
|------|------|
| Framework | React Native (Expo) |
| Language | TypeScript |
| 3D Rendering | Three.js, @react-three/fiber, @react-three/drei |
| Navigation | React Navigation |
| Storage | Google Cloud Storage |
| API | REST + SSE |

---

## 좌표계 변환

| 소스 | 단위 | 변환 |
|------|------|------|
| 백엔드 가구 치수 | mm | ÷10 → cm |
| binPacking | cm | ÷100 → m |
| Three.js | m | 그대로 사용 |

---

## 라이선스

MIT License
