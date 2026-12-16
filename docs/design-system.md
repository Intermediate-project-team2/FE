# team2 디자인 시스템

> 상태: **골격만 있음.** 색·서체·모서리 값은 디자인이 정해지기 전의 중립 값(무채색)이다.
> 디자인이 나오면 phase를 열어 이 문서의 "정할 것" 칸과 `src/app/styles/index.css`의 값을 함께 채운다.
> 토큰 **구조**(의미 토큰, 팔레트 차단, 포커스 표시 규칙)는 지금부터 지킨다. 값만 바뀐다.

## 0. 원칙

- 레퍼런스는 **분위기와 수치를 참고만** 한다. 로고, 사진·일러스트, 유료 폰트 같은 브랜드 자산은 가져오지 않는다.
- 색상과 수치는 우리 서비스에 맞게 이름을 다시 붙이고, 필요하면 조정한다.
- 디자인 방향(키워드, 무드보드, 레퍼런스): **정할 것** (관련 이슈를 여기에 링크)

## 1. 색상

### 1.1 팔레트

`src/app/styles/index.css`의 `@theme`에 정의한다. Tailwind 기본 팔레트(`red-500`, `white` 등)는 꺼져 있다 (`--color-*: initial`).

| 팔레트   | 단계        | 지금 값 (임시)                 | 용도               |
| -------- | ----------- | ------------------------------ | ------------------ |
| `ink`    | 50~950      | 무채색 (Tailwind neutral 계열) | 바탕, 글자, 테두리 |
| `danger` | 300, 700    | 빨강                           | 오류               |
| (브랜드) | **정할 것** | 지금은 `ink`로 대신함          | 브랜드 포인트      |

팔레트 이름을 바꾸거나 더하면 `eslint.config.js`의 `OUR_PALETTE`와 `scripts/check-guardrails.mjs`의 사례도 같이 고친다. 그래야 컴포넌트에서 팔레트 클래스(`bg-ink-700`)를 직접 쓰는 것을 lint가 잡는다.

### 1.2 브랜드 포인트 컬러

**정할 것.** 정해지면 팔레트를 더하고 `brand`, `brand-foreground`, `brand-hover`의 값을 바꾼다. 글자용 브랜드 색이 면 색과 대비가 다르면 `brand-ink` 같은 글자 전용 토큰을 따로 둔다.

### 1.3 의미 토큰 (shadcn/ui 변수에 매핑)

컴포넌트에서는 팔레트 값을 직접 쓰지 말고 **의미 토큰**을 쓴다. 의미 토큰을 쓰면 다크 모드가 저절로 맞춰진다.

| 의미 토큰                | 라이트       | 다크         | 설명               |
| ------------------------ | ------------ | ------------ | ------------------ |
| `background`             | `ink-50`     | `ink-950`    | 페이지 바탕        |
| `foreground`             | `ink-900`    | `ink-50`     | 기본 글자          |
| `card` / `popover`       | `ink-50`     | `ink-900`    | 카드, 팝오버       |
| `primary`                | `ink-900`    | `ink-50`     | 기본 버튼 배경     |
| `primary-foreground`     | `ink-50`     | `ink-950`    | 기본 버튼 글자     |
| `primary-hover`          | `ink-700`    | `ink-200`    | 기본 버튼 hover    |
| `brand`                  | `ink-800`    | `ink-200`    | 브랜드 면 (임시)   |
| `brand-foreground`       | `ink-50`     | `ink-950`    | 브랜드 면 위 글자  |
| `brand-hover`            | `ink-950`    | `ink-50`     | 브랜드 버튼 hover  |
| `secondary` / `muted`    | `ink-100`    | `ink-800`    | 보조 면, 비활성 면 |
| `skeleton`               | `ink-100`    | `ink-800`    | 불러오는 중 뼈대   |
| `muted-foreground`       | `ink-600`    | `ink-400`    | 보조 글자          |
| `accent`                 | `ink-200`    | `ink-700`    | hover, 선택 상태   |
| `destructive`            | `danger-700` | `danger-300` | 오류, 삭제         |
| `destructive-foreground` | `ink-50`     | `ink-950`    | 오류 색 위 글자    |
| `border`                 | `ink-200`    | `ink-50` 14% | 테두리             |
| `control-border`         | `ink-500`    | `ink-400`    | 버튼·입력창 테두리 |
| `ring`                   | `ink-500`    | `ink-400`    | 포커스 링 (4.6)    |
| `overlay`                | 검정 50%     | 검정 60%     | 모달·서랍 뒤 배경  |

새 의미 토큰이 필요하면 `index.css`의 `@theme inline`, `:root`, `.dark` 세 곳에 함께 더하고 이 표에 적는다.

### 1.4 다크 모드

포함한다. 바탕은 `ink-950` → `ink-900` → `ink-800` → `ink-700` 순으로 밝아진다 (임시).

- 사용자는 헤더의 버튼으로 **시스템 설정 → 라이트 → 다크** 순으로 바꿀 수 있다. 기본값은 시스템 설정을 따른다.
- 선택은 `localStorage`(`team2-theme` 키)에 저장된다.
- `index.html`의 작은 스크립트가 React보다 먼저 테마를 적용해서, 새로고침할 때 화면이 하얗게 깜빡이지 않는다. 키를 바꾸면 `src/shared/lib/theme/theme-context.ts`와 같이 바꾼다.
- 구현: `src/shared/lib/theme/` (`ThemeProvider`, `useTheme`), `src/features/theme-toggle/`. `<html>`에 `dark` 클래스를 붙이는 방식이라 Tailwind의 `dark:` 접두사도 쓸 수 있다. 하지만 **의미 토큰을 쓰면 `dark:`를 쓸 일이 거의 없다.**

### 1.5 대비 (WCAG)

글자는 4.5:1, 큰 글자·테두리·포커스 링은 3:1 이상이어야 한다 (WCAG 2.2 AA). 값을 바꾸면 이 표를 다시 계산한다.

지금 중립 값의 대비:

| 조합                                            | 라이트    | 다크                 |
| ----------------------------------------------- | --------- | -------------------- |
| `foreground` / `background`                     | 17.2      | 19.0                 |
| `muted-foreground` / `background`·`muted`       | 7.5 / 7.2 | 7.9 / 6.0            |
| `muted-foreground` / `accent`                   | 6.2       | 4.1 (작은 글자 피함) |
| `destructive` / `background`·`muted`            | 6.2 / 5.9 | 10.4 / 8.0           |
| `control-border`·`ring` / `background`·`accent` | 4.5 / 3.8 | 7.9 / 4.1            |
| `primary-foreground` / `primary`                | 17.2      | 19.0                 |

## 2. 레이아웃

### 2.1 간격

4px 단위를 쓴다. Tailwind 기본 간격(`1` = 4px)과 같으니 클래스를 그대로 쓰면 된다. 자주 쓰는 값: `1`(4px), `2`(8px), `3`(12px), `4`(16px), `6`(24px), `10`(40px), `15`(60px), `24`(96px).

### 2.2 컨테이너와 브레이크포인트

- 콘텐츠 최대 너비 **1200px** (`max-w-300`), 좌우 여백 모바일 16px / 데스크톱 40px. (`RootLayout`, `Header`)
- 긴 글은 읽기 편하도록 **최대 660px** (`max-w-165`).
- 브레이크포인트는 Tailwind 기본값(`md` 768px, `lg` 1024px)을 쓴다.

### 2.3 모서리와 그림자

- 모서리: `--radius` 토큰 하나로 정한다 (지금 `0.625rem`, shadcn 기본). 컴포넌트는 `rounded-md`·`rounded-lg`처럼 토큰을 따르는 클래스를 쓴다. **정할 것**: 각지게 갈지, 둥글게 갈지.
- 그림자: **정할 것**. 정하기 전에는 면의 색 차이와 1px 선으로 구분한다.

## 3. 타이포그래피

### 3.1 서체

| 토큰           | 지금 값                        | 용도     |
| -------------- | ------------------------------ | -------- |
| `font-sans`    | Pretendard Variable (jsDelivr) | 본문, UI |
| `font-display` | `font-sans`와 같음             | 제목     |

**정할 것**: 제목 서체, 포인트 서체. 웹폰트를 더하면 `index.html`에서 불러오고 `@theme`에 토큰을 더한다.

### 3.2 글자 크기

Tailwind 기본 크기를 쓴다. 본문 14px(`text-sm`, `body` 기본값), 페이지 제목 `text-3xl md:text-4xl`. **정할 것**: 크기 단계표.

### 3.3 줄바꿈

한글은 어절 단위로 줄을 바꾸고(`break-keep`), 한 줄보다 긴 낱말·URL만 쪼갠다(`wrap-break-word`). `body` 한 곳에 있어서 컴포넌트마다 주지 않는다.

## 4. 컴포넌트

shadcn/ui 컴포넌트를 쓰되, 아래 규칙에 맞게 `src/shared/ui/`의 코드를 고친다.

### 4.1 버튼

`src/shared/ui/button.tsx`. 변형: `default`(기본), `brand`(한 화면에 하나 이하), `outline`(보조), `secondary`, `ghost`, `link`, `destructive`.

- 아이콘만 있는 버튼은 `size="icon"`(40×40px, 아이콘 20px). 아이콘에 `size-*`를 따로 주지 않는다. 접근 가능한 이름(`aria-label`)을 꼭 준다.
- 비활성: 포커스가 남아야 하는 버튼은 `disabled` 대신 `aria-disabled`를 쓰고, 누를 때 동작은 부르는 쪽에서 막는다. `opacity`는 포커스 링까지 흐리게 하므로 쓰지 않는다.
- **정할 것**: 높이, 좌우 여백, 최소 너비, hover 모양.

### 4.2 입력창 · 4.3 카드 · 4.4 링크

**정할 것.** 지금 정해진 것: 본문 속 링크는 밑줄로 구분한다(`index.css`의 `a`). placeholder를 라벨 대신 쓰지 않는다.

### 4.5 알림과 안내

- 불러오기 실패는 `ErrorState`(`src/shared/ui/error-state.tsx`)를 쓴다.
  - 제목은 **무엇이** 실패했는지 말한다. 화면이 `titles`로 완성 문장을 준다: `{ notFound: '게시글을 찾을 수 없습니다', failed: '게시글을 불러오지 못했습니다' }`. 조사를 붙이는 조각(`${대상}을(를)`)을 잇지 않는다.
  - 설명은 **다음에 할 일**을 고정 문구로 쓴다. BE·클라이언트 `message`는 무엇인지 말하지 않거나 개발용이라 보여 주지 않는다.
  - 401·403은 로그인·권한 문구를 쓴다 (`shared/api/describe-error.ts`).
- 오류 글자는 `text-destructive`, 안내·성공은 `bg-accent` + `text-foreground`.

### 4.6 포커스 표시

- 키보드 포커스(`:focus-visible`)는 **2px 실선 `ring` outline을 요소 바깥으로 2px 띄워** 그린다. `index.css`의 `@layer base`에 전역으로 있어서 따로 클래스를 주지 않아도 된다.
- 컴포넌트에서 `outline-none`으로 끄고 `ring-[3px]` 같은 box-shadow 링을 따로 주지 않는다. 고대비 모드(forced-colors)에서는 box-shadow가 사라진다. `pnpm lint`가 이런 클래스(`outline-none`, `outline-hidden`, `focus-visible:ring-*` 등)를 막는다 ([guardrails.md](guardrails.md)).
- 바깥 outline이 잘리는 곳(스크롤 목록, `overflow-hidden` 안)에서는 `focus-visible:-outline-offset-2`로 요소 안쪽에 그린다.
- 화면(경로)을 옮기면 새 화면의 `h1`에 포커스를 옮긴다(`tabindex="-1"`, `app/router/focus-on-navigate.ts`). 그래서 **모든 페이지에 `h1`이 하나 있어야 한다.**
- 불러오는 중 문장은 `role="status"`로 둔다. 뼈대는 `aria-hidden`.
- 페이지마다 `<main>`이 하나 있다. `RootLayout` 밖인 화면은 스스로 둔다.
- 여백·정렬·위치는 논리 속성(`ps-`·`pe-`·`ms-`·`me-`·`start-`·`end-`·`text-start`)을 쓴다.

### 4.7 문구

- 말투는 합니다체. 해요체를 섞지 않는다.
- 같은 대상은 같은 이름으로 부른다. 용어 표: **정할 것** (서비스 도메인이 정해지면 채운다).
- 접근 가능한 이름(`aria-label`)도 완성된 문장으로 쓴다. 상태마다 달라지면 상태마다 문장을 둔다 (테마 버튼: `테마 바꾸기, 지금은 다크 모드입니다`).
- 코드 주석과 개발자용 오류는 이 표를 따르지 않아도 된다.

## 5. 모션

- 기본 전환 시간은 200ms `ease-out` (`--default-transition-duration`, 임시). **정할 것**: 대상별 시간표.
- `prefers-reduced-motion`이 켜져 있으면 이동과 확대를 끈다 (Tailwind `motion-safe:` 접두사).
- 테마를 바꾸는 순간에는 전환을 모두 끈다. 요소마다 색 전환이 따로 돌면 두 테마가 섞여 보인다 (`shared/lib/theme/ThemeProvider.tsx`).

## 6. 로고와 이미지

- 로고: **정할 것**. 정해지기 전까지 헤더는 서비스명 워드마크(`font-display`)를 쓴다.
- 파비콘: 지금은 Vite 기본 아이콘(`public/favicon.svg`).
- 실제 화면에 쓰는 사진은 **라이선스가 확실한 것만** 쓴다.
- 아이콘은 `lucide-react`를 쓰고 선 두께는 **1.5px**. `App`의 `LucideProvider`가 정하므로 아이콘마다 `strokeWidth`를 주지 않는다. 아이콘 색은 글자 색(`currentColor`)을 따른다.

## 7. 코드에서 쓰는 법

- 색은 의미 토큰 클래스만 쓴다: `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-accent`, `bg-brand` 등. `#333` 같은 값이나 팔레트 클래스(`bg-ink-700`)를 직접 쓰지 않는다 (`pnpm lint`가 막는다).
- 토큰 정의 위치: `src/app/styles/index.css` (`@theme` 팔레트, `:root` 라이트, `.dark` 다크).
- 테마: `useTheme()`으로 현재 테마를 읽거나 바꾼다.
- shadcn 컴포넌트를 들이면 쓰는 토큰이 `index.css`에 있는지 확인한다. `sidebar-*`, `chart-*`, `input`은 없다. 없는 토큰 클래스는 아무 색도 내지 않는다.

## 8. 아직 정할 것

- [ ] 디자인 방향과 레퍼런스 (0장)
- [ ] 팔레트와 브랜드 색 (1.1, 1.2), 대비 표 다시 계산 (1.5)
- [ ] 모서리·그림자 (2.3)
- [ ] 서체와 글자 크기 단계 (3.1, 3.2)
- [ ] 버튼·입력창·카드·링크 모양 (4.1~4.4)
- [ ] 용어 표 (4.7)
- [ ] 모션 시간표 (5장)
- [ ] 로고, 파비콘 (6장)

### 결정 기록

- 2026-12-16: diegesis-labs/FE의 구조를 가져와 프로젝트를 세팅했다. 토큰 구조와 규칙(의미 토큰, 팔레트 차단, 포커스 표시)은 가져오고, 값은 중립 값으로 비워 둔다.
