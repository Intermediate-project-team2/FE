# Review 08: 출처 원문 패널

- 대상 phase: [08-source-panel.md](../phases/08-source-panel.md)
- 리뷰 대상: 브랜치 `feat/20-source-panel`, 기준 커밋 `6941b47` (phase의 구현 커밋, 문서 `f111a93`·`5b8c7b4`)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-17
- 결과: 진행 중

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

| #   | 완료 기준                                                                                                                                      | 확인 방법                                                                                                                                   | 결과 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다            | 명령 실행 (`set -o pipefail`), `check:process`는 PR 설명 `--body-file`로                                                                    |      |
| 2   | 1280px 이상에서 알약이나 출처 줄을 누르면 채팅 오른쪽에 패널이 열리고, PDF가 그 쪽(`#page=N`)으로 보인다. 채팅은 그대로 스크롤·입력할 수 있다. | 통합 테스트 "넓은 화면", Playwright 1440·1280: 패널 위치·폭, iframe 주소, PDF 화면의 쪽 번호, 스크롤 뒤에도 패널이 붙어 있는지, 질문창 입력 |      |
| 3   | 1280px 미만에서는 패널이 채팅을 덮고, 닫거나 Esc·뒤로 가기를 누르면 채팅으로 돌아온다.                                                         | 통합 테스트 "좁은 화면", Playwright 1024·390: 대화상자, 닫기·Esc·뒤로 가기 세 가지                                                          |      |
| 4   | 열린 출처가 알약·목록 줄에 표시되고, 다른 출처를 누르면 패널 내용만 바뀐다.                                                                    | 통합 테스트 Case 2, 스크린샷 `3-switch`, 기록이 쌓이지 않는지(뒤로 한 번에 닫힘)                                                            |      |
| 5   | 받는 중·실패(404, 500)가 패널 안에 보이고, 500이면 다시 시도할 수 있다.                                                                        | 통합 테스트 404·500, Playwright로 목 지연 중 화면과 라우트로 막은 404 화면                                                                  |      |
| 6   | 목 API로 견본 PDF가 열린다.                                                                                                                    | Playwright: 목 개발 서버에서 iframe 안 PDF에 `R023 Page 12 / 40`                                                                            |      |
| 7   | 다른 화면(홈, 없는 주소)의 모양이 바뀌지 않는다.                                                                                               | `main` 브랜치 worktree와 같은 주소를 1440·390에서 찍어 바이트 비교, `main` 상자 위치·크기 비교                                              |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                    | 확인 방법                                           | 결과 |
| ------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                 | `pnpm lint:fsd`, import 검색                        |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                  | import 검색                                         |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                 | import 검색                                         |      |
| FSD    | `pages`에 `useEffect`·타이머가 없다                                                          | `pnpm lint`, `grep`                                 |      |
| 디자인 | 색은 의미 토큰만 쓴다                                                                        | `grep`, `pnpm lint`                                 |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                              | Playwright 라이트·다크 1440·390                     |      |
| 접근성 | 패널·대화상자 이름, iframe `title`, 아이콘 버튼 이름, `aria-current`, 대비                   | 코드, 통합 테스트, 계산                             |      |
| 접근성 | 키보드: 열기, 닫기, 닫은 뒤 포커스. 넓은 화면 패널까지 Tab으로 갈 수 있다                    | Playwright 키보드                                   |      |
| 상태   | 받는 중, 404, 500, 401, 주소의 출처가 대화에 없음                                            | 통합 테스트, 코드                                   |      |
| 보안   | 새 의존성 없음                                                                               | `package.json` diff                                 |      |
| 보안   | 비밀값 없음                                                                                  | diff 검색                                           |      |
| TDD    | RED 커밋의 테스트가 테스트 계획과 완료 기준을 확인한다                                       | RED 커밋 diff 읽기                                  |      |
| TDD    | RED의 실패 이유가 바라던 것이다                                                              | 각 RED 커밋에서 테스트 실행, `check:process` 검사 8 |      |
| TDD    | 경계 사례: `page` null, 잘못된 `?source=`, `:`가 든 id, StrictMode, 같은 Blob을 두 곳에서 씀 | 테스트 읽기                                         |      |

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

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
