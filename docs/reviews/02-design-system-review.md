# Review 02: 디자인 시스템 — 토큰과 기본 컴포넌트

- 대상 phase: [02-design-system.md](../phases/02-design-system.md)
- 리뷰 대상: 브랜치 `design/6-design-system`, 기준 커밋 `6f1af7a` (phase의 구현 커밋)
- 리뷰 계획 커밋: `a48a7a6`
- 작성일: 2026-12-16
- 결과: 수정 후 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 32da01a..6f1af7a` (10개 파일, +533 −194)

- `src/app/styles/index.css`: 팔레트(`ink`·`tide`·`danger`), 의미 토큰 라이트·다크, 새 토큰 `brand-soft`·`placeholder`, 글자 스타일 8개, `shadow-float`, `--radius: 6px`, `body` 기본 글자 `text-body`.
- `eslint.config.js`, `scripts/check-guardrails.mjs`: `OUR_PALETTE`에 `tide` 추가, `tide` 걸림 사례와 새 토큰 통과 사례.
- `src/shared/ui/button.tsx`: 알약 모양, 크기 `default`·`sm`·`lg`·`icon`, `brand` 변형과 `xs`·`icon-xs`·`icon-sm`·`icon-lg` 크기 제거.
- `src/shared/ui/input.tsx`, `card.tsx`: shadcn에서 받아 고침.
- `RootLayout`, `Header`: 최대 너비 1280px, 헤더 64px. `HomePage`: 디자인 시스템 견본.
- `docs/design-system.md`: 전체를 다시 씀.
- 계획과 다른 점:
  - 계획에 없던 `Button` 크기 4개(`xs`·`icon-xs`·`icon-sm`·`icon-lg`)를 지웠다. 쓰는 곳이 없었다.
  - `CLAUDE.md`는 고치지 않았다. 틸을 더하면서 `text-brand` 예시가 다시 맞게 됐다.
  - 이 리뷰 중에 사용자가 chat UI(Perplexity형)로 가기로 정했다. phase 02 범위는 그대로 두고 phase 03에서 다룬다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                    | 확인 방법                                                                                            |
| --- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts` 통과           | 명령 실행                                                                                            |
| 2   | `index.css`의 팔레트와 의미 토큰이 phase 표와 같다                                           | `index.css`와 phase "색" 표를 줄마다 대조하는 스크립트                                               |
| 3   | 의미 토큰 조합이 라이트·다크 모두 AA를 넘는다 (글자 4.5, 테두리·링 3)                        | `index.css`를 읽어 대비를 계산하는 스크립트. 예외(라이트 `brand`/`accent`)는 쓰는 곳이 없는지 `grep` |
| 4   | `Button`에 `brand` 변형이 없고, `tide-`가 `index.css` 밖에 없다                              | `grep -rn 'tide-' src`, `button.tsx` 읽기                                                            |
| 5   | `Button`, `Input`, `Card`가 phase 모양을 따르고 `outline-none`·`focus-visible:ring-*`가 없다 | 세 파일 읽기, `pnpm lint`                                                                            |
| 6   | `HomePage` 견본을 라이트·다크에서 열어 깨진 곳이 없다 (포커스 링 포함)                       | 브라우저 확인. 구현 중 headless 브라우저 스크린샷이 안 됐으므로 사용자 확인이 필요하다               |
| 7   | `docs/design-system.md`에 출처(비공식 분석), 원본과 다른 점, 대비 표가 있다                  | 문서 읽기                                                                                            |
| 8   | `package.json`에 새 의존성이 없다                                                            | `git diff 32da01a..6f1af7a -- package.json pnpm-lock.yaml`                                           |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                        | 확인 방법                                                      |
| ------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다, 슬라이스 밖은 `index.ts`로만       | `pnpm lint:fsd`(steiger)                                       |
| 디자인 | 색은 의미 토큰만 쓴다 (hex, 팔레트 직접 사용 없음)                               | `pnpm lint`(가드레일), `grep`                                  |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                  | 완료 기준 6과 같음                                             |
| 접근성 | 입력창에 라벨이 이어져 있고, 오류가 `aria-invalid`·`aria-describedby`로 이어진다 | `HomePage.tsx` 읽기                                            |
| 접근성 | 페이지에 `h1`이 하나다 (`focus-on-navigate`가 의존)                              | `HomePage.tsx` 읽기                                            |
| 접근성 | 아이콘 버튼에 `aria-label`이 있다                                                | `ThemeToggle.tsx` 읽기                                         |
| 상태   | 해당 없음 (서버 데이터를 쓰는 화면 없음)                                         | –                                                              |
| 보안   | 새 의존성 없음, 비밀값 없음                                                      | diff 검색                                                      |
| 출처   | OpenAI 로고·이름·서체를 화면에 쓰지 않는다. DESIGN.md 파일을 레포에 넣지 않았다  | `grep -rni openai src public index.html`, `git ls-files`       |
| TDD    | TDD 대상(`src/`의 `.ts`)을 바꾸지 않았다                                         | `git diff --name-only 32da01a..6f1af7a -- 'src/**/*.ts'`       |
| 절차   | phase 문서가 최신 결정과 맞는다 (회의록은 사람이 확인)                           | 대화의 결정(기준 OpenAI, 포인트 틸, chat UI는 phase 03)과 대조 |

### 1.4 이번 변경에서 특히 볼 것

- `Button`에서 지운 크기·변형을 쓰는 곳이 남지 않았는지 (`ThemeToggle`의 `size="icon"`, `ErrorState`·`NotFoundPage`·`RouteErrorPage`의 `outline`·`link`).
- `link` 변형에 `rounded-none`을 더했다. 기본 클래스의 `rounded-full`과 둘 다 붙어도 `cn`(tailwind-merge 없이 합침)에서 의도대로 되는지.
- `Card`의 `CardTitle`이 `div`라서, 견본처럼 안에 `h3`를 넣었을 때 제목 순서(`h1` → `h2` → `h3`)가 맞는지.
- `text-*` 토큰과 Tailwind 기본 `text-sm` 등이 같이 남아 있다. 새 코드가 섞어 쓰지 않는지 (`grep -rn 'text-\(xs\|sm\|base\|lg\|xl\|[2-9]xl\)' src`).
- 다크 `control-border`(`ink-600`)가 `bg-muted`(`ink-900`) 위 입력창 경계로 3:1을 넘는지.

### 1.5 확인 결과

리뷰 중 고친 커밋(`1c38659`~`53f56f7`)까지 반영한 결과다.

완료 기준:

| #   | 결과                                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 통과: lint(가드레일 57개 사례)·typecheck·build·test 16개·test:scripts 188개, `check:process` 통과                                                                |
| 2   | 통과: 스크립트로 대조. 팔레트 20개 일치, 의미 토큰 22행 라이트·다크 일치                                                                                         |
| 3   | 통과: 스크립트로 `index.css`에서 계산. 기준 미달은 라이트 `brand`/`accent` 4.42 하나이고 계획의 예외다. `bg-accent` 위에 `text-brand`를 쓰는 곳은 없다           |
| 4   | 통과: `tide-`는 `index.css` 밖에 없다. `button.tsx`에 `brand` 변형이 없다 (주석에만 이름이 나옴)                                                                 |
| 5   | 통과 (수정 후): 모양은 계획대로이고 `outline-none`·`focus-visible:ring-*`·`shadow-*` 없음. 다만 런타임에 글자 크기 클래스가 지워지는 버그가 있었다 (발견 사항 1) |
| 6   | 통과 (사용자 확인): 3절 참고                                                                                                                                     |
| 7   | 통과: 출처, "Third-party analysis, not affiliated with OpenAI", 원본과 다른 점, 실제 값 대비 표가 있다                                                           |
| 8   | 통과: `package.json`, `pnpm-lock.yaml` 변경 없음                                                                                                                 |

공통 확인 항목:

| 영역   | 결과                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FSD    | 통과: steiger 문제 없음. `shared/ui` → `../lib/utils`는 같은 레이어의 세그먼트끼리라 허용                                                                    |
| 디자인 | 통과: 가드레일 lint 통과. 리뷰 중 기존 화면의 Tailwind 기본 크기(`text-3xl`, `text-sm`)를 글자 스타일 토큰으로 바꿨다 (발견 사항 3)                          |
| 접근성 | 통과: 견본 입력창 3개 모두 `label htmlFor`, 오류 입력창은 `aria-invalid`·`aria-describedby`. `h1` 1개, `h2` 3개, `h3` 3개 순서. `ThemeToggle`에 `aria-label` |
| 보안   | 통과: 새 의존성 없음, 비밀값 없음                                                                                                                            |
| 출처   | 통과: 화면·`public`·`index.html`에 OpenAI 이름·로고 없음 (`index.css` 주석의 출처 표기뿐). DESIGN.md 파일은 레포에 없다                                      |
| TDD    | 통과: 구현 단계에서 TDD 대상 `.ts`를 바꾸지 않았다. 리뷰 수정(`shared/lib/utils.ts`)은 예외 목록에 있지만 RED 커밋(`1c38659`)을 먼저 뒀다                    |
| 절차   | 통과: 기준 OpenAI(getdesign.md), 포인트 틸, chat UI는 phase 03 — 대화의 결정과 phase 문서가 같다                                                             |

1.4 결과:

- 통과: 지운 크기·변형(`xs`, `icon-xs`, `icon-sm`, `icon-lg`, `brand`)을 쓰는 곳이 없다.
- 통과: `link` 변형의 `rounded-none`은 `cn`(tailwind-merge 호환)이 `rounded-full`을 지우고 남긴다. 빌드 CSS에서도 `rounded-none`이 뒤에 있다.
- 통과: 견본 카드의 `CardTitle` 안 `h3`는 `h2` 섹션 아래에 있어 순서가 맞다.
- 수정: Tailwind 기본 크기가 3곳 남아 있었다 (발견 사항 3).
- 통과: 다크 `control-border`/`muted` 3.62, 라이트 3.59.

## 2. 발견 사항

| #   | 심각도 | 위치                                                        | 내용                                                                                                                                                                                                                                                                           | 조치                                                                                                                                                                           |
| --- | ------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 높음   | `src/shared/ui/button.tsx:3`, `input.tsx:2`, `card.tsx:2`   | `cn` 패키지(tailwind-merge 호환)가 모르는 `text-*`를 색으로 봐서, `text-label`·`text-body`·`text-h2` 같은 글자 크기 토큰을 색 클래스와 함께 쓰면 지운다. 버튼이 14px이 아니라 16px로, 입력창·카드 글자도 크기 없이 그려진다. 빌드 CSS에는 클래스가 있어 CSS 검사로는 안 보였다 | 고침: RED `1c38659`(`src/shared/lib/utils.test.ts`) → `6393300` `shared/lib/utils.ts`에서 `createCn`으로 글자 크기·그림자 토큰을 알려 주고, 컴포넌트가 이 `cn`을 쓰게 함       |
| 2   | 중간   | `eslint.config.js`                                          | shadcn CLI가 받은 컴포넌트마다 `import { cn } from 'cn'`을 넣어서 1번이 다시 생긴다                                                                                                                                                                                            | 고침: `9199d6b` `cn` 패키지 직접 import 금지(가드레일 사례 4개), `ab50146` `CLAUDE.md`·`docs/guardrails.md`에 규칙. 설치 명령도 고정 버전을 쓰는 `pnpm exec shadcn add`로 바꿈 |
| 3   | 낮음   | `NotFoundPage.tsx`, `RouteErrorPage.tsx`, `error-state.tsx` | 새 글자 스타일 대신 Tailwind 기본 크기(`text-3xl`, `md:text-4xl`, `text-sm`)를 썼다. 오류 화면 제목이 견본 `h1`과 크기가 달랐다                                                                                                                                                | 고침: `53f56f7` `text-h1 font-semibold`, `text-body`. `ErrorState`에 카드 모서리(`rounded-lg`)                                                                                 |
| 4   | 낮음   | `eslint.config.js` 메시지                                   | 색 가드레일 메시지가 옛 문서 절(`design-system.md 1.5`)을 가리켰다. 의미 토큰은 이제 1.3절                                                                                                                                                                                     | 고침: `9199d6b`                                                                                                                                                                |

## 3. 확인 못 한 것

- 완료 기준 6 (라이트·다크 화면, 포커스 링): headless 브라우저(Brave)가 이 환경에서 디스플레이 오류로 스크린샷을 만들지 못했다. 대신 빌드 CSS에 새 클래스가 생기는지, `cn`이 클래스를 남기는지를 테스트로 확인했다. 사람이 `pnpm dev`로 첫 화면을 라이트·다크에서 보고 Tab으로 포커스 링을 확인해야 한다. 확인하면 이 절에 결과를 덧붙인다.
  - 2026-12-16 추가: 사용자가 `pnpm dev`(localhost:5199)로 첫 화면을 확인하고 진행을 승인했다 (대화). Claude는 화면을 직접 보지 못했다.

## 4. 결론

수정 후 통과. 리뷰에서 글자 크기가 런타임에 사라지는 버그(높음)를 찾아 테스트와 lint로 막았다. 화면 확인(완료 기준 6)은 사용자가 했다. chat UI(Perplexity형)는 phase 03에서 한다.
