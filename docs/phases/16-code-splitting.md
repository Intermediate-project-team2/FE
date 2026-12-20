# Phase 16: 대화 화면 나눠 받기 (번들 나누기)

- 상태: 완료
- 선행 phase: [15 출처 패널에서 공고 요약 보기](15-panel-summary.md) (PR #35, 2026-12-20 머지 `cdb4ffe`). 15가 공고 화면(`pages/document`)과 그 라우트를 지우므로, 15가 `main`에 들어간 뒤 그 위에서 시작한다.
- 관련 이슈: #36
- 브랜치: `refactor/36-code-splitting`
- 계획 커밋: `d54aadb`
- 구현 커밋: `8859141` (라우터), `54d3b6c` (빌드 설정), 문서 `f670404`. TDD 대상이 없어 RED 커밋 없음
- 리뷰 문서: [16-code-splitting-review.md](../reviews/16-code-splitting-review.md) (통과)

## 목표

로그인 화면과 첫 화면을 열 때 대화 화면 전용 코드(답 마크다운 그리기 등)를 받지 않는다. 빌드 결과에 500 kB 넘는 덩어리가 없어서 `pnpm build`의 크기 경고가 사라진다.

## 배경

- 지금은 앱 전체가 JS 한 덩어리다. 목을 끈 배포 빌드(`VITE_API_MOCK=false pnpm build`, `33dde05`) 결과는 `index-*.js` 688.87 kB, gzip 208.48 kB. 빌드할 때마다 "Some chunks are larger than 500 kB" 경고가 난다.
- sourcemap을 풀어 원본 패키지별로 센 크기(압축 전, 670 kB 중):

  | 무엇                                                         | 크기     | 어디서 쓰나                      |
  | ------------------------------------------------------------ | -------- | -------------------------------- |
  | `react-dom` + `react` + `scheduler`                          | 213.7 kB | 모든 화면                        |
  | `react-router`                                               | 95.8 kB  | 모든 화면                        |
  | 마크다운(`react-markdown`, `remark-gfm`, micromark·mdast 등) | 160.5 kB | 대화 화면의 답(`AnswerMarkdown`) |
  | `cn` (클래스 합치기)                                         | 69.5 kB  | 모든 화면                        |
  | `@tanstack/query-core`                                       | 33.2 kB  | 모든 화면                        |
  | `src/pages/conversation`, `src/pages/document`               | 19.8 kB  | 그 화면                          |
  | 나머지(Radix, lucide, 우리 코드 등)                          | 약 77 kB | 대부분 모든 화면                 |

- 마크다운 패키지는 `pages/conversation/ui/AnswerMarkdown.tsx`에서만 import 한다. 로그인 화면과 첫 화면(질문창만 있음)에는 필요 없다.
- MSW 목(`browser-*.js`, 411 kB)은 `VITE_API_MOCK=true`일 때만 동적 import로 따로 나온다. 배포 빌드에는 없다. 로컬 `.env.local`에 목을 켜 두고 `pnpm build`하면 이 덩어리가 보이지만 배포와 무관하다.
- 대화 화면만 떼면 첫 덩어리는 약 506 kB(1 kB = 1000바이트로 셈)로 경고선에 걸린다. 그래서 React와 라우터를 따로 한 덩어리로 묶는다. 이 덩어리는 우리 코드가 바뀌어도 이름(해시)이 그대로라 다시 배포해도 브라우저 캐시를 쓴다.
- Vite 8은 rolldown으로 묶는다. 덩어리 묶음 설정은 `build.rolldownOptions.output.codeSplitting.groups`이다(`manualChunks`·`advancedChunks`는 지원 중단).
- 회의록(Notion)에 번들·배포 관련 결정은 없다(2026-12-20 확인). 배포 방식은 아직 정하지 않았다(`architecture.md` 5장).

## 범위

### 하는 것

1. **대화 화면을 라우트 `lazy`로** (`app/router/router.tsx`): `conversations/:conversationId` 라우트의 `Component`를 `lazy: () => import('@/pages/conversation')`로 바꾼다. 화면 코드와 마크다운 패키지가 따로 한 덩어리가 된다.
   - 로그인·첫 화면·없는 주소(`NotFoundPage`)·에러 화면은 지금처럼 첫 덩어리에 둔다. 작아서 떼어도 얻는 것이 없다.
2. **미리 받기**: 라우터의 첫 화면이 정해진 뒤(loader 끝, `initialized`이고 이동 중이 아님) 대화 화면 덩어리를 한 번 미리 받는다. 요청은 React가 그 화면을 그리기 직전에 나가지만 기다리지 않는다. 첫 화면에서 질문을 보내면 `accepted` 뒤에 대화 화면으로 옮기는데, 이때 덩어리를 기다리지 않게 하기 위해서다. 첫 화면을 그리는 것은 막지 않는다.
3. **React 묶음** (`vite.config.ts`): `react`, `react-dom`, `scheduler`, `react-router`를 `vendor-react` 한 덩어리로 묶는다(약 310 kB).
4. **문서**: `architecture.md` 1장 "왜 이렇게 골랐나" 아래 또는 2장 라우터 설명에 덩어리 나누기(무엇을 왜 떼었나, 미리 받기, 덩어리를 못 받으면 에러 화면)를 더한다.

결과(목을 끈 배포 빌드, 압축 전, `54d3b6c`). 계획 때 예상은 `index` 약 196 kB, `vendor-react` 약 310 kB, 대화 화면 약 180 kB였다.

```
index-*.js             182.77 kB (gzip  52.98)  앱 코드, cn, TanStack Query, Radix …
vendor-react-*.js      317.16 kB (gzip  99.92)  react, react-dom, scheduler, react-router
conversation-*.js      188.25 kB (gzip  57.16)  대화 화면 + 마크다운     ← 첫 화면이 정해진 뒤 미리 받음
rolldown-runtime-*.js    0.72 kB (gzip   0.42)  묶음을 나누면 rolldown이 빼는 공통 도우미
```

### 하지 않는 것

- **로그인·첫 화면 떼기**: 각각 3 kB 안팎이다.
- **`cn` 바꾸기**: 69.5 kB로 크지만 모든 화면이 쓰고, 우리 글자 크기 토큰을 알려 주는 `createCn`(`cn/config`)이 필요하다. 바꾸려면 따로 phase를 연다.
- **크기 상한을 CI에서 막기**: 경고선(`chunkSizeWarningLimit`)을 바꾸지 않고, 넘었을 때 CI를 실패시키는 검사도 만들지 않는다. 다시 커지면 그때 검사를 만든다.
- **덩어리를 못 받았을 때 저절로 새로고침**: 새로 배포한 뒤 예전 화면이 지워진 덩어리를 찾으면 라우트 에러가 난다. 지금 `RouteErrorPage`("페이지를 표시하지 못했습니다", `새로고침` 버튼)가 그대로 맡는다. 저절로 새로고침하면 끝없이 되풀이될 위험이 있다. 배포 방식을 정할 때 다시 본다.
- 개발 서버(`pnpm dev`)는 묶지 않으므로 바뀌는 것이 없다.

## 설계

### FSD 배치

| 레이어 | 슬라이스 | 세그먼트 | 만들거나 바꿀 것                                                      |
| ------ | -------- | -------- | --------------------------------------------------------------------- |
| app    | -        | router   | `router.tsx`: 대화 라우트를 `lazy`로, 첫 화면 뒤 미리 받기            |
| (설정) | -        | -        | `vite.config.ts`: `build.rolldownOptions.output.codeSplitting.groups` |

`pages/conversation`은 지금 `index.ts`에서 `ConversationPage`를 내보낸다. 바꾸지 않는다. `app`은 `@/pages/conversation`(Public API)을 동적으로 import 한다.

### API

바뀌지 않는다.

### 화면과 상태

- **주소로 바로 대화를 열 때** (`/conversations/c_1` 새로고침): 지금은 로그인 확인 loader가 끝날 때까지 `AppLoading`(빈 바탕)이다. 이제 loader와 대화 화면 덩어리를 같이 기다린다(React Router가 둘을 함께 받는다). 화면은 그대로 빈 바탕이다.
- **앱 안에서 대화로 옮길 때** (첫 화면에서 질문, 사이드바): 덩어리를 미리 받아 두었으면 바로 옮긴다. 아직 받는 중이면 다 받을 때까지 지금 화면에 머문다(React Router의 이동 중 상태). 질문 스트림은 `features/ask-question`의 캐시에서 이어지므로 잃지 않는다.
- **덩어리를 못 받으면** (네트워크 끊김, 배포 뒤 지워진 파일): 라우트 에러로 `RouteErrorPage`가 뜬다. 미리 받기가 실패해도 아무것도 보이지 않고, 실제로 옮길 때 다시 받는다.
- 포커스: `focusOnNavigate`는 이동이 끝난 뒤(`navigation.state === 'idle'`) 새 `h1`을 찾으므로 바뀌지 않는다.

### 새 의존성

없음. 크기는 빌드의 sourcemap을 직접 풀어 셌다(분석 패키지를 설치하지 않음).

## 테스트 계획

TDD 대상(`src/`의 `.ts`)을 바꾸지 않는다. 바꾸는 파일은 `router.tsx`(`.tsx`)와 `vite.config.ts`(`src/` 밖)다. 그래서 RED 커밋이 없다.

대신 다음으로 확인한다.

| 바꿀 동작                                 | 확인 방법                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lazy` 라우트로도 대화 화면이 그대로 뜬다 | 기존 `app/app-flow.test.tsx` 전체 통과 (첫 화면 질문 → 대화로 이동, 사이드바로 대화 열기, 주소로 바로 열기, 출처 패널, 로그인 만료 등). Vitest는 동적 import를 그대로 처리한다 |
| 덩어리가 나뉜다                           | 목을 끈 `pnpm build` 출력: 크기 경고 없음, `vendor-react-*`·대화 화면 덩어리가 따로 있음, sourcemap으로 첫 덩어리에 마크다운 패키지가 없음                                     |
| 첫 화면 뒤 미리 받기, 한 번만 받기        | Playwright(실제 BE 또는 `pnpm preview` + 목): 로그인 화면·첫 화면에서 대화 덩어리 요청이 첫 화면이 정해진 뒤 한 번, 대화로 옮길 때 다시 받지 않음                              |
| 덩어리를 못 받을 때                       | Playwright에서 대화 덩어리 요청을 막고 주소로 대화를 열면 `RouteErrorPage`와 `새로고침`이 보임                                                                                 |

## 작업 단계

- [x] 1. phase 15(PR #35)가 `main`에 들어간 것을 확인하고 그 위에 브랜치를 만든다.
- [x] 2. 지금 빌드 크기를 다시 잰다(목 끔, sourcemap).
- [x] 3. `router.tsx`: 대화 라우트를 `lazy`로 바꾸고, 첫 화면 뒤 미리 받기를 더한다. `pnpm test` 통과.
- [x] 4. `vite.config.ts`: `vendor-react` 묶음. `pnpm build`에 경고가 없는지, 덩어리 크기를 잰다.
- [x] 5. `architecture.md`에 덩어리 나누기를 적는다.
- [x] 6. Playwright로 미리 받기, 바로 열기, 덩어리 실패를 본다(1440·390, 라이트·다크).

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 목을 끈 `pnpm build`에 500 kB 경고가 없다.
- [x] 첫 덩어리(`index-*.js`)에 마크다운 패키지(`react-markdown`, `micromark*`, `mdast-*`)와 `src/pages/conversation`이 없다(sourcemap으로 확인).
- [x] `react`, `react-dom`, `scheduler`, `react-router`가 `vendor-react-*.js` 한 덩어리에 있다.
- [x] 로그인 화면과 첫 화면을 열면 대화 덩어리를 첫 화면이 정해진 뒤(첫 그리기를 막지 않고) 한 번 받고, 대화로 옮길 때 다시 받지 않는다.
- [x] 주소로 대화를 바로 열어도(새로고침) 지금과 같이 뜬다. 대화 덩어리를 못 받으면 `RouteErrorPage`가 뜬다.
- [x] `architecture.md`에 무엇을 왜 떼었는지 적혀 있다.

## 위험과 열린 질문

1. **phase 15와 겹침**: 15가 `router.tsx`에서 `DocumentPage` import와 라우트를 지운다. 15가 머지되기 전에 시작하면 같은 줄을 고쳐 충돌한다. 그래서 15 뒤에 시작한다.
2. **통합 테스트 시간**: 처음 대화로 옮기는 테스트에서 동적 import를 기다리는 시간이 늘 수 있다. 시간 초과가 나면 먼저 기기 부하를 본다.
3. **미리 받기의 의미**: 첫 화면이 빨리 그려지는 것이 이득이고, 받는 양의 합은 같다(오히려 덩어리 하나만큼 요청이 늘어난다). 로그인 화면에서 로그인하지 않고 떠나는 사람도 대화 덩어리를 받는다. 받는 양을 줄이는 것이 목표가 아니라서 받아들인다.

## 변경 기록

- 2026-12-20: 작성
- 2026-12-20: 승인. 같은 날 사용자 요청으로 PR #35(phase 15)를 먼저 머지하고(`cdb4ffe`) 그 위에 브랜치를 만듦
- 2026-12-20: 구현 끝. 미리 받기 시점의 말을 실제 동작에 맞게 고침: "첫 화면이 그려진 뒤"가 아니라 "첫 화면이 정해진 뒤(loader 끝)". 라우터 구독은 React가 그리기 전에 불려서, 배포 빌드에서 요청 206ms, 로그인 화면 `h1` 246ms였다. 요청은 기다리지 않아 첫 그리기를 막지 않으므로 코드는 그대로 둠. 덩어리 이름은 `ConversationPage-*`가 아니라 `conversation-*`(동적 import한 모듈 이름)
- 2026-12-20: 완료. 리뷰 통과(발견 1 낮음: 정적 import로 되돌아가는 것을 막는 검사 없음, 그대로 둠)
