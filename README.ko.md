[English](README.md) · **한국어** · [日本語](README.ja.md)

<img src="docs/icon.png" width="96" alt="포켓 디오라마 아이콘">

# 포켓 디오라마

안 쓰는 휴대폰을 3D 피규어 진열장으로 바꿔 주는 안드로이드 앱입니다.

![화면](docs/screens.jpg)

- **시선 추적**: 전면 카메라가 얼굴을 따라가서, 피규어가 폰 안에 서 있거나 밖으로 튀어나온 것처럼 보입니다.
- **홀로그램**: 45도 투명판 케이스에 비출 반전 영상을 돌려 보여줍니다. 폰을 엎어 놓으면 저절로 시작됩니다.
- **동적 거치**: 피규어가 카메라 구멍에 걸린 고리에 매달려 폰의 움직임을 따라 흔들립니다. 손으로 끌어 돌리거나, 잡아당기거나, 톡 칠 수도 있고, 체인, 가죽끈, 매듭끈, 실마다 움직임이 다릅니다.
- **스노우볼**: 폰을 흔들면 가루가 날립니다. 음악, 박수, 목소리에 반응하게 할 수도 있습니다.
- **터치 감상**: 씬을 손으로 돌리고, 확대하고, 옮기며 봅니다.
- 내 GLB 피규어와 소품, 받침, 배경, 조명, 모닥불, 씬 저장, 지문으로 잠그는 보안 폴더.
- 씬을 파일 하나로 묶어 다른 폰으로 옮기기.
- 한국어, 영어, 일본어.

## 내려받기

[릴리스](https://github.com/orgkwood-create/pocket-diorama/releases/latest)에서 APK를 받아 폰에서 여세요. 안드로이드 9 이상에서 쓸 수 있습니다. 브라우저나 파일 앱에서 앱 설치를 허용해야 할 수 있습니다.

앱에 인터넷 권한이 없습니다. 카메라 영상은 폰 안에서만 처리하며 저장하거나 전송하지 않습니다. 마이크는 스노우볼의 소리 반응을 켰을 때만 쓰며, 소리의 크기만 재고 녹음하지 않습니다.

## 빌드

Node.js 20 이상, JDK 17 이상, Android SDK(`build-tools` 35 이상과 `platforms;android-35`)가 필요합니다.

```
npm install
npm run build
npm run apk
```

`pocket-diorama.apk`가 만들어집니다. SDK를 찾지 못하면 `ANDROID_HOME`을 지정해 주세요. 빌드는 리눅스에서만 확인했습니다.

처음 빌드하면 서명에 쓸 `debug.keystore`가 생깁니다. 안드로이드는 같은 열쇠로 서명한 앱만 덮어 설치합니다. 직접 배포하실 때는 `KEYSTORE`, `KEYSTORE_PASS`, `KEY_ALIAS`로 본인의 열쇠를 지정하고, 그 열쇠는 저장소에 올리지 마세요.

PC 브라우저에서 보려면 `npm run build` 뒤에 `npm start`를 실행하고 http://localhost:8080 을 여세요. 센서, 지문, 밝기 조절은 앱에서만 동작합니다. 브라우저에서는 MediaPipe가 사용 통계를 구글로 보낼 수 있습니다(`web/www/licenses/mediapipe-notice.txt`). 앱은 인터넷 권한이 없어서 보낼 수 없습니다. 인터넷 권한을 추가하실 때는 이 점을 확인해 주세요.

## 고치기

| 고칠 것 | 볼 곳 |
|---|---|
| 화면 구성과 문구 | `web/www/index.html` |
| 주요 코드 | `web/src/app.js` |
| 매달린 피규어와 줄의 모양과 물리, 스노우볼, 둥근 받침, 받침, 모닥불 | `web/src/rope.js`, `globe.js`, `disc.js`, `stand.js`, `fire.js` |
| 사진 배경 | `web/src/world.js`, `web/www/env` |
| GLB를 넣을 때 표면 그림을 자동으로 줄이기 | `web/src/slim.js` |
| 씬 내보내기와 가져오기 | `web/src/share.js` |
| 얼굴 인식 | `web/src/track.js` |
| 번역 | `web/i18n/strings.tsv`. 한 줄에 `한국어\|영어\|일본어`이고 한국어가 열쇠입니다 |
| 기본 피규어 | `web/www/keeper.glb`. 이름이 `lamp`인 노드에서 등불 빛이 나옵니다 |
| 센서, 카메라, 보안 폴더, 앱 이름 | `android` |

고친 앱을 배포하실 때는 패키지 이름을 바꿔 주세요. `android/AndroidManifest.xml`, `Main.java`와 그 폴더 경로에 있습니다.

## AI로 만들었습니다

이 프로젝트는 처음부터 끝까지 AI로 만들었습니다. 앱 코드 전체와 번역, 이 설명서는 Claude(Anthropic)가 썼습니다. 기본 피규어는 ChatGPT로 그리고 Meshy로 입체로 만들었습니다. 기획과 방향, 실제 폰 테스트는 [orgkwood](https://github.com/orgkwood-create)가 했습니다.

배경 사진과 재질, 소품은 AI로 만든 것이 아니라 Poly Haven의 자료입니다.

## 라이선스

코드는 [MIT](LICENSE), © 2026 orgkwood입니다. 기본 피규어 "등불지기"는 orgkwood의 CC BY 4.0 저작물입니다. 나머지는 [ASSETS.md](ASSETS.md)에 있습니다.
