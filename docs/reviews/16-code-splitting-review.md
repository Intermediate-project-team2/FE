# Review 16: 대화 화면 나눠 받기 (번들 나누기)

- 대상 phase: [16-code-splitting.md](../phases/16-code-splitting.md)
- 리뷰 대상: 브랜치 `refactor/36-code-splitting`, 기준 커밋 `f6ace27` (라우터 `8859141`, 빌드 설정 `54d3b6c`, 문서 `f670404`)
- 리뷰 계획 커밋: `069719d`
- 작성일: 2026-12-20
- 결과: 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff d54aadb..f6ace27`

- `src/app/router/router.tsx`
  - `ConversationPage` 정적 import를 지우고 `loadConversationPage = () => import('@/pages/conversation')`를 둔다.
  - `conversations/:conversationId` 라우트: `Component` → `lazy: { Component: async () => (await loadConversationPage()).ConversationPage }` (객체 형태).
  - `preloadAfterFirstScreen(created)`: 라우터가 이미 `initialized`이고 `idle`이면 바로, 아니면 그렇게 될 때 한 번 `loadConversationPage()`. 실패는 삼킨다.
- `vite.config.ts`: `build.rolldownOptions.output.codeSplitting.groups`에 `vendor-react`(`react`, `react-dom`, `scheduler`, `react-router`).
- `docs/architecture.md`: 1장에 "빌드 덩어리" 절(덩어리 표, lazy, 미리 받기, 못 받을 때, vendor 묶음, rolldown-runtime, 목 덩어리, 재는 법). 2장 폴더 구조의 `router/` 설명.
- `docs/phases/16-code-splitting.md`: 상태, 커밋, 결과 크기, 작업 단계, 변경 기록.
- 계획과 다른 점
  - 미리 받기 시점: "첫 화면이 그려진 뒤"가 아니라 "첫 화면이 정해진 뒤(loader 끝)". 요청이 그리기 직전에 나간다. phase 변경 기록에 이유가 있다.
  - 덩어리 이름이 `ConversationPage-*`가 아니라 `conversation-*`. `rolldown-runtime-*`(0.72 kB)가 새로 생겼다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                         | 확인 방법                                                                                                          | 결과                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과     | 명령 실행, `check:process`는 PR 설명 파일로                                                                        | 통과. format·lint(steiger, 가드레일)·typecheck·build·test 300개·test:scripts. `check:process`는 PR 설명 파일로 8개 통과(이 문서 결과 커밋 뒤 다시 돌림)                                                                              |
| 2   | 목을 끈 `pnpm build`에 500 kB 경고가 없다                                                                                         | `VITE_API_MOCK=false pnpm exec vite build` 출력. 목을 켠 로컬 `pnpm build`도 본다                                  | 통과. 목 끔: `index` 182.77, `vendor-react` 317.16, `conversation` 188.25, `rolldown-runtime` 0.72 kB, 경고 없음. 목 켠 로컬 `pnpm build`도 `browser` 411.52 kB가 더해질 뿐 경고 없음                                                |
| 3   | 첫 덩어리(`index-*.js`)에 마크다운 패키지와 `src/pages/conversation`이 없다                                                       | `--sourcemap` 빌드를 원본 패키지별로 센 결과(scratchpad `bundle-by-pkg.mjs`)                                       | 통과. `index`(175.7 kB 셈)에 `react-markdown`·micromark·mdast·hast·`src/pages/conversation` 없음. 이것들은 `conversation`에만 있다                                                                                                   |
| 4   | `react`, `react-dom`, `scheduler`, `react-router`가 `vendor-react-*.js` 한 덩어리에 있다                                          | 같은 방법. 다른 덩어리에 이 넷이 없는지, `vendor-react`에 다른 패키지가 끼지 않았는지                              | 통과. `vendor-react` = `react-dom` 202.1, `react-router` 95.8, `react` 8.0, `scheduler` 3.4 kB뿐. `index`·`conversation`에 넷이 없고 `react-remove-scroll`·`@radix-ui/react-*`는 `index`, `react-markdown`은 `conversation`          |
| 5   | 로그인 화면과 첫 화면을 열면 대화 덩어리를 첫 화면이 정해진 뒤(첫 그리기를 막지 않고) 한 번 받고, 대화로 옮길 때 다시 받지 않는다 | Playwright(`vite preview` 배포 빌드 + 실제 BE 8081): JS 요청 순서와 시각, `h1`이 보인 시각, 대화로 옮긴 뒤 요청 수 | 통과. 로그인 화면에서 JS 요청 `index`·`rolldown-runtime`·`vendor-react` 16ms, `conversation` 206ms, `h1` 246ms. 로그인 → 질문 → 대화(답까지 2347ms)까지 대화 덩어리 요청은 합해서 1번                                                |
| 6   | 주소로 대화를 바로 열어도 지금과 같이 뜬다. 대화 덩어리를 못 받으면 `RouteErrorPage`가 뜬다                                       | Playwright: 새 문서로 `/conversations/{id}` 열기(390 다크), 덩어리 요청을 막고 열기(1440 라이트), 스크린샷         | 통과. 390 다크 새 문서로 `/conversations/c_16` 열기: 덩어리 1번, 화면 순서 `AppLoading` → 메시지 뼈대 → 대화 `h1`. 덩어리를 막으면 1440 라이트에서 "페이지를 표시하지 못했습니다"와 `새로고침`, 막기를 풀고 `새로고침`하면 대화가 뜸 |
| 7   | `architecture.md`에 무엇을 왜 떼었는지 적혀 있다                                                                                  | 문서 읽기, 표의 크기가 빌드 출력과 같은지                                                                          | 통과. 1장 "빌드 덩어리" 절의 표 크기(183·317·188 kB, gzip 53·100·57)가 빌드 출력과 같다. lazy·미리 받기·못 받을 때·vendor·runtime·목 덩어리·재는 법이 있다                                                                           |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                     | 확인 방법                                                                                        | 결과                                                                                                                                                                            |
| ------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다  | diff의 import 읽기, `pnpm lint`(steiger)                                                         | 통과. 바뀐 import는 `app` → `@/pages/conversation`(동적)뿐. steiger 문제 없음                                                                                                   |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다   | 같음                                                                                             | 통과. 같음                                                                                                                                                                      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다  | 동적 import 경로가 `@/pages/conversation`(Public API)인지                                        | 통과. `import('@/pages/conversation')`는 슬라이스 `index.ts`                                                                                                                    |
| 디자인 | 색은 의미 토큰만 쓴다                         | 화면 코드 변경 없음 확인                                                                         | 통과. 화면 코드(`.tsx` UI) 변경 없음                                                                                                                                            |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다               | Playwright 스크린샷(1440 라이트, 390 다크)                                                       | 통과. 1440 라이트(로그인, 답, 에러 화면), 390 다크(바로 열기, 다시 받기) 스크린샷이 전과 같다                                                                                   |
| 접근성 | 키보드, 포커스                                | 첫 화면에서 질문 → 대화로 옮긴 뒤 포커스가 대화 `h1`인지(`focusOnNavigate`가 lazy 뒤에도 동작)   | 통과. 첫 화면에서 Enter로 질문 → 대화로 옮긴 뒤 `document.activeElement`가 대화 `h1`("예산 얼마야?")                                                                            |
| 상태   | 로딩, 에러 상태                               | 바로 열기 중 빈 바탕(`AppLoading`), 덩어리 실패 시 에러 화면, 미리 받기 실패 시 아무것도 안 보임 | 통과. 바로 열기 중 `AppLoading`(aria-busy) 뒤 바로 대화 화면의 메시지 뼈대(전과 같은 상태). 덩어리 실패는 에러 화면. 미리 받기를 막아도 첫 화면은 그대로이고 에러가 보이지 않음 |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다 | `package.json`, `pnpm-lock.yaml` diff 없음                                                       | 통과. `package.json`·`pnpm-lock.yaml`·`pnpm-workspace.yaml` diff 없음. 크기는 직접 만든 sourcemap 스크립트로 셌다                                                               |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다             | diff 검색                                                                                        | 통과. diff에 secret·token·password 없음                                                                                                                                         |
| TDD    | RED 커밋 관련 세 항목                         | 해당 없음 확인: 바뀐 `src/` 파일이 `.tsx`뿐이고 `scripts/tdd-target.mjs` 기준 대상이 아닌지      | 해당 없음 확인. `isTddTarget`: `src/app/router/router.tsx` false, `vite.config.ts` false. `check:process` 7·8 통과                                                              |

### 1.4 이번 변경에서 특히 볼 것

- **미리 받기 실패 뒤 다시 받기**: 미리 받기가 실패하면 브라우저가 실패한 모듈을 기억해서 대화로 옮길 때도 실패하지 않는지. Playwright에서 첫 화면의 미리 받기를 막았다가 풀고 질문을 보내 본다.
- **`preloadAfterFirstScreen`의 구독**: 콜백 안에서 `unsubscribe`를 부르는 순서, 첫 화면이 대화 화면일 때 두 번 받지 않는지(라우트 lazy와 미리 받기가 같은 모듈을 부름), 첫 화면이 로그인 화면으로 보내질 때(`redirect`)도 한 번만 부르는지.
- **`vendor-react` 정규식**: pnpm 경로(`node_modules/.pnpm/react-dom@…/node_modules/react-dom/`)에 맞는지, `react-remove-scroll`·`@radix-ui/react-*`·`react-markdown`이 끼지 않는지.
- **테스트 환경**: 통합 테스트가 `getRouter`를 쓰면 테스트에서도 미리 받기가 돈다. 테스트가 느려지거나 순서가 바뀌는 곳이 없는지(이번 실행 시간과 phase 15 머지 뒤 실행 시간 비교).
- **HydrateFallback**: 바로 열기 때 loader와 lazy를 함께 기다리는 동안 `AppLoading` 밖의 깜빡임이 없는지.
- **개발 서버**: `pnpm dev`(목, 실제 BE 둘 다)에서 대화 화면이 그대로 뜨는지. 띄워 둔 5173 개발 서버로 본다.

### 1.4 결과

- **미리 받기 실패 뒤 다시 받기**: 통과. 390 다크에서 첫 화면의 대화 덩어리 요청을 막아(`net::ERR_FAILED`) 미리 받기를 실패시킨 뒤 막기를 풀고 질문하자, 대화로 옮길 때 다시 요청해서(합 2번) 대화가 떴다. Brave(Chromium)는 실패한 동적 import를 기억하지 않는다. 다른 브라우저는 보지 않았다(3절).
- **`preloadAfterFirstScreen`의 구독**: 통과. `subscribe`는 콜백을 바로 부르지 않으므로 콜백 안의 `unsubscribe`는 늘 정해져 있다. 첫 화면이 대화일 때(바로 열기) 요청 1번, 로그인하지 않고 `/`를 열어 `/login`으로 보내질 때도 1번.
- **`vendor-react` 정규식**: 통과. 1.2의 4.
- **테스트 환경**: 통과. `app-flow.test.tsx`가 `getRouter`를 써서 미리 받기도 돈다. 전체 실행 54.77초(phase 15 머지 뒤, 이번 변경 전) → 54.80초. 300개 모두 통과.
- **HydrateFallback**: 통과. 1.2의 6. `AppLoading` 다음이 바로 대화 화면이다.
- **개발 서버**: 통과. 실제 BE(5173)와 목(5174, `VITE_API_MOCK=true`) 둘 다 첫 화면 질문 → 대화, 새로고침 뒤 대화가 뜬다.

### 실제 BE 확인

- BE: team2-rfp-insight develop `5bac8a4`, Colima `docker compose`로 8081. FE: `VITE_API_MOCK=false pnpm exec vite build` 결과를 `vite preview`(4173, `/api` 프록시 8081)로. Brave headless.
- 스크립트: scratchpad `pw/split.mjs`(A 로그인 → 질문 1440 라이트, B 바로 열기 390 다크, C 덩어리 막기 1440 라이트, D 미리 받기 막기 390 다크), `pw/review16.mjs`(로그인으로 보내질 때, 화면 순서, 개발 서버), `pw/mockdev.mjs`(목 개발 서버).

## 2. 발견 사항

| #   | 심각도 | 위치                        | 내용                                                                                                                                                           | 조치                                                                                                                                                                                                                             |
| --- | ------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 낮음   | `src/app/router/router.tsx` | 누가 `@/pages/conversation`을 다시 정적으로 import 하면 대화 화면이 첫 덩어리로 돌아온다. 그래도 `index`는 약 370 kB라 500 kB 경고가 나지 않아 알아채기 어렵다 | 그대로 둠. phase에서 크기 검사를 빼기로 했다(하지 않는 것). 다시 생기면 ESLint `no-restricted-imports`(라우터에서 `@/pages/conversation` 정적 import 금지)나 빌드 크기 검사를 phase로 연다. `architecture.md`에 재는 법을 남겼다 |

## 3. 확인 못 한 것

- Safari·Firefox에서 미리 받기가 실패한 뒤 다시 받는지. Brave(Chromium)만 봤다. 다시 받지 못하는 브라우저면 에러 화면의 `새로고침`으로 풀린다.
- 느린 네트워크에서 첫 화면 그리기가 늦어지지 않는지. 로컬에서만 쟀다(요청 206ms, `h1` 246ms). 요청은 기다리지 않으므로 그리기를 막지 않는다고 코드로 판단했다.
- 실제 배포 뒤 예전 덩어리가 지워진 경우. 배포 방식이 아직 없어 덩어리 요청을 막는 것으로 갈음했다.

## 4. 결론

통과. 대화 화면과 마크다운이 따로 받는 덩어리가 되어 첫 덩어리가 686 kB에서 183 kB(+ `vendor-react` 317 kB)로 줄고 빌드 경고가 사라졌다. 미리 받기, 바로 열기, 덩어리 실패를 배포 빌드와 실제 BE로 확인했다. 정적 import로 되돌아가는 것을 막는 검사는 없다(발견 1, 그대로 둠).
