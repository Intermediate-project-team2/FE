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
| 테스트         | Vitest + Testing Library (jsdom)                        | 5               |
| 린트/포맷      | ESLint + steiger(FSD) + Prettier                        | 10 / 0.10 / 3   |
| 패키지 매니저  | pnpm (Corepack으로 버전 고정)                           | 12              |
| Node           | 24 LTS                                                  | –               |

### 왜 이렇게 골랐나

- **SPA(Vite + React)로 시작한다.** BE는 별도 서버이고, 지금은 검색 노출(SEO)이 중요하지 않다. SSR 프레임워크(Next.js 등)는 서버 운영·배포·데이터 패칭 위치를 함께 고민해야 해서 초기 속도를 늦춘다.
- **나중에 SEO가 필요해지면 React Router framework mode로 옮긴다.** 지금 쓰는 Data mode(`createBrowserRouter`)와 같은 라이브러리라서 라우트·컴포넌트를 대부분 그대로 두고 SSR이나 정적 생성(prerender)을 라우트 단위로 켤 수 있다. 이를 위해 페이지는 라우트 단위 파일로 나눠 둔다.
- **axios 대신 `fetch`를 쓴다.** 2026-03 axios npm 계정 탈취로 악성 버전이 배포된 사고가 있었다. 우리 용도엔 `fetch` 래퍼와 TanStack Query로 충분하므로 의존성 자체를 줄인다.
- **shadcn/ui는 Radix 기반**으로 세팅했다. 컴포넌트 코드가 레포에 복사되는 방식이라 디자인에 맞춰 직접 고치기 쉽고, Radix는 예시와 레퍼런스가 가장 많다.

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
│   ├── router/               # 모든 라우트 정의, 화면 이동 때 h1로 포커스 옮기기
│   └── styles/index.css      # 전역 스타일, 디자인 토큰
├── pages/                    # 라우트 하나 = 슬라이스 하나
│   ├── home/                 # / 첫 화면: 제목, 질문창, 예시 질문
│   ├── thread/               # /threads/:threadId 대화 화면 (phase 04에서 답변을 채움)
│   ├── not-found/
│   └── route-error/          # 라우터 ErrorBoundary
├── widgets/
│   └── app-sidebar/          # 데스크톱 사이드바, 모바일 위쪽 막대와 서랍, 대화 기록
├── features/
│   ├── ask-question/         # 질문창: 질문 정리, Enter 보내기, 새 대화 만들기
│   └── theme-toggle/         # 테마 바꾸기
├── entities/
│   └── thread/               # 대화 타입, 쿼리(목록·조회·생성), 기록 한 줄 링크
└── shared/
    ├── api/                  # apiClient(fetch 래퍼), ApiError, describeError
    ├── config/               # 화면 주소(routes)
    ├── lib/
    │   ├── dom/              # 브라우저 구독 훅: 문서 제목, 미디어 쿼리
    │   ├── theme/            # ThemeProvider, useTheme
    │   └── utils.ts          # cn() (우리 토큰을 아는 tailwind-merge)
    └── ui/                   # shadcn/ui 컴포넌트 (pnpm exec shadcn add <name>)
```

규칙 요약 (자세한 것은 CLAUDE.md):

- 위 레이어만 아래 레이어를 import 한다. 같은 레이어의 슬라이스끼리는 import 하지 않는다.
- 슬라이스 밖에서는 `index.ts`로만 import 한다 (`@/features/theme-toggle`). `shared/ui`만 파일별로 import 한다 (`@/shared/ui/button`).
- `pages`는 얇게 유지한다. 한 페이지에서만 쓰는 코드는 그 페이지 슬라이스 안에 두고, 두 곳 이상에서 쓰이면 아래 레이어로 내린다.

## 3. BE API 연동

- BE의 엔드포인트와 요청·응답 형식은 BE 레포의 API 문서가 기준이다. (BE 문서 주소가 정해지면 여기에 링크한다.)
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

### 대화 API (가정)

BE가 아직 없어서 FE가 정한 가정이다 ([phase 03](phases/03-app-shell.md) "API"). 목으로 구현했고, BE와 합의하면 `entities/thread`와 `app/mocks`를 바꾼다.

| 메서드·경로                  | 요청                   | 응답                                                  |
| ---------------------------- | ---------------------- | ----------------------------------------------------- |
| `GET /api/threads`           | –                      | `{ threads: { id, title, updated_at }[] }` 최근 순    |
| `POST /api/threads`          | `{ question: string }` | `201 { id, title }`. 질문이 비면 `422`                |
| `GET /api/threads/:threadId` | –                      | `{ id, title, created_at, updated_at }`. 없으면 `404` |

- 대화 제목은 첫 질문이다.
- 질문 길이는 FE가 제한하지 않는다. 상한은 BE가 정하고, 넘으면 `422 { code: "INVALID_INPUT", message }`로 이유를 알려 준다. 질문창은 그 `message`를 보여 준다 ([phase 05](phases/05-question-length.md)).
- 턴(질문-답 묶음), 에이전트 단계, 출처는 phase 04에서 정한다.

### 목 API (MSW)

BE가 구현되기 전에는 [MSW](https://mswjs.io)로 위 API를 흉내 내는 목을 쓴다. 네트워크 단에서 가로채므로 화면 코드는 실제 BE와 똑같이 `apiClient`를 쓴다.

- 켜기: `.env.local`에 `VITE_API_MOCK=true`를 넣고 `pnpm dev`. 값이 없으면 목 코드가 번들에 들어가지 않는다.
- 위치: `src/app/mocks/` (`handlers.ts`, `threads.ts`, `browser.ts`, `enable-mocking.ts`). 목은 엔티티 타입을 쓰므로 모든 레이어를 import 할 수 있는 `app`에 둔다.
- 대화 기록은 `localStorage`의 `team2-mock-threads`에 남는다. 처음에는 견본 대화 2개가 있다. 지우려면 `localStorage.removeItem('team2-mock-threads')`.
- 응답은 300~500ms 늦게 온다 (불러오는 중 화면을 보려고).
- 시나리오: 브라우저 콘솔에서 `localStorage.setItem('team2-mock', '<값>')` 후 새로고침. 되돌리기는 `localStorage.removeItem('team2-mock')`.

  | 값            | 동작                                               |
  | ------------- | -------------------------------------------------- |
  | `empty`       | 대화 기록이 비었다                                 |
  | `error`       | 대화 기록·대화 조회가 500                          |
  | `ask-error`   | 질문 보내기(새 대화 만들기)가 500                  |
  | `ask-invalid` | 질문 보내기가 422 (BE가 질문 상한을 넘었다고 거절) |

- 없는 대화(`/threads/nope`)는 404다.
- 같은 핸들러를 통합 테스트(`src/app/app-flow.test.tsx`)가 MSW node로 쓴다. 핸들러를 바꾸면 이 테스트도 돌려 본다.
- BE에 새 엔드포인트가 생기면 화면을 만들기 전에 목 핸들러부터 추가한다.
- `public/mockServiceWorker.js`는 `msw init`이 만드는 파일이라 고치지 않는다. MSW를 올리면 `pnpm exec msw init public`으로 다시 만든다.

### BE와 합의할 것

- [ ] API 기본 경로와 로컬 포트 (지금 설정: `/api`, `8080`)
- [ ] 인증 방식 (쿠키 / 토큰). 쿠키면 지금 설정(`credentials: 'include'`) 그대로 쓴다.
- [ ] 에러 응답 형식 (지금 가정: `{ code, message }`, `ApiError`가 읽는다)
- [ ] API 스펙 공유 방법 (OpenAPI 등). 타입 자동 생성을 검토한다.
- [ ] 헬스체크 엔드포인트
- [ ] 대화 API (위 "대화 API (가정)"): 경로, 필드 이름(snake_case), 대화 제목을 누가 정하는지, 질문 상한(BE가 정하고 422 `message`로 알림. BE PR `team2-rfp-insight#9` 리뷰에서 요청)
- [ ] 대화 기록의 주인: 로그인이 없을 때 BE가 사용자(브라우저·세션)를 어떻게 구분하는지

## 4. 의존성 보안 (공급망 공격 대비)

`pnpm-workspace.yaml`에 설정되어 있다.

- `minimumReleaseAge: 4320`: 배포된 지 3일이 안 된 버전은 설치하지 않는다. 악성 버전은 대부분 몇 시간 안에 발견되어 내려가기 때문이다. 급한 보안 패치가 필요하면 `minimumReleaseAgeExclude`에 해당 패키지를 잠깐 추가한다.
- `allowBuilds: {}`: 의존성의 설치 스크립트(postinstall 등)는 기본으로 실행하지 않는다. 빌드 스크립트가 꼭 필요한 패키지만 검토 후 허용한다.
- `pnpm-lock.yaml`은 항상 커밋하고, CI에서는 `pnpm install --frozen-lockfile`로 설치한다.
- 새 패키지를 추가할 땐 이름(타이포스쿼팅), 관리 주체, 최근 소유권 변경 여부를 확인한다.

## 5. 배포

아직 정하지 않았다. 정해지면 phase를 열어 이 장을 채운다 (호스팅, 배포 흐름, 되돌리는 법, BE 연결 방식).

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
