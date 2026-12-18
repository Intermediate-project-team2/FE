# Review 11: 로그인

- 대상 phase: [11-login.md](../phases/11-login.md)
- 리뷰 대상: 브랜치 `feat/26-login`, 기준 커밋 `667a665` (phase의 구현 커밋, RED `b7e5c0b`, 문서 `b67dd23`)
- 리뷰 계획 커밋: (이 문서를 커밋한 해시)
- 작성일: 2026-12-18
- 결과:

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff d20ad87..667a665` 기준, 36개 파일, +1121 −13(테스트 포함). 새 의존성 없음.

- `shared`
  - `api/client.ts`: 빈 본문은 `undefined`.
  - `api/describe-error.ts`: 401 `INVALID_CREDENTIALS`는 BE 문구.
  - `api/session-expired.ts`: `isSessionExpired`.
  - `config`: `routes.login(next)`, `isApiMocked()`.
  - `lib/url/safe-next-path.ts`: 앱 안 경로만.
- `entities/session`: `sessionQuery`(401 → null, `staleTime: Infinity`), `login`, `logout`, 계정 타입.
- `features/logout`: 로그아웃 아이콘 버튼, 실패 문장.
- `widgets/app-sidebar`: `SidebarAccount`(이름·이메일·로그아웃), 테마 버튼 위.
- `pages/login`: `LoginPage`, `lib/login-form.ts`(빈 칸·문구), `lib/expired-state.ts`.
- `app`
  - `router/auth-loaders.ts`: `requireSession`·`guestOnly`.
  - `router/router.tsx`: `/login`과 앱 레이아웃을 형제로.
  - `api/session-expiry.ts`: 한 번만, 캐시 비우기, 이동.
  - `api/query-client.ts`: `QueryCache`·`MutationCache` `onError`.
  - `mocks/session.ts`, `mocks/handlers.ts`: 2·3·4번, 로그인 밖 401.
- 계획과 다른 점: phase 문서 변경 기록 "구현 끝" 참고.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                           | 확인 방법                                                                                                 | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다 | 명령 실행 (`set -o pipefail`), `test`는 두 번, `check:process`는 PR 설명으로                              |      |
| 2   | 로그인하지 않고 앱 주소를 열면 로그인 화면이 나오고, 로그인하면 그 주소로 간다. 앱 밖 주소(`next`)로는 가지 않는다                  | 통합 테스트, 단위 테스트(`safeNextPath`·loader), Playwright(`next=//evil.example`, `https://…`, `/login`) |      |
| 3   | 빈 칸, 틀린 계정, 서버 오류가 각각 맞는 문구로 보이고 포커스가 맞는 칸에 간다                                                       | 통합 테스트, Playwright(목 `error` 시나리오는 4번에 안 걸려서 서버 오류는 라우트로 500을 만들어 본다)     |      |
| 4   | 로그인한 채 새로고침해도 로그인 상태이고, 로그인한 채 `/login`을 열면 앱으로 간다                                                   | 통합 테스트, Playwright                                                                                   |      |
| 5   | 사이드바에 이름·이메일과 로그아웃이 있고, 로그아웃하면 로그인 화면으로 가며 뒤로 가기로 대화가 보이지 않는다                        | 통합 테스트, Playwright 1440·390(서랍), 긴 이메일 말줄임, 로그아웃 실패 문장                              |      |
| 6   | 쓰는 중 로그인이 풀리면 로그인 화면에 안내가 나오고, 다시 로그인하면 보던 화면으로 돌아온다. 앞 계정의 캐시가 남지 않는다           | 단위 테스트(`session-expiry`), 통합 테스트, Playwright(질문 보내기·대화 이동·원문 패널 열기에서 풀림)     |      |
| 7   | 목 API일 때만 목 계정 안내가 보인다                                                                                                 | 통합 테스트(`VITE_API_MOCK` true·false)                                                                   |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                          | 확인 방법                                     | 결과 |
| ------ | ---------------------------------------------------------------------------------- | --------------------------------------------- | ---- |
| FSD    | 레이어 규칙(app → pages import 포함), `pages`·`features`에 `useEffect`·타이머 없음 | `pnpm lint`(steiger), diff의 import           |      |
| 디자인 | 의미 토큰만, 라이트·다크, 입력창·버튼 규칙(4.1·4.2)                                | `pnpm lint`, 스크린샷                         |      |
| 접근성 | 라벨, `autocomplete`, `aria-invalid`·`aria-describedby`, 알림 role, 포커스, Tab    | 코드, 테스트, Playwright 키보드               |      |
| 상태   | 확인 중(빈 바탕), 확인 실패(라우트 오류), 보내는 중, 실패들                        | Playwright, 코드                              |      |
| 보안   | 열린 리다이렉트, 비밀번호가 주소·로그·캐시에 남지 않음, 앞 계정 캐시, 새 의존성    | 코드, 테스트, Playwright(주소·`localStorage`) |      |
| TDD    | RED가 계획의 테스트를 담고 실패 이유가 맞는지, TDD 대상 `.ts`마다 테스트           | RED 커밋 diff, `check:process`                |      |

### 1.4 이번 변경에서 특히 볼 것

- **풀림 처리 범위**: 원문 PDF(`getBlob`)·대화 목록·메시지 페이지·질문 보내기(SSE 전)·로그아웃의 401이 모두 한 번만 처리되는지. 로그인 폼의 401은 아닌지.
- **캐시 비우기와 화면**: `removeQueries` 뒤 로그인 화면으로 가기 전 잠깐 대화 화면이 빈 상태·오류로 깜빡이지 않는지.
- **loader 재실행**: `?source=`처럼 쿼리만 바뀌어도 레이아웃 loader가 다시 도는데, 캐시로 바로 끝나는지(요청이 다시 가지 않는지).
- **로그인 뒤 기록**: 로그인 화면은 `replace`라 로그인 뒤 뒤로 가기가 어디로 가는지.
- **포커스**: 로그인 화면으로 바로 들어오면 `h1`이 아니라 `body`다(첫 화면은 옮기지 않는 지금 규칙). 받아들일 만한지.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
