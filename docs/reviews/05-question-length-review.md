# Review 05: 질문 길이 제한 없애기

- 대상 phase: [05-question-length.md](../phases/05-question-length.md)
- 리뷰 대상: 브랜치 `fix/11-question-length`, 기준 커밋 `fff300c` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 872f54c..fff300c` (8개 파일)

- `features/ask-question/model/normalize-question.ts`: 길이 검사와 `MAX_QUESTION_LENGTH` 삭제. 빈 질문만 `null`.
- `shared/api/describe-error.ts`: 422 규칙. `retryable: false`, BE 형식이면 BE `message`가 설명, 아니면 "입력한 내용을 확인해 주세요."
- `features/ask-question/ui/AskQuestionForm.tsx`: 실패 문구 "질문을 보내지 못했습니다. " 뒤에 `describeError(ask.error).description`.
- `app/mocks/handlers.ts`: 1000자 제한 삭제, 빈 질문 `400 INVALID_QUESTION` → `422 INVALID_INPUT`, 시나리오 `ask-invalid`(422).
- 테스트: `normalize-question.test.ts`(10만 자), `describe-error.test.ts`(422 두 경우), `app-flow.test.tsx`(1001자 질문, `ask-invalid`).
- `docs/architecture.md` 3장: API 가정 표, 상한 설명 한 줄, 시나리오 표, "BE와 합의할 것".

계획과 다른 점: 없음.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                | 확인 방법                                                                                            | 결과 |
| --- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다 | 명령 실행 (`format:check`, `check:process`도 함께)                                                   |      |
| 2   | `src/`에 `MAX_QUESTION_LENGTH`와 1000자 제한이 없다                                      | `grep -rn "MAX_QUESTION_LENGTH\|1000" src`                                                           |      |
| 3   | 목 API로: 2000자 질문을 보내면 새 대화로 이동한다                                        | 통합 테스트 "긴 질문(1001자)", 가능하면 브라우저(`VITE_API_MOCK=true pnpm dev`)에서 2000자 붙여 넣기 |      |
| 4   | 목 시나리오 `ask-invalid`에서 BE `message`가 실패 문구에 보이고, 질문은 입력창에 남는다  | 통합 테스트 "ask-invalid", 가능하면 브라우저                                                         |      |
| 5   | 시나리오 `ask-error`(500)의 실패 문구는 지금과 같다                                      | 통합 테스트 "ask-error", 문구 조합을 코드로 확인 (`describeError` 500·네트워크 설명)                 |      |
| 6   | `architecture.md` 3장의 API 가정·목 시나리오·"BE와 합의할 것"이 바뀐 동작과 맞다         | 문서와 `handlers.ts` 대조                                                                            |      |
| 7   | 새 의존성이 없다                                                                         | `git diff 872f54c..fff300c -- package.json pnpm-lock.yaml`                                           |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                  | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | import 경로 검색, `pnpm lint`(steiger)     |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | import 경로 검색                           |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | `AskQuestionForm`의 `@/shared/api` import  |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | diff `grep` (클래스 변경 없음 예상)        |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 클래스 변경이 없음을 diff로 확인           |      |
| 접근성 | 실패 문구가 `role="alert"`로 읽히고 `aria-describedby`로 입력창과 이어진다                                  | 코드 확인                                  |      |
| 상태   | 에러 상태가 원인별(422, 500, 네트워크)로 맞는 안내를 한다                                                   | `describeError` 코드와 테스트              |      |
| 보안   | 새 의존성이 없다                                                                                            | `package.json` diff                        |      |
| 보안   | BE `message`를 그대로 보여도 안전하다 (HTML로 넣지 않는다)                                                  | JSX 텍스트로만 렌더되는지 코드 확인        |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색                                  |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | RED 커밋(`65e05d0`) diff 읽기              |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | RED 커밋에서 `pnpm test`, 실패 메시지 확인 |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 테스트 파일 읽기                           |      |

### 1.4 이번 변경에서 특히 볼 것

- **422 규칙이 다른 화면에 주는 영향**: `describeError`는 쿼리 에러 화면(사이드바 기록, 대화 화면)도 쓴다. 지금 그 쿼리들이 422를 받을 일이 있는지, 받으면 BE 문구가 보여도 괜찮은지.
- **RED의 통합 테스트 실패가 시간 초과로 나타난다**: 두 통합 테스트는 화면이 안 바뀌어서 5초 시간 초과로 실패했다. 실패 원인이 정말 "보내기 버튼 꺼짐", "시나리오 없음"인지 RED 커밋에서 다시 확인한다.
- **아주 긴 질문의 표시** (phase 위험 3): 대화 제목이 첫 질문 전체라 사이드바와 대화 화면 h1이 길어진다. 사이드바가 한 줄로 잘리는지, h1이 화면을 깨지 않는지 코드로 확인한다.
- **목의 빈 질문 400 → 422**: FE는 빈 질문을 보내지 않으므로 화면 영향이 없어야 한다. 다른 테스트가 400을 기대하지 않는지 검색한다.
- **04(답변 화면)와 겹침**: 같은 파일(`AskQuestionForm.tsx`, `handlers.ts`, `architecture.md`)을 04가 고칠 예정이다. 머지 충돌 위험만 기록한다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
