# Review 03: 앱 틀과 첫 화면 (chat UI 1/2)

- 대상 phase: [03-app-shell.md](../phases/03-app-shell.md)
- 리뷰 대상: 브랜치 `feat/8-app-shell`, 기준 커밋 `06946ee` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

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

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
