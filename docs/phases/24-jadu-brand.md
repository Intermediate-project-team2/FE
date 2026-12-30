# Phase 24: 서비스 이름 JADU, 로고·파비콘·탭 제목

- 상태: 완료
- 선행 phase: 없음
- 관련 이슈: #54
- 브랜치: `design/54-jadu-brand`
- 계획 커밋: `f9a08f2`
- 구현 커밋: `af90f85`
- 리뷰 문서: [24-jadu-brand-review.md](../reviews/24-jadu-brand-review.md) (수정 후 통과)

## 목표

화면의 임시 이름 "team2"가 서비스 이름 **JADU** 로고로 바뀐다. 브라우저 탭 제목과 파비콘도 JADU다.

## 배경

- 2026-12-31 서비스 이름이 JADU(자두)로 정해지고 로고가 확정됐다. team2-rfp-insight 폴더의 로고 디자인 세션이 사용자 요청으로 FE에 넣어 달라고 전했다(로고 파일 위치, 바꿀 자리, "비율·색·눈 모양은 바꾸지 말 것").
- 사용자 결정(대화, 2026-12-31): 탭 제목은 **"JADU"**. 로고 이미지의 대체 텍스트도 이미지 속 글자와 같은 "JADU"로 한다(글자가 든 이미지의 대체 텍스트는 그 글자).
- 로고 파일(이 컴퓨터에만 있고 git에 없음, `team2-rfp-insight/docs/local/logo/`). 탈락 시안 폴더(`v1-flat`~`v4-round-eyes`)는 쓰지 않는다.

  | 파일                                   | 크기        | 쓰는 곳                            |
  | -------------------------------------- | ----------- | ---------------------------------- |
  | `jadu-logo.png`                        | 2554 × 980  | 밝은 테마 로고(캐릭터 + JADU 글자) |
  | `jadu-logo-dark.png`                   | 2554 × 980  | 어두운 테마 로고(글자가 크림색)    |
  | `jadu-favicon-32.png`                  | 32 × 32     | 파비콘                             |
  | `jadu-symbol.png`, `jadu-app-icon.png` | 1024 × 1024 | 이번에는 쓰지 않음                 |

- 지금 "team2"가 보이는 곳: 로그인 화면 맨 위(`LoginPage.tsx:84`), 데스크톱 사이드바 맨 위(`SidebarBody.tsx:18`), 좁은 화면 머리(`AppSidebar.tsx:38`). 탭 제목 `use-document-title.ts`의 `APP_NAME`, `index.html`의 `<title>`. 파비콘 `public/favicon.svg`(Vite 기본).
- `localStorage` 키(`team2-theme`, `team2-mock-*`)와 저장소·패키지 이름은 사용자에게 보이지 않는 내부 이름이라 바꾸지 않는다.

## 범위

### 하는 것

1. **로고 이미지 넣기** (`src/shared/ui/brand-logo/`, 컴포넌트와 같은 폴더)
   - 원본(약 650KB)을 화면에서 가장 크게 쓰는 높이(로그인 48px)의 2배인 높이 96px로 줄여 WebP로 만든다(`cwebp`, 무손실 또는 높은 품질). 비율(2554:980)·색은 그대로다. 라이트·다크 두 장.
   - 파비콘은 32px PNG를 그대로 `public/favicon-32.png`로 복사하고 `public/favicon.svg`는 지운다.
2. **로고 컴포넌트** (`shared/ui/brand-logo/index.tsx`, `BrandLogo`)
   - 적용된 테마(`useTheme().resolvedTheme`)에 맞는 `<img>` **한 장**: 밝으면 진한 글자, 어두우면 크림색 글자. 테마가 앱 설정(`.dark` 클래스)이라 `<picture>`의 `prefers-color-scheme`은 쓰지 않는다.
   - 대체 텍스트 "JADU". `width`·`height`를 적어 그림이 늦게 와도 자리가 흔들리지 않는다. 높이는 쓰는 곳이 정한다(`className`).
3. **"team2" 글자 바꾸기**
   ```
   로그인 (가운데, 높이 48px)        사이드바 (왼쪽 위, 높이 28px)      좁은 화면 머리 (높이 28px)
        🍑 JADU                    ┌──────────────┐                 ☰  🍑 JADU
   ┌──────────────────┐            │ 🍑 JADU      │
   │ 이메일            │            │ [+ 새 질문]   │
   │ 비밀번호          │            │ 최근 …        │
   ```
   - 로그인: 지금 글자 자리(`p`)에 로고. 사이드바·머리: 처음 화면으로 가는 링크 안에 로고(링크 이름이 "JADU"가 된다).
4. **탭 제목**: `APP_NAME`을 `'JADU'`로(`제목 · JADU`, 제목이 없으면 `JADU`), `index.html` `<title>JADU</title>`.
5. **파비콘**: `index.html`의 `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">`.
6. **디자인 시스템** 6장(로고·파비콘 규칙, 크기, 대체 텍스트), 8장 "로고, 파비콘" 체크.

### 하지 않는 것

- 앱 아이콘·홈 화면 아이콘(`apple-touch-icon`, PWA manifest). 요청에 없다.
- 포인트 색(틸) 바꾸기, 로고 색에 맞춘 테마 변경. 요청에 없다.
- 로고 파일 다시 뽑기(크기·형식이 모자라면 로고 세션에 부탁한다).
- 내부 이름(`localStorage` 키, 저장소, 패키지, 목 데이터).
- 화면의 "RFP 문서에 무엇이든 물어보세요" 같은 문구.

## 설계

### FSD 배치

| 레이어  | 슬라이스      | 세그먼트 | 만들거나 바꿀 것                                                     |
| ------- | ------------- | -------- | -------------------------------------------------------------------- |
| shared  | -             | ui       | `brand-logo/` (`BrandLogo`, `jadu-logo.webp`, `jadu-logo-dark.webp`) |
| shared  | -             | lib      | `dom/use-document-title.ts`: `APP_NAME` → `'JADU'`                   |
| pages   | `login`       | ui       | `LoginPage`: 글자 → `BrandLogo`                                      |
| widgets | `app-sidebar` | ui       | `SidebarBody`·`AppSidebar`: 링크 안 글자 → `BrandLogo`               |
| -       | -             | -        | `index.html`(제목, 파비콘 link), `public/favicon-32.png`             |

로고는 여러 레이어(pages·widgets)가 쓰므로 `shared`에 둔다. 이미지는 Vite import로 넣어 파일 이름에 해시가 붙는다(바뀌면 캐시가 새로 받는다).

### API

없음.

### 화면과 상태

- 받는 중: 이미지가 늦어도 `width`·`height`로 자리를 지킨다. 실패하면 브라우저가 대체 텍스트 "JADU"를 보인다.
- 라이트·다크: 테마를 바꾸면 그림 주소가 바뀌어 다른 한 장을 받는다(약 9KB).

### 새 의존성

없음. WebP 변환은 이 컴퓨터의 `cwebp`(Homebrew)로 한 번 하고 결과 파일만 넣는다.

## 테스트 계획

| 바꿀 동작                                                                                                   | 테스트 파일                                            | RED에서 실패할 이유 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------- |
| 탭 제목이 `제목 · JADU`, 제목이 없으면 `JADU`                                                               | `src/shared/lib/dom/use-document-title.test.ts` (새로) | 지금은 `team2`      |
| 대화 제목·로그인 화면의 탭 제목(기존 검사 130·1739줄)                                                       | `src/app/app-flow.test.tsx`                            | 지금은 `· team2`    |
| 로그인 화면과 사이드바에 "JADU" 로고 이미지가 있고, 사이드바 로고 링크 이름이 "JADU"이며 처음 화면으로 간다 | `src/app/app-flow.test.tsx`                            | 지금은 글자 "team2" |

`BrandLogo`(`.tsx`)와 이미지 파일은 TDD 대상이 아니다.

## 작업 단계

- [x] 1. 이 문서 승인 → 커밋·푸시, 브랜치.
- [x] 2. RED: 위 테스트를 쓰고 실패를 확인해 테스트만 커밋.
- [x] 3. 로고 WebP 만들기, 파비콘 복사, `BrandLogo`.
- [x] 4. 로그인·사이드바·머리, 탭 제목, `index.html`.
- [x] 5. 디자인 시스템 6·8장.
- [x] 6. 검사 전부, Playwright(1440 라이트·1280·390 다크, 로그인·대화 화면, 파비콘), 커밋·푸시.
- [x] 7. 리뷰 계획·리뷰.

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 로그인 화면·데스크톱 사이드바·좁은 화면 머리에 "team2" 글자 대신 JADU 로고가 보인다. 라이트는 진한 글자, 다크는 크림색 글자 로고다.
- [x] 로고의 비율이 원본(2554:980)과 같고 흐릿하지 않다(2배 크기).
- [x] 로고 이미지의 대체 텍스트가 "JADU"이고, 사이드바·머리 로고 링크의 이름이 "JADU"다. 테마마다 그림은 한 장이다.
- [x] 탭 제목이 `제목 · JADU`(제목 없으면 `JADU`)이고, 탭에 자두 파비콘이 보인다.
- [x] 화면에 보이는 곳에 "team2"가 남지 않는다(`localStorage` 키 등 내부 이름 빼고).
- [x] 새 패키지가 없고, 넣은 이미지 합계가 원본보다 훨씬 작다(목표 100KB 미만).

## 위험과 열린 질문

1. **사이드바 28px에서 캐릭터가 작다.** 로고 전체(캐릭터 + 글자)를 높이 28px로 줄이면 캐릭터 지름이 약 25px다. 미리보기(`jadu-preview.png`)에서 이 크기도 알아볼 수 있었지만, 흐리면 사이드바만 높이를 32px로 올린다.
2. **어두운 테마 바탕.** 다크 로고는 크림색 글자라 사이드바(`bg-muted`, ink-900대)와 로그인(`bg-background`) 위에서 모두 보이는지 화면으로 확인한다.
3. **WebP 품질.** 무손실이 크면 품질 90 손실 압축으로 하고 경계가 깨지지 않는지 2배 확대로 본다.

## 변경 기록

- 2026-12-31: 작성
- 2026-12-31: 계획 변경 - 로고를 CSS로 숨긴 두 장(`dark:hidden`)이 아니라 테마에 맞는 한 장으로. jsdom에서 두 장이 다 읽혀 링크 이름이 "JADU JADU"가 되고, CSS가 늦거나 꺼진 환경에서도 같은 일이 생길 수 있다. 그림 위치도 `shared/assets`(steiger가 "내용이 아닌 목적으로 이름 지을 것", public API 없음으로 거부)에서 `shared/ui/brand-logo/`로.
- 2026-12-31: 구현 완료. 로고 WebP 각 약 9KB(251 × 96). 사이드바 28px에서도 캐릭터를 알아볼 수 있어 32px로 올리지 않았다.
- 2026-12-31: 리뷰 수정 후 통과(로고 테스트를 한 장 기준으로 좁힘). 상태 완료.
