# FE 아키텍처

## 1. 기술스택

| 영역           | 선택                                                    | 버전(세팅 시점) |
| -------------- | ------------------------------------------------------- | --------------- |
| 빌드/개발 서버 | Vite                                                    | 8               |
| UI             | React + TypeScript                                      | 19 / 6          |
| 라우팅         | React Router (Data mode)                                | 8               |
| 서버 상태      | TanStack Query                                          | 5               |
| 스타일         | Tailwind CSS + shadcn/ui (Radix)                        | 4               |
| HTTP           | 브라우저 기본 `fetch` 래퍼 (`src/shared/api/client.ts`) | –               |
| 목 API         | MSW                                                     | 3               |
| Markdown       | react-markdown + remark-gfm (답 본문, phase 07)         | 10 / 4          |
| PDF            | pdfjs-dist (출처 패널 쪽 그리기·형광, phase 26)         | 6.5             |
| 테스트         | Vitest + Testing Library (jsdom)                        | 5               |
| 린트/포맷      | ESLint + steiger(FSD) + Prettier                        | 10 / 0.10 / 3   |
| 패키지 매니저  | pnpm (Corepack으로 버전 고정)                           | 12              |
| Node           | 24 LTS                                                  | –               |

### 왜 이렇게 골랐나

- **SPA(Vite + React)로 시작한다.** BE는 별도 서버이고, 지금은 검색 노출(SEO)이 중요하지 않다. SSR 프레임워크(Next.js 등)는 서버 운영·배포·데이터 패칭 위치를 함께 고민해야 해서 초기 속도를 늦춘다.
- **나중에 SEO가 필요해지면 React Router framework mode로 옮긴다.** 지금 쓰는 Data mode(`createBrowserRouter`)와 같은 라이브러리라서 라우트·컴포넌트를 대부분 그대로 두고 SSR이나 정적 생성(prerender)을 라우트 단위로 켤 수 있다. 이를 위해 페이지는 라우트 단위 파일로 나눠 둔다.
- **axios 대신 `fetch`를 쓴다.** 2026-03 axios npm 계정 탈취로 악성 버전이 배포된 사고가 있었다. 우리 용도엔 `fetch` 래퍼와 TanStack Query로 충분하므로 의존성 자체를 줄인다.
- **shadcn/ui는 Radix 기반**으로 세팅했다. 컴포넌트 코드가 레포에 복사되는 방식이라 디자인에 맞춰 직접 고치기 쉽고, Radix는 예시와 레퍼런스가 가장 많다.

### 빌드 덩어리 ([phase 16](phases/16-code-splitting.md))

목을 끈 배포 빌드는 JS를 세 덩어리로 나누고, pdf.js는 따로 둔다(압축 전, 2026-12-20, 대화 화면·pdf.js는 2026-12-31 phase 26).

| 덩어리             | 크기(gzip)      | 담는 것                                                            | 언제 받나                     |
| ------------------ | --------------- | ------------------------------------------------------------------ | ----------------------------- |
| `index-*`          | 183 kB (53 kB)  | 앱 코드, `cn`, TanStack Query, Radix 등                            | 처음                          |
| `vendor-react-*`   | 317 kB (100 kB) | `react`, `react-dom`, `scheduler`, `react-router`                  | 처음 (`modulepreload`)        |
| `conversation-*`   | 227 kB (72 kB)  | 대화 화면(`pages/conversation`)과 답 마크다운(`react-markdown` 등) | 첫 화면이 정해진 뒤 미리 받음 |
| `pdf-*`            | 444 kB (134 kB) | pdf.js(`pdfjs-dist`)                                               | 패널에서 PDF를 처음 열 때     |
| `pdf.worker.min-*` | 1.27 MB         | pdf.js 작업자(PDF 해석은 여기서)                                   | 위와 같이                     |

- **대화 화면은 라우트 `lazy`로 받는다** (`app/router/router.tsx`). 로그인·첫 화면에는 마크다운 그리기가 필요 없다. 첫 화면이 정해지면(loader 끝, 이동 중 아님) 한 번 미리 받아서, 첫 화면에서 질문을 보내고 대화로 옮길 때 기다리지 않는다. 아직 받는 중이면 다 받을 때까지 지금 화면에 머문다.
- **덩어리를 못 받으면**(네트워크 끊김, 다시 배포해서 예전 파일이 없어짐) 라우트 에러로 `RouteErrorPage`의 `새로고침`이 뜬다. 저절로 새로고침하지 않는다(되풀이 위험). 배포 방식을 정할 때 다시 본다.
- **React와 라우터는 `vendor-react`로 묶는다** (`vite.config.ts`의 `build.rolldownOptions.output.codeSplitting.groups`). 우리 코드가 바뀌어도 이 덩어리 이름은 그대로라 브라우저 캐시를 쓴다. 따로 두지 않으면 첫 덩어리가 500 kB 경고선을 넘는다.
- 묶음을 나누면 rolldown이 공통 도우미를 `rolldown-runtime-*`(1 kB 아래)로 뺀다.
- 목(`VITE_API_MOCK=true`)으로 빌드하면 MSW가 `browser-*` 덩어리(약 411 kB)로 따로 나온다. 배포 빌드에는 없다.
- 크기는 `vite build --sourcemap`의 sourcemap을 풀어 원본 패키지별로 셌다. 새 덩어리를 떼거나 다시 경고가 나면 같은 방법으로 잰다.

## 2. 폴더 구조

[Feature-Sliced Design](https://feature-sliced.design)을 따른다. 레이어, 슬라이스, Public API 규칙은 [CLAUDE.md](../CLAUDE.md) "아키텍처 (FSD)"에 있고, `pnpm lint`가 steiger(`steiger.config.ts`)로 검사한다.

```
src/
├── main.tsx                  # Vite 진입점. @/app만 import (목을 켜고 렌더)
├── app/                      # 앱 초기화
│   ├── App.tsx               # Provider 조립, 전역 스타일 import
│   ├── index.ts
│   ├── app-flow.test.tsx     # 앱 흐름 통합 테스트 (실제 라우터 + 목 API)
│   ├── api/query-client.ts   # TanStack Query 기본 설정
│   ├── layouts/              # RootLayout(사이드바 + 본문), AppLoading
│   ├── mocks/                # 개발용 MSW 목 API (3장 "목 API")
│   ├── router/               # 모든 라우트 정의(대화 화면은 lazy), 화면 이동 때 h1로 포커스 옮기기
│   └── styles/index.css      # 전역 스타일, 디자인 토큰
├── pages/                    # 라우트 하나 = 슬라이스 하나
│   ├── home/                 # / 첫 화면: 제목, 질문창, 예시 질문
│   ├── conversation/         # /conversations/:conversationId 대화 화면: 메시지, 진행 문구, 다시 묻기, 후속 질문창
│   ├── not-found/
│   └── route-error/          # 라우터 ErrorBoundary
├── widgets/
│   └── app-sidebar/          # 데스크톱 사이드바, 모바일 위쪽 막대와 서랍, 대화 기록
├── features/
│   ├── ask-question/         # 질문창과 sendMessage(대화 만들기 → SSE 받기 → 캐시 갱신)
│   └── theme-toggle/         # 테마 바꾸기
├── entities/
│   ├── conversation/         # 계약 Dto와 화면 타입, 경계 변환(map-dto), 쿼리(목록·메시지·진행 상태), 기록 링크
│   └── document/             # 공고: 쿼리(원문 PDF·기본 정보), 요약 항목, PDF 주소, 보이는 글자, PDF 보기(DocumentPdf: 근거 쪽·형광·쪽 넘기기)
└── shared/
    ├── api/                  # apiClient(fetch 래퍼), ApiError, describeError, postEventStream(SSE)
    ├── config/               # 화면 주소(routes)
    ├── lib/
    │   ├── dom/              # 브라우저 구독 훅: 문서 제목, 미디어 쿼리, 요소 폭
    │   ├── pdf/              # pdf.js 열기(늦게 받음), 쪽·글자 받기 훅, 인용문 찾기, 형광 사각형 (phase 26)
    │   ├── text/             # shortTitle (탭·사이드바 제목 30자)
    │   ├── theme/            # ThemeProvider, useTheme
    │   └── utils.ts          # cn() (우리 토큰을 아는 tailwind-merge)
    └── ui/                   # shadcn/ui 컴포넌트 (pnpm exec shadcn add <name>)
```

규칙 요약 (자세한 것은 CLAUDE.md):

- 위 레이어만 아래 레이어를 import 한다. 같은 레이어의 슬라이스끼리는 import 하지 않는다.
- 슬라이스 밖에서는 `index.ts`로만 import 한다 (`@/features/theme-toggle`). `shared/ui`만 파일별로 import 한다 (`@/shared/ui/button`).
- `pages`는 얇게 유지한다. 한 페이지에서만 쓰는 코드는 그 페이지 슬라이스 안에 두고, 두 곳 이상에서 쓰이면 아래 레이어로 내린다.

## 3. BE API 연동

- BE의 엔드포인트와 요청·응답 형식은 BE 레포의 API 계약이 기준이다: `team2-rfp-insight`의 `docs/API.md` (지금 Draft v5 `353d7f9`, 처음 합의는 [PR #9](https://github.com/Intermediate-project-team2/team2-rfp-insight/pull/9)). BE 구현 뒤에는 FastAPI의 `/openapi.json`이 기준이 된다.
- 모든 요청은 `apiClient`(`src/shared/api/client.ts`)를 거친다. JSON 직렬화, 쿼리스트링, 에러(`ApiError`, `status`/`body`/`code` 포함)를 한곳에서 처리한다. BE 에러 본문이 `{ code, message }` 형식이면 `message`가 `ApiError.message`, `code`가 `ApiError.code`가 된다.
- 화면에 에러를 보여 줄 때는 `describeError()`(문구)나 `shared/ui/error-state.tsx`(안내 + 다시 시도)를 쓴다. 4xx는 다시 요청해도 같으므로 쿼리가 재시도하지 않는다 (`app/api/query-client.ts`).
- 기본 주소는 `VITE_API_BASE_URL`, 비어 있으면 같은 출처의 `/api`로 보낸다. 쿠키 인증을 쓰면 이 값은 같은 출처의 상대 경로(`/api`)여야 한다. 절대 주소를 넣으면 다른 출처라 쿠키가 붙지 않는다.
- 개발 중엔 Vite 개발 서버가 `/api`를 `API_PROXY_TARGET`(기본 `http://localhost:8080`)으로 넘긴다. 그래서 로컬에서는 CORS 설정 없이 BE에 붙을 수 있다.
- 쿠키 기반 인증을 쓸 수 있도록 `credentials: 'include'`로 보낸다.
- 서버 데이터는 TanStack Query로 가져온다. 슬라이스의 `api/`에 쿼리 키와 쿼리 옵션을 함께 만든다.

```ts
// src/entities/post/api/post-queries.ts (예시)
export const postKeys = {
  all: ['posts'] as const,
  detail: (postId: string) => ['posts', postId] as const,
}

export const postDetailQuery = (postId: string) =>
  queryOptions({
    queryKey: postKeys.detail(postId),
    queryFn: () => apiClient.get<PostDetail>(`/posts/${encodeURIComponent(postId)}`),
  })

// 쓰는 곳: const post = useQuery(postDetailQuery(postId))
```

### 흐름 한눈에

아래 절들의 내용을 그림 두 장으로 모았다. 자세한 규칙과 이유는 각 절에 있다. 배포에서 요청이 지나는 길(nginx → BE)은 5장에 있다.

**들어오기와 로그인** (아래 "로그인", `app/router`)

```mermaid
flowchart TD
    open(["🌐 주소로 들어옴 (새로고침·링크 포함)"]) --> nginx["nginx: 파일이 없으면 index.html"]
    nginx --> path{"어느 주소?"}

    path -->|"/login"| guest{"로그인했나?<br/>GET /api/auth/me"}
    guest -->|"예"| next["next 주소로 (앱 안 경로만, 아니면 /)"]
    guest -->|"아니오"| login["🔐 로그인 화면"]
    login -->|"POST /api/auth/login 성공"| clear["쿼리 캐시 비우기"] --> next
    login -->|"401·422"| loginErr["문구 보이기"] --> login

    path -->|"그 밖"| need{"로그인했나?<br/>GET /api/auth/me<br/>(처음 한 번, 그 뒤 캐시)"}
    need -->|"아니오 (401)"| toLogin["/login?next=가려던 주소"] --> login
    need -->|"500·서버 꺼짐"| routeErr["❌ 라우트 오류 화면 (새로고침)"]
    need -->|"예"| layout["사이드바 + 본문<br/>GET /api/conversations (대화 기록)"]
    next --> layout

    layout --> home["첫 화면 /"]
    layout --> conv["대화 화면 /conversations/:id<br/>(lazy, 첫 화면 뒤 미리 받음)"]
    layout --> notFound["없는 주소"]
    layout -. "쓰는 중 401 (로그인 풀림)" .-> expired["/login?next=지금 주소<br/>'풀렸습니다' 안내"] --> login

    classDef screen fill:#90EE90,stroke:#333,stroke-width:2px,color:#063
    classDef decision fill:#FFD700,stroke:#333,stroke-width:2px,color:#000
    classDef step fill:#87CEEB,stroke:#333,stroke-width:2px,color:#003
    classDef error fill:#FFB6C1,stroke:#DC143C,stroke-width:2px,color:#000
    class login,home,conv,notFound,layout screen
    class path,guest,need decision
    class open,nginx,next,clear,toLogin,expired step
    class loginErr,routeErr error
```

**질문과 답, 출처** (아래 "대화 API"·"공고 기본 정보", `features/ask-question`, `pages/conversation`)

```mermaid
flowchart TD
    ask(["💬 질문 보내기 (질문창·예시 질문·선택지·다시 묻기)"]) --> has{"대화가 있나?"}
    has -->|"첫 화면"| create["POST /api/conversations"] --> temp
    has -->|"대화 화면"| temp["질문을 화면에 먼저 붙임<br/>(다시 묻기면 붙이지 않음)"]
    temp --> post["POST /api/conversations/:id/messages<br/>(SSE)"]

    post -->|"열리기 전 거절<br/>409·422·404·500"| reject["질문 되돌리고<br/>질문창에 이유"]
    post -->|"열림"| move["첫 질문이면 대화 화면으로 이동"]
    move --> events["accepted 한 번 → status 여러 번<br/>임시 질문을 저장된 질문으로, 진행 문구 바꾸기"]
    events -->|"result"| answer["✅ 답 붙이기<br/>대화 기록 다시 받기"]
    events -->|"error (AGENT_FAILED)"| failed["BE 문구 + 다시 묻기"]
    events -->|"답 없이 끊김"| load
    failed -. "다시 묻기" .-> ask
    reject -->|"409 (다른 탭에서 답하는 중)"| load

    open(["대화 화면 열기 (새로고침·대화 기록 링크)"]) --> load["GET /api/conversations/:id/messages?limit=20"]
    load --> answering{"is_answering?"}
    answering -->|"true"| wait["답변을 만드는 중<br/>질문창 막고 2초마다 다시 받기"] --> load
    answering -->|"false"| shown["메시지 보이기<br/>(답 없는 마지막 질문엔 재시도 버튼)"]

    answer --> cite["답의 출처 링크 [n] 누르기"]
    shown --> cite
    cite --> panel["📄 출처 패널 (주소 ?source=…)"]
    panel -->|"처음"| summary["공고 요약<br/>GET /api/documents/:doc_id/metadata"]
    summary <-->|"근거·쪽 누르기"| pdf["근거 PDF 쪽<br/>GET /api/documents/:doc_id/raw → pdf.js canvas + 형광"]

    classDef screen fill:#90EE90,stroke:#333,stroke-width:2px,color:#063
    classDef decision fill:#FFD700,stroke:#333,stroke-width:2px,color:#000
    classDef step fill:#87CEEB,stroke:#333,stroke-width:2px,color:#003
    classDef error fill:#FFB6C1,stroke:#DC143C,stroke-width:2px,color:#000
    class answer,shown,wait,panel,summary,pdf screen
    class has,answering decision
    class ask,open,create,temp,post,move,events,load,cite step
    class reject,failed error
```

색: 초록 화면, 노랑 갈림길, 파랑 처리·요청, 분홍 실패.

### 대화 API (계약 Draft v2)

[phase 04](phases/04-conversation-api.md)에서 계약에 맞췄고 [phase 06](phases/06-contract-v2.md)에서 v2(`00933cb`)로 바꿨다. FE가 쓰는 것은 아래 다섯이다. 계약이 바뀌면 `entities/conversation`과 `app/mocks`만 고친다.

| #   | 메서드·경로                                    | 요청          | 응답                                                                                                                                                                                                             |
| --- | ---------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5   | `POST /api/conversations`                      | –             | `201 { conversation_id }`                                                                                                                                                                                        |
| 6   | `POST /api/conversations/:id/messages`         | `{ content }` | SSE: `accepted` 한 번 → `status` 0번 이상 → `result` 또는 `error` 한 번. 시작 전 404·409·422·500                                                                                                                 |
| 8   | `GET /api/conversations`                       | –             | `{ conversations: [{ conversation_id, title, updated_at }] }` 최근 순, 빈 대화 제외 (M3). `title`은 첫 질문 전체(줄바꿈 포함, BE #38)이고 사이드바가 `shortTitle`로 30자 + "…"로 줄인다                          |
| 9   | `GET /api/conversations/:id/messages?limit=20` | –             | `{ messages, has_more, is_answering }` (페이지 안은 오래된 순). 없으면 404 (v4부터 M2)                                                                                                                           |
| 7   | `GET /api/documents/:doc_id/raw`               | –             | 공고 원문 PDF. 출처 원문 패널이 Blob으로 받는다. "새 탭에서 열기" 링크 주소로도 쓴다 (M2). 404 `NOT_FOUND`는 공고 없음·PDF 파일 없음 두 가지이고 FE는 나누지 않는다. 중복 공고는 대표 공고의 PDF가 온다 (BE #37) |

- **경계 변환**: 계약 키는 snake_case다(`message_id`). `entities/conversation/model/map-dto.ts`가 화면용 camelCase 타입으로 바꾼다. 화면 코드는 Dto를 쓰지 않는다.
- **SSE**: `EventSource`는 GET만 돼서 `shared/api/postEventStream`이 `fetch` 본문을 읽는다. 조각 나누기는 `parseSseChunk`다. `data`는 한 줄 JSON이고, `:`로 시작하는 줄(`: ping`)은 무시한다. 스트림 전 실패는 `ApiError`, 열리면 `onOpen`.
- **이벤트**
  - `accepted`: 저장된 사용자 메시지. 임시 질문을 이것으로 바꾼다. 같은 id가 이미 있으면 하나만 남긴다.
  - `status`: `{ step, message }`. `step`은 7종(`analyze` `find` `client` `search` `calculate` `answer` `verify`. BE PR #23이 `summary`를 없앰 phase 18, BE #48이 고객사 도구의 `client`를 더함 phase 21)이고 순서가 없으며 같은 step이 다시 온다(`analyze`는 도구를 부를 때마다). 화면은 `message`만 보인다.
  - `result`: 답(메시지). `error`: `AGENT_FAILED`.
  - 모르는 이벤트는 무시한다.
- **질문 보내기** (`features/ask-question/model/send-message.ts`)
  1. 대화가 없으면 만든다.
  2. 질문을 메시지 캐시에 먼저 붙인다(다시 묻기면 붙이지 않음).
  3. 진행 상태를 `conversationKeys.stream(id)`에 쓴다. 대화 화면은 `streamQuery`로 읽는다.
  4. 첫 질문은 스트림이 열린 뒤 대화 화면으로 이동한다.
  5. `result`면 답을 붙이고 목록을 무효화한다. `error`면 실패 상태다.
  6. 답 없이 끊기면 실패로 두지 않고 메시지를 다시 받는다. v2는 끊겨도 run을 끝까지 돌리고 저장한다.
- **지난 메시지(9번) 페이지** ([phase 10](phases/10-older-messages-and-scroll.md))
  - `messagesQuery`는 무한 쿼리(`infiniteQueryOptions`)다. 첫 페이지는 `?limit=20`, 다음 페이지는 지금 가장 오래된 메시지 id를 `before`로 보낸다(`getNextPageParam`). `has_more`가 `false`면 다음 페이지가 없다.
  - 캐시 값은 `{ pages, pageParams }`(`MessagePages`)이고 첫 페이지가 최신이다. 화면은 `pagesToMessages`로 오래된 순 한 줄로 편다. 답변 중 여부는 최신 페이지의 값이다(`isAnsweringNow`).
  - 질문 보내기는 최신 페이지에만 붙인다(`updateLatestPage`). 받아 둔 이전 페이지는 건드리지 않는다.
  - 다시 받기(답변 중 2초, 무효화)는 받아 둔 페이지를 첫 페이지부터 다시 받고 `before`를 새로 계산한다. 그 사이 새 메시지가 생겨도 빠지거나 겹치지 않는다. 대신 페이지 수만큼 요청이 간다.
- **답변 중(`is_answering`)**: 9번이 `true`면 대화 화면이 "답변을 만드는 중입니다"를 보이고 질문창을 막는다. 2초마다 다시 받는다(`messagesRefetchInterval`, 간격은 FE가 정함). 이 화면에서 보내는 중이면 다시 받지 않는다.
- **다시 묻기**
  - 답 없이 끝난 마지막 질문에는 문구 없이 재시도 버튼만 보인다.
  - 스트림 도중 `AGENT_FAILED`면 BE 문구와 "다시 묻기"를 보인다.
  - 둘 다 같은 질문을 `retry`로 보낸다. BE는 새로 저장하지 않고 그 질문으로 다시 실행한다.
- **오류 문구**: 보내기 거절 `409`·`422`는 `describeError`가 BE `message`를 설명으로 준다. 질문창이 "질문을 보내지 못했습니다. {설명}"을 보이고 질문을 되살린다.
  - `409`면 다른 곳(다른 탭)에서 보낸 질문에 답하는 중이다. `sendMessage`가 그 대화의 메시지를 무효로 해서 다시 받는다. 그러면 그 질문과 `is_answering: true`가 와서 위의 답변 중 화면이 이어지고, 답이 끝나면 새로고침 없이 보인다. 문구는 다음에 보낼 때까지 남는다 ([phase 14](phases/14-busy-refetch.md)).
  - 창으로 돌아올 때는 다시 받지 않는다(`refetchOnWindowFocus: false`). 그래서 다른 탭에서 보낸 질문은 이 탭에서 보내다 409를 받거나 새로고침해야 보인다.
- 질문 길이는 FE가 제한하지 않는다. BE 상한(지금 4,000자, 환경변수로 바뀜)을 넘으면 `422`의 `message`를 그대로 보인다 ([phase 05](phases/05-question-length.md)).
- **답 렌더링** ([phase 07](phases/07-answer-rendering.md), `pages/conversation`)
  - `content`는 Markdown이다. `react-markdown` + `remark-gfm`(표)으로 그린다. raw HTML은 그리지 않고(`rehype-raw` 안 씀), 링크 주소는 기본 `urlTransform`이 걸러 `javascript:` 등이 빠진다. 이미지는 그리지 않는다(외부 요청 차단). `dangerouslySetInnerHTML`을 쓰지 않는다.
  - 본문의 `[n]`은 `citations[].number`와 짝이다. `lib/remark-citations.ts`가 글자 속 `[n]` 중 `citations`에 있는 번호만 출처 링크로 바꾼다(`[01]`처럼 0으로 시작하면 아님). 인라인 코드·링크 안은 건드리지 않는다.
  - 출처는 두 종류다(BE #48, [phase 21](phases/21-client-citations.md)). `doc_id`와 `client_id` 중 하나만 값이 있다. **공고 출처**는 `doc_id`·`page`가 있고 PDF와 공고 요약을 연다. **고객사 출처**는 `doc_id`·`page`가 null이고 `title`이 고객사 이름, `field`가 근거 종류(`clients` `qualifications` `projects` `staff`), `quote`가 프로필의 그 행이다. PDF가 없다. `map-dto`가 `doc_id`로 나눠 화면 타입 `Citation = NoticeCitation | ClientCitation`(`kind`)으로 바꾼다. 고객사 출처에는 `docId`가 없어서 PDF·요약 코드에 넘기면 typecheck가 막는다. `client_id`는 화면에서 쓰지 않아 옮기지 않는다. 고객사 프로필 조회 API는 BE에 없다.
  - 출처는 원문 패널에서 연다 ([phase 08](phases/08-source-panel.md)). 고객사 출처도 같은 주소로 열고, 패널은 근거 종류와 quote 전체만 보인다(주소의 `view`를 보지 않음). 출처 링크는 대화 주소의 `?source={message_id}:{n}`(`lib/source-param.ts`)이고, 대화 화면이 그 답의 `citations`에서 출처를 찾는다. 없으면 패널을 열지 않는다.
  - 패널은 `entities/document`의 `DocumentPdf`로 PDF를 보인다(phase 13에서 `pages/conversation`에서 내림). `documentRawQuery`로 7번을 Blob으로 받고(`apiClient.getBlob`, 다시 받지 않음), pdf.js(`pdfjs-dist`, `shared/lib/pdf`)로 열어 근거 쪽을 canvas에 그리고 quote를 찾아 형광을 얹는다([phase 26](phases/26-pdf-highlight.md)). 앱이 직접 받는 것은 404·401을 패널 안 문구로 보이고 목 API로도 열기 위해서다. 대신 다 받아야 보인다. pdf.js(약 440KB)와 작업자(약 1.2MB)는 패널에서 PDF를 처음 열 때 받는다(dynamic import). pdf.js가 폴더 주소로만 받는 CMap·표준 글꼴·wasm·ICC는 `vite.config.ts`의 `pdfjsAssets` 플러그인이 `pdfjs-dist`에서 `/pdfjs/…`로 내주고(개발) `dist/pdfjs/…`로 복사한다(빌드). "새 탭에서 원문 열기"는 지금처럼 BE 주소 `#page=N`(브라우저 내장 뷰어)이다.
  - 패널의 "새 탭에서 열기"는 `documentPdfUrl`: `apiUrl('/documents/{인코딩된 doc_id}/raw')` + `#page=N`. 404·401이면 새 탭에 BE 응답이 그대로 보인다(로그인 phase에서 다시 본다).
  - `type`: `clarification`은 마지막 메시지일 때만 선택지 버튼을 두고, 고른 값을 새 질문으로 보낸다. `abstain`은 흐린 글자다.
  - 마지막 메시지가 clarification이면 BE는 다음 입력을 무엇이든 그 답으로 처리한다. 질문창 안내 문구(`lib/composer-hint.ts`)로 알린다.
- 대화 화면 제목은 첫 사용자 메시지다(대화 하나를 받는 API가 없다). 탭 제목은 앞 30자로 줄인다.

### 공고 기본 정보 (계약 v6 10번, [phase 13](phases/13-document-screen.md), [phase 15](phases/15-panel-summary.md), [phase 17](phases/17-metadata-v6.md), [phase 18](phases/18-agent-reply.md))

| #   | 메서드·경로                           | 응답                                                                                                                                                                                                                                                       |
| --- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10  | `GET /api/documents/:doc_id/metadata` | key 26개(데이터 파트 CSV 열 이름). 화면에 쓰는 것(phase 23 출처 미리보기 카드): `agency`, `budget_krw`, `duration_text`, `duration_days`, `bid_deadline_date`, `bid_deadline_time`, `deadline_source`. 없는 값은 null, 목록은 `[]`. 없으면 404 `NOT_FOUND` |
| 11  | `GET /api/documents/:doc_id/summary`  | 부르지 않는다(phase 17). BE가 아직 mock이라 어느 공고든 같은 요약을 준다. BE BACKLOG 11단계가 실제로 생기면 다시 붙인다                                                                                                                                    |

- 쿼리는 `entities/document/api/document-queries.ts`의 `documentMetadataQuery`. camelCase로 바꾸고, null이거나 빠진 값은 `null`, 빠진 목록은 `[]`다. 마감은 `bid_deadline_date`와 `bid_deadline_time`을 합친다(`2027-01-05T17:00:00`, 날짜만이면 `2027-01-05`, 날짜가 없으면 null). 공고는 바뀌지 않는다고 보고 다시 받지 않는다(`staleTime: Infinity`).
- 10번은 출처 미리보기 카드(`pages/conversation`의 `CitationPreview`, [phase 23](../phases/23-citation-preview.md))가 카드를 열 때 부른다(같은 공고는 캐시). 실패하면 카드의 공고 정보 자리에 한 줄 안내만 보이고 quote는 그대로다. 출처 원문 패널의 요약 보기(phase 15·17)는 phase 23에서 없앴다.
- 카드의 공고 정보 한 줄은 `pages/conversation/lib/citation-preview.ts`(`previewFacts`)가 10번 값으로 만든다: 발주기관·예산(줄여 씀, `formatBudgetShort`)·사업기간·제출마감. 값이 없는 칸은 뺀다. 사업기간은 `duration_text`를 먼저 쓴다(데이터 파트 `duration_days`에 개월 × 30이 섞여 있다, BE PR #22). 마감을 나라장터에서 가져왔으면(`deadline_source: 나라장터`) ` (나라장터)`를 붙인다(phase 18). 화면에 쓰지 않게 된 값(`domain`, `tech_tags`, `keywords`, `*_page`, `notice_no`, `notice_date`, `vat_included`)도 Dto 변환에는 남아 있다.
- phase 13의 공고 화면(`/documents/:docId`)은 phase 15에서 없앴다.
- 마감 글자는 `entities/document/lib/format-notice.ts`의 `formatDeadline`: `2027년 1월 5일 17:00`(날짜만 오면 시각 없이). 마감 시각은 KST로 보인다(오프셋이 없으면 KST로 보고, `+09:00`가 아니면 바꾼다). 형식이 다르면 받은 글자 그대로다.
- 주소: 패널에 열린 출처는 대화 주소의 `?source={message_id}:{n}`이다(`pages/conversation/lib/source-param.ts`). 패널은 늘 근거(quote와 근거 쪽 PDF)다. phase 15의 `&view=summary`·`&page=N`은 phase 23에서 없앴고, 예전 주소에 남아 있어도 읽지 않는다.
- BE PR #22(BACKLOG 4단계, `9e82d9b`)부터 10번이 실제 DB 조회다. 적재한 공고만 조회되고, 그 밖은 404다. BE #37부터 7번(PDF)이 BE 데이터 폴더의 실제 파일이고, #38부터 8번(대화 목록)이 실제 조회다. 11번은 아직 BE mock이다.

### 로그인 (계약 v5 2·3·4번, [phase 11](phases/11-login.md)·[12](phases/12-be-auth-check.md))

| #   | 메서드·경로             | 요청                  | 응답                                                                                   |
| --- | ----------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| 2   | `POST /api/auth/login`  | `{ email, password }` | `{ consultant_id, name, email }` + `session` 쿠키(7일). 401 `INVALID_CREDENTIALS`, 422 |
| 3   | `POST /api/auth/logout` | –                     | 204, 쿠키 삭제. 쿠키가 없거나 만료면 401(이미 로그아웃, v5 Case 2)                     |
| 4   | `GET /api/auth/me`      | –                     | 계정, 401 `NOT_AUTHENTICATED`                                                          |

- `/health`·`/auth/login` 밖의 모든 요청은 쿠키가 없거나 만료되면 401 `NOT_AUTHENTICATED`다.
- **로그인 확인** (`app/router/auth-loaders.ts`): 앱 화면(사이드바 레이아웃)의 loader가 `sessionQuery`(4번, 401이면 `null`)를 `ensureQueryData`로 확인한다. 로그인하지 않았으면 `/login?next={경로+쿼리}`로 보낸다. 한 번 확인한 계정은 캐시에 남아(`staleTime: Infinity`) 화면을 옮길 때마다 묻지 않는다. `/login`의 loader는 로그인했으면 `next`로 보낸다.
- **`next`** 는 `safeNextPath`(`shared/lib/url`)로 앱 안 경로만 따른다. `//…`·`/\…`·다른 출처·`/login`은 첫 화면이다.
- **로그인 풀림** (`app/api/session-expiry.ts`): `QueryCache`·`MutationCache`의 `onError`가 `isSessionExpired`(401이면서 `INVALID_CREDENTIALS`가 아님)를 본다. 그러면 한 번만 세션을 `null`로 두고 `/login?next={지금 주소}`로 바꾼다(`replace`, state `SESSION_EXPIRED_STATE`라 로그인 화면이 "풀렸습니다"를 보인다). 이미 로그인 화면이면 하지 않는다. 쿼리 캐시는 비우지 않는다. 비우면 React가 로그인 화면을 그리기 전에 떠 있던 화면이 같은 401 요청을 다시 보낸다([phase 12](phases/12-be-auth-check.md)).
- 로그인에 성공하면(로그인 화면) 쿼리 캐시를 비운다. 그래서 로그인이 풀린 뒤 다른 계정으로 로그인해도 앞 계정의 대화가 남지 않는다. 로그아웃해도 비운다.
- 로그아웃이 401이면 이미 로그아웃된 것이라 성공으로 보고(`logout`), 안내 없이 로그인 화면으로 간다(계약 v5 3번 Case 2).
- `apiClient`는 본문이 빈 응답(204)을 `undefined`로 준다. 204에 `Content-Type: application/json`이 붙어도 파싱하지 않는다.
- 4번이 401 밖으로 실패하면(500·서버 꺼짐) 첫 화면 loader가 실패해 라우트 오류 화면이다.

### 실제 BE에 붙여 개발하기

BE(team2-rfp-insight) README·`docs/development.md`가 기준이다. [phase 12](phases/12-be-auth-check.md)에서 쓴 순서:

1. BE 저장소에서 `.env.example`을 `.env`로 복사하고, `RFP_SESSION_SECRET`(32자 이상)을 새로 만들어 넣는다: `python -c "import secrets; print(secrets.token_urlsafe(32))"`. 없으면 `docker compose` 명령이 실행되지 않는다. `RFP_DATA_DIR`(`data`) 폴더가 있어야 한다.
2. `docker compose up --build -d --wait` (api `8080`, db `5432`).
3. 계정 등록(회원가입 API 없음, 비밀번호 8자 이상): `echo "<비밀번호>" | docker compose exec -T api python -m src add-consultant --email consultant1@example.com --name 김입찰`
4. FE는 목을 끄고 띄운다: `VITE_API_MOCK=false pnpm dev`. Vite가 `/api`를 `localhost:8080`으로 넘겨 같은 출처라 쿠키가 붙는다. 예전에 BE 목으로 받은 `session=mock` 쿠키가 브라우저에 남아 있으면 지운다.

- 2026-12-18 기준(BE develop `bfef3e4`) 실제 구현은 2·3·4·5번이다. 6·7·8·9·10·11번은 BE 목이라 로그인은 확인하지만 고정 응답을 준다(메시지는 어느 대화든 `c_7`의 `m_101`·`m_102`, PDF는 같은 견본, 대화 목록은 고정 목록). 대화 id는 `c_1`, `c_2`처럼 늘어난다.
- 쿠키는 `HttpOnly`, `SameSite=Lax`, 7일, `Secure` 없음(로컬 http). 서버에 세션을 저장하지 않아 로그아웃은 브라우저 쿠키만 지운다.

### 목 API (MSW)

BE가 구현되기 전에는 [MSW](https://mswjs.io)로 위 계약을 흉내 내는 목을 쓴다. 네트워크 단에서 가로채므로 화면 코드는 실제 BE와 똑같이 `apiClient`를 쓴다.

- 켜기: `.env.local`에 `VITE_API_MOCK=true`를 넣고 `pnpm dev`. 값이 없으면 목 코드가 번들에 들어가지 않는다.
- 위치: `src/app/mocks/` (`handlers.ts`, `conversations.ts` 저장소, `answers.ts` 견본 답, `agent-replies.ts` BE PR #23 실제 답변, `documents.ts` 공고 기본 정보, `sample-pdf.ts` 견본 PDF, `browser.ts`, `enable-mocking.ts`). 목은 엔티티 타입을 쓰므로 모든 레이어를 import 할 수 있는 `app`에 둔다.
- 대화와 메시지는 `localStorage`의 `team2-mock-conversations`에 계약 Dto 그대로 남는다. 처음에는 견본 대화 2개가 있다: 예산 질문 하나(`c_seed_budget`)와 질문·답 25쌍(`c_seed_long`, 세 페이지라 "이전 메시지 더 보기"를 볼 수 있다). 지우려면 `localStorage.removeItem('team2-mock-conversations')`. phase 20 전에 저장된 대화는 출처가 예전 공고 번호(`R023` 등)라 요약 보기가 404다. 이 명령으로 지우면 견본으로 다시 시작한다. 저장된 형식이 지금 계약(v2 snake_case)과 다르면(phase 04의 `message-id` 등) 버리고 견본으로 다시 시작한다(리뷰 08). `answering` 시나리오의 뒤에서 도는 run은 `team2-mock-pending`에 답이 저장될 시각으로 남는다. 브라우저 목은 페이지 안에서 돌아서, 메모리에 두면 새로고침할 때 사라지기 때문이다.
- 조회는 300ms 늦게 온다(불러오는 중 화면을 보려고). SSE는 `accepted` 뒤 진행 문구 6개(분석 → 찾기 → 분석 → 검색 → 분석 → 답변 작성, 실제처럼 `analyze`가 반복됨)를 400ms 간격으로 보내고 결과를 보낸다. 간격은 `localStorage.setItem('team2-mock-delay', '<ms>')`로 바꾼다(통합 테스트는 0).
- 4,000자를 넘는 질문은 422 "질문은 4,000자까지 보낼 수 있습니다."(계약 v2 Case 19). 답 없이 끝난 마지막 질문과 같은 내용을 다시 보내면 새로 저장하지 않는다.
- 질문이 BE PR #23 본문의 실제 답변 질문과 글자까지 같으면 그 답을 준다(`agent-replies.ts`, phase 18, 9건): "스마트 가로등 통합관제 보안 요구사항 정리해줘", "스마트 가로등 통합관제 예산 얼마야?", "스마트 가로등 통합관제와 유지보수 예산 비교해줘", "1월 10일까지 마감하는 가로등 공고 보여줘", "예산 100억 넘는 가로등 공고 있어?", "스마트 가로등 통합관제 마감까지 며칠 남았어?", "안녕", "그 사업 보안 요구사항은?", "공공도서관 통합예약시스템 마감 언제야?". 실제 답은 질문마다 달라지므로 화면 모양 확인용이다.
- 그 밖에는 질문 낱말로 계약 문서의 예시를 고른다(괄호는 계약 Case 번호). citation의 page·quote는 PR #23 계약대로다: `보여줘`(5, 번호 목록), `비교`(4, 표), `예산`(3), `보안`·`요구사항`(2, 목록·원문 인용), `R923: …`(7, 선택지에 답함), `마감`(9, clarification 선택지), `요약`(10, 선택지 없는 clarification), `낙찰`(11, abstain), `고객사`·`가람웨어`(7-1, 고객사 출처 둘과 공고 출처 하나, BE #48). 진행 문구에 `client` step이 들어 있다. 그 밖에는 견본 답 한 줄이다(8).
- 공고 원문 PDF(7번)는 `R`+숫자 3자리 문서만 있고(그 밖은 404), 40쪽짜리 견본을 만들어 준다. 쪽마다 문서 id와 `Page N / 40`이 크게 적혀 있어 패널이 그 쪽을 열었는지 눈으로 본다(내장 글꼴에 한글이 없어 영문).
- 공고 기본 정보(10번, `documents.ts`)는 BE PR #22·#23의 샘플 CSV를 BE가 돌려주는 모양 그대로다: `R923`(계약 v6 Case 1), `R931`(4.8억, 마감 2027-01-07 15:00), `R947`(Case 2, 값 없음·`tech_tags: []`), `R952`(마감을 나라장터에서 가져와 쪽 없음). 번호는 BE `22f42c2`가 실제 공고(R001~R100)와 겹치지 않게 바꾼 R9xx다(phase 20). 그 밖은 404 `NOT_FOUND`. 견본 답은 R952를 인용하지 않는다(계약 Case 3-1처럼 citation 없이 답함). `R931`은 견본 답 `비교`의 출처 2라 대화에서 들어가 볼 수 있다(견본 답 글자는 계약 Case 4 그대로라 유지보수 예산이 1.2억으로 다르다). 11번 목은 없다(phase 17).
- 시나리오: 브라우저 콘솔에서 `localStorage.setItem('team2-mock', '<값>')` 후 새로고침. 되돌리기는 `localStorage.removeItem('team2-mock')`.

  | 값           | 동작                                                                                                           |
  | ------------ | -------------------------------------------------------------------------------------------------------------- |
  | `empty`      | 대화 기록이 비었다                                                                                             |
  | `error`      | 대화 기록·메시지 조회가 500                                                                                    |
  | `ask-error`  | 대화 만들기가 500                                                                                              |
  | `busy`       | 메시지 보내기가 409 `CONVERSATION_BUSY`                                                                        |
  | `agent-fail` | 스트림 도중 `event: error`(`AGENT_FAILED`). 질문만 남는다(계약 9번 Case 4)                                     |
  | `answering`  | 스트림이 `accepted` 뒤 바로 끊기고 run은 뒤에서 이어진다. 그동안 9번은 `is_answering: true` (답변 중 새로고침) |

- 없는 대화(`/conversations/nope`)는 404다.
- **로그인** ([phase 11](phases/11-login.md)): 목 계정은 `consultant1@example.com` / `demo-password`(김입찰) 하나다. 목 API일 때만 로그인 화면이 이 계정을 알려 준다. 로그인 상태는 `localStorage`의 `team2-mock-session`에 둔다(브라우저 목은 진짜 쿠키를 만들 수 없다). `/health`·`/auth/login` 밖의 목 API는 로그인하지 않았으면 401이다. 쓰는 중 로그인이 풀리는 것은 `localStorage.removeItem('team2-mock-session')`으로 흉내 낸다. 통합 테스트는 로그인한 상태에서 시작한다.
- 같은 핸들러를 통합 테스트(`src/app/app-flow.test.tsx`)가 MSW node로 쓴다. 핸들러를 바꾸면 이 테스트도 돌려 본다.
- BE에 새 엔드포인트가 생기면 화면을 만들기 전에 목 핸들러부터 추가한다.
- `public/mockServiceWorker.js`는 `msw init`이 만드는 파일이라 고치지 않는다. MSW를 올리면 `pnpm exec msw init public`으로 다시 만든다.

### BE와 합의할 것

BE 계약 Draft v2(PR #9 `00933cb`, FE 승인)의 합의 체크리스트 기준이다.

- [x] API 기본 경로와 로컬 포트: `/api`, `8080`
- [x] 인증 방식: `session` 쿠키. FE는 `credentials: 'include'` 그대로
- [x] 에러 응답 형식: `{ code, message }`. `ApiError`가 읽는다
- [x] API 스펙 공유: 합의 전에는 계약 문서, 구현 뒤에는 `/openapi.json`
- [x] 헬스체크: `GET /api/health`
- [x] JSON 키 형식: snake_case
- [x] SSE: `data`는 한 줄 JSON, 첫 이벤트 `accepted`, `status.step` 7종(PR #23, #48)
- [x] 끊김: run은 끝까지 돌고 저장, 잠금은 run이 끝나야 풀림. 9번 `is_answering`
- [x] 재시도: 같은 `content`면 새로 저장하지 않고 다시 실행
- [x] 질문 상한: 4,000자, 422 `message`로 알림. FE는 숫자를 고정하지 않는다
- [x] PDF 뷰어: 새 탭은 브라우저 내장 뷰어 `#page=N`(phase 07), 원문 패널은 pdf.js로 근거 쪽 + quote 형광(phase 26, phase 08의 iframe을 바꿈)
- [x] `content`의 Markdown 렌더링(표 포함): phase 07
- [ ] M2에는 8번(대화 목록)이 없다(M3). 계약 v4에서 9번(지난 메시지)은 M2로 앞당겨졌다. 실제 BE에 붙일 때 사이드바를 어떻게 처리할지 정한다
- [x] 배포: FE와 BE를 같은 출처(`/api`)로 — FE nginx 컨테이너가 `/api`를 BE `api`로 넘긴다(SSE 버퍼링 끔, 5장, phase 19). HTTPS면 cookie `Secure`(다음 phase). SSE는 BE가 `EventSourceResponse`(버퍼링 끔, 15초 `: ping`)
- [x] 로그인 실패(`INVALID_CREDENTIALS`)는 `describeError`가 BE 문구로 따로 처리 ([phase 11](phases/11-login.md))

## 4. 의존성 보안 (공급망 공격 대비)

`pnpm-workspace.yaml`에 설정되어 있다.

- `minimumReleaseAge: 4320`: 배포된 지 3일이 안 된 버전은 설치하지 않는다. 악성 버전은 대부분 몇 시간 안에 발견되어 내려가기 때문이다. 급한 보안 패치가 필요하면 `minimumReleaseAgeExclude`에 해당 패키지를 잠깐 추가한다.
- `allowBuilds: {}`: 의존성의 설치 스크립트(postinstall 등)는 기본으로 실행하지 않는다. 빌드 스크립트가 꼭 필요한 패키지만 검토 후 허용한다.
- `pnpm-lock.yaml`은 항상 커밋하고, CI에서는 `pnpm install --frozen-lockfile`로 설치한다.
- 새 패키지를 추가할 땐 이름(타이포스쿼팅), 관리 주체, 최근 소유권 변경 여부를 확인한다.

## 5. 배포

[phase 19](phases/19-container-deploy.md). BE와 같은 GCP VM(g2-standard-4, x86_64, JupyterHub와 같이 씀)에서 Docker 컨테이너로 띄운다. 우선 http + VM IP:포트이고, 도메인·HTTPS는 정해지면 다음 phase에서 붙인다.

```
브라우저 ──http://VM_IP:8090──▶ [web: nginx(8080)] ──/api/*──▶ [api: uvicorn(8080)] ──▶ [db]
                                 │ /assets/* (1년 캐시)           (BE Compose 네트워크)
                                 └ 그 밖 → index.html (no-cache)
```

- **같은 출처**: 브라우저에는 `http://VM_IP:8090` 하나다. nginx가 `/api`를 BE `api` 컨테이너로 넘겨 `session` 쿠키(`SameSite=Lax`, `Secure` 없음)가 붙는다. BE `api`의 `127.0.0.1:8080`은 VM 밖에 열지 않는다.
- **파일**
  - `Dockerfile`: `node:24.21.0-bookworm-slim`에서 `pnpm install --frozen-lockfile`(`minimumReleaseAge`·`allowBuilds` 그대로) → `VITE_API_MOCK=false`로 `pnpm build` → `nginxinc/nginx-unprivileged:1.30.6-alpine`(uid 101, 8080)에 `dist`만. 베이스 이미지는 태그와 digest를 같이 적는다. 바꿀 때는 배포된 지 3일 지난 digest를 고른다. MSW worker(`mockServiceWorker.js`)는 이미지에서 뺀다.
  - `.dockerignore`: `.env*`(예시 제외), `node_modules`, `dist`, `.git`, `.claude` 등. 내 PC의 `.env.local`이 이미지에 들어가지 않는다.
  - `deploy/nginx/default.conf.template`: 시작할 때 환경변수(`API_UPSTREAM`, `NGINX_LOCAL_RESOLVERS`)를 채워 설정이 된다.
    - `/api/`: `proxy_buffering off`(SSE가 하나씩 온다), 읽기 제한 300초, `X-Forwarded-*`. 주소를 요청마다 Docker DNS로 찾아서 BE `api` 컨테이너를 다시 만들어 IP가 바뀌어도 따라가고, `api`가 없어도 nginx는 시작한다(그동안 `/api`는 502).
    - `/api/` 캐시([phase 22](phases/22-citation-badges-elapsed.md)): BE가 `Cache-Control`을 주지 않은 응답에만 `no-cache`를 붙인다(`map $upstream_http_cache_control`). 헤더가 없으면 브라우저가 `Last-Modified`로 경험적으로 캐시해서, BE를 바꾼 뒤에도 예전 BE의 견본 PDF가 열렸다. FE도 PDF를 `cache: 'no-cache'`로 받는다(`apiClient.getBlob`). 둘 다 쓸 때마다 BE에 묻고 같으면 304다.
    - `/assets/`: `Cache-Control: public, max-age=31536000, immutable`(성공 응답만). 없는 파일은 404다(HTML을 주지 않음). 다시 배포한 뒤 열려 있던 탭이 예전 덩어리를 찾으면 `RouteErrorPage`의 "새로고침"이 뜬다(1장 "빌드 덩어리").
    - `/pdfjs/`([phase 26](phases/26-pdf-highlight.md)): pdf.js의 CMap·표준 글꼴·wasm·ICC. 이름에 해시가 없어 `no-cache`, 없는 파일은 404(HTML을 주지 않음).
    - `mjs` 형식: 이미지의 `mime.types`(nginx 1.30.6)에 `mjs`가 없어 http 단계에 `types { application/javascript mjs; }`를 더한다. 없으면 `nosniff` 때문에 pdf.js 작업자(`pdf.worker.min-*.mjs`)가 막힌다(리뷰 26 발견 4).
    - 그 밖: 파일이 있으면 그 파일, 없으면 `index.html`(`Cache-Control: no-cache`). 새로고침·주소로 바로 들어오기가 된다.
    - gzip은 JS·CSS·JSON·SVG만(SSE는 압축하지 않음). `server_tokens off`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`. `/healthz`는 nginx만 본다(Docker `HEALTHCHECK`).
  - `compose.yaml`: 서비스 `web` 하나(프로젝트 이름 `rfp-insight-web`). 읽기 전용 파일 시스템, `cap_drop: ALL`, `no-new-privileges`, `restart: unless-stopped`.

| 값             | 기본                  | 뜻                                                                    |
| -------------- | --------------------- | --------------------------------------------------------------------- |
| `FE_PORT`      | `8090`                | 브라우저가 들어오는 VM 포트                                           |
| `BE_NETWORK`   | `rfp-insight_default` | BE Compose 네트워크 이름(BE 프로젝트 이름 `rfp-insight` + `_default`) |
| `API_UPSTREAM` | `api:8080`            | `/api`를 넘길 곳(BE Compose 서비스 이름과 포트)                       |

값은 FE 폴더의 `.env`(커밋하지 않음)나 셸 환경변수로 바꾼다.

### VM에서 처음 띄우기

VM에 접속할 수 있는 사람이 한다. 명령은 FE 저장소를 받은 폴더에서 실행한다.

1. BE가 떠 있는지 본다: BE 폴더에서 `docker compose ps`(`api`·`db`가 healthy). BE `.env`의 `RFP_SESSION_SECRET`·`POSTGRES_PASSWORD`가 개발 PC와 다른 값인지 BE 담당에게 확인한다(BE 계약 "배포" 체크리스트).
2. BE 네트워크 이름을 본다: `docker network ls | grep rfp-insight`. `rfp-insight_default`가 아니면 FE 폴더 `.env`에 `BE_NETWORK=<이름>`.
3. 포트가 비어 있는지 본다: `ss -ltnp | grep 8090`(JupyterHub 등이 쓰면 `.env`에 `FE_PORT=<다른 포트>`).
4. GCP 방화벽에서 그 포트를 연다(VM 관리자). 들어올 사람의 IP만 허용하는 것이 좋다. http라 비밀번호가 암호화되지 않은 채 오가기 때문이다.
5. `git clone`(또는 `git pull`) 뒤 `docker compose up -d --build`. 빌드는 VM 안에서 하므로 레지스트리가 필요 없다.
6. 확인
   - `docker compose ps`: `web`이 healthy.
   - `curl -s http://127.0.0.1:8090/api/health` → `{"status":"ok"}`(nginx를 거쳐 BE까지).
   - 브라우저로 `http://VM_IP:8090` → 로그인 → 질문을 보내 진행 문구가 하나씩 바뀌는지(한꺼번에 뜨면 SSE가 모여서 온다는 뜻).

### 업데이트와 되돌리기

- 업데이트: `git pull` 뒤 `docker compose up -d --build`. 빌드가 끝난 뒤 컨테이너를 바꾸므로 빌드하는 동안에는 예전 컨테이너가 돈다.
- 되돌리기: `git checkout <이전 커밋>` 뒤 `docker compose up -d --build`. 이미지는 커밋에서 다시 만들어진다. 끝나면 `git switch main`으로 돌아온다.
- 내리기: `docker compose down`(BE는 그대로). BE를 다시 만들어도 네트워크 이름이 같으면 `web`은 그대로 붙어 있다.
- 로그: `docker compose logs -f web`(nginx 접근 로그·오류 로그).

### HTTPS로 갈 때 (다음 phase)

- 도메인과 인증서(Let's Encrypt 등)를 정하고, 443을 받는 곳(이 nginx 또는 앞단 프록시)을 정한다.
- BE에 쿠키 `Secure` 추가를 요청한다(BE 계약 "배포" 체크리스트).
- CSP(Content-Security-Policy)는 pdf.js가 작업자(`worker-src`)와 wasm(`script-src 'wasm-unsafe-eval'`)을 쓰므로(3장 "출처 원문 패널", phase 26) 함께 정한다.

### 로컬에서 확인하기

BE 저장소를 받아 `docker compose up -d --wait`(8080)한 뒤 FE 폴더에서 `docker compose up -d --build` → `http://localhost:8090`. 다른 BE 컨테이너와 겹치지 않게 하려면 BE를 `-p <이름>`과 다른 `RFP_API_PORT`·`RFP_DB_PORT`로 띄우고 FE는 `BE_NETWORK=<이름>_default FE_PORT=<포트> docker compose -p <다른 이름> up -d --build`. Colima는 홈 폴더만 VM에 공유하므로 BE의 `RFP_DATA_DIR`은 홈 아래 경로여야 한다.

## 6. CI와 브랜치 규칙

### CI (GitHub Actions)

`.github/workflows/ci.yml`이 `main`을 향한 PR과 `main` 푸시 때 실행된다. PR은 열림, 새 커밋, 다시 열림, **설명 수정**, draft 해제 때 실행된다. job 이름은 `check`이고, 순서대로 실행한다.

1. 체크아웃 (`fetch-depth: 0`, 작업 절차 검사가 PR의 커밋을 하나씩 본다)
2. `pnpm install --frozen-lockfile` (lockfile 버전만 설치, `pnpm-workspace.yaml` 보안 설정 적용)
3. 작업 절차 검사 (PR일 때만): `node scripts/check-process.mjs --event "$GITHUB_EVENT_PATH"`. 커밋 메시지, 브랜치 이름, 계획 문서와 코드 분리, phase 승인 순서, PR 설명 링크, 리뷰 문서가 마지막 변경 뒤에 바뀌었는지, RED 커밋이 구현보다 먼저이고 실제로 실패하는지 ([guardrails.md](guardrails.md)). 검사 8은 RED 커밋을 임시 worktree에 꺼내 설치된 `node_modules`로 그 테스트를 돌린다
4. `pnpm format:check`
5. `pnpm lint` (ESLint + steiger FSD 검사 + 가드레일 자체 검사, [guardrails.md](guardrails.md))
6. `pnpm typecheck`
7. `pnpm build`
8. `pnpm test` (제품 코드 테스트, Vitest)
9. `pnpm test:scripts` (작업 절차 검사와 Claude Code 훅의 테스트)

보안 설정:

- 워크플로 토큰 권한은 `contents: read`뿐이다. 비밀값은 쓰지 않고, `pull_request_target`도 쓰지 않는다.
- PR 제목·설명·브랜치 이름은 외부 입력이라 `${{ github.event.pull_request.* }}`를 `run:`에 넣지 않는다. 작업 절차 검사는 이벤트 JSON 파일을 직접 읽고, `git`은 셸 없이 인자 배열로 부른다.
- 액션은 커밋 SHA로 고정한다. 레포 설정(`sha_pinning_required`)을 켜면 태그로 지정한 액션의 실행을 거부한다.
- Dependabot이 매주 GitHub Actions 업데이트를 PR로 올린다. 배포된 지 3일 지난 버전만 제안한다. npm 패키지는 자동 업데이트하지 않는다.

### `main` 보호 (ruleset)

설정 파일: `.github/rulesets/main.json`

| 규칙                  | 값                                          |
| --------------------- | ------------------------------------------- |
| PR 필수               | 켬 (직접 푸시 금지)                         |
| 필수 승인 수          | 0 (팀원이 리뷰를 맡게 되면 1 이상으로 올림) |
| 리뷰 대화 해결 필수   | 켬                                          |
| 필수 상태 검사        | `check` (GitHub Actions에서 온 것만 인정)   |
| 최신 `main` 반영 필수 | 끔                                          |
| 머지 방식             | merge commit만                              |
| force push, 삭제      | 금지                                        |
| 우회                  | 없음 (관리자 포함)                          |

ruleset을 바꿀 때는 파일을 먼저 고친 뒤 적용한다.

```bash
# 처음 만들 때
gh api -X POST repos/Intermediate-project-team2/FE/rulesets --input .github/rulesets/main.json
# 바꿀 때 (ID는 gh api repos/Intermediate-project-team2/FE/rulesets 로 확인)
gh api -X PUT repos/Intermediate-project-team2/FE/rulesets/<ID> --input .github/rulesets/main.json
```

### 긴급할 때 (ruleset 우회)

ruleset에는 우회 권한이 없어서 관리자도 CI를 건너뛸 수 없다. 정말 급하게 `main`을 고쳐야 하면(예: CI 자체가 고장 나서 어떤 PR도 머지할 수 없을 때):

1. 사용자(레포 관리자)의 승인을 받는다.
2. ruleset을 잠시 끈다: `.github/rulesets/main.json`의 `enforcement`를 `disabled`로 바꿔 `PUT`으로 적용한다.
3. 필요한 작업을 한 뒤 바로 `active`로 되돌려 적용한다.
4. 언제, 왜, 무엇을 했는지 해당 phase 문서나 이슈에 기록한다.

### 레포 설정

- 머지 방식: merge commit만 허용 (squash, rebase 끔)
- 머지 후 브랜치 자동 삭제: 켬
- 액션 SHA 고정 필수(`sha_pinning_required`): 켬
- 새 PR 작성 화면에는 `.github/pull_request_template.md`가 자동으로 들어간다.
