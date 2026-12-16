# Review 06: BE API 계약 v2 반영

- 대상 phase: [06-contract-v2.md](../phases/06-contract-v2.md)
- 리뷰 대상: 브랜치 `feat/14-contract-v2`, 기준 커밋 `09c08a8` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff c37b39b..09c08a8` 기준, 18개 파일, +475 −241.

- `entities/conversation`
  - Dto 키를 snake_case로 바꿨다.
  - `MessagePage.isAnswering`과 `messagesRefetchInterval`(답변 중이면 2000ms)을 더했다.
- `features/ask-question/model/send-message.ts`
  - `retry`일 때는 임시 질문을 붙이지 않는다.
  - `accepted` 메시지와 같은 id는 하나만 남긴다.
  - 답 없이 끊기면 실패 대신 `idle`로 두고 메시지를 다시 받는다. 이 동작은 **계획에 없었다.** 구현 중 phase를 바꿨고 `2eba5fc`에 기록했다.
- `pages/conversation/ui/ConversationPage.tsx`
  - 답변 중(`isAnswering`)이면 "답변을 만드는 중입니다"를 보이고, 질문창을 막고, 2초마다 다시 받는다.
  - 답 없이 끝난 마지막 질문에는 재시도 버튼만 보인다.
  - 스트림 실패는 지금처럼 상자를 보인다.
  - 다시 묻기는 `retry: true`로 보낸다.
- `app/mocks`
  - v2 키·이벤트(`accepted` 항상, `step` 항상)와 `is_answering`을 쓴다.
  - 같은 질문은 다시 저장하지 않는다(`unansweredQuestion`).
  - 4,000자를 넘으면 422를 준다.
  - 시나리오 `proposal`·`ask-invalid`를 지우고 `answering`을 더했다.
- 테스트
  - 엔티티·sendMessage 단위 테스트와 통합 테스트(4,001자 422, 새로고침 뒤 재시도 버튼만, `answering`)를 더하거나 고쳤다.
  - `shared/api` 테스트의 예시 키를 snake_case로 바꿨다. **계획에 없었다.** 완료 기준 "kebab-case 키 없음"을 맞추려는 것이다.
- 문서: `architecture.md` 3장, `design-system.md` 4.8.
- 계획과 다른 점은 둘이다. 하나는 위에 적은 "끊김 = 다시 받기"다. 다른 하나는 작업 폴더를 다른 세션과 함께 써서 생긴 커밋 이동이다(`1485995` RED를 다른 세션이 옮김, `6a076f6` reflog에서 되살림). 리뷰에서 이력이 올바른지 본다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                          | 확인 방법                                                                                                                     | 결과 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다                                                           | 명령 실행 (`set -o pipefail`), `pnpm format:check`, `pnpm check:process`도                                                    |      |
| 2   | Dto와 목이 v2 키(snake_case)를 쓴다. kebab-case 키가 `src`에 없다                                                                                  | `grep -rn "message-id\|conversation-id\|has-more\|doc-id\|created-at\|updated-at\|is-answering" src`                          |      |
| 3   | 목 기본 흐름에서 `accepted`와 `step`이 항상 오고, 화면 결과는 phase 04와 같다                                                                      | `handlers.ts`의 `answerStream`·`STATUS_STEPS` 읽기. 통합 테스트 기본 흐름(첫 질문, 이어 묻기). 개발 서버에서 질문 하나 보내기 |      |
| 4   | `answering`: 답변 중 새로고침하면 "답변을 만드는 중입니다"가 보이고 질문창이 막히며, 답이 저장되면 다시 받아 답이 보이고 질문창이 풀린다           | 통합 테스트 `answering`. 목에서 "새로고침"이 실제로 재현되는지 따로 본다(1.4의 2번)                                           |      |
| 5   | 스트림이 답 없이 끊기면 실패 문구 대신 메시지를 다시 받아 답변 중 표시나 답으로 이어진다                                                           | `send-message.test.ts` 끊김 테스트, 통합 테스트 `answering`(끊긴 뒤 답)                                                       |      |
| 6   | 답 없이 끝난 질문(마지막 메시지)에는 문구 없이 재시도 버튼만 보이고, 누르면 같은 질문으로 답을 받는다. 질문 말풍선은 하나다                        | 통합 테스트 "새로고침 뒤 재시도 버튼만". `ConversationPage.tsx`의 `unanswered` 조건 읽기                                      |      |
| 7   | 4,001자 질문은 "질문을 보내지 못했습니다. 질문은 4,000자까지 보낼 수 있습니다."가 보이고 질문이 남는다. FE 코드에 4,000이라는 숫자가 없다(목 제외) | 통합 테스트 4,001자. `grep -rn "4000\|4,000" src \| grep -v "app/mocks\|app-flow.test"`                                       |      |
| 8   | `docs/architecture.md`가 v2 계약, `is_answering`, 재시도 규칙, 시나리오를 설명한다                                                                 | 3장 읽기. 시나리오 표가 `handlers.ts`의 `SCENARIOS`와 같은지 대조                                                             |      |
| 9   | 새 의존성이 없다                                                                                                                                   | `git diff c37b39b..HEAD -- package.json pnpm-lock.yaml`                                                                       |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                  | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint`(steiger·boundaries), 바뀐 파일의 import 읽기                                   |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 위와 같음                                                                                  |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | `messagesRefetchInterval`이 `@/entities/conversation`으로 나가는지                         |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | 바뀐 `.tsx`의 `className` 읽기, `pnpm lint`                                                |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 새 클래스가 토큰뿐인지 코드로 확인. 화면 확인은 Claude가 못 한다(스크린샷 불가)            |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 재시도 버튼만 있을 때 스크린 리더가 무엇을 다시 묻는지 알 수 있는지, `role="status"` 알림  |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | `ConversationPage.tsx`: 불러오는 중, 빈 대화, 조회 실패, 보내기 실패, 스트림 실패, 답변 중 |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | 없음 (완료 기준 9)                                                                         |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | `git diff c37b39b..HEAD`에서 `token\|secret\|password\|key=` 검색                          |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | RED 3개(`1485995`, `a0c5921`, `3a49bd0`) diff 읽기                                         |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | `pnpm check:process` 8번, 각 RED에서 실패한 단언 확인                                      |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | `messagesRefetchInterval(undefined)`, 4,000자 경계, `accepted`가 캐시에 없을 때·있을 때    |      |

### 1.4 이번 변경에서 특히 볼 것

1. **`isAnswering`이 낡은 채 남는가.** 스트림이 `result`로 끝나도 `sendMessage`는 캐시의 `isAnswering`을 그대로 둔다. 보내는 도중 메시지를 다시 받아 `true`가 들어왔다면, 끝난 뒤 "답변을 만드는 중"이 잠깐 보이고 질문창이 막히는지 본다. 스트림 실패와 답변 중이 같이 보이는 경우도 함께 본다.
2. **목 `answering`이 "새로고침"을 재현하는가.** 목의 run과 `busyConversations`는 페이지 메모리에 있다. 브라우저를 새로고침하면 사라질 수 있다. 그러면 시나리오 설명(`architecture.md`, `handlers.ts` 주석)의 "답변 중 새로고침"이 사실과 다르다. 통합 테스트가 실제로 무엇을 확인하는지(끊김인지 새로고침인지) 대조한다.
3. **폴링이 멈추는가.** `refetchInterval`이 `stream` 상태를 렌더 시점 값으로 읽는다. 보내기 시작·끝, 다른 대화로 이동, BE가 계속 `is_answering: true`일 때 각각 멈추거나 계속되는지 본다.
4. **`accepted` 중복 제거의 순서.** 임시 질문과 기존 질문이 둘 다 캐시에 있으면 앞쪽 자리에 하나만 남는지 본다. `retry`가 아닌데 같은 내용을 다시 보내는 경우(질문창에 같은 글을 쳤을 때)도 본다.
5. **끊김 = idle 변경의 부작용.** 네트워크가 정말 끊겨서 BE가 run을 못 돌렸다면 사용자에게 무엇이 보이는지 본다. 답 없는 질문으로 재시도 버튼만 남는 게 맞는지, 메시지 조회도 실패하면 어떻게 되는지 본다.
6. **커밋 이력.** 다른 세션 때문에 생긴 이동 뒤에 RED → feat 순서, 계획 문서 분리, 커밋 메시지 형식이 맞는지 본다(`pnpm check:process`).
7. **목 재시도 판정.** `unansweredQuestion`은 마지막 메시지가 같은 내용의 사용자 질문일 때만 재사용한다. 계약 v2 문구("같은 `content`로 다시 보내면")와 범위가 같은지 본다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
