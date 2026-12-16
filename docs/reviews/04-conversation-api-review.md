# Review 04: BE API 계약에 맞춘 대화 흐름 (chat UI 2/3)

- 대상 phase: [04-conversation-api.md](../phases/04-conversation-api.md)
- 리뷰 대상: 브랜치 `feat/10-conversation-api`, 기준 커밋 `99e6804` (phase의 구현 커밋)
- 리뷰 계획 커밋: `5b42966`
- 작성일: 2026-12-16
- 결과: 수정 후 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 1c13d88..99e6804` (45개 파일, +1984 −393)

- `shared/api`
  - `parseSseChunk`, `postEventStream`(`onOpen`).
  - `apiUrl`·`readBody` 꺼냄(`refactor`, 앞서 `client.test.ts`로 지금 동작 고정).
  - `describeError` 409.
- `shared/lib/text`: `shortTitle`. `shared/config/routes`: `routes.conversation`.
- `entities/thread` → `entities/conversation`
  - 계약 Dto와 화면 타입, `map-dto.ts`.
  - 쿼리: 목록·메시지·`streamQuery`, `createConversation`, `messagesPath`.
  - `ConversationNavLink`.
- `features/ask-question`: `sendMessage`(대화 만들기 → SSE → 캐시), 질문창이 `conversationId`·`disabled`를 받고 거절 시 질문을 되살림.
- `pages/thread` → `pages/conversation`: 메시지, 진행 문구, 다시 묻기, `QuestionHeading`(3줄 + 펼치기), 후속 질문창.
- `widgets/app-sidebar`: `ConversationHistory`.
- `app/mocks`: 계약 4개, SSE 흉내, 견본 답(`answers.ts`), 저장소(`conversations.ts`), 시나리오 7개. `app/router`: 경로.
- `app/app-flow.test.tsx`: 새 흐름 16개.
- 문서: `architecture.md` 2·3장, `design-system.md` 4.8, phase 05 문서 링크.
- 계획과 다른 점 (phase 변경 기록에 있음)
  - 첫 질문은 스트림이 열린 뒤 이동(`24016cc`).
  - `client.test.ts` 추가.
  - clarification 선택지를 글자 목록으로 보임.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                         | 확인 방법                                                                                |
| --- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | lint·typecheck·build·test·test:scripts 통과                       | 명령 실행 (`pipefail`)                                                                   |
| 2   | 첫 질문 → 이동 → 질문 바로 보임 → 진행 문구 → 답 → 사이드바 맨 위 | 통합 테스트 "Enter로 보내면…", "보내는 동안 진행 문구…", `send-message.test.ts`          |
| 3   | 후속 질문이 같은 대화에 붙고, 진행 중에는 보낼 수 없다            | 통합 테스트 "후속 질문은…", 코드(`disabled={stream.state === 'streaming'}`, `busy`)      |
| 4   | `agent-fail` 다시 묻기, `busy`·`ask-invalid` 문구와 질문 유지     | 통합 테스트 3개                                                                          |
| 5   | `proposal`과 기본 시나리오가 같은 결과                            | 통합 테스트 "proposal…", `send-message.test.ts` accepted                                 |
| 6   | 긴 질문: 3줄 + 펼치기, 가로로 안 넘침, 탭 제목 30자               | 통합 테스트(1001자), `short-title.test.ts`, URL 넘침은 코드(`wrap-break-word` 상속) 확인 |
| 7   | 화면 코드에 kebab-case 키 접근 없음                               | `grep` (`pages`·`widgets`·`features`의 `.tsx`)                                           |
| 8   | `fetch`는 `shared/api` 밖에서 쓰지 않음                           | 가드레일 lint, `grep`                                                                    |
| 9   | 진행 문구 `role="status"`, 페이지 `h1` 하나                       | 코드, 통합 테스트(h1 1개 검사)                                                           |
| 10  | `architecture.md`에 계약 링크·경계 변환·SSE·목 시나리오·합의 목록 | 문서 읽기                                                                                |
| 11  | 새 의존성 없음                                                    | `git diff 1c13d88..99e6804 -- package.json pnpm-lock.yaml`                               |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                      | 확인 방법                                   |
| ------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------- |
| FSD    | 레이어 방향, 슬라이스 간 import 없음, Public API로만 import                                    | `pnpm lint:fsd`, import 검색                |
| 디자인 | 색은 의미 토큰만, 틸은 진행 표시·선택된 기록에만                                               | 가드레일 lint, `grep brand`                 |
| 접근성 | 질문 제목 순서(h1 → h2), 펼치기 버튼 `aria-expanded`·`aria-controls`, 실패 상자 `role="alert"` | 코드 읽기                                   |
| 상태   | 불러오는 중·404·오류·빈 대화·답 없는 질문                                                      | 코드 읽기, 통합 테스트                      |
| 보안   | 답변을 HTML로 넣지 않음(`dangerouslySetInnerHTML` 없음), 비밀값 없음, 새 의존성 없음           | `grep`, diff                                |
| TDD    | TDD 대상 `.ts`마다 테스트, RED 커밋이 구현보다 먼저이고 바라던 이유로 실패                     | `check:process` 검사 7·8, RED 커밋 3개 읽기 |
| TDD    | RED 뒤 테스트를 고친 곳이 검사 내용을 바꾸지 않았다                                            | `git log -p` RED 이후 테스트 diff           |
| 절차   | phase 문서가 PR #9 리뷰 결정과 phase 05와 맞는다                                               | PR #9 리뷰, phase 05 문서와 대조            |

### 1.4 이번 변경에서 특히 볼 것

- **보내는 중 다른 화면으로 이동**: `sendMessage`는 컴포넌트 밖에서 캐시에 쓴다. 대화 A에서 보내는 중에 대화 B로 가도 A의 상태가 B에 섞이지 않는지.
- **새 대화의 빈 메시지 캐시와 다시 받기**: 새 대화는 메시지 캐시를 `sendMessage`가 먼저 만든다. 대화 화면이 열리자마자 다시 받아(GET 9번) 질문이 사라지지 않는지(`staleTime`).
- **`accepted`가 없을 때 임시 id**: 답이 온 뒤 메시지를 다시 받는다. 그 사이에 같은 질문이 두 번 보이지 않는지.
- **스트림 도중 끊김**과 **스트림 전 네트워크 실패**를 구분하는지(`opened`).
- **다시 묻기**가 진행 중에 또 눌리지 않는지. 다시 묻기가 409를 받으면 문구가 보이는지.
- **목의 `busyConversations`**가 스트림이 실패·끊겨도 풀리는지(`finally`).
- **`QuestionHeading`의 `whitespace-pre-line`**이 `line-clamp`와 같이 쓰일 때 줄 수를 지키는지.
- **사이드바 대화 기록**이 대화가 바뀔 때 `aria-current`를 옮기는지 (경로가 `/conversations/…`로 바뀜).

### 1.5 확인 결과

리뷰 중 고친 커밋(`a5163c1`, `704ba39`)까지 반영한 결과다.

완료 기준:

| #   | 결과                                                                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 통과: lint(가드레일 57개)·typecheck·build·test 94개(통합 17개)·test:scripts 188개, `check:process` 통과 (`pipefail`)                                                   |
| 2   | 통과: 통합 테스트가 이동, 진행 문구(`role="status"`), 답, 사이드바 맨 위 `aria-current`를 본다. "질문이 바로 보임"은 `send-message.test.ts`가 첫 이벤트 전 캐시로 본다 |
| 3   | 통과: 후속 질문이 h2로 붙고 경로가 그대로다. 진행 중에는 질문창이 `disabled`(진행 상태)·`busy`(보내는 중)로 막힌다                                                     |
| 4   | 통과: `agent-fail` → 다시 묻기 → 답, `busy`·`ask-invalid` → "질문을 보내지 못했습니다. {BE message}"와 질문 유지                                                       |
| 5   | 통과: `proposal`에서 같은 답이 나오고 질문 제목이 하나다. 단위 테스트가 `accepted` 교체와 다시 받지 않음을 본다                                                        |
| 6   | 부분 확인: 1001자 질문의 펼치기·`aria-expanded`·탭 제목 30자는 통합 테스트로 확인. 3줄 자르기와 긴 URL 줄바꿈은 CSS라 화면으로 보지 못했다 (3절)                       |
| 7   | 통과: `pages`·`widgets`·`features`의 `.tsx`에 `['…-…']` 접근이 없다                                                                                                    |
| 8   | 통과: 가드레일 lint 통과. `fetch(`는 `shared/api` 안에만 있다                                                                                                          |
| 9   | 통과: 진행 문구 `role="status"`. 통합 테스트가 후속 질문 뒤에도 h1이 하나인지 본다                                                                                     |
| 10  | 통과: 계약 PR 링크, 경계 변환, SSE, 질문 보내기 순서, 목 시나리오 7개, 합의 체크리스트                                                                                 |
| 11  | 통과: `package.json`, `pnpm-lock.yaml` 변경 없음                                                                                                                       |

공통 확인 항목:

| 영역   | 결과                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 통과: steiger 문제 없음. `pages/conversation` → `features/ask-question`·`entities/conversation`, `features` → `entities`, 모두 Public API    |
| 디자인 | 통과: 틸(`brand`)은 진행 문구 점·글자와 선택된 기록에만                                                                                      |
| 접근성 | 통과: 질문 제목 h1 → h2, 펼치기 버튼 `aria-expanded`·`aria-controls`, 실패 상자 `role="alert"`, 진행 문구 `role="status"`                    |
| 상태   | 통과: 불러오는 중(뼈대)·404·오류(`ErrorState`)·빈 대화("아직 질문이 없습니다")·답 없는 질문("답을 받지 못한 질문입니다." + 다시 묻기)        |
| 보안   | 통과: 답변은 글자로만 넣는다(`dangerouslySetInnerHTML` 없음). 비밀값·새 의존성 없음                                                          |
| TDD    | 통과: RED 3개(`35dcc0b`·`15a0554`·`a7fe82f`) 모두 모듈·함수가 없거나 값이 달라 실패, 검사 8 통과. TDD 대상마다 같은 폴더에 테스트            |
| TDD    | 통과: RED 뒤 테스트 파일 변경은 다음 RED가 더한 테스트뿐이다 (`event-stream.test.ts` +19, `conversation-queries.test.ts` +20)                |
| 절차   | 통과: PR #9 리뷰 결정(8·9번 M3, 길이 제한 없음, 422 문구, 제안 이벤트 대비)과 phase 05(422 규칙, `ask-invalid`)를 phase 문서와 코드가 따른다 |

1.4 결과:

- 수정: 보내는 중 다른 대화로 가면 질문창의 "보내는 중"이 따라왔다 (발견 사항 1).
- 통과: 새 대화의 메시지 캐시는 `sendMessage`가 `setQueryData`로 만들어 바로 신선하다(기본 `staleTime` 30초). 그래서 화면이 열리자마자 다시 받지 않아 질문이 사라지지 않는다.
- 통과: `accepted`가 없으면 답이 온 뒤 메시지를 다시 받는다. 그 사이 캐시는 [임시 질문, 답]이고, 다시 받으면 같은 순서로 바뀐다. 통합 테스트(기본·`proposal`)에서 질문 제목이 하나다.
- 통과: 스트림 전 실패는 `opened`가 거짓이라 되돌리고 던지고, 스트림 중 끊김은 실패 상태다. 단위 테스트 2개.
- 통과: 다시 묻기는 `resend.isPending` 동안 `aria-disabled`이고 누름도 막는다. 409를 받으면 상자 안에 "질문을 보내지 못했습니다. {설명}"이 보인다(코드).
- 통과: 목 `busyConversations`는 `finally`에서 지운다. `agent-fail` 뒤 다시 묻기가 409 없이 성공하는 통합 테스트가 이를 보인다.
- 확인 못 함: `whitespace-pre-line`과 `line-clamp-3`을 같이 쓸 때 줄 수 (3절).
- 통과: 기록 링크는 `NavLink`라 경로가 바뀌면 `aria-current`가 옮겨 간다. 통합 테스트가 새 대화 링크의 `aria-current`를 본다.

### 1.6 리뷰 결과 뒤의 변경

- `f2ae0fe`(주석)·`5c41f89`(`design-system.md`): 답변 렌더링 phase 번호를 05에서 06으로 고쳤다. 05는 "질문 길이 제한 없애기"다. 주석과 문서 글자만 바뀌었고 동작은 같다 (`git diff 3e5453e..5c41f89 --stat`: 4개 파일 5줄). 테스트·lint 통과.

### 1.7 리뷰 뒤 변경: 질문을 말풍선으로 (사용자 결정)

PR #13을 연 뒤 사용자가 "chat UI인데 질문이 제목처럼 보인다"고 했다. phase 03·04에서 "Perplexity형"을 "질문 = 제목(h1·h2)"으로 해석했는데, 바란 모양은 질문 말풍선이었다. 내 질문만 말풍선, AI 답은 본문 폭으로 정했다.

- `5d68353`: phase 계획 변경.
- `6556a9c`: RED. 통합 테스트 4개가 질문 말풍선과 보이지 않는 `h1`을 본다.
- `7cae556`: `QuestionHeading` → `QuestionBubble`(오른쪽, `bg-secondary`, 6줄 + 펼치기). 대화 화면에 보이지 않는 `h1`(대화 제목 30자).
- `072a65b`: `design-system.md` 4.8.

확인:

| 확인할 것                                              | 결과                                                                                                                    |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 질문은 말풍선, 제목 태그가 아니다                      | 통과: 통합 테스트가 말풍선(`data-message-role="user"`) 텍스트와 `h2` 0개를 본다. `src`에 `<h2`·`QuestionHeading`이 없다 |
| 페이지 `h1`은 하나, 화면 이동 때 포커스가 갈 곳이 있다 | 통과: 보이지 않는 `h1`이 대화 제목이다. 통합 테스트가 `h1` 이름(짧은 질문, 1001자는 30자 + "…")과 개수를 본다           |
| 낭독기가 질문임을 안다                                 | 통과: 말풍선 앞 `sr-only` "내 질문:" (통합 테스트가 텍스트로 본다)                                                      |
| 긴 질문 펼치기                                         | 통과: 1001자 질문에서 "질문 전체 보기" → `aria-expanded` 바뀜 (통합 테스트)                                             |
| 색은 의미 토큰만                                       | 통과: `bg-secondary`·`text-secondary-foreground`. 가드레일 lint 통과                                                    |
| 전체 검사                                              | 통과: lint·typecheck·build·test 94개·test:scripts 188개                                                                 |
| 화면 모양(말풍선 오른쪽 정렬, 6줄 자르기, 라이트·다크) | 확인 못 함: 브라우저로 보지 못했다 (3절과 같음)                                                                         |

### 1.8 리뷰 뒤 변경: "질문 전체 보기" 위치 (사용자 의견)

사용자가 "질문 전체 보기" 위치가 이상하다고 했다. 원인은 두 가지였다.

1. `Button`의 `link` 변형이 쓰는 `h-auto px-0`을 크기 클래스 `h-12 px-4`가 덮어썼다. `cva`가 크기 클래스를 변형 클래스 뒤에 붙이고, `cn`(tailwind-merge)은 뒤의 것을 남긴다. 그래서 글자 링크가 48px 높이에 양옆 16px 여백을 가져 말풍선 끝에서 밀려 있었다. phase 02의 버그이고, 오류 화면의 "새 질문"·"첫 화면으로" 링크도 같았다 (발견 사항 3).
   - `ffea6d2`(RED) → `1360e5d`: 높이·여백 없음을 `compoundVariants`로 옮김.
2. 버튼이 말풍선 바깥 아래에 따로 있었다. 말풍선 안 아래 오른쪽이 자연스럽다는 사용자 의견을 따랐다.
   - `fceea1e`(RED, 통합 테스트가 버튼이 말풍선 안에 있는지 본다) → `70dd037`.

확인: 테스트 98개 통과(`button.test.tsx` 4개 더함). 링크 버튼 클래스에 `h-12`·`px-4`가 없다(테스트). 말풍선 안 버튼 대비(`muted-foreground`/`secondary`) 라이트 8.06·다크 7.11. 실제 화면 모양은 이번에도 브라우저로 보지 못했다(headless 스크린샷 재시도 실패).

## 2. 발견 사항

| #   | 심각도 | 위치                                             | 내용                                                                                                                                                                                                                                                                                      | 조치                                                                                            |
| --- | ------ | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 2   | 중간   | phase 03·04 계획                                 | chat UI를 "질문 = 제목" 모양으로 만들었다. 사용자가 바란 것은 질문 말풍선이었다. 계획 때 모양을 그림으로 확인하지 않았다                                                                                                                                                                  | 고침: 1.7절. 다음 phase부터 화면 모양은 계획 승인 전에 그림(ASCII나 미리보기)으로 확인받는다    |
| 1   | 중간   | `src/pages/conversation/ui/ConversationPage.tsx` | 대화 A에서 후속 질문을 보내는 중에 사이드바로 이미 본 대화 B로 가면, React Router가 같은 화면 컴포넌트를 다시 써서 A의 질문창 상태(`useMutation` 보내는 중)가 B로 따라왔다. B에서 답이 끝날 때까지 질문을 보낼 수 없었다. 처음 여는 대화는 불러오는 동안 질문창이 새로 그려져서 안 보였다 | 고침: RED `a5163c1`(통합 테스트) → `704ba39` 대화마다 `key={conversationId}`로 화면을 새로 그림 |

## 3. 확인 못 한 것

- 긴 질문의 화면 모양(3줄 자르기, 공백 없는 긴 URL의 줄바꿈, `whitespace-pre-line`과 `line-clamp`를 같이 쓸 때): CSS라 jsdom 테스트로 볼 수 없고, 이 환경에서는 브라우저로 보지 못했다. `body`의 `wrap-break-word`(`overflow-wrap`)는 상속되는 속성이라 제목에도 적용된다고 본다.
- 실제 BE의 SSE: BE가 아직 없다. 목(MSW)의 `ReadableStream`으로만 확인했다. 프록시 버퍼링은 배포 때 본다.
- 다크 모드 화면: 새 클래스가 의미 토큰뿐이라 코드로만 확인했다.

## 4. 결론

수정 후 통과. 대화를 오갈 때 보내는 상태가 따라오던 문제를 고쳤다. 남은 것은 화면으로 보는 확인(긴 질문 모양, 다크)과 실제 BE 연동이다. 다음은 phase 06(답변 렌더링: Markdown, 출처, 선택지 버튼, abstain, 이전 메시지)이다.
