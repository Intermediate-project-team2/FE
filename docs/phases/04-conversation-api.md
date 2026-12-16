# Phase 04: BE API 계약에 맞춘 대화 흐름 (chat UI 2/3)

- 상태: 완료
- 선행 phase: [03 앱 틀과 첫 화면](03-app-shell.md) (완료), [05 질문 길이 제한 없애기](05-question-length.md) (PR #12). 05가 같은 파일을 고치므로 05를 머지한 `main`에서 시작한다
- 관련 이슈: #10
- 브랜치: `feat/10-conversation-api`
- 계획 커밋: `1c13d88`
- 구현 커밋: `99e6804`
- 리뷰 문서: [04-conversation-api-review.md](../reviews/04-conversation-api-review.md)

## 목표

phase 03에서 FE가 가정한 대화 API를 **BE API 계약 초안**에 맞춰 바꾼다. 이 phase가 끝나면 목 API로 다음이 끝까지 동작한다.

- 질문하면 진행 문구가 바뀌어 가다가 답이 나온다.
- 같은 대화에 후속 질문을 할 수 있다.
- 실패하면 다시 물을 수 있다.

답변은 이 phase에서 글자 그대로 보인다. Markdown·출처 카드·선택지 버튼은 phase 06에서 한다.

## 배경

- BE가 API 계약 초안을 올렸다: `team2-rfp-insight` PR #9, `docs/API.md` (Draft v1, 2026-12-16, 아직 머지 전).
- phase 03의 가정과 다른 점:
  - 이름: `threads` → `conversations`, 메시지는 `messages`.
  - JSON 키가 kebab-case다(`conversation-id`).
  - 새 대화는 본문 없이 만들고, 질문은 메시지 API로 따로 보낸다.
  - 답은 폴링이 아니라 **SSE**로 받는다: `status`(진행 문구) 여러 번 → `result`(메시지) 또는 `error` 한 번.
  - 대화 하나를 받는 API가 없고, 메시지 목록(cursor 페이지)을 받는다.
  - 답변 종류가 `answer`·`clarification`·`abstain` 셋이다. 출처는 `citations`, 본문은 표가 들어간 Markdown이다. 관련 질문은 없다.
- 사용자 결정 (2026-12-16)
  - 계약 맞추기·대화 흐름(04)과 답변 렌더링(05)으로 나눈다.
  - Markdown은 phase 06에서 react-markdown + remark-gfm으로 렌더링한다.
  - API는 계속 목이다.
- FE 리뷰 (def-uk, PR #9 리뷰와 줄 코멘트, 2026-12-16). 정한 것과 BE에 제안해 둔 것:
  - **M2 범위**: 1~7, 10~11번이 M2이고, 8번(대화 목록)·9번(지난 메시지)은 M3다. 8·9번이 생기기 전까지는 FE가 따로 처리한다 (위험 6).
  - **질문 길이**: FE는 막지 않는다. BE가 상한을 두고, 넘으면 `422`와 "질문은 N자까지 보낼 수 있습니다" 같은 `message`를 준다. FE는 그 `message`를 그대로 보인다.
  - **hwp → PDF**: 찬성. PDF 뷰어는 처음에 브라우저 내장 뷰어(`#page=12`)로 한다 (뒤 phase).
  - **합의 체크리스트 1~5**(`/api`·8080, cookie, `{ code, message }`, 스펙 공유, health)는 지금 FE 설정 그대로다. "Frontend에 추가로 필요한 작업"은 FE가 가져간다.
  - 제안(BE 답 전):
    - JSON 키를 snake_case로 하자.
    - SSE `data`는 한 줄짜리 JSON으로 하자.
    - 첫 이벤트로 저장된 사용자 메시지를 주자(`event: accepted`).
    - `status`에 단계 키를 넣자(`{ step, message }`).
    - 연결이 끊겼을 때의 run·저장 규칙과 `CONVERSATION_BUSY` 해제 시점을 정하자.
    - clarification 중 다른 질문을 보내면 어떻게 처리하는지 Description에 적자.
- phase 05(PR #12)가 먼저 한 것은 이 phase에서 다시 하지 않는다.
  - 질문 길이 제한 삭제.
  - `describeError`의 422 규칙(BE `message`를 설명으로).
  - 질문창 실패 문구 "질문을 보내지 못했습니다. {설명}".
  - 목 시나리오 `ask-invalid`.
  - 05 리뷰가 04로 넘긴 것(긴 질문의 대화 화면 h1·탭 제목, 사이드바 툴팁)은 이 phase에서 한다 (05 리뷰 발견 사항 1·2).
- 이 phase는 위 제안이 어느 쪽으로 정해져도 동작하게 만든다. 바뀌는 곳은 `entities/conversation`(Dto·변환)과 목으로 모은다.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 계약 초안이나 위 제안이 정해지면 이 문서와 목을 같이 고친다.

## 범위

### 하는 것

1. **대화 API를 계약에 맞추기** (`entities/thread` → `entities/conversation`)
   - 계약의 응답 타입(Dto)을 두고, API 경계에서 camelCase 화면용 타입으로 바꾼다(`toConversation`, `toMessage`).
   - Dto 키는 계약 초안대로 kebab-case로 시작한다. FE가 제안한 snake_case로 정해지면 Dto·변환·목만 바꾼다.
   - 화면 코드는 `message.messageId`처럼 쓴다.
   - 쿼리: 대화 목록, 메시지 최신 페이지(`limit=20`). 이전 페이지(`before`)는 phase 06.
   - `createConversation()`: 본문 없이 만들고 `conversationId`를 준다.
2. **SSE 읽기** (`shared/api`)
   - `postEventStream(path, body, onEvent)`: `fetch`로 POST하고, 응답 본문을 읽으며 SSE 이벤트(`event`, `data`)를 하나씩 넘긴다.
   - 스트림이 시작되기 전 HTTP 오류(401·404·409·422·500)는 `ApiError`로 던진다.
   - `EventSource`는 GET만 되어서 쓸 수 없다.
   - SSE 조각 나누기(`parseSseChunk`)는 순수 함수로 따로 둔다.
   - 응답이 성공해 스트림이 열리면 이벤트를 읽기 전에 `onOpen`을 부른다 (첫 질문의 화면 이동에 쓴다).
   - `apiClient`와 같은 기본 주소·쿠키·헤더 규칙을 쓴다. `fetch`는 `shared/api` 안에서만 쓰는 가드레일을 지킨다.
3. **질문 보내기** (`features/ask-question`의 `sendMessage`)
   1. 대화가 없으면(첫 화면) `POST /conversations`로 만든다. 대화 화면으로는 메시지 스트림이 열린 뒤(`onOpen`) 이동한다. 메시지 보내기가 스트림 전에 거절되면(`409`·`422`) 첫 화면 질문창에 이유를 보이고 질문을 남겨야 하기 때문이다.
   2. 사용자 메시지를 메시지 캐시에 먼저 붙인다(임시 id). 질문이 바로 보이게 하려고.
   3. `POST /conversations/:id/messages`를 SSE로 보내고, 진행 상태를 쿼리 캐시(`conversationKeys.stream(id)`)에 쓴다: 진행 문구, 실패 문구.
      - `accepted` 이벤트(FE 제안)가 오면 임시 사용자 메시지를 저장된 메시지로 바꾼다.
      - `status`에 `step`(FE 제안)이 있으면 같이 둔다. 이 phase의 화면은 문구만 쓴다.
      - 모르는 이벤트는 무시한다.
   4. `result`가 오면 그 메시지를 캐시에 붙이고, 메시지와 대화 목록을 무효화한다. 다시 받으면 임시 id가 저장된 id로 맞춰진다(`accepted`가 없을 때).
   5. `error`(`AGENT_FAILED`)나 연결 끊김이면 실패 상태로 둔다.
   - 스트림이 열리기 전에 거절되면(`ApiError`, 네트워크) 먼저 붙인 사용자 메시지를 되돌리고 에러를 던진다. 질문창이 "질문을 보내지 못했습니다. {설명}"을 보이고 질문을 되살린다.
   - 대화 화면은 진행 상태를 `streamQuery(id)`(처음 값 `idle`)로 읽는다.
   - 진행 상태를 컴포넌트가 아니라 쿼리 캐시에 두는 이유: 첫 질문은 보내는 도중에 첫 화면에서 대화 화면으로 이동한다. 그래서 컴포넌트가 바뀌어도 스트림 상태가 이어져야 한다.
4. **대화 화면** (`pages/thread` → `pages/conversation`, 경로 `/conversations/:conversationId`)
   - 메시지를 오래된 순으로 보인다. 사용자 메시지는 **오른쪽 말풍선**이고, assistant 메시지는 말풍선 없이 본문 폭 전체에 글자 그대로(`whitespace-pre-wrap`) 보인다 (사용자 결정, 리뷰 뒤 변경).
   - 페이지 `h1`은 화면에 보이지 않는 제목(`sr-only`)으로 대화 제목(첫 질문 앞 30자)을 둔다. 화면 이동 때 포커스가 `h1`로 가야 해서다. 낭독기는 말풍선 앞에 "내 질문:"을 읽는다.
   - 진행 중이면 마지막 질문 아래에 진행 문구(틸 점 + `text-brand`, `role="status"`)를 보인다.
   - 실패면 BE 문구("답변을 만들지 못했습니다. 다시 시도해 주세요.")와 "다시 묻기"를 보인다. 다시 묻기는 같은 질문을 다시 보낸다.
   - 화면 아래에 후속 질문창(`AskQuestionForm`에 `conversationId`)이 붙는다. 진행 중이면 보낼 수 없다.
   - 메시지가 하나도 없고 보내는 중도 아니면(만들고 질문 전에 끊긴 대화) "아직 질문이 없습니다"를 보인다.
5. **사이드바 대화 기록**: `GET /conversations` 응답에 맞춘다. 제목은 BE가 정한다(첫 질문 앞 30자).
6. **목 API를 계약대로**
   - 4개를 흉내 낸다: `GET /conversations`, `POST /conversations`, `POST …/messages`(SSE), `GET …/messages`.
   - 대화와 메시지는 `localStorage`에 남긴다. SSE는 `ReadableStream`으로 진행 문구 3~4개를 400ms 간격으로 보낸 뒤 결과를 보낸다.
   - 목은 계약 초안(Draft v1)을 따른다. `data`는 한 줄 JSON으로 보낸다. FE 제안(`accepted`, `step`)은 시나리오 `proposal`에서만 보낸다. 두 방식 모두 동작하는지 보려고.
   - 입력 오류는 phase 05와 같다. 빈 질문은 `422 INVALID_INPUT` "질문을 입력해 주세요."이고, 시나리오 `ask-invalid`는 BE 상한 거절(`422`)을 흉내 낸다. 이제 메시지 API가 `422`를 준다.
   - 답은 질문 낱말로 계약 문서의 예시(Case 1·2·3·5·8·10)를 고른다. phase 05의 렌더링 견본으로도 쓴다.
   - 시나리오: `empty`, `error`, `ask-error`(대화 만들기 500), `ask-invalid`(메시지 보내기 422, phase 05), `agent-fail`(스트림 중 `AGENT_FAILED`), `busy`(`409 CONVERSATION_BUSY`), `proposal`(`accepted`·`step` 포함).
7. **긴 질문 표시** (05 리뷰 발견 사항 1·2)
   - 질문 말풍선은 6줄까지 보이고(`line-clamp-6`), 넘치면 "질문 전체 보기" 버튼으로 펼친다.
   - 공백 없는 긴 문자열(URL 등)은 줄을 바꾼다(`wrap-break-word`, `body`에서 상속되는지 확인).
   - 브라우저 탭 제목은 앞 30자 + "…"로 줄인다. BE의 대화 제목 규칙(첫 질문 앞 30자)과 같다.
   - 사이드바 기록의 `title`(툴팁)은 BE가 준 대화 제목(30자)이라 질문 전체가 아니다. 이 phase에서 계약으로 바꾸면 해결된다.
8. **409 안내**: `describeError`에 `409` 규칙을 더한다. phase 05의 422 규칙과 같이, 다시 시도해도 지금은 안 되는 에러이고, BE 형식이면 BE `message`를 설명으로 쓴다.
9. **phase 05 문서 링크 고치기**: 05 문서가 이 phase를 옛 이름(`04-answer-view.md`)으로 가리킨다. 이름을 바꿨으니 링크를 고친다.
10. **문서**

- `architecture.md` 3장: 계약 링크, 경계 변환, SSE, 목 시나리오. "BE와 합의할 것"을 계약 체크리스트 기준으로 갱신한다.
- `design-system.md` 4.8: 진행 문구·실패·후속 질문창 규칙.

### 하지 않는 것 (phase 06 이후)

- Markdown 렌더링(react-markdown + remark-gfm), 인용 번호 알약, 출처 카드: phase 06.
- clarification 선택지 버튼, abstain 표시, 이전 메시지 더 보기: phase 06. 이 phase에서는 본문 글자만 보이고, 선택지는 후속 질문창에 직접 써서 답한다.
- PDF 뷰어(`/documents/:docId/raw`), 공고 metadata·summary: 뒤 phase.
- 로그인·로그아웃(`/auth/*`): 뒤 phase. 목은 로그인한 것으로 본다. 실제 BE에서 401이면 `describeError`의 "로그인이 필요합니다"가 보인다.
- 스트림 중지 버튼: 계약에 중지 API가 없다.

## 설계

### API (계약 Draft v1에서 이 phase가 쓰는 것)

| #   | 메서드·경로                                    | 요청            | 응답                                                                                         |
| --- | ---------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------- |
| 5   | `POST /api/conversations`                      | –               | `201 { "conversation-id" }`                                                                  |
| 6   | `POST /api/conversations/:id/messages`         | `{ "content" }` | SSE `status` → `result`/`error`. 시작 전 404·409·422·500                                     |
| 8   | `GET /api/conversations`                       | –               | `{ conversations: [{ "conversation-id", title, "updated-at" }] }` 최근 순 50개, 빈 대화 제외 |
| 9   | `GET /api/conversations/:id/messages?limit=20` | –               | `{ messages: Message[] (오래된 순), "has-more" }`. 없으면 404                                |

```ts
// 계약 그대로 (entities/conversation/model/types.ts의 *Dto)
type MessageDto = {
  'message-id': string
  role: 'user' | 'assistant'
  type: 'answer' | 'clarification' | 'abstain' | null
  content: string // Markdown
  citations: {
    number: number
    'doc-id': string
    title: string
    page: number | null
    quote: string | null
  }[]
  options: string[]
  'created-at': string
}
// 화면용 (camelCase): Message, Citation, ConversationSummary
```

### 화면

```
┌ 본문 (최대 768px) ──────────────────────────────┐
│                 [스마트 가로등 사업 예산 얼마야?] │  ← 내 질문 말풍선
│ 예산은 3억 5천만 원입니다. [1]                  │  ← phase 04: 글자 그대로
│ ─────────────────────────────────────────────── │
│                  [그 사업 보안 요구사항 정리해줘] │
│ ● 공고 본문을 검색하는 중입니다                  │  ← 진행 문구 (틸, role=status)
│ ┌───────────────────────────────────────── [↑]┐ │  ← 후속 질문창 (진행 중 aria-disabled)
└─└─────────────────────────────────────────────┘─┘
```

### FSD 배치

| 레이어   | 슬라이스·세그먼트         | 만들거나 바꿀 것                                                                                                                                     |
| -------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| shared   | `api`                     | `parseSseChunk`, `postEventStream` (SSE 읽기), `describeError` 409 규칙                                                                              |
| shared   | `lib/text`                | `shortTitle` (탭 제목 30자)                                                                                                                          |
| shared   | `config/routes`           | `routes.thread` → `routes.conversation`                                                                                                              |
| entities | `thread` → `conversation` | Dto·화면 타입, `toConversation`·`toMessage`, 쿼리 키(`stream` 포함), 목록·메시지 쿼리, `createConversation`. `ThreadNavLink` → `ConversationNavLink` |
| features | `ask-question`            | `sendMessage`(만들기 → 이동 → 사용자 메시지 → SSE → 캐시), `AskQuestionForm`에 `conversationId`                                                      |
| pages    | `thread` → `conversation` | 메시지 목록, 진행 문구, 실패·다시 묻기, 질문 말풍선(6줄 + 펼치기), 보이지 않는 `h1`, 탭 제목 30자, 후속 질문창                                       |
| widgets  | `app-sidebar`             | 대화 기록을 `conversation`으로                                                                                                                       |
| app      | `router`, `mocks`         | 경로 바꾸기. 목 4개, SSE 흉내, 견본 답, 시나리오                                                                                                     |

### 화면과 상태

| 상황                                                                | 보여 줄 것                                                                           |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 대화 만드는 중(첫 화면)                                             | 질문창 `aria-busy`, 보내기 `aria-disabled`                                           |
| 대화 만들기 실패                                                    | 질문창 아래 "질문을 보내지 못했습니다. {`describeError` 설명}" (phase 05와 같음)     |
| 답 기다리는 중(첫 `status` 전)                                      | "질문을 보내는 중입니다" (`role="status"`)                                           |
| 진행 중                                                             | 마지막 `status` 문구 (`role="status"`, 틸 점)                                        |
| 답 완료                                                             | assistant 메시지 본문(글자 그대로)                                                   |
| 스트림 실패(`AGENT_FAILED`·끊김)                                    | BE 문구 또는 "답변을 만들지 못했습니다. 다시 시도해 주세요." + "다시 묻기"           |
| 답 없이 끝난 질문(마지막 메시지가 사용자 질문이고 보내는 중이 아님) | "답을 받지 못한 질문입니다." + "다시 묻기" (계약 9번 Case 4)                         |
| 보내기 거절 `409`                                                   | "질문을 보내지 못했습니다. {BE `message`}" (`describeError` 409 규칙). 질문은 남긴다 |
| 보내기 거절 `422`                                                   | "질문을 보내지 못했습니다. {BE `message`}" (phase 05의 422 규칙). 질문은 남긴다      |
| 메시지 불러오는 중·404·오류                                         | phase 03과 같음 (뼈대, `ErrorState`)                                                 |

- 보내기 거절(`409`·`422`)은 phase 05의 방식대로 `describeError`가 BE `message`를 설명으로 준다. BE 형식이 아니면 `describeError`의 고정 문구다.
- 스트림 중 실패(`AGENT_FAILED`)는 `ApiError`가 아니라 SSE `error` 이벤트다. 그 `message`를 그대로 보이고, 비었으면 "답변을 만들지 못했습니다. 다시 시도해 주세요."다.
- 404·500·네트워크는 지금처럼 `describeError`의 고정 문구를 쓴다.

### 새 의존성

없음. react-markdown·remark-gfm은 phase 06에서 확인하고 더한다.

## 테스트 계획

TDD 대상마다 테스트를 먼저 쓰고 RED 커밋한다. BE 응답은 `vi.stubGlobal('fetch', …)`로 만든다.

| 바꿀 동작                                                                                                                                                                                                                                                       | 테스트 파일                                                                              | RED에서 실패할 이유                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------- |
| SSE 나누기: 빈 줄로 이벤트 구분, `event`·`data`, 여러 줄 `data`, `\r\n`, `:` 주석, 조각 경계에 걸친 이벤트(남은 글자 반환)                                                                                                                                      | `src/shared/api/parse-sse.test.ts`                                                       | 함수가 없다                              |
| `postEventStream`: POST 본문·`Accept` 헤더, 스트림이 열리면 `onOpen`, 이벤트를 순서대로 넘김, 모르는 이벤트도 넘김(거르는 건 부르는 쪽), 시작 전 4xx·5xx는 `ApiError`(`onOpen` 안 부름), 본문 없는 응답                                                         | `src/shared/api/event-stream.test.ts`                                                    | 함수가 없다 (`onOpen`은 단계 5에서 더함) |
| 경계 변환: Dto → camelCase, `null` 그대로, 빈 배열                                                                                                                                                                                                              | `src/entities/conversation/model/map-dto.test.ts`                                        | 함수가 없다                              |
| 쿼리: 목록·메시지 경로(`limit=20`), id 인코딩, 404, `createConversation`, `streamQuery` 처음 값 `idle`                                                                                                                                                          | `src/entities/conversation/api/conversation-queries.test.ts` (thread 테스트를 옮겨 고침) | 경로·타입이 다르다                       |
| `sendMessage`: 새 대화면 만들고 스트림이 열리면 이동, 사용자 메시지 먼저 캐시, `status`마다 진행 상태(`step` 있든 없든), `accepted`면 임시 메시지 교체, `result`면 메시지 붙이고 무효화, `error` 이벤트면 실패 상태와 BE 문구, 스트림 전 거절이면 되돌리고 던짐 | `src/features/ask-question/model/send-message.test.ts`                                   | 함수가 없다                              |
| `describeError` 409: BE 형식이면 BE `message`가 설명, `retryable: false`                                                                                                                                                                                        | `src/shared/api/describe-error.test.ts`(더함)                                            | 409가 기본 규칙(다시 시도)으로 간다      |
| 제목 줄이기: 30자 이하면 그대로, 넘으면 앞 30자 + "…", 줄바꿈은 공백으로                                                                                                                                                                                        | `src/shared/lib/text/short-title.test.ts`                                                | 함수가 없다                              |

- 통합 테스트(`app/app-flow.test.tsx`)를 새 흐름에 맞게 고치고 더한다.
  - 첫 질문 → 이동 → 진행 문구 → 답 → 사이드바 갱신
  - 후속 질문
  - `agent-fail` → 다시 묻기
  - `busy`(409), `ask-invalid`(422), `proposal`
  - 긴 질문: 말풍선이 6줄로 잘리고 "질문 전체 보기"로 펼쳐진다, 탭 제목이 30자로 줄어든다
- 목 SSE의 400ms 간격은 테스트에서 0으로 줄인다. 목에 `team2-mock-delay` 값을 두어 고른다.

## 작업 단계

- [x] 0. PR #12(phase 05)를 머지한 `main`으로 브랜치를 옮긴다
- [x] 1. `shared/api`: `parseSseChunk`, `postEventStream` (테스트 먼저)
- [x] 2. `entities/thread` → `entities/conversation` 이름 바꾸기 (`git mv`, 동작 그대로 `refactor`)
- [x] 3. `entities/conversation`: Dto·화면 타입, 경계 변환, 쿼리를 계약대로 (테스트 먼저)
- [x] 4. 목: 계약 4개, SSE 흉내, 견본 답, 시나리오
- [x] 5. `shared/api` `describeError` 409, `shared/lib/text` `shortTitle` (테스트 먼저). `features/ask-question`: `sendMessage` (테스트 먼저), `AskQuestionForm`
- [x] 6. `pages/thread` → `pages/conversation`: 메시지, 진행 문구, 실패·다시 묻기, 긴 질문 표시, 후속 질문창. 라우트·사이드바
- [x] 7. 통합 테스트 고치고 더하기
- [x] 8. 문서: `architecture.md` 3장, `design-system.md` 4.8, phase 05 문서의 04 링크
- [x] 9. `pnpm format:check`, `lint`, `typecheck`, `build`, `test`, `test:scripts`, `check:process` 통과

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] 목 API로 다음이 된다: 첫 화면 질문 → `/conversations/:id` 이동 → 질문이 바로 보임 → 진행 문구가 바뀜 → 답 본문이 보임 → 사이드바 맨 위에 그 대화가 생김.
- [x] 후속 질문이 같은 대화에 붙고, 진행 중에는 보낼 수 없다.
- [x] `agent-fail`에서 실패 문구와 "다시 묻기"가 보이고, 다시 묻기로 답을 받는다. `busy`(409)와 `ask-invalid`(422)에서 "질문을 보내지 못했습니다. {BE message}"가 보이고 질문은 남는다.
- [x] `proposal` 시나리오(`accepted`·`step`)와 기본 시나리오(초안 그대로)가 같은 화면 결과를 낸다.
- [ ] 긴 질문(2000자, 공백 없는 긴 URL 포함): 질문 말풍선이 6줄로 잘리고 펼칠 수 있으며, 가로로 넘치지 않고, 탭 제목은 30자로 줄어든다.
- [x] 화면 코드(`pages`·`widgets`·`features`의 `.tsx`)에 kebab-case 키 접근(`['message-id']`)이 없다. 변환은 `entities/conversation` 한 곳이다.
- [x] `fetch`는 `shared/api` 밖에서 쓰지 않는다 (가드레일 통과).
- [x] 진행 문구가 `role="status"`로 읽히고, 페이지 `h1`은 하나(보이지 않는 대화 제목)다. 질문은 말풍선이고 제목 태그가 아니다.
- [x] 내 질문은 오른쪽 말풍선, AI 답은 말풍선 없이 본문 폭이다. (DOM과 클래스로 확인. 화면 모양은 브라우저로 보지 못함)
- [x] `docs/architecture.md`에 계약 링크, 경계 변환, SSE, 목 시나리오, 갱신한 "BE와 합의할 것"이 있다.
- [x] 새 의존성이 없다.

## 위험과 열린 질문

1. **계약은 초안이다** (PR #9 머지 전). 바뀌면 `entities/conversation`과 목만 고치면 되게 모아 둔다.
2. **대화 화면의 제목**: 대화 하나를 받는 API가 없어서 첫 사용자 메시지를 제목으로 쓴다. 메시지가 20개를 넘으면 최신 페이지에 첫 질문이 없다. 리뷰에 없던 의견이라, PR #9에 "메시지 응답이나 대화에 제목 넣기"를 제안할지 정한다.
3. **질문 길이 상한**: BE가 상한과 422 `message`를 정하는 것은 phase 05 위험 1과 같다. 이 phase는 05의 방식을 메시지 API에 그대로 쓴다.
4. **SSE와 프록시**: 배포 때 버퍼링(`X-Accel-Buffering: no`, heartbeat `: ping`)을 정한다 (FE 리뷰). 파서는 `:` 주석 줄을 무시하므로 heartbeat가 와도 된다. cookie `SameSite`·`Secure`도 배포 구조와 함께 본다.
5. **끊김과 다시 묻기**: 끊겼을 때 BE가 run을 끝까지 돌릴지, 사용자 메시지를 남길지가 정해지지 않았다 (FE 리뷰 900행). 지금은 계약 9번 Case 4처럼 "답 없는 질문"이 남는다고 보고 다시 묻기를 둔다. 다시 묻기는 같은 질문을 한 번 더 저장할 수 있다. BE 결정에 따라 다시 묻기를 바꾸거나 없앤다.
6. **M2의 8·9번 공백**: 실제 BE M2에는 대화 목록(8)·지난 메시지(9)가 없다. 이 phase는 목으로 둘 다 계약 모양대로 쓴다. 실제 BE에 붙일 때(M2)는 사이드바 기록과 지난 대화를 어떻게 처리할지 정해야 한다(예: 브라우저에 대화 id·제목·메시지를 남김). "FE에서 따로 처리"의 구체적인 방식은 그 phase에서 정한다.

## 변경 기록

- 2026-12-16: 작성. 처음에는 FE 가정(턴·폴링·관련 질문)으로 "답변 화면"을 썼다가, BE 계약 초안(PR #9)을 보고 계약 맞추기(04)와 렌더링(05)으로 다시 썼다.
- 2026-12-16: PR #9의 FE 리뷰 코멘트를 반영. 질문 길이 제한 없앰, 422·409·`AGENT_FAILED`는 BE 문구, 제안 중인 `accepted`·`step`·snake_case에 대비, 8·9번 M3, 끊김 규칙 미정.
- 2026-12-16: phase 05(PR #12)와 겹치는 것을 뺐다: 질문 길이 제한 삭제, 422 처리, 목 `ask-invalid`. 05 리뷰가 넘긴 긴 질문 표시와 409 안내를 더했다. 선행 phase에 05를 넣었다.
- 2026-12-16: 구현 중 변경. 첫 질문은 대화를 만든 직후가 아니라 메시지 스트림이 열린 뒤 이동한다(`postEventStream`의 `onOpen`). 스트림 전 `409`·`422`를 첫 화면 질문창에 보이고 질문을 남기려고. 대화 화면은 `streamQuery`로 진행 상태를 읽는다.
- 2026-12-16: 구현. 계획 밖 변경:
  - `shared/api/client.ts`에 테스트가 없어 TDD 가드가 수정을 막았다. 지금 동작을 고정하는 `client.test.ts`를 먼저 두고, 주소·본문 읽기를 `apiUrl`·`readBody`로 꺼냈다(`refactor`).
  - clarification 선택지는 phase 06에서 버튼으로 만들 때까지 답변 아래 글자 목록으로 보인다(선택지를 모르면 답할 수 없어서).
- 2026-12-16: 답변 렌더링 phase 번호를 05에서 06으로 고침. 05는 이미 "질문 길이 제한 없애기"가 썼다(이 문서를 처음 쓸 때 놓침).
- 2026-12-16: 리뷰 통과(수정 후). 대화를 오갈 때 보내는 상태가 따라오던 문제를 고침. 긴 질문의 화면 모양은 브라우저로 보지 못해 완료 기준의 긴 질문 항목은 체크하지 않았다 (리뷰 3절).
- 2026-12-16: 리뷰 뒤 계획 변경 (사용자 결정). 질문을 제목(`h1`·`h2`)이 아니라 오른쪽 말풍선으로 보인다. "Perplexity형"을 "질문 = 제목"으로 해석했는데, 사용자가 바란 chat UI는 질문이 말풍선이었다. AI 답은 말풍선 없이 본문 폭(출처·표를 넓게). 페이지 `h1`은 보이지 않는 대화 제목. 긴 질문은 6줄 + 펼치기.
- 2026-12-16: 말풍선 변경 구현·리뷰 (리뷰 1.7절). 완료.
