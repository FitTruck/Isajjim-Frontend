# 이사찜 모바일 빌드와 배포

Android와 iOS는 같은 소스와 앱 ID `com.isajjim`을 사용합니다. 빌드와 배포는 플랫폼마다 별도로 실행합니다. 코드 푸시와 빌드만으로는 앱이 배포되지 않습니다.

## GitHub Actions에서 실행

[수동 실행](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)을 사용하려면 워크플로 파일이 저장소 기본 브랜치에 있어야 합니다. 실행할 브랜치에도 해당 워크플로와 스크립트가 있어야 합니다.

| 플랫폼 | 빌드 워크플로 | 기본값 `preview` | `release` | 배포 워크플로 |
| --- | --- | --- | --- | --- |
| Android | Android · Build | 독립 실행용 APK | 서명한 AAB | Android · Deploy to Google Play internal |
| iOS | iOS · Build | 시뮬레이터용 앱 ZIP | 서명한 IPA | iOS · Deploy to TestFlight |

1. GitHub Actions에서 플랫폼의 **Build**를 열고 **Run workflow**를 누릅니다. 먼저 `preview`로 확인할 수 있습니다. 스토어 계정이나 서명 비밀값이 필요하지 않습니다.
2. 배포할 때는 같은 플랫폼에서 `release`로 빌드합니다. 실행 결과에서 커밋과 빌드 번호를 확인하고, 요약에 표시된 **GitHub Run ID**를 복사합니다. 주소의 `/actions/runs/` 다음 숫자와 같습니다.
3. 같은 플랫폼의 **Deploy**에서 빌드 때와 같은 브랜치를 선택하고 `run_id`에 복사한 숫자를 입력합니다. 앱 버전이나 빌드 번호를 입력하면 안 됩니다.
4. 배포는 해당 실행의 마지막 성공한 서명 파일을 다시 빌드하지 않고 사용합니다. 다른 저장소·브랜치·플랫폼, 실패한 실행, 미리보기 및 만료된 파일은 배포할 수 없습니다. 보관 기간은 14일입니다. 같은 실행을 다시 빌드했다면 마지막 시도를 확인한 뒤 배포합니다.
5. Android는 Google Play 내부 테스트 트랙에 배포합니다. iOS는 App Store Connect에 업로드합니다. 처리 상태와 테스트 그룹은 [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers)에서 확인합니다. 일반 공개 출시는 별도로 스토어 콘솔에서 진행합니다.

## 최초 설정

GitHub 저장소의 **Settings → Environments**에서 아래 환경을 만들고 각각의 비밀값을 등록합니다. 서명과 배포 환경은 검토한 브랜치만 허용하고 가능하면 승인자를 지정합니다. 서명 키와 업로드 계정은 분리합니다. 플랫폼 한쪽만 설정해도 다른 플랫폼의 빌드가 차단되지 않습니다.

| 환경 | 비밀값 | 내용 |
| --- | --- | --- |
| `mobile-preview` | 없음 | 두 플랫폼의 미리보기 |
| `android-signing` | `ANDROID_KEYSTORE_BASE64` | Google Play에 등록한 업로드 키스토어의 Base64 |
| `android-signing` | `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | 키스토어 비밀번호, 별칭, 키 비밀번호 |
| `google-play-internal` | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | 해당 앱의 내부 테스트 배포 권한이 있는 서비스 계정 JSON 원문 |
| `ios-signing` | `IOS_P12_BASE64`, `IOS_P12_PASSWORD` | 개인 키를 포함한 Apple Distribution 인증서의 Base64와 내보내기 비밀번호 |
| `ios-signing` | `IOS_PROFILE_BASE64` | 푸시 권한이 있는 App Store Connect 배포용 mobileprovision의 Base64 |
| `testflight` | `ASC_ISSUER_ID`, `ASC_KEY_ID`, `ASC_PRIVATE_KEY` | App Store Connect 팀 API 키의 발급자 ID, 키 ID, 줄바꿈과 헤더를 포함한 p8 원문 |

macOS에서는 `openssl base64 -A -in <파일경로> | pbcopy`로 Base64 값을 복사할 수 있습니다. 원본 파일과 비밀값은 Git에 넣지 않습니다. [GitHub 환경 보호 규칙](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)으로 접근을 제한하세요.

- Android는 Play Console에 앱을 만들고 테스트 그룹을 설정합니다. 신규 앱은 [첫 빌드를 콘솔에서 직접 업로드](https://docs.fastlane.tools/actions/upload_to_play_store/)한 후 API 배포를 사용합니다.
- iOS는 App Store Connect 앱과 Apple Developer의 App ID, 배포 인증서, 프로비저닝 프로파일이 같은 팀에 속해야 합니다. CI가 프로파일에서 팀 ID와 UUID를 읽습니다.
- iOS 빌드는 Xcode 27이 있는 애플 칩 러너(`xcode-27`)에서 실행합니다. 2027년 4월부터 App Store Connect가 iOS 27 SDK로 만든 앱만 받기 때문입니다(ITMS-90725). 인텔 러너(`macos-26-intel`)에는 Xcode 26까지만 있습니다. 애플 칩 러너가 부족하면 배정을 기다리다 취소될 수 있으니, 그때는 다시 실행하세요.
- iOS 빌드는 타입·린트·테스트를 별도 작업으로 함께 돌립니다. 검사가 실패하면 실행 전체가 실패로 남아 배포할 수 없습니다. 다시 실행할 때는 **Re-run all jobs**를 고르세요. 실패한 작업만 다시 돌리면 앱 파일이 이전 시도의 이름으로 남아 배포가 찾지 못합니다.
- CocoaPods와 네이티브 컴파일 결과는 GitHub 캐시에 저장해 다시 씁니다. 네이티브 패키지나 Xcode가 바뀐 뒤 첫 빌드와, 캐시가 지워진 뒤 첫 빌드는 더 오래 걸립니다. 캐시가 의심되면 저장소의 Actions > Caches에서 `ios-`로 시작하는 항목을 지우고 다시 빌드하세요.
- 업로드에는 Xcode 27이 필요 없으므로 인텔 러너에서 실행합니다.
- 앱 표시 버전은 `app.json`의 `expo.version`입니다. 기본 빌드 번호는 각 플랫폼의 GitHub 실행 순번에 1을 더한 값입니다. 재실행하면 순번이 같습니다. 이미 스토어에 등록한 번호가 더 크면 `build_number`에 새 번호를 직접 입력합니다. 수동 지정은 다음 실행의 자동 번호에 영향을 주지 않습니다.

## 로컬 확인

Node.js 22, npm, Bash, jq가 필요합니다. 저장소 루트에서 실행합니다.

```bash
npm ci
npm run check:mobile
```

네이티브 앱은 운영 API에 연결되므로 확인용 계정과 데이터만 사용하세요. 아래에서 원하는 플랫폼만 선택해 빌드할 수 있습니다.

### Android 미리보기

JDK 17, Android SDK 36, Build Tools 35.0.0과 36.0.0, NDK 27.1.12297006, CMake 3.22.1이 필요합니다. 앱의 빌드와 APK 서명에는 36.0.0을 사용하며 일부 네이티브 모듈이 35.0.0도 요청합니다.

Homebrew가 있는 Mac에서는 빌드 스크립트가 `JAVA_HOME`이 비어 있으면 Homebrew의 `openjdk@17`을 찾습니다. `ANDROID_HOME`과 `ANDROID_SDK_ROOT`가 모두 비어 있으면 Android Studio 기본 SDK와 Homebrew의 `android-commandlinetools` 순으로 찾습니다. 다른 경로에 설치했다면 `JAVA_HOME`과 `ANDROID_HOME`을 지정하세요.

실행하려면 SDK의 `platform-tools`를 `PATH`에 추가하고 에뮬레이터를 먼저 켜세요. 미리보기는 매번 다른 임시 키로 서명하므로 기존 앱을 덮어쓸 수 없습니다. 데이터 손실을 피하려면 앱이 없는 별도 에뮬레이터를 사용하세요.

```bash
npm run build:android && adb devices
```

목록에서 상태가 `device`인 에뮬레이터의 일련번호를 `serial`에 입력하세요.

```bash
serial=''
adb devices | awk '$1 ~ /^emulator-[0-9]+$/ && $2 == "device" {print $1}' | grep -Fxq -- "$serial" &&
  adb -s "$serial" install dist/mobile/android/preview/isajjim.apk &&
  adb -s "$serial" shell am start -W -n com.isajjim/.MainActivity
```

### iOS 미리보기

Mac에 Xcode 27, iOS 시뮬레이터 런타임, CocoaPods를 설치하고 iPhone 시뮬레이터를 켜세요. 아래 `DEVELOPER_DIR`은 현재 셸에서 사용할 Xcode 경로입니다. 설치 위치에 맞게 변경하세요.

```bash
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
pod install --project-directory=ios && npm run build:ios && xcrun simctl list devices booted
```

목록에서 실행 중인 iPhone의 UDID를 `udid`에 입력하세요. 로컬에서는 빌드한 `app.app`을 바로 설치합니다. 같은 앱을 담은 `dist/mobile/ios/preview/isajjim-simulator.zip`도 생성됩니다. 이 앱은 시뮬레이터 전용입니다.

```bash
udid=''
xcrun simctl list devices -j | jq -e --arg id "$udid" '
  .devices | to_entries[] | select(.key | contains(".iOS-")) | .value[]
  | select(.udid == $id and .state == "Booted")' >/dev/null &&
  xcrun simctl install "$udid" ios/build/DerivedData/Build/Products/Release-iphonesimulator/app.app &&
  xcrun simctl launch "$udid" com.isajjim
```

새 네이티브 모듈을 추가한 경우 `ios/Podfile.lock` 변경을 검토하세요.

### 서명한 배포 파일

서명 환경 변수를 준비한 경우에만 아래 명령으로 로컬 배포 파일을 만듭니다. 빌드 번호는 예시입니다. 파일은 `dist/mobile/<플랫폼>/release/`에 저장되며 업로드는 실행하지 않습니다.

```bash
MOBILE_BUILD_NUMBER=123 npm run build:android -- release
MOBILE_BUILD_NUMBER=123 npm run build:ios -- release
```

출시 전 두 기기에서 카메라와 사진 권한, 소셜 로그인 복귀, 대량 적재 계산, 채팅 및 푸시 수신을 확인합니다. 푸시는 두 플랫폼 모두 Firebase로 보냅니다. iOS는 Firebase 콘솔의 **프로젝트 설정 → 클라우드 메시징**에 APNs 인증 키(.p8)를 등록해야 수신됩니다.

## TestFlight 의견을 이슈로 옮기기

**TestFlight 의견을 이슈로 옮기기** 워크플로가 매시간 새 의견과 앱 꺼짐을 확인해 `testflight` 라벨이 붙은 이슈를 만듭니다. 바로 확인하려면 `dev`에서 수동으로 실행합니다. `testflight` 환경의 App Store Connect 키를 함께 사용하므로, 이 환경에 승인자를 지정하면 매시간 승인이 필요합니다.

저장소가 공개되어 있어 화면 캡처, 앱 꺼짐 기록, 테스터 이름과 이메일은 옮기지 않습니다. 의견 속 이메일과 긴 번호는 가리지만 이름이나 주소는 걸러 내지 못합니다. 테스터에게 의견에 개인정보를 적지 않도록 안내하세요. 같은 의견을 다시 만들지 않도록 이슈 본문 첫 줄의 표시는 지우지 마세요.
