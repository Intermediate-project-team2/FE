# Phase 11: 로그인

- 상태: 완료
- 선행 phase: [10 이전 메시지 더 보기와 대화 스크롤](10-older-messages-and-scroll.md) (완료, PR #25)
- 관련 이슈: #26
- 브랜치: `feat/26-login`
- 계획 커밋: `d20ad87`
- 구현 커밋: `667a665` (RED `b7e5c0b`, 문서 `b67dd23`)
- 리뷰 문서: [11-login-review.md](../reviews/11-login-review.md) (수정 후 통과)

## 목표

등록된 컨설턴트 계정으로 로그인해야 앱을 쓸 수 있다. 로그인하지 않았거나 로그인이 풀리면 로그인 화면으로 가고, 로그인하면 가려던 화면으로 돌아온다. 사이드바에서 계정을 보고 로그아웃한다.

## 배경

- 계약 Draft v4(team2-rfp-insight `docs/API.md`, develop `2811205`, 2026-12-18)
  - 2번 `POST /auth/login` `{ email, password }`
    - 200: `{ consultant_id, name, email }` + `Set-Cookie: session=…; HttpOnly; SameSite=Lax; Max-Age=604800`(7일)
    - 401: `INVALID_CREDENTIALS` "이메일 또는 비밀번호가 올바르지 않습니다."
    - 422: `INVALID_INPUT` "이메일과 비밀번호를 입력해 주세요."
  - 3번 `POST /auth/logout`: 204, 쿠키 삭제.
  - 4번 `GET /auth/me`: 200 계정, 401 `NOT_AUTHENTICATED`. 계약의 순서도는 "접속·새로고침 때 4번 → 200이면 채팅, 401이면 로그인 화면"이다.
  - `/health`·`/auth/login` 밖의 모든 요청은 쿠키가 없거나 만료되면 401 `NOT_AUTHENTICATED` "로그인이 필요합니다."를 준다.
  - 회원가입은 없다(미리 등록된 계정). 2~4번은 M2다.
- 계약 v4의 다른 변경: 9번(지난 메시지)이 M3에서 M2로 바뀌었고, 10번 `deadline_at`에 날짜만 있는 형식이 생겼다. FE는 9번을 이미 쓰고 10번은 아직 안 쓴다. 문서의 "9번은 M3" 표기만 이 phase에서 고친다.
- PR #9 리뷰 때 남긴 FE 할 일: 로그인 화면, 401이면 로그인 화면으로, `INVALID_CREDENTIALS`(401)를 `describeError`가 "로그인이 필요합니다"로 바꾸지 않게.
- `apiClient`는 이미 `credentials: 'include'`이고, 개발 서버는 `/api`를 BE로 프록시해 같은 출처다. 쿠키는 브라우저가 알아서 보낸다.
- 팀 회의록(Notion "Project 2 — RFP RAG")은 Claude가 읽을 수 없다. 계약 문서 밖의 새 결정은 받지 못했다.
- 사용자 결정 (2026-12-18)
  - 로그인 화면은 **가운데 폼만**이다(사이드바 없음).
  - 계정 이름·이메일과 로그아웃은 **사이드바 맨 아래 줄**에 둔다(메뉴 컴포넌트 없음).
  - 쓰는 도중 로그인이 풀리면 **로그인 화면으로 보내고, 로그인하면 보던 화면으로** 돌아온다. 보내려던 질문 글자는 사라진다.
  - 목 API일 때만 로그인 화면에 목 계정을 알려 준다.

## 범위

### 하는 것

1. **로그인 확인** (`app/router`)
   - 앱 화면(첫 화면, 대화, 없는 주소)은 loader에서 4번으로 로그인을 확인한다. 로그인하지 않았으면 `/login?next={가려던 주소}`로 보낸다.
   - 확인하는 동안은 지금의 빈 바탕(`AppLoading`)이다.
   - `/login`은 로그인한 상태로 열면 `next`(없으면 첫 화면)로 보낸다.
   - `next`는 앱 안 경로(`/`로 시작하고 `//`·`/\`가 아님)만 따른다. 아니면 첫 화면이다(열린 리다이렉트 막기).
2. **로그인 화면** (`pages/login`)
   - 가운데 폼: "team2", 제목 "로그인"(`h1`), 안내 "등록된 컨설턴트 계정으로 로그인합니다.", 이메일·비밀번호 입력창, "로그인" 버튼.
   - 입력창: 이메일 `type="email"` `autocomplete="username"`, 비밀번호 `type="password"` `autocomplete="current-password"`. 라벨은 위에 둔다(design-system 4.2).
   - 빈 칸으로 보내면 요청하지 않는다. "이메일과 비밀번호를 입력해 주세요."를 보이고, 빈 칸에 `aria-invalid`를 주고, 첫 빈 칸에 포커스를 둔다.
   - 보내는 중: 버튼이 "로그인하는 중…"이고 `aria-disabled`다.
   - 실패
     - 401 `INVALID_CREDENTIALS`·422: BE `message`를 그대로 보인다. 비밀번호를 지우고 비밀번호 칸에 포커스를 둔다.
     - 그 밖(500·네트워크): "로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요."
     - 문구는 폼 아래 `text-caption text-destructive`, `role="alert"`.
   - 성공: 쿼리 캐시를 비우고 계정을 넣은 뒤 `next`로 간다(`replace`, 뒤로 가기로 로그인 화면에 돌아오지 않게).
   - 로그인이 풀려서 온 경우: 폼 위에 "로그인이 풀렸습니다. 다시 로그인해 주세요."를 보인다.
   - 목 API(`VITE_API_MOCK=true`)일 때만 폼 아래에 "목 API 계정: consultant1@example.com / demo-password"를 `text-caption text-muted-foreground`로 둔다.
   - 탭 제목 "로그인 · team2".
3. **로그인이 풀렸을 때** (`app/api`)
   - 어느 쿼리나 뮤테이션이든 401 `NOT_AUTHENTICATED`(정확히는 401이면서 `INVALID_CREDENTIALS`가 아님)로 실패하면 한 번만 처리한다.
     - 쿼리 캐시를 비운다(다른 계정으로 로그인해도 앞 계정의 대화가 남지 않게).
     - `/login?next={지금 주소}`로 보내고 "풀렸습니다" 안내를 띄운다.
   - 이미 로그인 화면이면 아무것도 하지 않는다.
4. **계정 줄과 로그아웃** (`widgets/app-sidebar`, `features/logout`)
   - 사이드바 맨 아래에 이름(`text-label font-medium`)과 이메일(`text-caption text-muted-foreground`, 길면 말줄임), 오른쪽에 로그아웃 아이콘 버튼(`ghost` `icon`, `aria-label="로그아웃"`). 그 아래는 지금의 테마 버튼이다.
   - 모바일 서랍도 같은 줄이다(같은 `SidebarBody`).
   - 로그아웃: 3번을 부르고, 쿼리 캐시를 비우고 `/login`으로 간다(`replace`).
   - 실패하면 로그인 상태를 그대로 두고 줄 아래에 "로그아웃하지 못했습니다. 잠시 뒤 다시 시도해 주세요."(`role="alert"`)를 보인다. 쿠키가 남아 있을 수 있어서 화면만 로그인으로 보내지 않는다.
5. **오류 문구** (`shared/api/describe-error.ts`): 401 `INVALID_CREDENTIALS`는 "로그인이 필요합니다"가 아니라 BE `message`를 설명으로 쓴다.
6. **목** (`app/mocks`)
   - 계정 하나: consultant1@example.com / demo-password, 이름 "김입찰", id 1(계약 예시).
   - 로그인 상태는 `localStorage`의 `team2-mock-session`에 둔다. 브라우저 목은 진짜 쿠키를 만들 수 없어서다.
   - 2·3·4번 핸들러. `/auth/login` 밖의 모든 목 API는 로그인하지 않았으면 401 `NOT_AUTHENTICATED`다.
   - 로그인이 풀린 경우는 개발자 도구에서 `localStorage.removeItem('team2-mock-session')`으로 흉내 낸다.
   - 통합 테스트는 기본으로 로그인한 상태에서 시작한다(지금 테스트는 그대로). 로그인 테스트만 로그아웃 상태로 시작한다.
7. **문서**
   - `architecture.md` 3장: 2~4번, 로그인 확인 loader, 풀렸을 때 처리, 목 계정, 계약 v4.
   - `design-system.md`: 4.8 로그인 화면·계정 줄, 4.5 401 문구.
   - phase 10 문서·리뷰의 "9번은 M3" 표기는 끝난 phase라 그대로 두고, `architecture.md`만 v4로 고친다.

### 하지 않는 것

- 회원가입, 비밀번호 찾기, 비밀번호 보기 버튼, "로그인 유지" 체크: 계약에 없다.
- 보내려던 질문 글자 살리기: 사용자 결정으로 로그인 화면으로 바로 보낸다.
- 계정별 목 대화 나누기: 목 계정은 하나다.
- 실제 BE로 로그인 확인: 다음 실제 BE 연동 phase.
- 10·11번(공고 metadata·summary): 다음 phase.

## 설계

### 화면

로그인 화면 (넓은 화면, 390도 같은 세로 배치).

```
┌──────────────────────────────────────────┐
│                                          │
│                 team2                    │ ← font-display text-h3, 첫 화면 링크 아님
│                                          │
│   로그인이 풀렸습니다. 다시 로그인해 주세요.  │ ← 풀려서 왔을 때만, bg-muted 상자
│                                          │
│   로그인                                 │ ← h1 text-h1
│   등록된 컨설턴트 계정으로 로그인합니다.      │ ← text-body text-muted-foreground
│                                          │
│   이메일                                 │ ← text-label font-medium
│   (                                    ) │ ← Input h-14 rounded-full
│   비밀번호                               │
│   (                                    ) │
│                                          │
│   [              로그인              ]   │ ← Button default, w-full
│   이메일 또는 비밀번호가 올바르지 않습니다.  │ ← 실패, text-caption text-destructive
│                                          │
│   목 API 계정: consultant1@example.com /  │ ← 목일 때만, text-caption muted
│   demo-password                          │
└──────────────────────────────────────────┘
```

- 폭: `max-w-sm`(384px) 가운데, 세로로 가운데보다 조금 위(첫 화면과 같이 `pb-[10vh]`). 좁은 화면 좌우 16px.
- `PageMain`을 쓴다(`main` 하나). 사이드바·위 막대가 없는 화면이라 `RootLayout` 밖에 둔다.

사이드바 아래 (넓은 화면, 모바일 서랍 같음).

```
├────────────────────────────────┤
│ 김입찰                     [↦] │ ← 이름 text-label, 로그아웃 ghost icon (LogOut)
│ consultant1@example.com        │ ← text-caption muted, 넘치면 …
│ [🖥]                            │ ← 테마 (그대로)
└────────────────────────────────┘
```

### 상태

| 상태                     | 보이는 것                                                         |
| ------------------------ | ----------------------------------------------------------------- |
| 로그인 확인 중           | 빈 바탕(`AppLoading`)                                             |
| 로그인 확인 실패(500 등) | 지금의 라우트 오류 화면("페이지를 표시하지 못했습니다", 새로고침) |
| 빈 칸                    | "이메일과 비밀번호를 입력해 주세요.", 빈 칸 `aria-invalid`        |
| 보내는 중                | "로그인하는 중…", `aria-disabled`                                 |
| 계정 틀림·422            | BE `message`                                                      |
| 그 밖 실패               | "로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요."              |
| 풀려서 옴                | 폼 위 안내 상자                                                   |
| 로그아웃 실패            | 계정 줄 아래 오류 문장                                            |

### 접근성

- 로그인 화면으로 오면 `h1`에 포커스가 간다(지금 규칙, `focus-on-navigate`). 입력창 자동 포커스는 하지 않는다.
- 오류 문장은 `role="alert"`이고, 빈 칸 오류는 그 입력창에 `aria-describedby`로 잇는다.
- "풀렸습니다" 안내는 `role="status"`다.
- 로그아웃 버튼 이름 "로그아웃", 계정 줄은 보이는 글자로 읽힌다.

### API

| #   | 메서드·경로         | 요청                  | 응답                                     |
| --- | ------------------- | --------------------- | ---------------------------------------- |
| 2   | `POST /auth/login`  | `{ email, password }` | 200 계정, 401 `INVALID_CREDENTIALS`, 422 |
| 3   | `POST /auth/logout` | –                     | 204                                      |
| 4   | `GET /auth/me`      | –                     | 200 계정, 401 `NOT_AUTHENTICATED`        |

- 계정 Dto `{ consultant_id, name, email }` → 화면용 `{ consultantId, name, email }`.
- `sessionQuery`(4번)는 401이면 실패가 아니라 `null`(로그인 안 함)이다. 그 밖 오류는 그대로 던진다.
- 3번은 본문이 없는 204다. `apiClient`가 빈 본문을 받을 수 있는지 구현 때 보고, 안 되면 고친다(테스트 먼저).

### FSD 배치

| 레이어   | 슬라이스      | 세그먼트   | 만들거나 바꿀 것                                                                                  |
| -------- | ------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| shared   | –             | api        | `describeError`의 `INVALID_CREDENTIALS`, `isSessionExpired(error)`(401이면서 계정 틀림이 아님)    |
| shared   | –             | config     | `routes.login(next?)`                                                                             |
| shared   | –             | lib/url    | `safeNextPath(value)`: 앱 안 경로만, 아니면 `/`                                                   |
| entities | `session`     | api, model | `sessionQuery`(4번, 401 → null), `login`(2번), `logout`(3번), 계정 타입·Dto 바꾸기, `sessionKeys` |
| features | `logout`      | ui         | 로그아웃 아이콘 버튼(부르기, 캐시 비우기, 이동, 실패 문장)                                        |
| widgets  | `app-sidebar` | ui         | 계정 줄(이름·이메일·로그아웃), 테마 버튼 위                                                       |
| pages    | `login`       | ui, lib    | 로그인 화면과 폼(이 화면에서만 써서 features로 나누지 않는다), 빈 칸 판정·오류 문구               |
| app      | –             | router     | `/login` 라우트, 앱 화면 loader(로그인 확인), `/login` loader(로그인했으면 보냄)                  |
| app      | –             | api        | 쿼리·뮤테이션 오류에서 로그인 풀림 처리(한 번만, 캐시 비우기, 이동)                               |
| app      | –             | mocks      | 2·3·4번, 목 세션, 다른 핸들러의 401                                                               |

- 라우트 모양: 맨 위 라우트(`HydrateFallback`·`ErrorBoundary`) 아래에 `/login`과, `RootLayout`(사이드바, loader로 로그인 확인)을 형제로 둔다.
- 로그인 화면의 폼은 이 화면에서만 쓴다. CLAUDE.md "처음부터 features로 쪼개지 않는다"에 따라 `pages/login`에 둔다. 로그아웃은 사이드바(widgets)가 쓰므로 `features/logout`이다.

### 새 의존성

없음. 폼은 상태 두 개라 폼 라이브러리를 쓰지 않는다. 아이콘은 이미 쓰는 `lucide-react`의 `LogOut`이다.

## 테스트 계획

| 바꿀 동작                                                                                                       | 테스트 파일                                              | RED에서 실패할 이유                |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| 401 `INVALID_CREDENTIALS`는 BE 문구, 그 밖 401은 지금 문구                                                      | `src/shared/api/describe-error.test.ts`                  | 지금은 "로그인이 필요합니다"       |
| `isSessionExpired`: 401 `NOT_AUTHENTICATED`·코드 없는 401은 참, `INVALID_CREDENTIALS`·403·500·네트워크는 거짓   | `src/shared/api/session-expired.test.ts`(이름은 구현 때) | 함수가 없다                        |
| 204 빈 본문을 받을 수 있다(필요하면)                                                                            | `src/shared/api/client.test.ts`                          | 빈 본문을 JSON으로 읽다 실패(확인) |
| `safeNextPath`: `/conversations/c_1?source=…` 그대로, `//evil`·`/\evil`·`https://…`·`javascript:`·빈 값 → `/`   | `src/shared/lib/url/safe-next-path.test.ts`              | 파일이 없다                        |
| `sessionQuery` 200 → 계정, 401 → null, 500 → 실패, `login` 본문·응답, `logout` 경로                             | `src/entities/session/api/session-queries.test.ts`       | 슬라이스가 없다                    |
| 로그인 확인 loader: 로그인 안 함 → `/login?next=`, 로그인함 → 통과. `/login` loader: 로그인함 → `next`          | `src/app/router/auth-loaders.test.ts`                    | 파일이 없다                        |
| 로그인 풀림 처리: 한 번만, 캐시 비움, `/login?next=`로 이동, 로그인 화면이면 안 함                              | `src/app/api/session-expiry.test.ts`                     | 파일이 없다                        |
| 빈 칸 판정·오류 문구 고르기                                                                                     | `src/pages/login/lib/login-form.test.ts`                 | 파일이 없다                        |
| 통합: 로그인 안 함 → 대화 주소 → 로그인 화면 → 틀린 비밀번호(BE 문구) → 맞게 → 그 대화. 빈 칸. 목 안내. 탭 제목 | `src/app/app-flow.test.tsx`                              | 로그인 화면이 없다                 |
| 통합: 로그아웃 → 로그인 화면, 뒤로 가기로 대화가 보이지 않음. 계정 줄                                           | `src/app/app-flow.test.tsx`                              | 계정 줄이 없다                     |
| 통합: 쓰는 중 세션이 사라지면 질문을 보낼 때 로그인 화면("풀렸습니다"), 로그인하면 그 대화로                    | `src/app/app-flow.test.tsx`                              | 로그인 화면이 없다                 |

Playwright: 로그인 화면 1440·390 라이트·다크(빈 칸·틀림·풀림 안내·목 안내), 키보드(Tab 순서, Enter로 보내기, 오류 뒤 포커스), 계정 줄(긴 이메일 말줄임), 로그아웃, 새로고침해도 로그인 유지, 쓰는 중 풀림.

## 작업 단계

- [x] 1. 이슈·브랜치, 이 문서 커밋·푸시
- [x] 2. 테스트 먼저(RED)
- [x] 3. `shared`: 오류 문구, `isSessionExpired`, `safeNextPath`, `routes.login`, (필요하면) 204
- [x] 4. `entities/session`
- [x] 5. 목: 계정·세션·401
- [x] 6. `app`: 라우트·loader, 풀림 처리
- [x] 7. `pages/login`
- [x] 8. `features/logout`, 사이드바 계정 줄
- [x] 9. Playwright: 1440·390, 라이트·다크, 키보드
- [x] 10. 문서(architecture 3장, design-system 4.5·4.8)

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 로그인하지 않고 앱 주소를 열면 로그인 화면이 나오고, 로그인하면 그 주소로 간다. 앱 밖 주소(`next`)로는 가지 않는다.
- [x] 빈 칸, 틀린 계정, 서버 오류가 각각 맞는 문구로 보이고 포커스가 맞는 칸에 간다.
- [x] 로그인한 채 새로고침해도 로그인 상태이고, 로그인한 채 `/login`을 열면 앱으로 간다.
- [x] 사이드바에 이름·이메일과 로그아웃이 있고, 로그아웃하면 로그인 화면으로 가며 뒤로 가기로 대화가 보이지 않는다.
- [x] 쓰는 중 로그인이 풀리면 로그인 화면에 안내가 나오고, 다시 로그인하면 보던 화면으로 돌아온다. 앞 계정의 캐시가 남지 않는다.
- [x] 목 API일 때만 목 계정 안내가 보인다.

## 위험과 열린 질문

1. **실제 BE 쿠키**: 개발 서버 프록시로 같은 출처라 `SameSite=Lax` 쿠키가 간다고 본다. 실제 배포 주소(FE·BE가 다른 도메인)에서는 CORS `credentials`와 `SameSite`를 BE와 맞춰야 한다. 이 phase는 목으로만 확인한다.
2. **로그인 확인 실패(500·네트워크)**: 4번이 실패하면 라우트 오류 화면이다. 서버가 꺼져 있으면 앱 전체가 그 화면이 된다. 지금은 그대로 두고 리뷰에서 문구를 본다.
3. **SSE 도중 만료**: 6번은 스트림 시작 전 401만 있다. 스트림 도중에 만료될 일은 7일 쿠키라 드물고, 그러면 다음 요청에서 잡힌다.
4. **목 세션 기본값**: 개발 서버를 처음 열면 로그인 화면이다. 지금까지 로그인 없이 보던 흐름이 한 단계 늘어난다(목 안내로 줄인다).

## 변경 기록

- 2026-12-18: 작성, 승인
- 2026-12-18: 구현 끝. 계획과 다른 점
  - 204: `apiClient`가 `Content-Type: application/json`인 빈 본문을 파싱하다 실패해서(RED로 확인) `readBody`가 빈 본문을 `undefined`로 준다.
  - 목 사용 여부는 `shared/config/env.ts`의 `isApiMocked()`로 읽는다. "풀렸습니다" 표시는 `pages/login/lib/expired-state.ts`(앱이 state로 넘김).
  - 로그아웃 실패 문장은 `LogoutButton`의 형제로 그리고, 사이드바가 `errorClassName`으로 줄 아래 한 칸에 둔다.
  - 첫 화면이 loader(로그인 확인) 뒤에 그려져, 사이드바를 바로 찾던 기존 통합 테스트 2개가 기다려 찾도록 고쳤다(동작은 그대로).
- 2026-12-18: 리뷰 11 수정 후 통과(발견 1 로그인 비밀번호가 뮤테이션 캐시에 남음 — `gcTime: 0`). 완료
- 2026-12-18: PR #27 뒤 `check:process`가 테스트 없이 바꾼 `app/api/query-client.ts`를 잡았다(리뷰 11 발견 2). 지금 동작을 고정하는 테스트를 더했다
