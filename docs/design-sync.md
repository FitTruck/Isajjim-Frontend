# 피그마 디자인 자동 반영

피그마에서 디자인 토큰(색상·간격·폰트)이나 에셋을 바꾸면 GitHub Actions의 **피그마 디자인 반영** 워크플로가 코드로 바꾸고 `dev`로 가는 PR을 엽니다. 개발자는 PR을 확인하고 머지만 하면 됩니다.

```
피그마 (Tokens Studio)
  └─ design/tokens 브랜치에 design/tokens.json 푸시
       └─ 피그마 디자인 반영 워크플로
            ├─ design/tokens.json → src/theme/tokens.ts
            ├─ design/assets.json에 적은 노드 → assets 폴더 파일 (피그마 API)
            ├─ 바뀐 코드를 design/tokens 브랜치에 커밋
            └─ PR을 열고 "타입 검사와 단위 테스트" 실행
```

워크플로는 `design/tokens` 브랜치에 `design/` 폴더가 바뀌어 푸시될 때 실행됩니다. 피그마 에셋 변경을 확인하려고 평일 오전 9시에도 실행되며, GitHub Actions에서 직접 실행할 수도 있습니다.

## 최초 설정

### 1. 저장소

**Settings → Actions → General → Workflow permissions**에서 **Allow GitHub Actions to create and approve pull requests**를 켭니다. 켤 수 없다면 PR을 만들 권한이 있는 토큰(Pull requests 쓰기)을 **Settings → Secrets and variables → Actions**에 `DESIGN_SYNC_TOKEN`으로 등록합니다.

### 2. 디자인 토큰 (Tokens Studio)

피그마 Variables를 API로 읽으려면 Enterprise 요금제가 필요합니다. 그래서 피그마 플러그인 [Tokens Studio](https://docs.tokens.studio/token-storage/remote/sync-git-github)의 GitHub 동기화를 사용합니다.

| 항목 | 값 |
| --- | --- |
| Repository | `FitTruck/Isajjim-Frontend` |
| Branch | `design/tokens` |
| File path | `design/tokens.json` |
| Personal Access Token | 디자이너 계정의 GitHub 토큰 (이 저장소의 Contents 쓰기) |

처음 연결하면 Tokens Studio에서 저장소의 `design/tokens.json`을 불러옵니다. 값을 바꾼 뒤 **Push to GitHub**를 누르면 워크플로가 실행됩니다.

### 3. 에셋 (선택)

피그마 계정의 **Settings → Security → Personal access tokens**에서 `File content` 읽기 권한으로 토큰을 만들어 `FIGMA_TOKEN`으로 등록합니다. `design/assets.json`에 피그마 파일 키와, 받을 노드를 적습니다. 파일 키와 노드 ID는 피그마 주소 `figma.com/design/<파일 키>/...?node-id=12-34`에서 확인합니다. 노드 ID는 `-`를 `:`로 바꿔 씁니다.

```json
{
  "file": "<파일 키>",
  "nodes": {
    "assets/figma/bell.svg": "12:34",
    "assets/images/logo.png": { "node": "56:78", "scale": 2 }
  }
}
```

`assets` 폴더 안의 svg, png, jpg, pdf만 받을 수 있습니다. `FIGMA_TOKEN`이나 노드가 없으면 에셋은 건너뜁니다.

## 코드에서 쓰기

```ts
import { color } from '../../theme/tokens';

const styles = StyleSheet.create({ price: { color: color.brand } });
```

지금은 앱이 쓰는 브랜드 색(`color.brand`)만 있습니다. 나머지 토큰은 디자이너가 피그마에서 추가합니다.

`src/theme/tokens.ts`는 만들어지는 파일이므로 직접 고치지 않습니다. 고치면 단위 테스트가 실패합니다. 토큰을 바꾸려면 피그마에서 바꾸거나 `design/tokens.json`을 고친 뒤 `node scripts/design/sync.js`를 실행합니다.

## 지원하는 토큰

| Tokens Studio 종류 | 코드 값 |
| --- | --- |
| `color`, `fontFamilies`, `fontWeights` | 문자열 |
| `spacing`, `sizing`, `dimension`, `borderRadius`, `borderWidth`, `fontSizes` | 숫자 (`16px` → `16`) |

- 맨 위 그룹(`color`, `spacing` 등)마다 상수 하나를 만듭니다. 그룹 이름은 영문과 숫자로 씁니다.
- `{color.brand}`처럼 다른 토큰을 가리키는 값은 그 값으로 바꿉니다.
- 여러 세트가 있으면 `$metadata.tokenSetOrder` 순서로 합치고, 뒤의 세트가 앞의 값을 덮어씁니다.
- 계산식(`{spacing.sm} * 2`)과 `typography`, `boxShadow` 같은 묶음 종류는 지원하지 않습니다. 이런 토큰이 있으면 워크플로가 실패하고 PR을 열지 않습니다.
