# team2 디자인 시스템

> 결정: [phase 02](phases/02-design-system.md) (2026-12-16)
>
> 기준: getdesign.md의 [OpenAI DESIGN.md](https://getdesign.md/openai/design-md). Third-party analysis, not affiliated with OpenAI. getdesign.md가 OpenAI 마케팅 사이트를 분석한 것으로, OpenAI의 공식 디자인 시스템이 아니다. 파일은 레포에 넣지 않고 값만 참고했다 ([getdesign.md License](https://getdesign.md/license) 3절: "create your own design system from it").
>
> 원본에 없는 것(다크 모드, 오류색, hover, 포인트 색)과 접근성 기준에 못 미치는 값은 우리가 정했다. 원본과 다른 점은 각 절에 적는다.

## 0. 원칙

- 서비스: B2G(공공) RFP 문서를 넣고 묻는 에이전틱 RAG 사내 도구. 포트폴리오용 사이드 프로젝트.
- **와인은 사람이 하는 동작, 자두는 AI가 만든 결과.** 바탕과 글자는 흰색·검정이고, 주요 버튼은 로고 글자의 와인(다크는 크림), 포인트 색(자두)은 AI가 만든 것에만 작게 쓴다 (phase 25).
- 그림자 대신 1px 선과 면 색 차이로 나눈다. 컨트롤은 알약 모양, 카드는 6px.
- 레퍼런스의 브랜드 자산(로고, 이름, OpenAI Sans 서체, 일러스트)은 쓰지 않는다. 원본 브랜드로 오인될 만큼 흉내 내지 않는다.

## 1. 색상

### 1.1 팔레트

`src/app/styles/index.css`의 `@theme`. Tailwind 기본 팔레트(`red-500`, `white` 등)는 꺼져 있다 (`--color-*: initial`).

| 토큰         | 값        | 원본 이름  | 쓰임                                 |
| ------------ | --------- | ---------- | ------------------------------------ |
| `ink-0`      | `#ffffff` | canvas     | 라이트 바탕                          |
| `ink-50`     | `#f1f1f1` | soft-cloud | 보조 면, 보조 버튼                   |
| `ink-100`    | `#e5e7eb` | hairline   | 구분선, 라이트 hover                 |
| `ink-300`    | `#a3a3a3` | (우리)     | 다크 보조 글자                       |
| `ink-400`    | `#7e7e7e` | mute       | 라이트 컨트롤 테두리                 |
| `ink-500`    | `#767881` | steel      | 큰 글자 전용 (작은 글자는 대비 부족) |
| `ink-600`    | `#707070` | ash        | placeholder, 다크 컨트롤 테두리      |
| `ink-700`    | `#47484f` | graphite   | 보조 글자                            |
| `ink-800`    | `#333333` | charcoal   | (지금 쓰지 않음)                     |
| `ink-850`    | `#262626` | (우리)     | 다크 hover, 다크 구분선              |
| `ink-900`    | `#171717` | (우리)     | 다크 카드, 다크 보조 면              |
| `ink-950`    | `#000000` | ink        | 글자, 다크 바탕                      |
| `jadu-50`    | `#fcecf1` | (우리)     | 라이트 포인트 옅은 바탕              |
| `jadu-200`   | `#f9b8cb` | (우리)     | 다크 포인트 hover                    |
| `jadu-300`   | `#f58bab` | (우리)     | 다크 포인트, 다크 포커스 링          |
| `jadu-700`   | `#8f1240` | (우리)     | 라이트 포인트, 라이트 포커스 링      |
| `jadu-800`   | `#6f0d31` | (우리)     | 라이트 포인트 hover                  |
| `jadu-950`   | `#2e0a19` | (우리)     | 다크 포인트 옅은 바탕                |
| `wine-700`   | `#5a1634` | (우리)     | 라이트 기본 버튼 hover               |
| `wine-900`   | `#3a0c22` | (로고)     | 라이트 기본 버튼. 로고 글자색        |
| `cream-100`  | `#fbf3e4` | (로고)     | 다크 기본 버튼. 로고 다크 글자색     |
| `cream-200`  | `#efe0c6` | (우리)     | 다크 기본 버튼 hover                 |
| `danger-300` | `#fca5a5` | (우리)     | 다크 오류                            |
| `danger-700` | `#b91c1c` | (우리)     | 라이트 오류                          |

팔레트 이름을 바꾸거나 더하면 `eslint.config.js`의 `OUR_PALETTE`와 `scripts/check-guardrails.mjs`의 사례를 같이 고친다. 자두 팔레트를 `plum`이 아니라 `jadu`라고 부르는 것은 원본의 이미지 전용 색 이름(plum, 아래)과 겹치지 않게 하려는 것이다. Tailwind 기본 팔레트 이름도 피한다.

원본의 이미지 전용 강조색(marigold, honey, coral, ember, plum)은 들이지 않았다. 원본도 UI에 쓰지 말라고 한다.

### 1.2 포인트 색 (자두)와 주요 버튼 (와인)

원본에는 강조색이 없다("Don't add an accent CTA color"). phase 02에서는 틸을 더했는데, 서비스 이름이 JADU(자두)로 정해지고 로고가 들어오면서(phase 24) 로고 색으로 바꿨다(phase 25).

- 로고는 와인 글자(`#3a0c22`), 자두 캐릭터(`#c02050` 안팎), 다크용 크림 글자(`#fbf3e4`)다. 자두색을 넓게 쓰면 분홍빛이라 가볍고, 오류 빨강(`danger-700`, 색상각 0°)과 같은 계열(342°)이다.
- 그래서 **무게는 와인이 잡는다**: 기본 버튼 면이 로고 글자와 같은 와인이고, 다크에서는 로고 다크 글자와 같은 크림이다.
- **자두는 작게, 캐릭터보다 진하게**(`jadu-700`) 쓴다. 대비가 높아 무겁게 읽히고 오류 빨강과 밝기로 구분된다. 오류는 늘 문장과 함께 나온다.
- **쓰는 곳**: AI가 만든 것. 인용 번호와 원문 링크, 에이전트 진행 상태, 선택된 메뉴·탭, 키보드 포커스 링.
- **쓰지 않는 곳**: 버튼 면(기본 버튼은 와인), 넓은 면, 오류·경고.
- 클래스: 글자 `text-brand`, 옅은 바탕 `bg-brand-soft`, 점·막대 `bg-brand`.

### 1.3 의미 토큰

컴포넌트에서는 팔레트 값을 직접 쓰지 말고 **의미 토큰**을 쓴다. 의미 토큰을 쓰면 다크 모드가 저절로 맞춰진다.

| 의미 토큰                | 라이트       | 다크         | 설명 / 원본과 다른 점                                               |
| ------------------------ | ------------ | ------------ | ------------------------------------------------------------------- |
| `background`             | `ink-0`      | `ink-950`    | 페이지 바탕                                                         |
| `foreground`             | `ink-950`    | `ink-0`      | 기본 글자                                                           |
| `card` / `popover`       | `ink-0`      | `ink-900`    | 카드, 팝오버                                                        |
| `primary`                | `wine-900`   | `cream-100`  | 기본 버튼 배경. 로고 글자색 (1.2). 원본은 검정                      |
| `primary-foreground`     | `ink-0`      | `ink-950`    | 기본 버튼 글자                                                      |
| `primary-hover`          | `wine-700`   | `cream-200`  | 원본에 hover 없음                                                   |
| `brand`                  | `jadu-700`   | `jadu-300`   | 포인트 색 (1.2). 원본에 없음                                        |
| `brand-foreground`       | `ink-0`      | `ink-950`    | `brand` 면 위 글자                                                  |
| `brand-hover`            | `jadu-800`   | `jadu-200`   |                                                                     |
| `brand-soft`             | `jadu-50`    | `jadu-950`   | 인용 번호·선택 메뉴의 옅은 바탕                                     |
| `secondary` / `muted`    | `ink-50`     | `ink-900`    | 보조 면, 보조 버튼                                                  |
| `secondary-foreground`   | `ink-950`    | `ink-0`      |                                                                     |
| `skeleton`               | `ink-50`     | `ink-900`    | 불러오는 중 뼈대                                                    |
| `muted-foreground`       | `ink-700`    | `ink-300`    | 보조 글자. 원본은 steel인데 흰 바탕 4.40이라 graphite로 올림        |
| `placeholder`            | `ink-600`    | `ink-300`    | 입력창 placeholder. 원본은 mute인데 4.06이라 ash로 올림             |
| `accent`                 | `ink-100`    | `ink-850`    | hover, 선택 상태                                                    |
| `accent-foreground`      | `ink-950`    | `ink-0`      |                                                                     |
| `destructive`            | `danger-700` | `danger-300` | 오류, 삭제. 원본에 없음                                             |
| `destructive-foreground` | `ink-0`      | `ink-950`    |                                                                     |
| `border`                 | `ink-100`    | `ink-850`    | 장식 구분선                                                         |
| `control-border`         | `ink-400`    | `ink-600`    | 버튼·입력창 테두리. 원본은 hairline(1.24:1)인데 3:1을 맞추려고 올림 |
| `ring`                   | `jadu-700`   | `jadu-300`   | 포커스 링 (4.6). 원본은 파랑 `#3b82f6`                              |
| `overlay`                | 검정 50%     | 검정 60%     | 모달·서랍 뒤 배경                                                   |

새 의미 토큰이 필요하면 `index.css`의 `@theme inline`, `:root`, `.dark` 세 곳에 함께 더하고 이 표에 적는다.

### 1.4 다크 모드

원본에는 다크 모드가 없어서 우리가 정했다. 시안 없이 대비만 맞춘 값이라 디자인 담당이 생기면 다시 본다. 바탕은 `ink-950` → `ink-900` → `ink-850` 순으로 밝아진다.

- 사용자는 헤더의 버튼으로 **시스템 설정 → 라이트 → 다크** 순으로 바꿀 수 있다. 기본값은 시스템 설정을 따른다.
- 선택은 `localStorage`(`team2-theme` 키)에 저장된다.
- `index.html`의 작은 스크립트가 React보다 먼저 테마를 적용해서, 새로고침할 때 화면이 하얗게 깜빡이지 않는다. 키를 바꾸면 `src/shared/lib/theme/theme-context.ts`와 같이 바꾼다.
- 구현: `src/shared/lib/theme/` (`ThemeProvider`, `useTheme`), `src/features/theme-toggle/`. `<html>`에 `dark` 클래스를 붙인다. 의미 토큰을 쓰면 `dark:`를 쓸 일이 거의 없다.

### 1.5 대비 (WCAG 2.2 AA)

글자는 4.5:1, 컨트롤 테두리·포커스 링은 3:1 이상. `index.css`의 실제 값으로 계산했다. 값을 바꾸면 다시 계산한다.

| 조합                                     | 라이트 | 다크  | 기준 |
| ---------------------------------------- | ------ | ----- | ---- |
| `foreground` / `background`              | 21.0   | 21.0  | 4.5  |
| `muted-foreground` / `background`        | 9.10   | 8.33  | 4.5  |
| `muted-foreground` / `muted`             | 8.06   | 7.11  | 4.5  |
| `placeholder` / `background`             | 4.95   | 8.33  | 4.5  |
| `brand` / `background`                   | 9.02   | 9.16  | 4.5  |
| `brand` / `muted`                        | 7.98   | 7.82  | 4.5  |
| `brand` / `brand-soft`                   | 7.91   | 7.81  | 4.5  |
| `brand` / `accent`                       | 7.28   | 6.60  | 4.5  |
| `brand-foreground` / `brand`             | 9.02   | 9.16  | 4.5  |
| `brand-foreground` / `brand-hover`       | 11.81  | 12.75 | 4.5  |
| `primary-foreground` / `primary`         | 16.73  | 19.04 | 4.5  |
| `primary-foreground` / `primary-hover`   | 13.13  | 16.15 | 4.5  |
| `secondary-foreground` / `secondary`     | 18.59  | 17.93 | 4.5  |
| `accent-foreground` / `accent`           | 16.96  | 15.13 | 4.5  |
| `destructive` / `background`             | 6.47   | 11.06 | 4.5  |
| `destructive` / `muted`                  | 5.73   | 9.45  | 4.5  |
| `destructive-foreground` / `destructive` | 6.47   | 11.06 | 4.5  |
| `control-border` / `background`          | 4.06   | 4.24  | 3    |
| `ring` / `background`                    | 9.02   | 9.16  | 3    |
| `ring` / `muted`                         | 7.98   | 7.82  | 3    |
| `ring` / `accent`                        | 7.28   | 6.60  | 3    |

## 2. 레이아웃

### 2.1 간격

원본은 8px 기반이다: 8·10·12·16·20·24·32·48·80·112·120px. 모두 Tailwind 4px 단위에 들어간다: `2`·`2.5`·`3`·`4`·`5`·`6`·`8`·`12`·`20`·`28`·`30`.

- 섹션 사이: 80px(`20`) 이상. 48px(`12`) 아래로 줄이지 않는다.
- 카드 안쪽: 24px(`6`). 내용이 많은 카드(가격표 같은)는 32px(`8`).
- 격자 간격: 24px(`6`).

### 2.2 컨테이너와 브레이크포인트

- 콘텐츠 최대 너비 **1280px** (`max-w-320`), 좌우 여백 모바일 16px / 데스크톱 40px. (`RootLayout`, `Header`)
- 본문 위아래 여백: 모바일 48px(`py-12`), 데스크톱 80px(`md:py-20`).
- 긴 글은 읽기 편하도록 **최대 660px** (`max-w-165`).
- 브레이크포인트는 Tailwind 기본값이 원본과 같다: `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536. 원본은 `md`에서 내비가 햄버거로 접히고, `lg`에서 격자가 한 열 줄어든다.

### 2.3 모서리와 그림자

- `--radius: 6px`. 카드는 `rounded-lg`(6px), 작은 태그는 `rounded-sm`(약 4px).
- 버튼·입력창·칩·아이콘 원은 `rounded-full`. 카드를 알약 모양으로 만들지 않는다.
- 그림자는 쓰지 않는다. 예외는 띄우는 요소(검색 알약, 붙어 있는 헤더)뿐이고 `shadow-float`를 쓴다. 깊이는 면 색 차이(`bg-muted`)와 사진으로 만든다.

## 3. 타이포그래피

### 3.1 서체

| 토큰           | 값                  | 용도                              |
| -------------- | ------------------- | --------------------------------- |
| `font-sans`    | Pretendard Variable | 본문, UI, 제목 모두               |
| `font-display` | `font-sans`와 같음  | 제목 (원본: serif·mono 쓰지 않음) |

원본의 OpenAI Sans는 독점 서체라 쓰지 않는다. 원본의 무료 대체 1순위가 Inter인데, Pretendard의 라틴 글자가 Inter 기반이고 한글이 있어서 그대로 쓴다. `index.html`에서 jsDelivr로 불러온다.

### 3.2 글자 스타일

크기·줄 높이·자간은 `text-*` 토큰 하나로 붙는다. 굵기는 `font-*` 클래스로 따로 준다.

| 클래스         | 크기 | 굵기 (`font-*`) | 줄 높이 | 자간    | 쓰임                       |
| -------------- | ---- | --------------- | ------- | ------- | -------------------------- |
| `text-display` | 48px | medium          | 1.2     | -0.03em | 첫 화면 큰 제목 (데스크톱) |
| `text-h1`      | 28px | semibold        | 1.25    | -0.01em | 페이지 제목(`h1`)          |
| `text-h2`      | 22px | medium          | 1.3     | -0.01em | 섹션·카드 제목             |
| `text-h3`      | 18px | medium          | 1.35    | -0.01em | 작은 카드 제목, 워드마크   |
| `text-body-lg` | 17px | normal          | 1.65    | -0.01em | 긴 글, 소개 문단           |
| `text-body`    | 16px | normal          | 1.6     | -0.01em | 기본 본문 (`body` 기본값)  |
| `text-label`   | 14px | medium          | 1.0     | 0       | 버튼, 칩, 내비, 폼 라벨    |
| `text-caption` | 13px | medium          | 1.3     | 0       | 보조 정보, 오류 메시지     |

- 원본과 다른 점:
  - 원본 heading-l의 자간은 +0.3px인데, 다른 제목과 맞춰 음수로 바꿨다.
  - 원본의 기본 본문은 17px인데, 한글은 같은 크기에서 커 보여서 16px을 기본으로 했다.
  - 서체를 바꿨으니 원본 권고대로 줄 높이를 1~2% 늘렸고, 한글을 고려해 caption 줄 높이를 1.0에서 1.3으로 올렸다.
- 강조는 굵기보다 크기로 한다. 16px 이상은 음수 자간을 쓴다.
- Tailwind 기본 크기(`text-sm` 등)도 남아 있지만, 새 코드는 위 토큰을 쓴다.

### 3.3 줄바꿈

한글은 어절 단위로 줄을 바꾸고(`break-keep`), 한 줄보다 긴 낱말·URL만 쪼갠다(`wrap-break-word`). `body` 한 곳에 있어서 컴포넌트마다 주지 않는다.

## 4. 컴포넌트

shadcn/ui 컴포넌트를 쓰되, 아래 규칙에 맞게 `src/shared/ui/`의 코드를 고친다. 견본은 첫 화면(`pages/home`)에 있다 (실제 첫 화면이 생기면 지운다).

### 4.1 버튼 (`shared/ui/button.tsx`)

모두 `rounded-full`, 글자는 `text-label font-medium`.

| 변형          | 모양                                                           | 용도                        |
| ------------- | -------------------------------------------------------------- | --------------------------- |
| `default`     | 와인 바탕 + 흰 글자(다크: 크림 + 검정), hover `primary-hover`  | 화면에서 가장 중요한 동작   |
| `secondary`   | `secondary` 바탕, hover `accent`                               | 보조 동작, 필터             |
| `outline`     | `background` 바탕 + `control-border` 테두리, hover `secondary` | 덜 중요한 동작, 원문 보기   |
| `ghost`       | 바탕 없음, hover `accent`                                      | 아이콘 버튼, 취소           |
| `link`        | 밑줄 글자                                                      | 문장 속 동작                |
| `destructive` | `destructive` 바탕                                             | 삭제 등 되돌릴 수 없는 동작 |

| 크기      | 높이               | 좌우 여백 | 원본               |
| --------- | ------------------ | --------- | ------------------ |
| `default` | 48px               | 16px      | button-primary     |
| `sm`      | 40px               | 20px      | button-secondary   |
| `lg`      | 52px               | 24px      | button-outline     |
| `icon`    | 40×40, 아이콘 20px | –         | button-icon-circle |

- `link` 변형은 크기와 상관없이 높이·좌우 여백이 없다(`compoundVariants`). 글자 링크라서다.
- 포인트 색 버튼(`brand` 변형)은 없다. 버튼 면에 자두를 쓰지 않는다 (1.2).
- 아이콘만 있는 버튼은 `size="icon"`에 `aria-label`을 준다. 아이콘에 `size-*`를 따로 주지 않는다.
- 비활성: 포커스가 남아야 하는 버튼은 `disabled` 대신 `aria-disabled`를 쓰고, 누를 때 동작은 부르는 쪽에서 막는다. `opacity`는 포커스 링까지 흐리게 하므로 `aria-disabled`에는 쓰지 않는다.

### 4.2 입력창 (`shared/ui/input.tsx`)

- 높이 56px(`h-14`), `rounded-full`, 좌우 16px, `bg-background`, `border-control-border`, 글자 `text-body`, placeholder `text-placeholder`.
- 라벨은 입력창 위에 `text-label font-medium`으로 두고 `htmlFor`로 잇는다. placeholder를 라벨 대신 쓰지 않는다.
- 오류: `aria-invalid="true"`면 테두리가 `destructive`가 된다. 아래에 `text-caption text-destructive` 메시지를 두고 `aria-describedby`로 잇는다.
- 비활성: `bg-muted`, 글자 `muted-foreground`.
- 폼이 많은 화면에서 56px이 크면 그 화면 phase에서 작은 크기를 더한다.

### 4.3 카드 (`shared/ui/card.tsx`)

- `rounded-lg`(6px), 안쪽 여백 24px, 그림자 없음. `CardHeader`, `CardTitle`(`text-h2 font-medium`), `CardDescription`(`text-body text-muted-foreground`)을 쓴다.
- 바탕은 쓰임에 따라 `className`으로 고른다: 기본 `bg-card`(경계 없음, 사진·내용이 모양을 만듦), 면을 나누면 `bg-muted`, 경계가 필요하면 `border`.
- 카드 제목이 문서 구조상 제목이면 `CardTitle` 안에 `h2`·`h3`를 넣는다.

### 4.4 링크

- 본문 속 링크는 밑줄로 구분한다 (`index.css`의 `a`).
- AI 답변의 원문 링크·인용은 `text-brand`를 쓴다. 인용 번호는 `bg-brand-soft text-brand` 알약.

### 4.5 알림과 안내

- 불러오기 실패는 `ErrorState`(`src/shared/ui/error-state.tsx`)를 쓴다.
  - 제목은 **무엇이** 실패했는지 말한다. 화면이 `titles`로 완성 문장을 준다: `{ notFound: '공고를 찾을 수 없습니다', failed: '공고를 불러오지 못했습니다' }`. 조사를 붙이는 조각(`${대상}을(를)`)을 잇지 않는다.
  - 설명은 **다음에 할 일**을 고정 문구로 쓴다. BE·클라이언트 `message`는 보여 주지 않는다.
  - 401·403은 로그인·권한 문구를 쓴다 (`shared/api/describe-error.ts`). 단, 로그인 폼의 계정 틀림(401 `INVALID_CREDENTIALS`)은 BE 문구다(phase 11). 쓰는 중 로그인이 풀리면(그 밖 401) 화면에 문구를 두지 않고 로그인 화면으로 간다.
- 오류 글자는 `text-destructive`. 포인트 색(자두)과 섞지 않는다.
- 에이전트가 일하는 중에는 `role="status"` 문장에 `bg-brand` 점과 `text-brand` 상태를 둔다.

### 4.6 포커스 표시

- 키보드 포커스(`:focus-visible`)는 **2px 실선 `ring`(자두) outline을 요소 바깥으로 2px 띄워** 그린다. `index.css`의 `@layer base`에 전역으로 있어서 따로 클래스를 주지 않아도 된다. 원본의 "2px 파랑 outline"과 같은 방식이고 색만 자두다.
- 컴포넌트에서 `outline-none`으로 끄고 `ring-[3px]` 같은 box-shadow 링을 따로 주지 않는다. 고대비 모드(forced-colors)에서는 box-shadow가 사라진다. `pnpm lint`가 이런 클래스를 막는다 ([guardrails.md](guardrails.md)).
- 바깥 outline이 잘리는 곳(스크롤 목록, `overflow-hidden` 안)에서는 `focus-visible:-outline-offset-2`로 요소 안쪽에 그린다.
- 화면(경로)을 옮기면 새 화면의 `h1`에 포커스를 옮긴다(`app/router/focus-on-navigate.ts`). 그래서 **모든 페이지에 `h1`이 하나 있어야 한다.**
- 불러오는 중 문장은 `role="status"`로 둔다. 뼈대는 `aria-hidden`.
- 페이지마다 `<main>`이 하나 있다. 페이지가 `shared/ui/page-main.tsx`의 `PageMain`으로 둔다(`RootLayout`은 두지 않는다. 대화 화면이 그 옆에 원문 패널을 두려고, [phase 08](phases/08-source-panel.md)).
- 여백·정렬·위치는 논리 속성(`ps-`·`pe-`·`ms-`·`me-`·`start-`·`end-`·`text-start`)을 쓴다.

### 4.7 문구

- 말투는 합니다체. 해요체를 섞지 않는다.
- 같은 대상은 같은 이름으로 부른다. 용어 표는 첫 화면 phase에서 정한다 (공고, 제안요청서(RFP), 문서함 등).
- 접근 가능한 이름(`aria-label`)도 완성된 문장으로 쓴다. 상태마다 달라지면 상태마다 문장을 둔다 (테마 버튼: `테마 바꾸기, 지금은 다크 모드입니다`).
- 코드 주석과 개발자용 오류는 이 규칙을 따르지 않아도 된다.

### 4.8 앱 틀과 질문창 (chat UI)

[phase 03](phases/03-app-shell.md). Perplexity형 chat UI의 틀이다.

- **앱 틀** (`app/layouts/RootLayout.tsx`, `widgets/app-sidebar`)
  - 데스크톱(`md` 이상): 왼쪽 사이드바 256px(`w-64`, `bg-muted`, 경계선 없음) + 본문 최대 768px(`max-w-192`) 가운데 정렬. 본문은 페이지의 `PageMain`이다.
  - 사이드바는 화면 높이에 붙어 있고(`sticky top-0 h-svh`), 대화 기록만 스크롤된다.
  - 모바일: 위쪽 막대(높이 56px, 아래 `border`)에 메뉴 버튼과 워드마크를 둔다. 메뉴는 사이드바를 왼쪽 서랍(`Sheet`)으로 연다. 기록을 고르면 닫힌다.
- **대화 기록 한 줄** (`entities/conversation`의 `ConversationNavLink`)
  - 높이 36px 알약, `text-label`, 한 줄 말줄임. 글자와 `title`(툴팁)은 첫 질문을 `shortTitle`로 줄인 값(줄바꿈은 공백, 30자 + "…")이다. BE가 첫 질문 전체를 주기 때문이다 (phase 20).
  - hover `bg-accent`. 지금 보는 대화는 `bg-brand-soft text-brand` + `aria-current="page"`.
  - 선택된 항목에는 hover 바탕을 주지 않는다. 라이트에서 `text-brand`가 `bg-accent` 위 4.42라서다 (1.5).
- **질문창** (`features/ask-question`)
  - `textarea` 한 줄 56px에서 6줄(`max-h-48`)까지 내용만큼 늘어난다(`field-sizing: content`).
  - 모서리는 28px(`rounded-[1.75rem]`)이다. 한 줄일 때 `Input`과 같은 알약이고, 늘어나도 모서리가 찌그러지지 않는다.
  - 오른쪽 안에 보내기 버튼(기본 버튼 색 아이콘 원, `aria-label="질문 보내기"`)을 둔다. 보낼 수 없으면 `aria-disabled`이고 `bg-muted`로 흐려진다.
  - Enter 보내기, Shift+Enter 줄바꿈. 한글 조합 중 Enter는 무시한다.
  - 실패 문장은 질문창 아래에 `text-caption text-destructive` + `role="alert"`로 둔다. 입력한 질문은 지우지 않는다.
- **예시 질문 칩**: `secondary` 버튼, 높이 36px(`h-9 px-4`). 원본의 category-chip이다.
- **사이드바 계정 줄** ([phase 11](phases/11-login.md)): 사이드바 맨 아래, 테마 버튼 위. 이름(`text-label font-medium`)과 이메일(`text-caption text-muted-foreground`)은 왼쪽(`ps-3`, 길면 `truncate`), 오른쪽에 로그아웃 `ghost` `icon`(`LogOut`, `aria-label="로그아웃"`). 로그아웃이 실패하면 줄 아래에 `text-caption text-destructive` 문장(`role="alert"`). 모바일 서랍도 같다.
- **로그인 화면** ([phase 11](phases/11-login.md), `pages/login`): 사이드바·위 막대 없이 가운데 폼만 둔다. 폭 `max-w-sm`, 세로는 첫 화면처럼 가운데보다 조금 위(`pb-[10vh]`).
  - 위에서부터 "team2"(`font-display text-h3`, 가운데), (로그인이 풀려서 왔으면) `bg-muted` 상자 "로그인이 풀렸습니다. 다시 로그인해 주세요."(`role="status"`), `h1` "로그인"(`text-h1`)과 안내(`text-muted-foreground`), 이메일·비밀번호 입력창(4.2, 라벨 위), `default` 버튼 "로그인"(`w-full`), 오류 문장, (목 API일 때만) 목 계정 안내(`text-caption text-muted-foreground`).
  - 빈 칸으로 보내면 요청하지 않고 "이메일과 비밀번호를 입력해 주세요.", 빈 칸에 `aria-invalid`와 `aria-describedby`, 첫 빈 칸에 포커스.
  - 계정 틀림·422는 BE 문구, 그 밖은 "로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." 오류 문장은 버튼 아래 `text-caption text-destructive` `role="alert"`. 계정이 틀리면 비밀번호를 지우고 그 칸에 포커스.
  - 보내는 중에는 버튼이 "로그인하는 중…"이고 `aria-disabled`.
  - 입력창은 `autocomplete`(`username`·`current-password`)를 단다. 자동 포커스는 하지 않는다(화면 이동 때 `h1`).
- **첫 화면**: 제목(`text-h1`, 데스크톱 `text-display`)과 질문창을 세로 가운데보다 조금 위(`pb-[10vh]`)에 둔다.
- 사이드바의 "최근"은 제목 태그가 아니라 `nav`의 이름표(`aria-labelledby`)다. DOM에서 사이드바가 페이지 `h1`보다 앞에 있어서 제목 순서가 꼬이지 않게 했다.

- **대화 화면** ([phase 04](phases/04-conversation-api.md))
  - **내 질문은 오른쪽 말풍선**(`QuestionBubble`)이다: `bg-secondary text-secondary-foreground`, 모서리 20px(`rounded-[1.25rem]`), 안쪽 `px-5 py-3`, 최대 너비 85%, `text-body`. 낭독기는 앞에 "내 질문:"을 읽는다.
  - 질문이 240자를 넘거나 6줄을 넘으면 6줄(`line-clamp-6`)까지 보이고, 말풍선 **안** 아래 오른쪽의 "질문 전체 보기" 링크 버튼(`text-label text-muted-foreground`, `aria-expanded`)으로 펼친다. 말풍선 바탕 위 대비 라이트 8.06·다크 7.11.
  - **AI 답은 말풍선 없이** 본문 폭 전체에 둔다. 출처 목록과 표가 넓게 들어가야 해서다.
  - **답 본문** ([phase 07](phases/07-answer-rendering.md), `AnswerMarkdown`): Markdown이고 `text-body-lg`, 요소 사이 16px(`space-y-4`).
    - 목록: `list-disc`·`list-decimal`, `ps-6`, 항목 사이 `space-y-1`.
    - 표: `text-body`, 칸은 `border-b border-border py-2 pr-4`, 머리글은 `text-left font-medium whitespace-nowrap`. 좁은 화면에서는 표만 가로로 스크롤된다(`overflow-x-auto`).
    - 제목: 페이지 `h1`과 겹치지 않게 `#`·`##`는 `h2 text-h3 font-medium`, `###` 이하는 `h3 text-body-lg font-medium`.
    - 인라인 코드 `rounded bg-muted px-1`, 코드 블록 `rounded-lg bg-muted p-4` 가로 스크롤.
    - 보통 링크는 전역 밑줄이고 새 탭으로 연다. 낭독기는 뒤에 ", 새 탭"을 읽는다. 같은 쪽 안 링크(`#`, GFM 각주)는 새 탭이 아니다.
    - 이미지는 그리지 않고 대체 글자만 둔다. 답에 섞인 이미지 주소로 외부 요청이 나가지 않게 한다.
    - GFM 각주의 제목은 숨김(`sr-only`) "각주"다.
  - **출처 번호 알약** (`CitationPill`): `rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-medium text-brand`. 자두는 AI가 만든 것 표시라(1.2) 출처 번호에 쓴다. 대비 7.91·7.81(1.5).
    - `inline-flex`가 아니라 `inline`이고, 앞 공백은 줄바꿈 없는 공백이다. 알약만 혼자 다음 줄로 넘어가지 않게 한다.
    - 본문 알약은 출처 원문 패널을 여는 링크다(밑줄 없음, 아래 "출처 원문 패널"). 마우스를 올리거나 포커스하면 미리보기 카드가 뜬다(아래 "출처 미리보기 카드"). 마우스를 올리거나 지금 패널에 열린 출처(`aria-current`)면 `bg-brand text-brand-foreground`(5.47·11.26)로 뒤집힌다.
    - 낭독기 이름은 "출처 1: 스마트 가로등 통합관제 12쪽"이다. 보이는 글자가 번호뿐이라 사업명·쪽을 이름에 넣는다. 고객사 출처는 "출처 1: 가람웨어 고객사 실적"처럼 고객사 이름과 근거 종류다([phase 21](phases/21-client-citations.md)).
  - **출처 배지** (`CitationList`, [phase 22](phases/22-citation-badges-elapsed.md)): 답 아래. `section aria-label="출처"`이고, 위의 "출처"는 제목 태그가 아닌 `text-label text-muted-foreground`다. 배지를 가로로 늘어놓고 넘치면 다음 줄로 간다(`flex flex-wrap gap-2`).
    - 배지 하나: `rounded-full border border-border bg-background py-1 pr-3 pl-1 text-caption` 안에 알약 + 사업명(`max-w-56 truncate`, 길면 말줄임) + ` · N쪽`(`text-muted-foreground`, `page`가 null이면 없음). 고객사 출처(phase 21)는 고객사 이름 + ` · 고객사 실적`처럼 근거 종류(고객사 정보·자격·실적·인력, 모르는 값은 "고객사")를 같은 자리에 둔다. 말줄임은 보이는 모양만이라 낭독 이름은 "출처 1: 사업명 · 12쪽"(전체 사업명)이다. `quote`는 배지에 없고 미리보기 카드와 패널에서 본다. 새 탭이 아니라서 ↗ 아이콘은 없다(phase 08).
    - 배지 전체가 출처 원문 패널을 여는 링크다(밑줄 없음). hover와 지금 패널에 열린 배지(`aria-current`)는 `bg-secondary`이고, 안의 알약이 본문 알약처럼 뒤집힌다(`group`).
  - **출처 미리보기 카드** (`CitationPreview`, [phase 23](phases/23-citation-preview.md), `shared/ui/hover-card` = Radix HoverCard): 답 아래 배지와 본문 번호 알약에 붙는다. 패널 안 번호 줄에는 없다(패널에 이미 근거가 보인다).
    - 마우스를 올리고 0.4초 뒤, 또는 키보드로 온 포커스(`:focus-visible`)로 열린다. 마우스로 패널을 닫아 포커스가 링크로 돌아올 때는 열리지 않는다(리뷰 23). 벗어나고 0.15초 뒤, 또는 Esc로 닫힌다. 카드 위로 옮겨도 열려 있다. 터치에서는 뜨지 않고 누르면 바로 패널이다. 포커스를 가져가지 않는다.
    - 모양: `w-80`(좁으면 `max-w-[calc(100vw-2rem)]`) `rounded-xl border border-border bg-popover p-4 shadow-float space-y-3`. 출처 위에 뜨고(`side="top" align="start"`), 자리가 없으면 Radix가 아래로 옮긴다(화면 가장자리 16px). 띄우는 요소라 그림자 예외(`shadow-float`)에 든다. 흐려지며 나타나고, 움직임 줄이기면 그것도 없다.
    - 내용(위에서 아래로): 사업명 · N쪽(고객사 출처면 고객사 이름 · 근거 종류, `text-caption font-medium`, 두 줄까지) → `“quote”`(`text-caption text-muted-foreground`, 네 줄까지, 없으면 줄이 없다) → 공고 정보 한 줄 → 안내(`text-label text-muted-foreground`, 오른쪽): "누르면 원문 31쪽", 쪽이 없으면 "누르면 원문", 고객사는 "누르면 근거 전체".
    - **공고 정보 한 줄**(공고 출처만): 아이콘 + 값을 가로로 늘어놓고 넘치면 다음 줄(`flex flex-wrap gap-x-3 gap-y-1 text-label`). 아이콘(lucide `size-3.5 text-muted-foreground`, `aria-hidden`)과 화면 읽기용 이름(`sr-only`): 발주기관(Landmark), 예산(Banknote, `2.1억 원`처럼 줄여 씀: 1억 이상 소수 한 자리·100억 이상 소수 없음, 1억 미만 `N,NNN만 원`), 사업기간(CalendarRange, 원문 표현 먼저·없으면 `N일`), 제출마감(Clock, `2027년 1월 5일 17:00 마감`, 나라장터에서 가져왔으면 ` (나라장터)`). 값이 없는 칸은 통째로 뺀다("문서에 없음"을 늘어놓지 않는다). 카드가 열릴 때 10번 metadata를 받고, 받는 중은 뼈대 한 줄, 실패는 "공고 정보를 불러오지 못했습니다" 한 줄(다시 시도 없음).
    - 카드 안에는 누를 것이 없다(링크·버튼 없음). 화면 읽기 프로그램에는 따로 읽히지 않는 덧붙임이고, 같은 quote는 누르면 패널에 있다.
  - **응답 시간** (phase 22): 답 맨 아래(출처·선택지 아래) "응답 14초"(`text-caption text-muted-foreground`). 답의 `created_at` − 바로 앞 질문의 `created_at`이고, 1분이 넘으면 "1분 5초", 0초는 "1초 미만"이다. 앞 질문을 받지 않았거나(이전 페이지) 시각이 거꾸로면 없다.
  - **출처 원문 패널** ([phase 08](phases/08-source-panel.md), [phase 23](phases/23-citation-preview.md), `SourcePanel`)
    - 출처 링크는 대화 주소에 `?source={message_id}:{n}`을 붙인다. 새로고침·Ctrl+클릭에도 남고, 뒤로 가기가 패널을 닫는다. 패널이 열린 채 다른 출처를 누르거나 패널 안에서 번호를 바꾸면 기록을 쌓지 않고 내용만 바뀐다.
    - 패널은 늘 근거(quote와 근거 쪽 PDF)다. 공고 요약·쪽 보기([phase 15](phases/15-panel-summary.md))는 phase 23에서 없앴다. 공고 정보는 미리보기 카드에서 본다. 예전 주소의 `view=summary`·`page=N`은 읽지 않는다.
    - `xl`(1280px) 이상: 채팅 오른쪽에 나란히. `aside aria-label="출처 원문"`, 남은 폭의 절반(`w-1/2`), 화면 높이에 붙음(`sticky top-0 h-svh`), 왼쪽 `border-l`. 채팅은 남은 칸 가운데 최대 768px 그대로다.
    - `xl` 미만: 오른쪽 `Sheet` 대화상자가 채팅을 덮는다(모바일 전체 폭, 그 위 `max-w-2xl`). 이름은 사업명. Sheet 자체 닫기 버튼은 끄고 패널 머리의 닫기를 쓴다.
    - 머리: 사업명(`h2`, `text-body font-medium`, 지금 근거의 공고) + ghost 아이콘 버튼 둘("새 탭에서 원문 열기" ↗, "원문 닫기" ✕). 그 아래 번호 줄, 공고 출처면 줄 오른쪽 끝에 지금 쪽 `N쪽`(쪽이 없으면 없음)(`text-caption text-muted-foreground`). 아래 `border-b`.
    - 번호 줄([phase 09](phases/09-source-switcher.md)): `nav aria-label="패널 보기"`. 이 답의 근거 번호 알약(`CitationPill`)뿐이다. 근거가 하나여도 둔다. 지금 번호가 `aria-current`로 채워진다. 링크는 `px-0.5 py-1`로 누르는 곳이 24px 이상이다.
    - **고객사 출처**(phase 21, BE #48): PDF가 없어서 머리에 ↗가 없다. 본문(`px-4 py-4 space-y-2`, 세로 스크롤)은 근거 종류(`h3`, `text-caption font-medium text-muted-foreground`), quote 전체(`text-body`, 자르지 않음, 표로 쪼개지 않음), 안내 "고객사 프로필에서 찾은 근거라 원문 PDF가 없습니다."(`pt-3 text-caption text-muted-foreground`)다. 받아 올 것이 없어 로딩·오류 상태가 없다. 번호 줄로 공고 출처로 바꾸면 quote와 PDF로 돌아온다.
    - 공고 출처는 `quote`가 있으면 PDF 위에 세 줄까지(`line-clamp-3 text-caption text-muted-foreground`). PDF에서 찾지 못하는 quote(표·OCR 차이)도 있어서 글로도 보인다.
    - 본문([phase 26](phases/26-pdf-highlight.md)): PDF를 Blob으로 받아 pdf.js로 근거 쪽 한 장을 패널 폭에 맞춰 canvas에 그린다(`shared/ui/pdf-page-view`, `devicePixelRatio`만큼 크게). 쪽 둘레는 `bg-muted`, 넘치면 세로 스크롤. 쪽은 그림 하나(`role="img"`, 이름 "{사업명} 원문 N쪽")로 읽힌다.
    - 형광: 근거 쪽에서 quote를 찾아(띄어쓰기·NFKC 무시, 맨 앞 기호 떼고 다시, 표 행은 칸마다) 글자 위에 `bg-brand/30 mix-blend-multiply`(다크 `bg-brand/60`, 종이는 다크에서도 흰색이라)를 겹친다. 근거 쪽에서만 칠하고, 첫 형광이 보이게 스크롤한다. 찾지 못하면 형광 없이 그 쪽만이다.
    - 쪽 넘기기: 본문 아래 `nav`("쪽 넘기기", `border-t`), `ghost` 아이콘 버튼 "이전 쪽"·"다음 쪽"과 가운데 `12 / 40`(`text-caption text-muted-foreground tabular-nums`, `aria-live="polite"`). 끝 쪽에서는 `aria-disabled`. 다른 출처를 고르면 그 근거 쪽으로 돌아간다.
    - 받는 중은 `Skeleton` 세 줄 + 낭독용 "원문을 불러오는 중입니다", 받지 못하면 `ErrorState`(404 "원문을 찾을 수 없습니다", 그 밖 "원문을 불러오지 못했습니다" + 다시 시도), PDF를 열거나 그리지 못하면 "원문을 표시하지 못했습니다 / 새 탭에서 원문을 열어 보세요."(4.5 모양, 다시 시도 없음). 확대·검색·인쇄는 새 탭(브라우저 내장 뷰어)에서 한다.
    - 닫기: ✕ 버튼, Esc(넓은 화면은 포커스가 패널 안에 있을 때), 뒤로 가기. 어느 쪽이든 포커스가 마지막에 열려 있던 출처의 채팅 링크(본문 알약이 먼저)로 돌아온다. 패널 안 번호 줄로 바꿨으면 바꾼 출처다(리뷰 09).
    - PDF Blob은 응답 형식과 상관없이 `application/pdf`로 다룬다(리뷰 08). phase 26부터는 pdf.js가 바이트만 읽어서 PDF가 아니면 "원문을 표시하지 못했습니다"다.
  - **clarification 선택지**: 답 아래 `outline` `sm` 버튼 줄(`flex-wrap gap-2`, `aria-label="선택지"`). 마지막 메시지이고 보내는 중·답변 중이 아닐 때만 보인다. 고른 답은 다음 질문 말풍선으로 남는다.
  - **abstain**(답하지 못함): 본문을 `text-muted-foreground`로 흐리게 한다. 출처가 없다.
  - 질문은 제목 태그가 아니다. 페이지 `h1`은 보이지 않는 대화 제목(`sr-only`, 첫 질문 앞 30자)이다. 화면 이동 때 포커스가 여기로 간다.
  - 질문과 답, 다음 질문 사이는 24px(`space-y-6`).
  - 진행 문구: 자두 점(8px) + `text-brand` 문구, `role="status"`. 첫 문구가 오기 전에는 "질문을 보내는 중입니다".
    - 뒤에 지난 초 ` · 12초`(`text-muted-foreground tabular-nums`, phase 22). 1초부터 1초마다 바뀐다. `role="status"` 밖이라 낭독기는 문구가 바뀔 때만 읽는다. 이 화면에서 보냈으면 보낸 시각부터, 새로고침 뒤 답변 중이면 마지막 질문의 `created_at`부터 센다.
  - 스트림 실패(`AGENT_FAILED`): `bg-muted` 상자(`rounded-lg p-4`, `role="alert"`)에 BE 문구와 `outline` `sm` "다시 묻기".
  - 답 없이 끝난 마지막 질문: 문구 없이 `outline` `sm` "다시 묻기"만, 질문 말풍선 아래 오른쪽 ([phase 06](phases/06-contract-v2.md)).
  - 답변 중(`is_answering`): 진행 문구와 같은 모양으로 "답변을 만드는 중입니다", 질문창은 막힌다.
  - 후속 질문창: 본문 아래에 붙고(`sticky bottom-0`, `bg-background`), 위로 겹치는 내용과는 `shadow-float`로 나눈다. 답하는 중에는 보내기가 `aria-disabled`다.
  - 후속 질문창 안내 문구는 "이어서 질문하세요"다. 마지막 답이 clarification이면 "답을 입력하거나 위에서 고르세요"(선택지 있음)나 "답을 입력하세요"(없음)로 바뀐다. 그때 BE는 무엇을 입력하든 되묻는 말의 답으로 처리한다.
  - 브라우저 탭 제목은 첫 질문의 앞 30자 + "…" (`shortTitle`). 이전 메시지가 남아 첫 질문을 아직 받지 않았으면 사이드바 목록의 대화 제목(계약 8번 `title`, 첫 질문의 앞 30자)이다.
  - **이전 메시지 더 보기** ([phase 10](phases/10-older-messages-and-scroll.md)): 메시지는 최신 20개부터 보인다. 더 있으면 맨 위(보이지 않는 `h1` 아래, 첫 메시지 위) 가운데에 `outline` `sm` "이전 메시지 더 보기"를 둔다.
    - 받는 중에는 같은 버튼이 "불러오는 중…"이고 `aria-disabled`다. 실패하면 버튼 위에 `text-caption text-destructive` "이전 메시지를 불러오지 못했습니다"(`role="alert"`)를 두고 버튼이 "다시 시도"가 된다. 상태가 바뀌어도 같은 버튼이라 포커스가 남는다.
    - 받으면 보던 메시지는 화면에서 제자리에 있고(`useKeepInView`) 새로 받은 메시지가 그 위에 붙는다. 더 없으면 버튼이 사라지고, 포커스가 버튼에 있었으면 `h1`로 간다(화면은 옮기지 않음). 낭독기에는 숨긴 `role="status"`로 "이전 메시지 N개를 불러왔습니다"를 알린다.
  - **스크롤** ([phase 10](phases/10-older-messages-and-scroll.md), `useChatScroll`·`lib/scroll-target.ts`)
    - 대화를 열면 맨 아래(최신)에서 시작한다. 뒤로·앞으로 가기로 돌아와 저장된 위치가 복원됐으면 그대로 둔다.
    - 질문을 보내면(질문창·선택지·다시 묻기) 맨 아래로 가서 내 질문과 진행 문구를 보인다. 실패 문구가 나와도 맨 아래로 간다.
    - 답이 오면 그 답 블록의 위쪽이 화면 위에 온다(`scroll-mt-6`, 좁은 화면은 위 막대 `h-14`만큼 더 띄운 `scroll-mt-20`). 답이 짧으면 맨 아래에서 멈춘다.
    - 부드럽게 넘기되(`smooth`), `prefers-reduced-motion`이면 바로 옮긴다.
    - 출처 원문 패널을 열고 바꾸고 닫아도 채팅 스크롤은 그대로다. 스크롤 위치는 경로마다 하나다(`ScrollRestoration`의 `getKey`가 `pathname`). 닫을 때 출처 링크로 돌려보내는 포커스도 화면을 옮기지 않는다(`preventScroll`).

## 5. 모션

- 원본에는 모션 값이 없다. 기본 전환은 200ms `ease-out`(`--default-transition-duration`)이고 색 변화에 쓴다.
- `prefers-reduced-motion`이 켜져 있으면 이동과 확대를 끈다 (Tailwind `motion-safe:` 접두사).
- 테마를 바꾸는 순간에는 전환을 모두 끈다 (`shared/lib/theme/ThemeProvider.tsx`).

## 6. 로고와 이미지

- 서비스 이름은 **JADU**(자두, [phase 24](phases/24-jadu-brand.md))다. 탭 제목은 `화면 제목 · JADU`, 제목이 없으면 `JADU`(`shared/lib/dom/use-document-title.ts`, `index.html`).
- 로고(`shared/ui/brand-logo`, `BrandLogo`): 자두 캐릭터 + JADU 글자. 밝은 테마는 진한 글자, 어두운 테마는 크림색 글자 그림이고, 적용된 테마(`resolvedTheme`)로 한 장만 그린다. 대체 텍스트 "JADU". 비율(2554:980)·색·눈 모양은 바꾸지 않는다.
  - 크기: 로그인 화면 맨 위 가운데 높이 48px(`h-12`), 사이드바 맨 위와 좁은 화면 머리는 높이 28px(`h-7`). 사이드바·머리 로고는 처음 화면 링크(이름 "JADU")다.
  - 파일: 원본(`team2-rfp-insight/docs/local/logo/`, git 밖)을 높이 96px(로그인 크기의 2배)로 줄인 무손실 WebP(각 약 9KB). 크기·형식이 더 필요하면 원본에서 다시 줄인다.
- 파비콘: 자두 캐릭터 32px PNG(`public/favicon-32.png`).
- 원본처럼 사진·일러스트가 카드 안을 꽉 채우는 구성을 쓸 수 있다(카드 안쪽 여백 없이). 비율: 큰 카드 4:3, 이야기 카드 3:2, 썸네일 1:1. 실제로 쓰는 이미지는 라이선스가 확실한 것만.
- 아이콘은 `lucide-react`, 선 두께 1.5px(`App`의 `LucideProvider`가 정함). 색은 글자 색(`currentColor`)을 따른다.

## 7. 코드에서 쓰는 법

- 색은 의미 토큰 클래스만 쓴다: `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-accent`, `text-brand`, `bg-brand-soft` 등. `#333` 같은 값이나 팔레트 클래스(`bg-ink-700`, `text-jadu-700`)를 직접 쓰지 않는다 (`pnpm lint`가 막는다).
- 글자는 `text-h1`·`text-body`·`text-label` 같은 글자 스타일 토큰과 `font-*`를 함께 쓴다.
- 토큰 정의 위치: `src/app/styles/index.css` (`@theme` 팔레트·글자 스타일·그림자, `:root` 라이트, `.dark` 다크).
- 테마: `useTheme()`으로 현재 테마를 읽거나 바꾼다.
- shadcn 컴포넌트를 들이면 쓰는 토큰이 `index.css`에 있는지 확인한다. `sidebar-*`, `chart-*`, `input`은 없다. 없는 토큰 클래스는 아무 색도 내지 않는다.

## 8. 아직 정할 것

- [ ] 탭 (그 화면의 phase에서). 표는 phase 07, 원문 뷰어 패널은 phase 08(4.8)
- [ ] 용어 표 (4.7)
- [x] 로고, 파비콘 (6장, phase 24)
- [ ] 다크 모드 시안 검토 (1.4)

### 결정 기록

- 2026-12-16: diegesis-labs/FE의 구조를 가져와 프로젝트를 세팅했다. 토큰 구조와 규칙은 가져오고 값은 중립 값으로 비웠다.
- 2026-12-16: [phase 02](phases/02-design-system.md). OpenAI DESIGN.md(getdesign.md)를 기준으로 토큰과 버튼·입력창·카드를 정했다. 포인트 색은 틸, AI가 만든 것에만 쓴다. 대비 때문에 보조 글자·placeholder·컨트롤 테두리를 원본보다 진하게 했다.
- 2026-12-16: [phase 03](phases/03-app-shell.md). chat UI(Perplexity형) 앱 틀과 질문창 규칙(4.8).
- 2026-12-16: [phase 04](phases/04-conversation-api.md). 대화 화면 규칙(4.8): 내 질문 말풍선(긴 질문 6줄 + 펼치기)과 본문 폭 AI 답, 보이지 않는 `h1`, 진행 문구, 실패·다시 묻기, 후속 질문창.
- 2026-12-16: [phase 06](phases/06-contract-v2.md). 답 없는 질문은 재시도 버튼만, 답변 중 표시(4.8).
- 2026-12-21: [phase 17](phases/17-metadata-v6.md). 출처 패널 요약 보기를 계약 v6 metadata로: 기본 정보에 사업 유형, 공고 요약은 예산(VAT)·사업기간·제출마감, 분야·기술·핵심어 태그(4.8).
- 2026-12-21: [phase 18](phases/18-agent-reply.md). 나라장터에서 가져온 마감은 요약 보기 제출마감에 "나라장터 기준"을 흐린 작은 글자로(4.8).
- 2026-12-28: [phase 21](phases/21-client-citations.md). 고객사 출처(BE #48): 출처 목록·낭독 이름에 근거 종류, 패널은 ↗·"요약" 없이 근거 종류와 quote 전체(4.8).
- 2026-12-30: [phase 22](phases/22-citation-badges-elapsed.md). 출처 목록을 배지로(quote는 패널 요약 보기 맨 위로), 진행 문구 뒤 지난 초, 답 아래 응답 시간(4.8).
- 2026-12-30: [phase 23](phases/23-citation-preview.md). 출처 미리보기 카드(quote + 아이콘 한 줄 공고 정보, 예산 줄여 쓰기), 출처는 바로 근거로 열고 패널 요약·쪽 보기와 "요약" 알약을 없앰(4.8).
- 2026-12-31: [phase 26](phases/26-pdf-highlight.md). 출처 패널 PDF를 pdf.js로 그려 근거 쪽에 quote 형광(`bg-brand/30`, 다크 `/60`), 아래 쪽 넘기기(4.8).
- 2026-12-31: [phase 24](phases/24-jadu-brand.md). 서비스 이름 JADU: 로고(라이트·다크), 파비콘, 탭 제목(6장).
- 2026-12-31: [phase 25](phases/25-jadu-colors.md). 로고에 맞춘 색: 포인트 틸 → 자두(`jadu`), 기본 버튼 검정·흰색 → 와인·크림(1.1, 1.2, 1.3, 1.5). 라이트 `brand`/`accent` 제한(4.42)이 풀림.
