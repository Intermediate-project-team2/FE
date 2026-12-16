# Phase 02: 디자인 시스템 — 토큰과 기본 컴포넌트

- 상태: 완료
- 선행 phase: [01 회의록 게이트 제거](01-remove-meeting-gate.md) (완료)
- 관련 이슈: #6
- 브랜치: `design/6-design-system`
- 계획 커밋: `32da01a`
- 구현 커밋: `6f1af7a`
- 리뷰 문서: [02-design-system-review.md](../reviews/02-design-system-review.md)

## 목표

임시 중립 값으로 비워 둔 디자인 토큰을 실제 값으로 채우고, 기본 컴포넌트(버튼·입력창·카드)의 모양을 정한다. 이 phase가 끝나면 화면을 만들 때 `docs/design-system.md`와 `shared/ui`만 보고 일관된 모양을 낼 수 있다.

## 배경

- 디자인 기준은 getdesign.md의 **OpenAI DESIGN.md**(<https://getdesign.md/openai/design-md>)로 한다. 사용자가 2026-12-16에 정했다.
  - 이 파일은 getdesign.md가 OpenAI 마케팅 사이트를 분석한 것이다. OpenAI가 만든 공식 파일이 아니다.
  - 라이트 모드만 있다.
  - 오류색, hover 상태, 모션 값은 없다고 원본이 직접 밝힌다("Known gaps").
- 원본의 핵심: 흰 바탕에 검정 하나, 강조색 없음, 컨트롤은 알약 모양(`rounded-full`), 카드는 6px, 그림자 대신 1px 선과 면 색 차이, 음수 자간, 넉넉한 섹션 여백(80px 이상).
- 서비스: B2G(공공) RFP 문서를 넣고 묻는 **에이전틱 RAG 사내 도구**이고, 포트폴리오용 사이드 프로젝트다. 원본처럼 강조색이 전혀 없으면 서비스만의 인상이 남지 않는다.
- 포인트 색: **틸**로 정했다 (사용자, 2026-12-16). 후보 4개(코발트·틸·인디고·엠버)를 라이트·다크 미니 화면으로 비교했다. 틸은 공공 문서에 맞게 차분하고, 흔한 파랑·보라보다 기억에 남으며, 오류 빨강과 헷갈리지 않는다.
  - 쓰는 곳은 **AI가 만든 것**뿐이다: 인용 번호와 원문 링크, 에이전트 진행 상태, 선택된 메뉴, 키보드 포커스 링.
  - 주요 버튼과 넓은 면에는 쓰지 않는다. 사람이 하는 동작은 검정, AI의 결과는 틸로 구분된다.
- 회의 결정: phase 01부터 회의록은 기계로 확인하지 않는다. Claude는 팀 Notion 회의록을 읽을 수 없어서, 이 문서는 대화에서 정한 결정만 반영했다. 회의에서 화면 규칙이 정해졌다면 승인 전에 알려 주고, 이 문서에 반영한다.

## 범위

### 하는 것

1. **색 토큰**: 원본 팔레트를 우리 이름(`ink`, `danger`)으로 다시 붙이고, 포인트 색 팔레트 `tide`(틸)를 더한다. 의미 토큰의 라이트·다크 값을 정한다.
2. **서체 토큰**: 원본의 글자 스타일 9개를 Tailwind `--text-*` 토큰으로 만든다. 각 토큰은 크기, 줄 높이, 자간을 함께 가진다.
3. **간격·레이아웃**: 콘텐츠 최대 너비를 1200px에서 1280px로, 헤더 높이를 56px에서 64px로 바꾼다.
4. **모서리·그림자**: `--radius`를 6px(카드)로 정한다. 컨트롤은 `rounded-full`을 쓴다. 띄우는 요소용 그림자 토큰 하나(`shadow-float`)를 둔다.
5. **컴포넌트**
   - `Button` 수정: 변형과 크기를 원본에 맞춘다.
   - `Input`, `Card` 추가: shadcn CLI로 받은 뒤 디자인 시스템 4장에 맞게 고친다.
6. **포인트 색 토큰**: `brand`, `brand-foreground`, `brand-hover`를 틸로 채우고, 옅은 바탕용 `brand-soft`를 더한다. 포커스 링(`ring`)도 틸로 한다. `Button`의 `brand` 변형은 지운다. 포인트 색은 버튼 면에 쓰지 않고, 가장 강한 버튼은 검정 `default`다.
7. **가드레일**: `eslint.config.js`의 `OUR_PALETTE`를 `ink|tide|danger`로 바꾼다. `scripts/check-guardrails.mjs`의 팔레트 사례도 고친다.
8. **문서**: `docs/design-system.md`를 채우고, 출처, 원본과 다른 점, 포인트 색을 쓰는 곳을 적는다.

### 하지 않는 것

- 칩, 검색 알약, 내비게이션 메뉴, 가격표, 푸터 같은 나머지 컴포넌트. 그 화면을 만드는 phase에서 정한다.
- 원본의 이미지 전용 강조색(marigold, coral 등). 원본도 "UI에 쓰지 않는다"고 한다. 일러스트가 생기면 다시 본다.
- 서체 파일 교체. 원본의 OpenAI Sans는 유료 독점 서체라 쓰지 않는다.
- 로고, 파비콘. 원본 규칙대로 OpenAI 로고·이름은 쓰지 않는다.
- getdesign.md의 DESIGN.md 파일을 레포에 넣는 것. 값만 참고하고 출처를 적는다 (위험 1).

## 설계

### 색

팔레트 (`src/app/styles/index.css`의 `@theme`):

| 토큰         | 값        | 원본 이름  | 쓰임                                    |
| ------------ | --------- | ---------- | --------------------------------------- |
| `ink-0`      | `#ffffff` | canvas     | 라이트 바탕                             |
| `ink-50`     | `#f1f1f1` | soft-cloud | 보조 면, 보조 버튼                      |
| `ink-100`    | `#e5e7eb` | hairline   | 구분선                                  |
| `ink-300`    | `#a3a3a3` | (우리)     | 다크 보조 글자                          |
| `ink-400`    | `#7e7e7e` | mute       | 컨트롤 테두리 (원본은 placeholder)      |
| `ink-500`    | `#767881` | steel      | 큰 글자 전용 보조 (작은 글자 대비 부족) |
| `ink-600`    | `#707070` | ash        | placeholder, 비활성 글자                |
| `ink-700`    | `#47484f` | graphite   | 보조 글자                               |
| `ink-800`    | `#333333` | charcoal   | 기본 버튼 hover, 긴 본문 보조           |
| `ink-850`    | `#262626` | (우리)     | 다크 hover 면                           |
| `ink-900`    | `#171717` | (우리)     | 다크 카드, 다크 보조 면                 |
| `ink-950`    | `#000000` | ink        | 글자, 기본 버튼                         |
| `tide-50`    | `#e8f5f3` | (우리)     | 라이트 포인트 옅은 바탕                 |
| `tide-200`   | `#81e6d9` | (우리)     | 다크 포인트 hover                       |
| `tide-300`   | `#4fd1c5` | (우리)     | 다크 포인트                             |
| `tide-600`   | `#0f766e` | (우리)     | 라이트 포인트, 포커스 링                |
| `tide-700`   | `#0b5c55` | (우리)     | 라이트 포인트 hover                     |
| `tide-950`   | `#0b2422` | (우리)     | 다크 포인트 옅은 바탕                   |
| `danger-300` | `#fca5a5` | (우리)     | 다크 오류                               |
| `danger-700` | `#b91c1c` | (우리)     | 라이트 오류                             |

의미 토큰:

| 토큰                     | 라이트       | 다크         | 원본과 다른 점                                                                             |
| ------------------------ | ------------ | ------------ | ------------------------------------------------------------------------------------------ |
| `background`             | `ink-0`      | `ink-950`    | 다크는 우리가 정함                                                                         |
| `foreground`             | `ink-950`    | `ink-0`      |                                                                                            |
| `card` / `popover`       | `ink-0`      | `ink-900`    |                                                                                            |
| `primary`                | `ink-950`    | `ink-0`      |                                                                                            |
| `primary-foreground`     | `ink-0`      | `ink-950`    |                                                                                            |
| `primary-hover`          | `ink-800`    | `ink-100`    | 원본에 hover 없음                                                                          |
| `secondary` / `muted`    | `ink-50`     | `ink-900`    |                                                                                            |
| `secondary-foreground`   | `ink-950`    | `ink-0`      |                                                                                            |
| `skeleton`               | `ink-50`     | `ink-900`    |                                                                                            |
| `muted-foreground`       | `ink-700`    | `ink-300`    | 원본은 캡션에 steel. 흰 바탕 4.40, 보조 면 3.89라 graphite로 올림                          |
| `placeholder`(새 토큰)   | `ink-600`    | `ink-300`    | 원본은 mute. 흰 바탕 4.06이라 ash(4.95)로 올림                                             |
| `accent`                 | `ink-100`    | `ink-850`    | hover, 선택                                                                                |
| `accent-foreground`      | `ink-950`    | `ink-0`      |                                                                                            |
| `destructive`            | `danger-700` | `danger-300` | 원본에 오류색 없음                                                                         |
| `destructive-foreground` | `ink-0`      | `ink-950`    |                                                                                            |
| `border`                 | `ink-100`    | `ink-850`    | 장식 구분선. 대비 기준 대상 아님                                                           |
| `control-border`         | `ink-400`    | `ink-600`    | 원본은 입력창·외곽선 버튼에 hairline(1.24:1). 컨트롤 경계 3:1을 맞추려고 mute(4.06)로 올림 |
| `brand`                  | `tide-600`   | `tide-300`   | 원본은 강조색 없음. AI가 만든 것에만 쓴다 (배경)                                           |
| `brand-foreground`       | `ink-0`      | `ink-950`    |                                                                                            |
| `brand-hover`            | `tide-700`   | `tide-200`   |                                                                                            |
| `brand-soft`(새 토큰)    | `tide-50`    | `tide-950`   | 인용 번호·선택 메뉴의 옅은 바탕                                                            |
| `ring`                   | `tide-600`   | `tide-300`   | 원본은 파랑 `#3b82f6`. 포인트 색과 맞춤                                                    |
| `overlay`                | 검정 50%     | 검정 60%     |                                                                                            |

계산한 대비 (WCAG 2.2 AA: 글자 4.5, 큰 글자·컨트롤 경계·포커스 링 3):

- 라이트
  - 글자: `foreground` 21.0, `muted-foreground` 흰 바탕 9.1 / 보조 면 8.06
  - 입력 관련: `placeholder` 4.95, `destructive` 흰 바탕 6.47 / 보조 면 5.73
  - 경계·링: `control-border` 4.06, `ring` 흰 바탕 5.47 / 보조 면 4.85
- 다크
  - 글자: `muted-foreground` 검정 바탕 8.33 / `ink-900` 7.11 / `ink-850` 6.0
  - 링·오류: `ring` 8.11 이상, `destructive` 7.97 이상
- 포인트: 라이트 `brand` 글자 흰 바탕 5.47 / 보조 면 4.85 / `brand-soft` 4.90, `brand` 위 흰 글자 5.47. 다크 `brand` 글자 검정 바탕 11.26 / `brand-soft` 8.73, `brand` 위 검정 글자 11.26. 라이트 `brand` 글자는 `accent`(`ink-100`) 위에서 4.42라 그 위에 두지 않는다.
- 다크 `control-border`(`ink-600`, `#707070`)는 검정 바탕 4.2, `ink-900` 3.6, `ink-850` 3.1로 계산된다. 구현 뒤 리뷰에서 모든 조합을 다시 계산한다.

### 서체

- 서체는 Pretendard(이미 쓰는 중)를 그대로 둔다. 원본의 무료 대체 서체 1순위는 Inter다. Pretendard의 라틴 글자가 Inter 기반이고 한글까지 있어서, 원본이 바라는 모양과 가장 가깝다.
- `font-display`는 `font-sans`와 같다. 원본 규칙에 "serif·mono 쓰지 않음"이 있다.
- 원본은 서체를 바꿀 때 줄 높이를 1~2% 늘리라고 권한다. 한글 줄 높이도 고려해서 아래 값에 이미 반영했다.

| 토큰           | 크기 | 굵기 | 줄 높이 | 자간    | 쓰임                      |
| -------------- | ---- | ---- | ------- | ------- | ------------------------- |
| `text-display` | 48px | 500  | 1.2     | -0.03em | 첫 화면 큰 제목           |
| `text-h1`      | 28px | 600  | 1.25    | -0.01em | 페이지 제목(`h1`)         |
| `text-h2`      | 22px | 500  | 1.3     | -0.01em | 섹션·카드 제목            |
| `text-h3`      | 18px | 500  | 1.35    | -0.01em | 작은 카드 제목            |
| `text-body-lg` | 17px | 400  | 1.65    | -0.01em | 긴 글                     |
| `text-body`    | 16px | 400  | 1.6     | -0.01em | 기본 본문 (`body` 기본값) |
| `text-label`   | 14px | 500  | 1.0     | 0       | 버튼, 칩, 내비            |
| `text-caption` | 13px | 500  | 1.3     | 0       | 보조 정보, 푸터           |

- 원본과 다른 점이 두 가지 있다.
  - 원본의 heading-l 자간은 +0.3px다. 다른 제목과 맞춰 음수로 바꿨다.
  - 원본의 기본 본문은 17px(body-lg)이다. 한글은 같은 크기에서 라틴보다 커 보여서 16px을 기본으로 하고, 17px은 긴 글에 쓴다.
- 굵기는 클래스(`font-medium` 등)로 준다. Tailwind의 `--text-*` 토큰은 크기, 줄 높이, 자간까지만 담는다.

### 간격·레이아웃

- 간격은 원본의 8px 기반 값이 모두 Tailwind 4px 단위에 들어간다: 8·12·16·20·24·32·48·80·112(`2`·`3`·`4`·`5`·`6`·`8`·`12`·`20`·`28`). 원본의 10px은 `2.5`를 쓴다.
- 콘텐츠 최대 너비 `max-w-320`(1280px). 브레이크포인트는 Tailwind 기본값이 원본과 같다 (640·768·1024·1280·1536).
- `RootLayout`: 본문 위아래 여백을 원본의 섹션 여백에 맞춘다. 모바일 `py-12`(48px), 데스크톱 `py-20`(80px).
- `Header`: 높이 `h-16`(64px), 너비 `max-w-320`.

### 모서리·그림자

- `--radius: 6px`. 카드는 `rounded-lg`(6px), 작은 태그는 `rounded-sm`(약 4px)을 쓴다. 버튼·입력창·칩은 `rounded-full`을 쓴다.
- 그림자는 쓰지 않는다. 예외는 띄우는 요소(검색 알약, 붙어 있는 헤더) 하나뿐이다. `--shadow-float: 0 4px 6px rgb(0 0 0 / 0.02), 0 0 2px rgb(0 0 0 / 0.05)`을 `shadow-float` 클래스로 쓴다.

### 컴포넌트

**Button** (`shared/ui/button.tsx`)

| 변형          | 모양                                                               |
| ------------- | ------------------------------------------------------------------ |
| `default`     | `bg-primary text-primary-foreground`, hover `bg-primary-hover`     |
| `secondary`   | `bg-secondary text-secondary-foreground`, hover `bg-accent`        |
| `outline`     | `bg-background border border-control-border`, hover `bg-secondary` |
| `ghost`       | 바탕 없음, hover `bg-accent`                                       |
| `link`        | 밑줄 글자                                                          |
| `destructive` | `bg-destructive text-destructive-foreground`                       |

| 크기      | 높이        | 좌우 여백 | 원본               |
| --------- | ----------- | --------- | ------------------ |
| `default` | 48px `h-12` | 16px      | button-primary     |
| `sm`      | 40px `h-10` | 20px      | button-secondary   |
| `lg`      | 52px `h-13` | 24px      | button-outline     |
| `icon`    | 40×40       | –         | button-icon-circle |

- 모든 변형은 `rounded-full`이고 글자는 `text-label`이다.
- 원본의 40px 버튼은 WCAG 2.2 목표 크기 최소 기준(24px)은 넘는다. 원본이 말하는 44px 권장 기준에는 못 미치지만 그대로 둔다.
- `brand` 변형은 지운다. 포인트 색은 버튼 면에 쓰지 않는다 (배경). 지울 때 쓰는 곳이 없는지 확인한다 (`grep -rn 'variant="brand"' src`).

**Input** (`shared/ui/input.tsx`, 새로 추가)

- `pnpm dlx shadcn@latest add input`으로 받은 뒤 고친다.
- 모양: 높이 56px(`h-14`), `rounded-full`, 좌우 16px, `bg-background`, `border-control-border`, 글자 `text-body`, placeholder `text-placeholder`.
- 오류는 `aria-invalid`일 때 `border-destructive`로 보인다.
- 포커스 표시는 전역 outline을 따른다. 받은 코드의 `outline-none`, `focus-visible:ring-*`은 지운다 (lint가 잡는다).

**Card** (`shared/ui/card.tsx`, 새로 추가)

- `pnpm dlx shadcn@latest add card`로 받은 뒤 고친다.
- 모양: `rounded-lg`(6px), 안쪽 여백 24px, 그림자 없음.
- 바탕은 쓰임에 따라 `className`으로 고른다: 기본은 `bg-card`, 면을 나눠야 하면 `bg-muted`, 경계가 필요하면 `border`.
- 제목은 `text-h2`, 설명은 `text-body text-muted-foreground`.

**Link**: 본문 속 링크는 밑줄을 그대로 쓴다. 원본의 4px 모서리 인라인 링크 모양은 쓰지 않는다.

### FSD 배치

| 레이어  | 슬라이스·세그먼트 | 만들거나 바꿀 것                                                    |
| ------- | ----------------- | ------------------------------------------------------------------- |
| app     | styles            | `index.css`: 팔레트, 의미 토큰, 서체 토큰, 그림자, `body` 기본 글자 |
| app     | layouts           | `RootLayout.tsx`: 최대 너비, 여백                                   |
| widgets | header            | `Header.tsx`: 높이, 최대 너비, 워드마크 글자 스타일                 |
| pages   | home              | `HomePage.tsx`: 새 토큰과 컴포넌트를 쓰는 견본 (라이트·다크 확인용) |
| shared  | ui                | `button.tsx` 수정, `input.tsx`·`card.tsx` 추가                      |

### API

해당 없음.

### 화면과 상태

화면 기능은 바꾸지 않는다. `HomePage`에 버튼 변형, 입력창(일반·오류·비활성), 카드를 늘어놓은 견본을 둔다. 리뷰 때 라이트·다크를 눈으로 확인하는 용도이고, 실제 첫 화면이 생기면 그 phase에서 지운다.

### 새 의존성

없음. shadcn CLI(`pnpm dlx`)는 코드만 복사한다. `input`과 `card`는 추가 패키지가 필요 없다. 실행 뒤 `package.json`이 바뀌지 않았는지 확인한다.

## 테스트 계획

없음. 바꾸는 파일이 CSS, `.tsx` 컴포넌트, 설정, 문서뿐이라 TDD 대상(`src/`의 `.ts`)이 없다. 대신 아래를 확인한다.

- 가드레일 사례 갱신: `tide` 팔레트 클래스(`bg-tide-600`)가 lint에 걸리는지.
- 대비: 구현 뒤 `index.css`의 실제 값으로 의미 토큰 조합의 대비를 다시 계산해 리뷰 문서에 적는다.
- 화면: `pnpm dev`로 `HomePage` 견본을 라이트·다크에서 본다.

## 작업 단계

- [x] 1. `index.css`: 팔레트, 의미 토큰(라이트·다크), 서체 토큰, `shadow-float`, `--radius`, `body` 기본 글자. `brand` 토큰을 틸로 채우고 `brand-soft`, `placeholder` 토큰을 더한다.
- [x] 2. `eslint.config.js`의 `OUR_PALETTE`를 `ink|tide|danger`로 바꾸고, `scripts/check-guardrails.mjs` 사례를 고친다.
- [x] 3. `Button` 변형·크기를 고치고 `brand`를 지운다.
- [x] 4. shadcn으로 `input`, `card`를 받아 4장에 맞게 고친다.
- [x] 5. `RootLayout`, `Header`, `HomePage`(견본)를 고친다.
- [x] 6. `docs/design-system.md`를 채운다 (출처, 원본과 다른 점, 대비 표). `CLAUDE.md`의 토큰 예시를 고친다.
- [x] 7. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`를 통과시킨다.

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] `index.css`의 팔레트와 의미 토큰이 위 표와 같다.
- [x] 의미 토큰 조합이 라이트·다크 모두 AA를 넘는다: 글자 4.5, 컨트롤 테두리·포커스 링 3. 리뷰에서 실제 값으로 계산한다.
- [x] `Button`에 `brand` 변형이 없고, 포인트 색은 의미 토큰(`brand`, `brand-soft`, `ring` 등)으로만 쓰인다 (`grep -rn 'tide-' src`가 `index.css` 밖에서 비어 있다).
- [x] `Button`, `Input`, `Card`가 위 모양을 따르고, `outline-none`·`focus-visible:ring-*` 없이 `pnpm lint`를 통과한다.
- [x] `HomePage` 견본을 라이트·다크에서 열어 깨진 곳이 없다 (키보드 포커스 링 포함).
- [x] `docs/design-system.md`에 출처(getdesign.md OpenAI DESIGN.md, 비공식 분석), 원본과 다른 점, 대비 표가 있다.
- [x] `package.json`에 새 의존성이 없다.

## 위험과 열린 질문

1. **라이선스**: 원본 머리말에 `getdesign.md License — https://getdesign.md/license`가 있고, 파일을 복사·공유할 때 출처 줄을 남기라고 한다.
   - 우리는 파일을 레포에 넣지 않고 값만 참고한다. `docs/design-system.md`에 출처 링크를 적는다.
   - 구현 전에 라이선스 페이지를 읽고, 값 참고에도 조건이 있으면 이 문서를 고친다.
2. **원본과 닮음**: 구조(검정 버튼, 알약, 선)가 원본과 같아서 OpenAI 마케팅 사이트처럼 보일 수 있다.
   - OpenAI 로고, 이름, 서체, 일러스트를 쓰지 않으므로 상표 문제는 없다고 본다.
   - 포인트 색(틸)이 서비스의 인상을 만든다. 쓰는 곳을 늘려야 할 만큼 밋밋하면 다음 phase에서 정한다.
3. **다크 모드는 우리가 정한 값이다.** 원본에는 다크 모드가 없다. 시안 없이 대비만 맞춘 값이라, 디자인 담당이 생기면 다시 본다.
4. **입력창이 크다.** 원본 입력창은 높이 56px 알약이다. 폼이 많은 화면(RFP 업로드, 설정 등)에서는 커 보일 수 있다. 그 화면 phase에서 `sm` 크기를 더할지 정한다.
5. **원본 안의 불일치**: 버튼 여백이 머리말과 본문에서 다르다. 위 표는 본문(prose) 값을 따랐다.

## 변경 기록

- 2026-12-16: 작성
- 2026-12-16: 포인트 색 틸 추가 (사용자 결정). `brand` 토큰을 지우는 대신 틸로 채우고 `brand-soft`를 더함. 포커스 링도 틸. `focus` 팔레트는 쓰지 않음.
- 2026-12-16: 리뷰에서 `cn`이 글자 크기 토큰을 지우는 버그를 찾아 고침 (리뷰 발견 사항 1·2). 화면 확인(완료 기준 6)은 사람 확인 대기.
- 2026-12-16: 사용자 화면 확인 후 완료.
