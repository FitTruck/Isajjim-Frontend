# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

이사찜 (Isajjim) - AI 기반 이사 견적 산출 서비스 프론트엔드. React Native (Expo) + TypeScript 프로젝트.

폴더별 책임과 파일 이동 시 확인할 사항은 [AGENTS.md](AGENTS.md)를 참고한다.

## Development Commands

```bash
npm install                        # 의존성 설치
npm run dev                        # Expo 개발 서버 시작 (모바일/웹)
npm run web                        # 웹 브라우저에서 실행 (= npm start)
npm run build:web                  # 웹 프로덕션 빌드
npm run android                    # 안드로이드 네이티브 실행
npm run ios                        # iOS 네이티브 실행
npx expo start --web --port 8081   # 특정 포트로 웹 실행

npm run check:boundaries           # 계층 의존성과 순환 참조 검사
npm run typecheck                  # 타입 검사
npm test                           # 전체 Jest 검사

# Bin Packing 알고리즘 단위 테스트
npx jest src/domain/bin-packing/__tests__/packer.test.ts

```

## Environment Variables

```bash
# .env.local (개발)
EXPO_PUBLIC_BACKEND_DOMAIN=http://localhost:8080

# .env.production (프로덕션)
EXPO_PUBLIC_BACKEND_DOMAIN=https://isajjim-api.kro.kr
```

웹은 `src/shared/config/Server.ts`에서 환경 변수를 읽으며 미설정 시 `http://localhost:8080`을 쓴다. 네이티브 앱은 같은 파일의 운영 주소를 쓴다. `EXPO_PUBLIC_` 값은 앱에 포함되므로 서버 비밀 키를 넣지 않는다.

## Architecture

### Navigation Flow
`src/app/App.tsx`에서 React Navigation의 Native Stack Navigator를 사용하여 화면 전환을 관리:

- **인증 플로우**: `Login` → `AuthCallback` (토큰 수신) → `Main`
  - 실패 시: `AuthFailed`
- **메인 견적 플로우**: `Main` → `Upload` → `Result` → `UserSelect` → `FinalEstimate` (분석 중에도 이사 정보 입력 가능)
  - Main (`src/features/home/screens/HomeScreen.tsx`): 홈. 휴대폰과 컴퓨터에서 같은 화면을 쓴다
  - Upload (`src/features/estimate/screens/UploadScreen.tsx`): 이미지 업로드
  - UserSelect: 출발지/도착지, 이사 날짜 입력
  - Result: 3D 시뮬레이션 + 견적 결과
- **MyEstimate**: 내 견적 목록
- **MyChat**: 채팅 기능

화면 간 파라미터 타입은 `src/shared/navigation/navigation.ts`의 `RootStackParamList`에 정의됨. Web deep linking 지원 (`src/app/App.tsx`의 linking 설정, prefix: `isajjim://`).

### State Management

**EstimateContext** (`src/features/estimate/model/EstimateContext.tsx`):
- `requestData`: 견적 요청 데이터 (이미지, 위치 정보, 가구 목록 등)
- 로그아웃하거나 계정이 바뀌면 초기화
- `useEstimate()` 훅으로 모든 페이지에서 접근 가능

**AuthContext** (`src/shared/session/AuthContext.tsx`):
- 인증 상태 관리. 로그인 정보와 세션 타입은 `src/shared/session/credentials.ts`에 정의한다.
- `src/shared/session/tokenStorage.ts`: 토큰 영속성 레이어
- `src/shared/navigation/navigationRef.ts`: React 컴포넌트 외부에서 네비게이션 접근

### HTTP Client

`src/shared/api/axiosInstance.ts`: axios 기반 HTTP 클라이언트
- `EXPO_PUBLIC_BACKEND_DOMAIN`을 baseURL로 사용
- 인증 인터셉터 포함 (Authorization 헤더 자동 주입)
- 토큰 만료 시 자동 갱신 처리

### Key Integrations

- **Backend API**: `EXPO_PUBLIC_BACKEND_DOMAIN` (운영 주소 `https://isajjim-api.kro.kr`)
  - 홈 경로 조회 `POST /api/v1/moving-routes` (`src/features/home/api/movingRoute.ts`)
  - 견적 요청: `POST /api/v1/estimates`
  - 견적 조회: `GET /api/v1/estimates/{id}`
  - Presigned URL 발급: `POST /api/v1/presigned-url`
  - SSE 연결로 AI 분석 실시간 수신 (`src/features/estimate/lib/estimatePhotos.ts`)
- **Google Cloud Storage**: 이미지 직접 업로드 (Presigned URL 방식, `src/shared/api/uploadFile.ts`)
- **3D Visualization**: `@react-three/fiber` + `drei` + `three`
  - 치수 기반 가구 박스 렌더링
  - 트럭 컨테이너 시각화

### Data Flow: Image Upload to Simulation

1. **Upload (`src/features/estimate/screens/UploadScreen.tsx`, `src/features/estimate/lib/estimatePhotos.ts`)**:
   - Presigned URL 발급 후 이미지 PUT 업로드
   - 견적 요청: `POST /api/v1/estimates` (이미지 URL 포함)
   - SSE 연결: `GET /api/v1/estimates/{estimateId}/sse`로 분석 완료를 기다린 뒤 Result로 이동

2. **Result**:
   - `furnitureList`의 치수와 수량으로 트럭 구성 계산 (`src/domain/inventory/inventory.ts`)
   - 사용자가 짐 목록을 확인·수정하면 UserSelect로 이동

3. **UserSelect**: 출발지, 도착지, 날짜 입력 → FinalEstimate

### 3D Simulation Architecture

**`src/widgets/truck-simulation/Space3D.tsx`** - 메인 시뮬레이션 컴포넌트:

1. **가구 박스 생성**:
   - 백엔드가 준 가구 치수(`width`/`depth`/`height`, mm)로 박스 생성 (PLY는 로드하지 않음)
   - 라벨별 이미지(`furnitureKinds.ts`, `assets/furniture/`)를 정면·옆면·윗면에 입힘
   - 화분·조명·선풍기는 이미지 대신 둥근 입체 모양으로 그림 (`roundShapes.ts`, 선풍기 날개만 이미지 사용)
   - 박스 그림은 규격 박스 두 가지(단프라 5호, 우체국 5호)만 씀. 화분은 박스에 담아 계산하지만 박스 없이 화분만 그림. 전용 이미지가 없는 짐과 분해한 가구는 모서리가 둥근 회색 덩어리로 그림. 침대는 나눠 싣는 것이 기본이라 매트리스 이미지와 회색 프레임으로 그림

2. **Bin Packing** (`src/domain/bin-packing/packer.ts`):
   - `packMultiTruck()`: 멀티트럭 자동 최적화
   - `extremePointsPack()`: Extreme Points 알고리즘 기반 배치
   - 견적은 90% 지지 규칙과 품목별로 허용한 자세를 적용 (`src/domain/bin-packing/ALGORITHM.md`)
   - 단위: cm (Three.js 렌더링 시 ÷100 → m 변환)

3. **3D 렌더링**:
   - `TruckContainer.tsx`: 트럭 적재함 (EdgeGeometry 외곽선)
   - `FurnitureBox`: 가구 박스 렌더링
   - 순차 애니메이션: 가구가 후문에서 들어오는 효과
   - 멀티트럭 시 1.5m 간격으로 트럭 배치

4. **카메라 제어**:
   - `AnimatedControls`: OrbitControls 기반 카메라 애니메이션
   - 트럭 타입에 따라 거리 자동 조절
   - 멀티트럭 시 중심점 자동 계산

**싣는 순서 애니메이션** (`loadingMotion.ts`, `useLoadingMotion.ts`):
- `loadingFrames()`가 장면 목록(기다릴 시간, 바라볼 트럭, 실은 짐의 수)을 만들고 `useLoadingMotion()`이 차례로 넘김
- 적재 계획이 바뀌면 처음부터 다시 실음
- `instantResult`면 다 실은 모습부터 보여 줌

### Coordinate System
- **백엔드 가구 치수**: 밀리미터(mm) 단위
- **binPacking**: 센티미터(cm) 단위
- **Three.js**: 미터(m) 단위 (binPacking 결과 ÷100 변환)

## Backend API Response Format

### GET /api/v1/estimates/{estimateId}
시뮬레이션에 필요한 핵심 필드:
- `furnitureId`: 가구 고유 ID
- `label`: UI 표시용 라벨 (예: `"BED"`, `"SOFA"`)
- `type`: 가구 타입 (예: `"SINGLE_BED"`, `"THREE_SEATER_SOFA"`)
- `quantity`: 수량
- `width`, `depth`, `height`: 가구 치수 (mm)

### Truck Types
트럭 사양 (`TRUCK_DIMENSIONS` in `src/domain/truck/simulation.ts`):
- **1ton**: 170cm(W) × 280cm(D) × 170cm(H)
- **2.5ton**: 200cm(W) × 430cm(D) × 190cm(H)
- **5ton**: 230cm(W) × 620cm(D) × 240cm(H)

`Space3D`는 미리 계산한 적재 계획(`packing`)을 받아 그리기만 한다.

## Testing & Development

### Bin Packing Unit Tests
`src/domain/bin-packing/__tests__/packer.test.ts` - 알고리즘 단위 테스트:
```bash
npx jest src/domain/bin-packing/__tests__/packer.test.ts
```

### Translation Utility
`src/domain/furniture/Translator.ts`: 백엔드 영문 타입 → 한글 변환
- 예: `"SINGLE_BED"` → `"싱글침대"`
- Result 페이지 가구 목록 표시 시 사용