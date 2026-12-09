# 바른거북 · AI 자세 기반 습관 매니저

3BIO1CHEM의 [바른거북 최종 배포본](https://bareunturtle.netlify.app/)을 기준으로 만든 제출용 소스입니다. 대각선 웹캠으로 귀·어깨·골반을 관찰하고, 개인 기준 자세를 유지하면 거북이와의 친밀도가 올라가는 자세 습관 관리 앱입니다.

## 실행

Node.js 24와 pnpm 11.25.0을 사용합니다.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

터미널에 표시된 localhost 주소를 브라우저에서 엽니다. 카메라 연결에는 localhost 또는 HTTPS가 필요합니다.

```sh
pnpm test
pnpm build
pnpm preview
```

## 기능

- **홈** — 카메라 선택과 좌우 반전, 5초 기준 자세 등록, 시작 전 체크리스트, 실시간 수치, 10분 목표, 경고, 일시정지, 선택형 데스크톱·소리 알림
- **나의 기록** — 한국 시간 기준 달력, 날짜별 측정·경고·목표 통계 및 친밀도 변화, 별도의 발표용 예시 데이터
- **가이드** — 개인 기준 자세와 카메라 배치를 설명하는 일러스트
- **거북이 성장** — 친밀도 7단계의 표정과 바다 배경을 실제 진행과 독립적으로 미리보기

친밀도는 50으로 시작하며 0~100을 유지합니다. 경고 없이 기준 자세로 10분을 채우면 +1입니다. 30초 연속으로 기준을 벗어날 때 경고하며 10분 타이머를 초기화합니다. 경고 후 10분을 완료하면 +0이고, 한 회차의 세 번째 경고에서는 −1입니다. 인식이 끊긴 동안에는 타이머와 경고 누적이 멈춥니다.

## 복원 범위

배포본에서 홈·기록·가이드·성장 화면의 구조와 문구, CSS, 로고, 픽셀 거북이·바다 그래픽, 가이드 SVG, 글꼴을 확인해 반영했습니다. 원본 JavaScript 파일은 다운로드가 차단되어 카메라 판정, 프레임 타이밍, 알림, 애니메이션, 저장 형식과 발표용 예시 데이터는 확인 가능한 동작을 바탕으로 재구현했습니다. 배포본 기존 브라우저 기록은 주소와 저장 형식에 종속됩니다.

자세 지표는 몸통 길이 대비 귀–어깨 수평 위치 변화 ±15%와 어깨–골반 기울기 변화 ±15°를 사용합니다. 임곗값은 화면에 표시된 값에 맞췄고, 신뢰도·표본 수집·시간 제한의 세부 구현은 이 제출본의 코드에 정의되어 있습니다. 영상과 랜드마크는 브라우저에서만 처리합니다. 현지 기록은 브라우저에 저장됩니다. 최초 연결 시 MediaPipe WASM과 모델을 다운로드합니다. 이 앱은 자세 습관 관찰 도구이며 의학적 진단 기능은 없습니다.

## GitHub 제출과 배포

ZIP의 압축을 풀고 이 프로젝트 폴더를 팀 저장소에 올립니다. 신규 빈 저장소를 만들었다면 아래 명령에서 URL을 팀 주소로 바꿉니다.

```sh
git init -b main
git add .
git commit -m "Restore Bareun Turtle submission"
git remote add origin https://github.com/OWNER/REPO.git
git push -u origin main
```

GitHub Actions는 테스트와 빌드를 수행합니다. GitHub Pages를 사용할 경우 저장소의 Pages 소스로 **GitHub Actions**를 선택하고 Actions 변수 `ENABLE_PAGES`를 `true`로 설정한 뒤 워크플로를 실행합니다. Netlify는 포함된 설정으로 `dist`를 배포하고 세 하위 경로에 해당 HTML을 연결합니다.

## 자산

- 3BIO1CHEM 로고, 바른거북 그래픽, 가이드 SVG는 팀 배포본에서 확보했습니다.
- [Pretendard](https://github.com/orioncactus/pretendard)와 [Galmuri](https://github.com/quiple/galmuri)는 SIL Open Font License로 배포되는 글꼴입니다. OFL 고지는 `public/assets/fonts`에서 확인할 수 있습니다.

