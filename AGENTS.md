# 이사찜 프론트 작업 안내

## 어디서 시작할까

아래 경로는 `src/` 기준이다. 화면 이름은 React Navigation의 라우트 이름과 다를 수 있다.

| 작업 | 시작 파일 |
| --- | --- |
| 앱 실행, 라우트 등록, 딥 링크 | `app/App.tsx` |
| 하단 탭과 알림 | `app/navigation/MainTabBar.tsx`, `features/notification/components/NotificationBell.tsx` |
| 홈과 이사 경로 | `features/home/screens/HomeScreen.tsx`, `features/home/api/movingRoute.ts` |
| 사진 업로드와 분석 진행 | `features/estimate/screens/UploadScreen.tsx`, `features/estimate/lib/estimatePhotos.ts` |
| 견적 요청과 응답 타입 | `domain/estimate/request.ts`, `domain/estimate/estimate.ts` |
| 짐 목록 편집과 계산 | `features/inventory/components/InventoryEditor.tsx`, `domain/inventory/inventory.ts` |
| 주소와 날짜 입력 | `features/moving/screens/MoveInfoScreen.tsx` |
| 포장과 트럭 배치 | `domain/packing/transport.ts`, `domain/bin-packing/packer.ts` |
| 트럭 그림과 3D 장면 | `widgets/truck-preview/TruckDiagram.tsx`, `widgets/truck-simulation/Space3D.tsx` |
| 서버 주소와 인증 요청 | `shared/config/Server.ts`, `shared/api/axiosInstance.ts` |

## 새 파일을 둘 곳

- `app/`에서 앱 초기화, 화면 등록, 전역 Provider를 연결한다.
- `features/<기능>/`에 화면과 그 기능만 쓰는 코드를 모은다. 필요할 때만 `screens/`, `components/`, `hooks/`, `model/`, `api/`, `lib/`를 만든다.
- `widgets/`에는 두 기능 이상이 함께 쓰는 업무 UI를 둔다.
- `domain/`에는 업무 타입과 규칙을 둔다. React와 API에 의존하지 않는다.
- `shared/`에는 기능과 무관한 UI와 기술 기반 코드를 둔다.
- `testing/`은 테스트 공용 도구 전용이다. 테스트는 대상 모듈의 `__tests__/`에 둔다.

## 변경 검증

- 내부 모듈은 상대 경로로 가져온다. 파일을 옮길 때 정적 import, 동적 import, Jest mock, 플랫폼별 파일(`.ios`, `.web`), 에셋과 `__dirname`, `scripts/`와 문서의 경로를 함께 확인한다.
- `npm run check:boundaries`로 계층 의존성과 순환 참조를 검사하고 `npm run typecheck`, `npm test`를 실행한다. 번들 경로를 바꾸면 `npm run build:web`으로도 확인한다.
- [포장과 접수](docs/box-packing.md), [트럭 배치](src/domain/bin-packing/ALGORITHM.md), [모바일 빌드](docs/mobile-release.md) 문서에서 작업별 검증 방법을 확인한다.
