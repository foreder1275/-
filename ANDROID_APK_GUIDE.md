# 여수엑스포관리(주) 안전보건 서류 진단 매뉴얼 — Android APK 빌드 안내

이 프로젝트에는 안드로이드 네이티브 프로젝트(`android/`)와 자동 APK 빌드 워크플로우(`.github/workflows/build-android-apk.yml`)가 포함되어 있습니다.

## 방법 1. 별도 프로그램 설치 없이 GitHub에서 1클릭으로 APK 받기 (권장)
1. AI Studio 상단 메뉴에서 **GitHub에 저장(Save to GitHub)** 으로 프로젝트를 내 저장소에 올립니다.
2. GitHub 저장소 상단 **Actions** 탭 → **Build Android APK** → **Run workflow** 버튼을 누릅니다.
3. 약 2분 뒤 빌드가 완료되면 하단 **Artifacts** 영역에서 **`yemc-safety-manual-android-apk`** 를 클릭해 `yemc-safety-manual-v1.0.0.apk` 파일을 내려받습니다.
4. 안드로이드 스마트폰·태블릿으로 옮겨 실행하면 오프라인에서도 전체 서류·양식·ISO45001 PDF가 포함된 앱으로 설치됩니다.

## 방법 2. 내 PC(Android Studio)에서 직접 APK 생성하기
1. 프로젝트를 ZIP으로 내려받아 압축을 풉니다.
2. 터미널에서 아래 명령을 실행합니다.
   ```bash
   npm install
   npm run android:sync
   ```
3. Android Studio에서 `android` 폴더를 연 뒤 상단 메뉴 **Build → Build App Bundle(s) / APK(s) → Build APK(s)** 를 선택합니다.
4. 생성된 `android/app/build/outputs/apk/debug/app-debug.apk` 파일을 안드로이드 기기에 설치합니다.
