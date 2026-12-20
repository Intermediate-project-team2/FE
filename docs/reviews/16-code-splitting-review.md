# Review 16: 대화 화면 나눠 받기 (번들 나누기)

- 대상 phase: [16-code-splitting.md](../phases/16-code-splitting.md)
- 리뷰 대상: 브랜치 `refactor/36-code-splitting`, 기준 커밋 `f6ace27` (라우터 `8859141`, 빌드 설정 `54d3b6c`, 문서 `f670404`)
- 리뷰 계획 커밋:
- 작성일: 2026-12-20
- 결과: 진행 중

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

| #   | 완료 기준                                                                                                                         | 확인 방법                                                                                                          | 결과 |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과     | 명령 실행, `check:process`는 PR 설명 파일로                                                                        |      |
| 2   | 목을 끈 `pnpm build`에 500 kB 경고가 없다                                                                                         | `VITE_API_MOCK=false pnpm exec vite build` 출력. 목을 켠 로컬 `pnpm build`도 본다                                  |      |
| 3   | 첫 덩어리(`index-*.js`)에 마크다운 패키지와 `src/pages/conversation`이 없다                                                       | `--sourcemap` 빌드를 원본 패키지별로 센 결과(scratchpad `bundle-by-pkg.mjs`)                                       |      |
| 4   | `react`, `react-dom`, `scheduler`, `react-router`가 `vendor-react-*.js` 한 덩어리에 있다                                          | 같은 방법. 다른 덩어리에 이 넷이 없는지, `vendor-react`에 다른 패키지가 끼지 않았는지                              |      |
| 5   | 로그인 화면과 첫 화면을 열면 대화 덩어리를 첫 화면이 정해진 뒤(첫 그리기를 막지 않고) 한 번 받고, 대화로 옮길 때 다시 받지 않는다 | Playwright(`vite preview` 배포 빌드 + 실제 BE 8081): JS 요청 순서와 시각, `h1`이 보인 시각, 대화로 옮긴 뒤 요청 수 |      |
| 6   | 주소로 대화를 바로 열어도 지금과 같이 뜬다. 대화 덩어리를 못 받으면 `RouteErrorPage`가 뜬다                                       | Playwright: 새 문서로 `/conversations/{id}` 열기(390 다크), 덩어리 요청을 막고 열기(1440 라이트), 스크린샷         |      |
| 7   | `architecture.md`에 무엇을 왜 떼었는지 적혀 있다                                                                                  | 문서 읽기, 표의 크기가 빌드 출력과 같은지                                                                          |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                     | 확인 방법                                                                                        | 결과 |
| ------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다  | diff의 import 읽기, `pnpm lint`(steiger)                                                         |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다   | 같음                                                                                             |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다  | 동적 import 경로가 `@/pages/conversation`(Public API)인지                                        |      |
| 디자인 | 색은 의미 토큰만 쓴다                         | 화면 코드 변경 없음 확인                                                                         |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다               | Playwright 스크린샷(1440 라이트, 390 다크)                                                       |      |
| 접근성 | 키보드, 포커스                                | 첫 화면에서 질문 → 대화로 옮긴 뒤 포커스가 대화 `h1`인지(`focusOnNavigate`가 lazy 뒤에도 동작)   |      |
| 상태   | 로딩, 에러 상태                               | 바로 열기 중 빈 바탕(`AppLoading`), 덩어리 실패 시 에러 화면, 미리 받기 실패 시 아무것도 안 보임 |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다 | `package.json`, `pnpm-lock.yaml` diff 없음                                                       |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다             | diff 검색                                                                                        |      |
| TDD    | RED 커밋 관련 세 항목                         | 해당 없음 확인: 바뀐 `src/` 파일이 `.tsx`뿐이고 `scripts/tdd-target.mjs` 기준 대상이 아닌지      |      |

### 1.4 이번 변경에서 특히 볼 것

- **미리 받기 실패 뒤 다시 받기**: 미리 받기가 실패하면 브라우저가 실패한 모듈을 기억해서 대화로 옮길 때도 실패하지 않는지. Playwright에서 첫 화면의 미리 받기를 막았다가 풀고 질문을 보내 본다.
- **`preloadAfterFirstScreen`의 구독**: 콜백 안에서 `unsubscribe`를 부르는 순서, 첫 화면이 대화 화면일 때 두 번 받지 않는지(라우트 lazy와 미리 받기가 같은 모듈을 부름), 첫 화면이 로그인 화면으로 보내질 때(`redirect`)도 한 번만 부르는지.
- **`vendor-react` 정규식**: pnpm 경로(`node_modules/.pnpm/react-dom@…/node_modules/react-dom/`)에 맞는지, `react-remove-scroll`·`@radix-ui/react-*`·`react-markdown`이 끼지 않는지.
- **테스트 환경**: 통합 테스트가 `getRouter`를 쓰면 테스트에서도 미리 받기가 돈다. 테스트가 느려지거나 순서가 바뀌는 곳이 없는지(이번 실행 시간과 phase 15 머지 뒤 실행 시간 비교).
- **HydrateFallback**: 바로 열기 때 loader와 lazy를 함께 기다리는 동안 `AppLoading` 밖의 깜빡임이 없는지.
- **개발 서버**: `pnpm dev`(목, 실제 BE 둘 다)에서 대화 화면이 그대로 뜨는지. 띄워 둔 5173 개발 서버로 본다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
