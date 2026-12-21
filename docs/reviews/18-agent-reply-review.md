# Review 18: 에이전트 실제 답변 맞추기 (BE #23, 나라장터 기준 마감)

- 대상 phase: [18-agent-reply.md](../phases/18-agent-reply.md)
- 리뷰 대상: 브랜치 `feat/40-agent-reply`, 기준 커밋 `52fb996` (RED `a6c7bb8`, 구현 `6663554`, 문서 `a7acbb7`)
- 리뷰 계획 커밋:
- 작성일: 2026-12-21
- 결과:

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 84327fc..52fb996`

- `entities/document`
  - `model/types.ts`: `DocumentMetadataDto.deadline_source`, `DocumentMetadata.deadlineSource`, `SummaryItem.note`.
  - `api/document-queries.ts`: `deadlineSource: dto.deadline_source ?? null`.
  - `lib/notice-summary.ts`: `deadlineNote` — 마감이 있고 `deadlineSource === '나라장터'`면 `'나라장터 기준'`. 예산·사업기간은 `note: null`.
- `entities/conversation/model/types.ts`: `StatusEventDto.step`에서 `summary`를 뺌(6종), 주석.
- `pages/conversation/ui/DocumentSummary.tsx`: `SummaryList`의 `dt`에서 쪽 링크 뒤에 `note`(`text-caption text-muted-foreground` `span`).
- `app/mocks`
  - `agent-replies.ts`(새): PR #23 본문의 실제 답변 9건. 질문 글자가 같을 때만(`Object.hasOwn`).
  - `answers.ts`: `answerFor`가 실제 답변을 먼저 본다. 계약 예시 citation을 PR #23대로(Case 3·4 quote, Case 5 page 3·4·quote, Case 7 quote). 진행 문구 6개(`analyze` 3번 반복, `verify` 없음).
  - `conversations.ts`: 견본 대화 예산 답의 quote.
  - `documents.ts`: R052(`deadline_source: 나라장터`, `deadline_page: null`).
  - `handlers.ts`: 주석만.
- 테스트
  - `document-queries.test.ts`: Case 1·2에 `deadlineSource`, 나라장터·키 빠짐.
  - `notice-summary.test.ts`: 모든 항목에 `note`, 나라장터 기준, 붙이지 않는 경우(마감 없음·출처 null·모르는 값).
  - `app-flow.test.tsx`: Case 5 page null 테스트를 TC-AGT-04(표 칸 알약 4개, quote)로 바꿈, TC-AGT-11(출처 없음), R052 요약 보기(지난 대화에 page null 출처를 넣어 엶), R023에 "나라장터 기준" 없음. 구현 커밋에서 Case 3 출처 줄 낭독기 이름에 quote를 더함.
- 문서: `architecture.md`(SSE step 6종, 10번 `deadline_source`, `note`, 목 설명·실제 답변 질문 9개, 합의 체크리스트), `design-system.md` 4.8·결정 기록.
- 계획과 다른 점
  - 계획에 지난 message 조회를 12번으로 잘못 적었다(9번). phase 변경 기록에 남기고 고쳤다.
  - 기존 통합 테스트 하나(Case 3 출처 줄 이름)를 구현 커밋에서 고쳤다. 목 Case 3에 quote가 붙어서다(phase 변경 기록).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                                                   | 확인 방법                                                                                                                    | 결과 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과                                               | 명령 실행, `check:process`는 PR 설명 파일로                                                                                  |      |
| 2   | 요약 보기에서 나라장터 마감(R052)은 제출마감 옆에 "나라장터 기준"이 보이고 쪽 링크가 없다. 문서 마감(R023)은 지금처럼 쪽 링크다                                             | 단위·통합 테스트 읽기, Playwright(목 5174) R052·R023 글자와 스크린샷                                                         |      |
| 3   | 목에서 PR #23 실제 답변 9건이 질문 그대로 나오고, 표·굵게·목록, 표 칸과 문장 끝의 출처 알약(`[1][2]` 포함), 출처 목록의 quote가 보인다. citation 없는 답은 출처 목록이 없다 | Playwright로 9개 질문을 한 대화에서 차례로 보내 답마다 `strong`·`li`·`table`·알약·출처 줄 수를 기록. PR #23 본문과 글자 대조 |      |
| 4   | 목의 진행 문구가 같은 단계를 반복해도 화면이 깨지지 않는다                                                                                                                  | Playwright `MutationObserver`로 보이는 진행 문구가 바뀌는 순서 기록                                                          |      |
| 5   | 1440 라이트·390 다크에서 실제 답변의 표가 넘치지 않거나(넘치면 phase 07의 가로 스크롤), "나라장터 기준"이 한 줄에 들어간다                                                  | Playwright 표 `scrollWidth`·감싼 칸 폭, 페이지 가로 넘침, "나라장터 기준" 높이, 스크린샷                                     |      |
| 6   | 실제 BE(PR #23) 확인: key를 받으면 PR #23 FE 체크리스트 6개. 받지 못하면 "확인 못 함"                                                                                       | 8081 상태 확인. key가 없으면 3절에 적는다                                                                                    |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                      | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint`(steiger), diff의 import 읽기                                                       |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 같음                                                                                           |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 같음                                                                                           |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | diff `grep`                                                                                    |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 스크린샷(1440 라이트, 390 다크)                                                                |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | "나라장터 기준"(`text-muted-foreground`) 라이트·다크 대비 계산, Tab이 멈추지 않는지 기록       |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | 바뀐 화면은 요약 항목 글자 하나뿐. 받는 중·실패는 phase 17 그대로인지 코드로                   |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | `package.json`·`pnpm-lock.yaml` diff                                                           |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색(OpenAI key, BE 리뷰 계정)                                                            |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | `a6c7bb8` diff 읽기                                                                            |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | `a6c7bb8`에서 실패 목록                                                                        |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 테스트 읽기: 마감 없음, 출처 null·모르는 값, `deadline_source` 키 빠짐, 쪽과 note가 둘 다 있음 |      |

### 1.4 이번 변경에서 특히 볼 것

- **BE PR #23이 머지 전이다.** 이 FE가 먼저 `main`에 들어가면 develop BE(mock 그래프, `db85df9`)에서 달라지는 것이 있는지. develop 10번이 이미 `deadline_source`를 주는지 확인한다.
  - 결과:
- **실제 답변은 질문 글자가 같을 때만 나온다.** FE가 질문을 보내기 전에 다듬는다면(앞뒤 공백 등) 목이 받는 글자가 달라 견본 답이 안 나올 수 있다. `normalize-question`을 읽는다.
  - 결과:
- **출처 줄의 낭독기 이름.** 이제 거의 모든 근거에 quote가 붙어 출처 줄 이름이 "… · 12쪽“사업예산: …”"처럼 쪽과 인용이 붙어 읽힌다(통합 테스트의 이름에 띄어 쓰기가 없음). 실제 브라우저의 접근성 트리에서 어떻게 읽히는지 본다. phase 08부터 있던 모양이라 이 phase에서 고칠지 정한다.
  - 결과:
- **`note`와 쪽 링크가 둘 다 있는 경우.** 계약상 나라장터 마감은 쪽이 없지만, 둘 다 오면 쪽 알약 다음에 글자가 붙는다(계획). 줄이 넘치지 않는지.
  - 결과:
- **진행 문구 타입을 좁힌 것.** `summary`를 비교하는 코드가 남았는지(`grep`). 실제 BE가 계약 밖 step을 보내도 그대로 보이는지(`send-message.test.ts`의 `write`).
  - 결과:
- **목 진행 문구 수가 5 → 6.** `answering` 시나리오의 run 시간(`STATUS_STEPS.length`)과 `agent-fail`(`slice(0, 2)`)이 그대로 맞는지.
  - 결과:

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
