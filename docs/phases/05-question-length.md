# Phase 05: 질문 길이 제한 없애기

- 상태: 완료
- 선행 phase: [03 앱 틀과 첫 화면](03-app-shell.md) (완료)
- 관련 이슈: #11
- 브랜치: `fix/11-question-length`
- 계획 커밋: `872f54c`
- 구현 커밋: `fff300c`
- 리뷰 문서: [05-question-length-review.md](../reviews/05-question-length-review.md) (리뷰 단계에서 작성)

## 목표

질문창이 질문 길이를 막지 않는다. 너무 긴 질문은 BE가 422로 거절하고, 질문창은 BE가 보낸 이유(`message`)를 그대로 보여 준다.

## 배경

- 사용자 결정 (2026-12-16)
  - FE는 질문 길이를 제한하지 않는다. 컨설턴트가 공고 문단을 붙여 넣고 묻는 경우가 많아서 1000자는 금방 넘는다.
  - 1000자는 phase 03에서 BE가 없을 때 FE가 임의로 정한 값이었다 (`normalize-question.ts` 주석 "BE와 합의하면 바꾼다").
- BE API 계약 초안 (`Intermediate-project-team2/team2-rfp-insight#9`의 `docs/API.md`)에 FE 리뷰로 남긴 내용
  - 상한은 BE가 모델 컨텍스트 기준으로 넉넉하게 정하고 계약에 적는다.
  - 넘으면 `422 { code: "INVALID_INPUT", message: "질문은 N자까지 보낼 수 있습니다" }`처럼 이유를 `message`에 담는다. FE는 그 `message`를 보여 준다.
  - 계약의 422 형식은 `{ code, message }`이고, `message`는 화면에 그대로 표시할 수 있다.
- 지금 문제
  - 1000자를 넘기면 보내기 버튼만 회색이 되고 이유를 알려 주지 않는다.
  - 보내기가 실패하면 원인과 상관없이 "질문을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요."가 나온다. 입력 문제(422)여도 다시 시도하라고 안내한다.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 질문 길이에 대해 회의에서 따로 정한 것은 전달받지 않았다 (사용자가 추가 결정 없이 승인, 2026-12-16).
- 번호: [04 BE API 계약에 맞춘 대화 흐름](04-conversation-api.md)이 이미 시작됐다(이슈 #10, 브랜치 `feat/10-answer-view`). 시작한 phase의 번호는 바꾸지 않으므로 이 phase는 05다. 04와 상관없이 `main`에서 따로 브랜치를 딴다.

## 범위

### 하는 것

- `normalizeQuestion`에서 길이 검사를 빼고 `MAX_QUESTION_LENGTH`를 지운다. 빈 질문만 막는다.
- `describeError`에 422 규칙을 더한다: 다시 시도해도 안 되는 에러이고, BE 형식이면 BE `message`를 설명으로 쓴다.
- 질문창 실패 문구의 뒤 문장을 `describeError`의 설명으로 만든다. 500·네트워크 실패는 지금 문구와 같고, 422는 BE `message`가 보인다.
- 목 API: 1000자 제한을 지우고, 빈 질문은 계약대로 `422 INVALID_INPUT`으로 바꾼다. BE 상한을 흉내 내는 시나리오 `ask-invalid`를 더한다.
- 문서: `architecture.md` 3장의 API 가정·목 시나리오·"BE와 합의할 것"을 고친다.

### 하지 않는 것

- 대화 API를 BE 계약(`/conversations`, SSE 등)으로 바꾸는 것. 계약이 확정되면 따로 phase를 연다.
- 글자 수 표시나 길이 경고. 상한은 BE가 정하고 FE는 숫자를 모른다.
- 질문을 고치면 실패 문구를 지우는 동작. 지금처럼 다음에 보낼 때까지 남는다.
- 422 외의 상태(400, 413 등) 처리. 계약의 입력 오류는 422 하나다.
- 04(답변 화면)가 만들 후속 질문창. 04가 먼저 머지되면 같은 규칙(길이 제한 없음, 422 이유 표시)이 후속 질문에도 맞는지 확인만 한다.

## 설계

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트 | 만들거나 바꿀 것                                                   |
| -------- | -------------- | -------- | ------------------------------------------------------------------ |
| shared   | –              | api      | `describeError`에 422 규칙                                         |
| features | `ask-question` | model    | `normalizeQuestion`에서 길이 검사 삭제, `MAX_QUESTION_LENGTH` 삭제 |
| features | `ask-question` | ui       | 실패 문구 뒤 문장을 `describeError(ask.error).description`으로     |
| app      | –              | mocks    | 길이 제한 삭제, 빈 질문 422, 시나리오 `ask-invalid`                |

### API

경로와 본문은 phase 03 가정(`POST /api/threads { question }`) 그대로 둔다. 에러만 BE 계약 초안에 맞춘다.

| 경우              | 지금                   | 바꾼 뒤                                                    |
| ----------------- | ---------------------- | ---------------------------------------------------------- |
| 빈 질문           | `400 INVALID_QUESTION` | `422 INVALID_INPUT` "질문을 입력해 주세요."                |
| 1000자 넘음       | `400 INVALID_QUESTION` | 거절하지 않음                                              |
| BE 상한 넘음 (목) | –                      | 시나리오 `ask-invalid`에서 `422 INVALID_INPUT` + 이유 문장 |

### 화면과 상태

| 상태                  | 보이는 것                                                            |
| --------------------- | -------------------------------------------------------------------- |
| 긴 질문 (예: 2000자)  | 보내기 버튼이 켜져 있고, 보내면 지금과 같이 새 대화로 이동한다       |
| 422 (BE 형식)         | "질문을 보내지 못했습니다. {BE message}"                             |
| 422 (BE 형식이 아님)  | "질문을 보내지 못했습니다. 입력한 내용을 확인해 주세요."             |
| 500, 네트워크 실패 등 | 지금과 같음: "질문을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요." |

질문창은 앞 문장 "질문을 보내지 못했습니다."를 고정으로 두고, 뒤에 `describeError(ask.error).description`만 붙인다. 네트워크 실패에서 `describeError`의 제목은 "서버에 연결하지 못했습니다"라서 제목을 쓰면 지금 문구가 바뀌기 때문이다. 설명은 500·네트워크 실패 모두 "잠시 뒤 다시 시도해 주세요."라서 지금과 같다.

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                      | 테스트 파일                                                  | RED에서 실패할 이유                     |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------- |
| 아주 긴 질문(10만 자)도 앞뒤 공백만 지우고 그대로 받는다. 기존 "최대 길이" 테스트 2개는 지운다 | `src/features/ask-question/model/normalize-question.test.ts` | 1000자 넘으면 `null`을 돌려준다         |
| 422 + BE 형식이면 BE `message`가 설명, `retryable: false`                                      | `src/shared/api/describe-error.test.ts`                      | 422가 기본 규칙(다시 시도)으로 간다     |
| 422 + BE 형식이 아니면 "입력한 내용을 확인해 주세요.", `retryable: false`                      | `src/shared/api/describe-error.test.ts`                      | 위와 같음                               |
| (통합) 1001자 질문을 붙여 넣고 보내면 새 대화로 이동한다                                       | `src/app/app-flow.test.tsx`                                  | 보내기 버튼이 꺼져 있어 이동하지 않는다 |
| (통합) 시나리오 `ask-invalid`에서 BE `message`가 alert에 보인다                                | `src/app/app-flow.test.tsx`                                  | 목에 시나리오가 없고 고정 문구가 나온다 |

- 통합 테스트(`.tsx`)는 TDD 대상이 아니지만, 화면 동작을 확인하는 테스트라 같은 RED 커밋에 넣는다.
- 위 테스트를 한 번에 쓰고 실패를 확인한 뒤 `test(ask-question): RED — 질문 길이 제한 없음, 422 이유 표시`로 커밋한다.

## 작업 단계

- [x] 1. 테스트 계획의 테스트를 쓰고, `pnpm test`로 실패 이유를 확인한 뒤 RED 커밋
- [x] 2. `normalizeQuestion` 길이 검사 삭제, `describeError` 422 규칙 (`fix`)
- [x] 3. 질문창 실패 문구를 `describeError`로, 목 API 바꾸기 (`fix`)
- [x] 4. `architecture.md` 3장: API 가정 표, 목 시나리오 표, "BE와 합의할 것"의 질문 길이 항목 (`docs`)
- [x] 5. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] `src/`에 `MAX_QUESTION_LENGTH`와 1000자 제한이 없다 (`grep -rn "MAX_QUESTION_LENGTH\|1000" src`).
- [x] 목 API로: 2000자 질문을 보내면 새 대화로 이동한다.
- [x] 목 시나리오 `ask-invalid`에서 질문을 보내면 BE `message`가 실패 문구에 보이고, 질문은 입력창에 남는다.
- [x] 시나리오 `ask-error`(500)의 실패 문구는 지금과 같다.
- [x] `architecture.md` 3장의 API 가정·목 시나리오·"BE와 합의할 것"이 바뀐 동작과 맞다.
- [x] 새 의존성이 없다.

## 위험과 열린 질문

1. **BE가 상한을 안 두면** 모델 입력 한도를 넘는 질문이 `AGENT_FAILED`로 끝나 사용자가 이유를 모른다. BE PR(`team2-rfp-insight#9`) 리뷰에서 상한과 422 `message`를 요청했다. BE 답에 따라 계약 반영 phase에서 다시 본다.
2. **BE `message`를 화면에 그대로 쓴다.** 계약이 "화면에 그대로 표시할 수 있다"고 정했고, BE 형식(`{ code, message }`)일 때만 쓴다. 형식이 아니면 고정 문구를 쓴다.
3. **아주 긴 질문의 화면 표시.** 대화 제목(사이드바, 대화 화면 h1)이 첫 질문 전체라 길어진다. 사이드바는 한 줄로 자르지만 h1은 길게 보일 수 있다. 이 phase에서는 확인만 하고, 문제가 크면 답변 화면 phase에서 다룬다.

4. **04(답변 화면)와 겹치는 파일.** 04도 `AskQuestionForm.tsx`, `app/mocks/handlers.ts`, `architecture.md` 3장을 고칠 가능성이 크다. 이 phase는 작아서 먼저 머지될 가능성이 높고, 나중에 머지하는 쪽이 `main`을 받아 충돌을 푼다.

## 변경 기록

- 2026-12-16: 작성. 처음에는 04로 썼다가, 04(답변 화면)가 이미 시작된 것을 보고 05로 바꿨다. 승인됨.
- 2026-12-16: 구현. 계획대로 했다. 목 `ask-invalid`의 거절 문구는 "질문이 너무 깁니다. 줄여서 다시 보내 주세요."로 정했다 (실제 문구는 BE가 정한다).
- 2026-12-16: 리뷰 통과. 긴 질문의 대화 화면 표시(h1·탭 제목이 질문 전체)는 04(답변 화면)에서 다룬다 (리뷰 발견 사항 1·2).
