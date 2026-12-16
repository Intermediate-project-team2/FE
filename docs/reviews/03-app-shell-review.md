# Review 03: 앱 틀과 첫 화면 (chat UI 1/2)

- 대상 phase: [03-app-shell.md](../phases/03-app-shell.md)
- 리뷰 대상: 브랜치 `feat/8-app-shell`, 기준 커밋 `06946ee` (phase의 구현 커밋)
- 리뷰 계획 커밋: `46da343`
- 작성일: 2026-12-16
- 결과: 수정 후 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff d583f15..06946ee`

- `entities/thread`: 타입, 쿼리 키, `threadListQuery`·`threadQuery`·`createThread`, 기록 한 줄 `ThreadNavLink`.
- `features/ask-question`: `normalizeQuestion`(공백·빈 질문·1000자), `isSubmitKey`(Enter·Shift·조합 중), `AskQuestionForm`(질문창, 새 대화 mutation, 예시 질문).
- `widgets/app-sidebar`: 데스크톱 사이드바, 모바일 위쪽 막대와 서랍, 대화 기록 상태. `widgets/header` 삭제.
- `pages/home`(첫 화면), `pages/thread`(대화 화면 자리), `app/router`(라우트), `app/layouts/RootLayout`(앱 틀).
- `app/mocks`: 대화 목 API 3개, `localStorage` 저장소, 시나리오.
- `shared/ui`: `sheet`, `skeleton` (shadcn에서 받아 고침). `shared/config/routes`: `thread(id)`.
- `app/app-flow.test.tsx`: 계획에 없던 통합 테스트 (phase 변경 기록에 있음).
- 문서: `architecture.md` 2·3장, `design-system.md` 4.8.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                             | 확인 방법                                                               |
| --- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | `pnpm lint`, `typecheck`, `build`, `test`, `test:scripts` 통과        | 명령 실행 (`pipefail`)                                                  |
| 2   | 첫 화면 질문 → `/threads/:id` 이동, 제목 표시, 기록 맨 위에 선택 상태 | 통합 테스트 "Enter로 보내면…", 코드 읽기                                |
| 3   | 예시 질문 칩 → 같은 흐름                                              | 통합 테스트 "예시 질문을 누르면…"                                       |
| 4   | Enter 보내기, Shift+Enter 줄바꿈, 조합 중 Enter 무시, 빈 질문 안 보냄 | `submit-key.test.ts`, `normalize-question.test.ts`, 통합 테스트         |
| 5   | 시나리오 `empty`·`error`·`ask-error`, 없는 대화가 표대로 보인다       | 통합 테스트 4개, phase "화면과 상태" 표와 코드 대조                     |
| 6   | 모바일 390px에서 서랍이 열리고 Esc·대화 선택으로 닫힌다               | 코드 읽기(`Sheet` open 상태, `onNavigate`). 브라우저 확인은 사람이 한다 |
| 7   | 키보드만으로 새 질문, 기록 이동, 질문 보내기                          | 코드 읽기(모두 링크·버튼·`textarea`), 통합 테스트(키 입력)              |
| 8   | 틸은 선택된 기록과 포커스 링에만                                      | `grep -rn 'brand' src --include=*.tsx`                                  |
| 9   | `architecture.md` 3장에 API 가정, BE와 합의할 것, 목 시나리오         | 문서 읽기                                                               |
| 10  | 새 의존성 없음                                                        | `git diff d583f15..06946ee -- package.json pnpm-lock.yaml`              |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                     | 확인 방법                                 |
| ------ | --------------------------------------------------------------------------------------------- | ----------------------------------------- |
| FSD    | 레이어 방향, 슬라이스 간 import 없음, Public API로만 import                                   | `pnpm lint:fsd`, import 검색              |
| 디자인 | 색은 의미 토큰만, `cn`은 `shared/lib/utils`, 받은 shadcn 코드에 `outline-none`·링·그림자 없음 | `pnpm lint`, `grep`                       |
| 디자인 | 라이트/다크 대비: 선택된 기록(`text-brand` / `bg-brand-soft`), 사이드바 `bg-muted` 위 글자    | 대비 계산 (design-system 1.5 표)          |
| 접근성 | 페이지마다 `h1` 하나, 제목 순서, `nav` 이름, 서랍 제목, 질문창 라벨, 오류 `role="alert"`      | 코드 읽기                                 |
| 상태   | 불러오는 중·빈 상태·에러가 기록과 대화 화면에 있다                                            | 코드 읽기, 통합 테스트                    |
| 보안   | 새 의존성 없음, 비밀값 없음, `dangerouslySetInnerHTML` 없음                                   | diff 검색                                 |
| TDD    | TDD 대상 `.ts`마다 대응 테스트, RED 커밋이 구현보다 먼저이고 바라던 이유로 실패               | `check:process` 검사 7·8, RED 커밋 읽기   |
| TDD    | RED 뒤 테스트를 고친 곳(`thread-queries.test.ts` 헬퍼)이 검사 내용을 바꾸지 않았다            | `git diff e035603 24a8ac3 -- '*.test.ts'` |
| 절차   | phase 문서가 최신 결정과 맞는다 (chat UI Perplexity형, 03/04 분리, API는 목)                  | 대화의 결정과 대조                        |

### 1.4 이번 변경에서 특히 볼 것

- `AskQuestionForm`의 `onSuccess`가 기록 무효화(`invalidateQueries`)를 기다린 뒤 이동한다. 기록을 다시 받는 시간만큼 이동이 늦어지지 않는지.
- 보내는 중 두 번 보내기(Enter 연타, 예시 칩 연타)가 막히는지.
- 서랍 안 기록 링크를 누르면 서랍이 닫히고, 지금 대화를 다시 눌러도 문제없는지.
- 목 저장소가 `localStorage`를 못 쓸 때(시크릿 모드 등) 견본으로 대신하는지.
- `MAX_QUESTION_LENGTH`가 FE(`features/ask-question`)와 목(`app/mocks/handlers.ts`)에 따로 있다. 둘이 어긋날 위험.
- 통합 테스트가 모듈을 새로 불러오는 방식(`vi.resetModules`)이 다른 테스트에 영향을 주지 않는지.

### 1.5 확인 결과

리뷰 중 고친 커밋(`c084107`, `a1d646e`)까지 반영한 결과다.

완료 기준:

| #   | 결과                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 통과: lint(가드레일 57개)·typecheck·build·test 43개(통합 8개)·test:scripts 188개, `check:process` 통과. `pipefail`로 돌렸다                   |
| 2   | 통과: 통합 테스트가 이동, `h1` 제목, 기록 맨 위 항목의 `aria-current="page"`를 확인한다                                                       |
| 3   | 통과: 통합 테스트                                                                                                                             |
| 4   | 통과: 단위 테스트(조합 중 `isComposing`·`keyCode 229` 포함)와 통합 테스트(빈 Enter, Shift+Enter)                                              |
| 5   | 통과: `empty`·`error`·`ask-error`·404 통합 테스트. 문구와 동작이 phase 표와 같다                                                              |
| 6   | 부분 확인: 코드상 `Sheet`의 `open`을 기록 링크 `onClick`이 닫고, Esc·바깥 누르기는 Radix Dialog가 닫는다. 390px 브라우저 확인은 못 했다 (3절) |
| 7   | 통과: 새 질문은 링크, 기록은 `NavLink`, 질문창은 `textarea`와 `type="submit"` 버튼이라 모두 Tab으로 닿는다. 통합 테스트가 키 입력으로 보낸다  |
| 8   | 통과: `brand`는 `ThreadNavLink`의 선택 상태에만 있다. 포커스 링은 전역 `ring`                                                                 |
| 9   | 통과: 대화 API 표, 목 시나리오 표, BE와 합의할 것 2줄 추가                                                                                    |
| 10  | 통과: `package.json`, `pnpm-lock.yaml` 변경 없음                                                                                              |

공통 확인 항목:

| 영역   | 결과                                                                                                                                                                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 통과: steiger 문제 없음. `widgets/app-sidebar` → `features/theme-toggle`·`entities/thread`, `features/ask-question` → `entities/thread`, 모두 Public API               |
| 디자인 | 통과: 가드레일 lint 통과. `sheet`·`skeleton`에 `outline-none`·자체 링·그림자·`cn` 패키지 import 없음                                                                   |
| 디자인 | 통과: 선택된 기록 `text-brand`/`bg-brand-soft` 라이트 4.90·다크 8.73. 사이드바 `bg-muted` 위 `muted-foreground` 8.06·7.11 (design-system 1.5)                          |
| 접근성 | 통과: 페이지마다 `h1` 1개. 사이드바 "최근"은 `nav`의 `aria-labelledby` 이름표라 제목 순서가 안 꼬인다. 서랍 제목 `sr-only` "메뉴", 질문창 `label`, 오류 `role="alert"` |
| 상태   | 통과: 기록(불러오는 중·빈·실패+다시 시도), 대화(뼈대·404·실패+다시 시도)                                                                                               |
| 보안   | 통과: 새 의존성·비밀값·`dangerouslySetInnerHTML` 없음. `localStorage`는 목에서만 쓴다                                                                                  |
| TDD    | 통과: TDD 대상 `thread-queries.ts`·`normalize-question.ts`·`submit-key.ts` 모두 같은 폴더에 테스트. RED `e035603`·`f392a34`는 모듈이 없어서 실패 (검사 8 통과)         |
| TDD    | 통과: RED 뒤 `thread-queries.test.ts`는 헬퍼만 바꿨다 (`fetchWith` → `newClient().fetchQuery`, 타입 오류 때문). 검사하는 값은 같다                                     |
| 절차   | 통과: chat UI Perplexity형, 03/04 분리, API는 목 — 대화의 결정과 phase 문서가 같다                                                                                     |

1.4 결과:

- 수정: 질문을 보낸 뒤 기록을 다시 받을 때까지 기다렸다가 이동했다 (발견 사항 1).
- 통과: 연타해도 대화는 하나만 생긴다. 회귀 테스트를 더했다 (`c084107`). `send`가 `ask.isPending`을 보고, 버튼은 `aria-disabled`라 누를 수 없다.
- 통과: 서랍 안 링크는 `onNavigate`로 닫는다. 지금 대화를 다시 눌러도 같은 주소로 가서 문제없다.
- 통과: 목 저장소는 `localStorage`를 못 쓰면 견본 대화로 대신하고, 저장 실패는 무시한다.
- 그대로 둠: 질문 최대 길이가 FE와 목에 따로 있다 (발견 사항 2).
- 통과: `vi.resetModules`는 `app-flow.test.tsx` 안에서만 쓴다. Vitest는 테스트 파일마다 모듈을 따로 두어 다른 파일에 영향이 없다.

## 2. 발견 사항

| #   | 심각도 | 위치                                                                              | 내용                                                                                                                                                        | 조치                                                                                                                       |
| --- | ------ | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | 낮음   | `src/features/ask-question/ui/AskQuestionForm.tsx:36`                             | 새 대화를 만든 뒤 `await invalidateQueries`로 기록을 다시 받을 때까지 기다렸다가 이동했다. 목 기준 300ms, 실제 BE에서는 기록 응답 시간만큼 화면 전환이 늦다 | 고침: `a1d646e` 기록은 뒤에서 받고 바로 이동                                                                               |
| 2   | 낮음   | `app/mocks/handlers.ts:10`, `features/ask-question/model/normalize-question.ts:2` | 질문 최대 길이 1000이 두 곳에 있다. 목은 BE 흉내라 FE 상수를 import 하지 않는 편이 맞다                                                                     | 그대로 둠: BE와 합의하면 FE 상수만 맞추고 목은 BE 값을 따른다 (`architecture.md` "BE와 합의할 것"에 질문 길이 제한이 있다) |

## 3. 확인 못 한 것

- 완료 기준 6의 브라우저 확인(390px에서 서랍 열고 닫기)과 다크 모드 화면: 이 환경에서는 브라우저로 볼 수 없다. 흐름은 통합 테스트로, 대비는 계산으로 대신 확인했다. 개발 서버(목 켬, `localhost:5199`)를 띄워 두었고 사용자가 진행을 승인했다 (2026-12-16, 대화). 사용자가 브라우저로 직접 확인했는지는 대화에 없어서 확인된 것으로 적지 않는다.

## 4. 결론

수정 후 통과. 질문 후 화면 전환이 기록 갱신을 기다리던 것을 고쳤고, 연타 회귀 테스트를 더했다. 대화 화면은 자리만 있어서 질문 후 답이 안 보이는 상태다. phase 04(답변 화면)가 이어서 채운다.
