# Review 08: 출처 원문 패널

- 대상 phase: [08-source-panel.md](../phases/08-source-panel.md)
- 리뷰 대상: 브랜치 `feat/20-source-panel`, 기준 커밋 `6941b47` (phase의 구현 커밋, 문서 `f111a93`·`5b8c7b4`)
- 리뷰 계획 커밋: `71a90ed`
- 작성일: 2026-12-17
- 결과: 수정 후 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 8ea8a56..6941b47` 기준, 28개 파일, +969 −141. 새 의존성은 없다.

- `shared`
  - `api/client.ts`: `apiClient.getBlob`. 실패하면 `request`처럼 `ApiError`다.
  - `lib/dom/use-object-url.ts`: Blob → `blob:` 주소. 처음 계획은 effect 안 `setState`였는데 ESLint(`set-state-in-effect`)가 막아서 `useSyncExternalStore` 구독으로 바꿨다. Blob마다 쓰는 곳을 세고, 아무도 안 쓰면 놓는다.
  - `ui/page-main.tsx`: `RootLayout`의 `main`을 옮긴 것.
- `pages/conversation`
  - `lib/source-param.ts`: `?source=` 만들기·읽기, 출처 링크가 남기는 기록 표시(`OPENED_BY_SOURCE_LINK`).
  - `lib/document-url.ts`: `panelPdfUrl`(`#page=N&navpanes=0`). 계획 변경 `c208964`.
  - `lib/remark-citations.ts`: 링크 주소를 인자(`href`)로 받는다. 낭독기 이름에서 ", 새 탭"을 뺐다.
  - `api/document-queries.ts`: `documentRawQuery`.
  - `ui/SourceLink.tsx`: **계획에 없던 파일**이다. 본문 알약과 목록 줄이 같은 규칙(기록 쌓기·바꾸기, `aria-current`)을 써서 나눴다.
  - `ui/SourcePanel.tsx`, `ui/ConversationPage.tsx`(`ConversationLayout`, 나란히·Sheet, 닫기와 포커스), `CitationList`·`AnswerMarkdown`·`CitationPill`.
- `app`: `RootLayout`이 `main`을 두지 않는다. 목 7번과 `mocks/sample-pdf.ts`.
- `pages/home`·`pages/not-found`: `PageMain`으로 감쌌다.
- 테스트
  - RED 세 번(`2df725d`, `d75ee9f`, `1e04c09`). 두 번째·세 번째는 계획 변경(`328621c`, `c208964`) 뒤의 테스트다.
  - 앱 흐름 테스트의 `main`을 찾을 때마다 다시 집게 바꿨다. 페이지마다 `main`이라 홈의 `main`을 잡고 있으면 대화 화면을 못 본다.
- 계획과 다른 점: 위 `useObjectUrl` 방식, `SourceLink.tsx`, 목록 줄의 ↗ 아이콘을 뺀 것(새 탭이 아니라서).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                      | 확인 방법                                                                                                                                   | 결과                                                                                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다            | 명령 실행 (`set -o pipefail`), `check:process`는 PR 설명 `--body-file`로                                                                    | 통과. `798e44c`·`0597636` 기준 `format:check`·`lint`·`typecheck`·`build`·`test`(177)·`test:scripts`(212) 통과(`set -o pipefail`). `check:process`는 PR 설명으로 PR 직전에 다시 돌린다                                                                                      |
| 2   | 1280px 이상에서 알약이나 출처 줄을 누르면 채팅 오른쪽에 패널이 열리고, PDF가 그 쪽(`#page=N`)으로 보인다. 채팅은 그대로 스크롤·입력할 수 있다. | 통합 테스트 "넓은 화면", Playwright 1440·1280: 패널 위치·폭, iframe 주소, PDF 화면의 쪽 번호, 스크롤 뒤에도 패널이 붙어 있는지, 질문창 입력 | 통과. 통합 테스트 "넓은 화면". Playwright 1440: 패널 x=848 폭 592(남은 1184의 절반), 1280: 폭 512. PDF에 `R023 Page 32 / 40`, 알약으로 바꾸면 `Page 12 / 40`. 맨 아래로 스크롤해도 패널이 붙어 있고(`4-scrolled`) 질문창이 보인다. 가로 스크롤 없음(scrollWidth = 화면 폭) |
| 3   | 1280px 미만에서는 패널이 채팅을 덮고, 닫거나 Esc·뒤로 가기를 누르면 채팅으로 돌아온다.                                                         | 통합 테스트 "좁은 화면", Playwright 1024·390: 대화상자, 닫기·Esc·뒤로 가기 세 가지                                                          | 통과. 1024·390에서 `dialog`(1024는 x=352 폭 672, 390은 전체 폭). 닫기·Esc·뒤로 가기 모두 닫히고 대화 주소에 남는다(Playwright, 통합 테스트). 뒤로 가기로 닫을 때 포커스는 발견 2에서 고침                                                                                  |
| 4   | 열린 출처가 알약·목록 줄에 표시되고, 다른 출처를 누르면 패널 내용만 바뀐다.                                                                    | 통합 테스트 Case 2, 스크린샷 `3-switch`, 기록이 쌓이지 않는지(뒤로 한 번에 닫힘)                                                            | 통과. 열린 알약 `bg-brand`, 목록 줄 `bg-secondary`, 둘 다 `aria-current`. 바꾸면 iframe 주소의 쪽만 바뀌고(같은 `blob:`), 뒤로 가기 한 번에 닫힌다(통합 테스트 Case 2)                                                                                                     |
| 5   | 받는 중·실패(404, 500)가 패널 안에 보이고, 500이면 다시 시도할 수 있다.                                                                        | 통합 테스트 404·500, Playwright로 목 지연 중 화면과 라우트로 막은 404 화면                                                                  | 통과. 통합 테스트 404(다시 시도 없음)·500(다시 시도로 열림). Playwright: 목 지연 중 뼈대 세 줄(`state-light-loading`), 없는 문서 X999로 "원문을 찾을 수 없습니다"(`state-dark-404`)                                                                                        |
| 6   | 목 API로 견본 PDF가 열린다.                                                                                                                    | Playwright: 목 개발 서버에서 iframe 안 PDF에 `R023 Page 12 / 40`                                                                            | 통과. Brave에서 iframe 안 PDF에 `R023 Page N / 40`(스크린샷 `2-panel`, `3-switch`)                                                                                                                                                                                         |
| 7   | 다른 화면(홈, 없는 주소)의 모양이 바뀌지 않는다.                                                                                               | `main` 브랜치 worktree와 같은 주소를 1440·390에서 찍어 바이트 비교, `main` 상자 위치·크기 비교                                              | 통과. `main` worktree(5198)와 이 브랜치(5199)를 1440·390에서 비교: 홈·없는 주소 스크린샷 바이트가 같다. 대화 화면은 출처 줄의 ↗ 아이콘만 다르다(계획대로). `main` 상자(464,0,768,900 / 0,56,390,788)와 `h1` 위치가 같다                                                    |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                    | 확인 방법                                           | 결과                                                                                                                                                                                                                               |
| ------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                 | `pnpm lint:fsd`, import 검색                        | 통과. `pnpm lint:fsd` 문제 없음. `shared`는 `pages`·`app`을 import 하지 않는다                                                                                                                                                     |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                  | import 검색                                         | 통과. 새 import는 `@/shared/*`, `@/entities/conversation`뿐                                                                                                                                                                        |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                 | import 검색                                         | 통과. diff의 새 import에 슬라이스 내부 경로가 없다(`shared/ui`·`shared/lib`는 파일·세그먼트 단위 규칙)                                                                                                                             |
| FSD    | `pages`에 `useEffect`·타이머가 없다                                                          | `pnpm lint`, `grep`                                 | 통과. `useEffect`는 `shared/lib/dom`에도 없다(`useSyncExternalStore`). `pages`에 타이머 없음                                                                                                                                       |
| 디자인 | 색은 의미 토큰만 쓴다                                                                        | `grep`, `pnpm lint`                                 | 통과. `pnpm lint` 가드레일 통과, 새 색 클래스는 `bg-brand`·`bg-secondary`·`border-border` 등 토큰                                                                                                                                  |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                              | Playwright 라이트·다크 1440·390                     | 통과. 1440·390 라이트·다크 스크린샷. 다크에서 패널과 본문 바탕이 같은 `rgb(0,0,0)`(계산값)                                                                                                                                         |
| 접근성 | 패널·대화상자 이름, iframe `title`, 아이콘 버튼 이름, `aria-current`, 대비                   | 코드, 통합 테스트, 계산                             | 통과. `aside` "출처 원문", 대화상자 이름 = 사업명, iframe "{사업명} 원문", "새 탭에서 원문 열기"·"원문 닫기". 열린 알약 `bg-brand text-brand-foreground` 5.47·11.26(1.5), 열린 줄은 hover와 같은 `bg-secondary`(phase 07에서 확인) |
| 접근성 | 키보드: 열기, 닫기, 닫은 뒤 포커스. 넓은 화면 패널까지 Tab으로 갈 수 있다                    | Playwright 키보드                                   | 수정 후 통과. 넓은 화면 Tab: 알약 → 목록 줄 → 질문창 → 보내기 → 새 탭 → 닫기 → PDF. 대화상자는 Tab이 안에 갇힌다. Esc(넓은 화면)·뒤로 가기 포커스는 발견 2·3                                                                       |
| 상태   | 받는 중, 404, 500, 401, 주소의 출처가 대화에 없음                                            | 통합 테스트, 코드                                   | 통과. 받는 중·404·500 통합 테스트와 화면. 401은 `describeError`가 "로그인이 필요합니다"(다시 시도 없음, 코드로 확인). 주소의 출처가 대화에 없으면 열지 않음(통합 테스트)                                                           |
| 보안   | 새 의존성 없음                                                                               | `package.json` diff                                 | 통과. `package.json`·`pnpm-lock.yaml` diff 없음                                                                                                                                                                                    |
| 보안   | 비밀값 없음                                                                                  | diff 검색                                           | 통과. diff에 secret·token·password·key 없음                                                                                                                                                                                        |
| TDD    | RED 커밋의 테스트가 테스트 계획과 완료 기준을 확인한다                                       | RED 커밋 diff 읽기                                  | 통과. `2df725d`가 계획의 테스트 6줄을 모두 담는다. `d75ee9f`·`1e04c09`는 계획 변경(`328621c`·`c208964`) 뒤의 테스트, `24e91d8`은 리뷰 발견 1~3                                                                                     |
| TDD    | RED의 실패 이유가 바라던 것이다                                                              | 각 RED 커밋에서 테스트 실행, `check:process` 검사 8 | 통과. 각 RED에서 실패 이유를 봤다: 없는 모듈·함수(`getBlob`, `source-param`, `panelPdfUrl`), 이름의 ", 새 탭", 패널 없음, 포커스 `body`, Blob 형식 `text/html`. `check:process` 검사 8 통과                                        |
| TDD    | 경계 사례: `page` null, 잘못된 `?source=`, `:`가 든 id, StrictMode, 같은 Blob을 두 곳에서 씀 | 테스트 읽기                                         | 통과. `page` null(`#navpanes=0`), 잘못된 `?source=` 9가지, `:`가 든 id, StrictMode, 같은 Blob 두 곳(리뷰 중 `0597636`에 더함)                                                                                                      |

### 1.4 이번 변경에서 특히 볼 것

- **같은 출처의 `blob:` iframe**: `blob:` 주소는 앱과 같은 출처다. 응답이 PDF가 아니라 HTML이면(잘못된 `Content-Type`, 프록시 오류 화면 등) iframe 안에서 앱 권한으로 스크립트가 돈다. Blob의 형식을 어떻게 다루는지 본다.
- **뒤로 가기로 닫을 때 포커스**: 닫기 버튼·Esc는 `closeSource`가 포커스를 돌려보내는데, 뒤로 가기는 `closeSource`를 거치지 않는다.
- **기록과 `state`**: 출처 링크로 연 뒤 다른 대화로 갔다가 뒤로 와서 닫는 경우, 새로고침 뒤 닫는 경우, 주소로 바로 들어와 닫는 경우에 `navigate(-1)`·`replace`가 맞는 곳으로 가는지.
- **`useObjectUrl` 구독**: 첫 렌더 `undefined` → 구독 뒤 다시 그림, StrictMode, 두 곳에서 같은 Blob, 놓은 주소를 iframe이 쓰지 않는지.
- **메모리**: PDF Blob이 쿼리 캐시에 `staleTime: Infinity`로 남는다. 언제 사라지는지(gcTime).
- **좁은 화면 Sheet**: `open`이 늘 참이고 닫으면 통째로 사라져서 닫는 움직임이 없다. 대화상자 안에서 Tab이 갇히는지, 위쪽 막대·사이드바 서랍과 겹치지 않는지.
- **넓은 화면 키보드**: Esc로 닫히지 않는다(비모달). 패널은 DOM에서 질문창 뒤라 Tab이 멀다.
- **번들**: 662 → 667 kB. 새 의존성은 없다.
- **iframe 안 PDF 뷰어의 문서 제목**: 견본 PDF는 제목이 없어 뷰어 머리에 `blob` uuid가 보인다(1024px 스크린샷). 실제 BE PDF에서 어떨지.

## 2. 발견 사항

| #   | 심각도 | 위치                                             | 내용                                                                                                                                                                                                                                                                                                                                           | 조치                                                                                                                                                                            |
| --- | ------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 중간   | `src/pages/conversation/api/document-queries.ts` | `blob:` 주소는 앱과 같은 출처다. 7번 응답이 HTML이면(잘못된 Content-Type, 프록시 오류 화면) iframe 안에서 앱 권한으로 스크립트가 돈다. Brave에서 `text/html` Blob iframe이 앱의 `localStorage`를 읽었다. 같은 바이트를 `application/pdf` Blob으로 두면 돌지 않았다                                                                             | 고침(`798e44c`): 받은 Blob을 늘 `application/pdf`로 다시 싼다. 테스트 `document-queries.test.ts` "Content-Type이 무엇이든"                                                      |
| 2   | 낮음   | `src/pages/conversation/ui/ConversationPage.tsx` | 좁은 화면에서 뒤로 가기로 닫으면 포커스가 `body`로 빠졌다. 닫기 버튼·Esc만 `closeSource`가 포커스를 돌려보냈다                                                                                                                                                                                                                                 | 고침(`798e44c`): 대화상자가 열릴 때(`onOpenAutoFocus`) 연 링크를 기억하고 닫힐 때 돌려보낸다. 통합 테스트·Playwright 390                                                        |
| 3   | 낮음   | `src/pages/conversation/ui/ConversationPage.tsx` | 넓은 화면 패널은 Esc로 닫히지 않았다                                                                                                                                                                                                                                                                                                           | 고침(`798e44c`): 포커스가 패널 안에 있으면 Esc로 닫는다(비모달이라 채팅에서 누른 Esc는 그대로). 포커스가 PDF 뷰어(iframe) 안이면 키가 앱에 오지 않는다                          |
| 4   | 낮음   | `src/shared/lib/dom/use-object-url.test.ts`      | 계획의 경계 사례 "같은 Blob을 두 곳에서 씀"에 테스트가 없었다                                                                                                                                                                                                                                                                                  | 고침(`0597636`): 테스트 추가(이미 통과, RED 아님)                                                                                                                               |
| 5   | 낮음   | 좁은 화면 Sheet                                  | 열면 포커스가 닫기 버튼으로 간다. Radix가 처음 포커스에서 링크("새 탭에서 원문 열기")를 건너뛰기 때문이다. Tab은 PDF 뷰어 안을 돈 뒤 닫기로 돌아온다                                                                                                                                                                                           | 그대로 둠: 계획("열면 닫기 버튼으로")과 같다. 새 탭 링크는 Shift+Tab으로 간다                                                                                                   |
| 6   | 낮음   | 좁은 화면 Sheet                                  | `open`이 늘 참이고 닫으면 통째로 사라져서 닫히는 움직임이 없다(열 때만 미끄러진다)                                                                                                                                                                                                                                                             | 그대로 둠: 닫힌 뒤의 출처를 들고 있으려면 상태가 하나 더 필요하다. 주소가 상태라 뒤로 가기와 맞추기가 단순하다                                                                  |
| 7   | 낮음   | PDF 뷰어 머리                                    | 견본 PDF에 제목이 없어 Chromium 뷰어 머리에 `blob` uuid가 보인다(1024px)                                                                                                                                                                                                                                                                       | 그대로 둠: 실제 BE PDF의 제목 메타데이터에 따른다. `blob:` 주소에는 파일 이름을 붙일 수 없다. 실제 BE 연동 때 본다                                                              |
| 8   | 낮음   | 메모리                                           | 받은 PDF는 `staleTime: Infinity`로 캐시에 남고, 패널을 닫은 뒤 `gcTime`(기본 5분) 뒤에 사라진다. 여러 공고를 열면 그만큼 메모리에 있다                                                                                                                                                                                                         | 그대로 둠: 같은 공고를 다시 열 때 다시 받지 않는 편이 낫다. 실제 PDF 크기를 보고 다시 본다                                                                                      |
| 9   | 중간   | `src/app/mocks/conversations.ts`                 | PR 뒤 사용자 브라우저에서 목 PDF 패널이 열리지 않았다. phase 04 목이 `message-id`·`doc-id`(계약 v1)로 저장한 대화가 `localStorage`에 남아 있었고, v2 목은 그대로 읽어 메시지·문서 id가 비었다. 그래서 `?source=`의 메시지를 찾지 못했다(개발 서버 로그에 그 브라우저의 key 경고). phase 06부터 있던 문제이고, id를 쓰는 패널이 생기며 드러났다 | 고침(`4f58a0f`, RED `f702340`): 목이 저장된 형식을 확인하고, 지금 계약 형식이 아니면 버리고 견본으로 다시 시작한다. 통합 테스트 "예전(계약 v1) 형식". 제품 코드는 바뀌지 않는다 |

## 3. 확인 못 한 것

- 실제 BE 7번: M2 BE가 아직 없다. 실제 PDF(hwp에서 바꾼 것 포함)의 크기·받는 시간, 쿠키 인증, 뷰어 머리의 제목은 목 PDF로만 봤다.
- Safari·Firefox·iOS: Brave(Chromium)로만 봤다. `blob:` + `#page=N`, `navpanes=0`(Chromium 전용, Firefox pdf.js는 무시), iOS Safari의 iframe PDF(첫 쪽만 보일 수 있음, phase 위험 1)는 확인하지 못했다. 새 탭 링크로 피할 수 있다.
- 실제 스크린 리더 낭독: 이름·역할은 테스트와 접근성 트리로만 봤다.

## 4. 결론

수정 후 통과. 발견 1(같은 출처 `blob:` iframe에서 HTML 실행 가능)을 고쳤고 2~4와 9(PR 뒤, 목 저장소의 예전 형식)도 고쳤다. 5~8은 이유를 적고 그대로 둔다. 실제 BE PDF와 Safari·iOS는 BE 연동 때 다시 본다.
