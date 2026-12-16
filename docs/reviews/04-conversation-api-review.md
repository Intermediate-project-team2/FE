# Review 04: BE API 계약에 맞춘 대화 흐름 (chat UI 2/3)

- 대상 phase: [04-conversation-api.md](../phases/04-conversation-api.md)
- 리뷰 대상: 브랜치 `feat/10-conversation-api`, 기준 커밋 `99e6804` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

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

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
