# Review 02: 디자인 시스템 — 토큰과 기본 컴포넌트

- 대상 phase: [02-design-system.md](../phases/02-design-system.md)
- 리뷰 대상: 브랜치 `design/6-design-system`, 기준 커밋 `6f1af7a` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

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

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
