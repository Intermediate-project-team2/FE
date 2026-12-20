# Review 15: 출처 패널에서 공고 요약 보기 (공고 화면 없애기)

- 대상 phase: [15-panel-summary.md](../phases/15-panel-summary.md)
- 리뷰 대상: 브랜치 `feat/34-panel-summary`, 기준 커밋 `5c22eb0` (RED `a681528`, 구현 `6285b99`, 문서 `b2dedb5`)
- 계약 기준: team2-rfp-insight `docs/API.md` Draft v5 `353d7f9` (develop `bfef3e4`와 같음)
- 리뷰 계획 커밋:
- 작성일: 2026-12-20
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 0229c54..5c22eb0` 기준(PR #31 `feat/30-document-screen` 위에 쌓음). 새 의존성 없음.

- **`pages/conversation/lib/source-param.ts`**: `SourceView`(근거·요약·쪽), `sourceSearch(messageId, n, view?)`가 `&view=summary`·`&page=N`을 붙인다. `parseSourceView`.
- **`pages/conversation/ui`**
  - `SourcePanel`: 머리(사업명·↗·✕) 아래 보기 줄(`nav "패널 보기"`: 요약 + 근거 번호, 근거가 하나여도), PDF 보기면 `N쪽`. 요약과 PDF를 겹쳐 두고 안 보이는 쪽은 `invisible` + `inert`. quote는 근거 보기에서만. "공고 요약 보기" 링크 지움.
  - 새 `DocumentSummary`: 10·11번, 기본 정보 두 줄(`FactLine`, phase 13에서 옮김), "공고 요약" `dl`, 쪽 링크(이름 바로 뒤). 상태: 뼈대, 기본 정보 오류(요약 보기 전체), 요약 없음, 요약 오류.
  - `SourceLink`: `current`로 `aria-current`를 정할 수 있다(패널 안 보기 줄·쪽 링크).
  - `AnswerMarkdown`·`CitationList`: 출처 링크가 `view=summary`로 연다. `ConversationPage`: 보기를 읽어 넘기고, 닫은 뒤 포커스를 보낼 채팅 링크 주소도 `view=summary`.
- **지움**: `pages/document`(화면·`page-param`과 테스트), 라우트 `documents/:docId`, `routes.document`, `entities/document/lib/document-link.ts`(테스트 함께).
- **통합 테스트**: phase 08·09 패널 테스트를 요약 먼저에 맞게 고침(9개), phase 13 공고 화면 테스트 9개를 phase 15 테스트 6개로 바꿈.
- **문서**: `architecture.md` 2장(폴더)·3장(10·11번을 쓰는 곳, 주소), `design-system.md` 4.8(패널 보기 셋·보기 줄·요약 보기, 공고 화면 절 지움).
- 계획과 다른 점(phase 문서 "변경 기록")
  - 숨긴 보기를 `hidden` 대신 `invisible` + `inert`로(스크롤 자리), 보기 줄 이름 "패널 보기"(계획 변경 `9b3cb5a`, 구현 전).
  - "공고 요약" 제목을 선 아래 흐린 작은 글자로(Playwright로 위계를 보고 구현 중 바꿈).
  - `SourceLink`의 `current`(계획 FSD 표에 없던 작은 변경).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                              | 확인 방법                                                                                                                          | 결과 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다(`set -o pipefail`) | 명령 실행, `test`는 두 번, `check:process`는 PR 설명 파일로(기준 `origin/feat/30-document-screen`)                                 |      |
| 2   | 답의 번호(본문 알약·출처 목록 줄)를 누르면 패널이 그 공고의 요약 보기로 열린다                                                                         | 통합 테스트(본문 알약 Case 3, 목록 줄 Case 2), Playwright 1440·1280·390 라이트·다크 스크린샷과 주소                                |      |
| 3   | 패널의 `요약`·번호 버튼으로 요약과 근거 PDF를 오가고, 요약으로 돌아오면 보던 자리다                                                                    | 통합 테스트(`inert`, `aria-current`), Playwright: 요약을 내린 뒤 근거 → 요약에서 `scrollTop`                                       |      |
| 4   | 요약의 쪽을 누르면 PDF가 그 쪽으로 열린다                                                                                                              | 통합 테스트(iframe `#page=14`, quote 없음, 포커스 "공고 요약"), Playwright: 실제 뷰어 쪽 번호                                      |      |
| 5   | 요약 없음·공고 없음·기본 정보 오류가 패널 안에서 맞게 보이고, 그때도 근거 PDF는 볼 수 있다                                                             | 통합 테스트(R031, 기본 정보 500, 요약 500), 공고 없음(404)은 목 밖 `doc_id`로 Playwright 또는 코드 읽기                            |      |
| 6   | 뒤로 가기·✕·Esc 닫기와 포커스 복귀가 phase 08·09 그대로다                                                                                              | phase 08·09 통합 테스트(뒤로 가기·✕·Esc, 넓은·좁은 화면, 번호로 바꾼 뒤 포커스), Playwright 키보드                                 |      |
| 7   | 공고 화면(`/documents/:docId`)과 그 코드가 없다                                                                                                        | 통합 테스트(찾을 수 없는 화면), `grep`(`pages/document`, `routes.document`, `conversationState`), `steiger`(쓰지 않는 export 없음) |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                      | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint`(steiger·ESLint), import 읽기                       |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 위와 같음                                                      |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 위와 같음                                                      |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | `grep`, `pnpm lint`                                            |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | Playwright 1440·390 다크, 1440·1280·390 라이트                 |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | "요약" 알약 대비 계산(라이트·다크), Tab 순서, 숨은 보기 건너뜀 |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | `DocumentSummary` 읽기, 통합 테스트                            |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | `package.json` diff                                            |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색                                                      |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | RED 커밋 diff 읽기                                             |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | RED 커밋에서 `pnpm test`, `check:process` 검사 8               |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | `source-param.test.ts`(잘못된 `page`, 둘 다 있음, 모르는 view) |      |

### 1.4 이번 변경에서 특히 볼 것

- **`inert`인 PDF iframe**: 요약을 보는 동안 숨은 iframe이 실제로 PDF를 받고 그리는지, 근거로 바꾸면 깜빡임 없이 보이는지. `inert` 안에서도 브라우저 뷰어가 키를 받지 않는지.
- **`aria-current` 판단**: 본문 알약은 보기와 관계없이 그 출처면 채워지고, 패널 보기 줄은 보기까지 따진다. 요약의 쪽 링크는 `current={false}`로 고정했다(숨으므로).
- **닫은 뒤 포커스**: `focusSourceLink`가 `a[href$="…&view=summary"]`를 찾는다. 패널 안 "요약" 링크도 같은 주소지만 `main` 안에서만 찾으므로 채팅 링크로 간다.
- **여러 공고를 인용한 답**(R023·R031, "두 사업 예산 비교해줘"): `요약`이 지금 근거의 공고로 바뀌는지, 머리 사업명이 따라 바뀌는지.
- **같은 `id`**: "공고 요약" 제목 id를 `useId`로 만든다(패널이 둘 그려질 일은 없지만).
- **phase 13 문서**: 완료된 phase 13 문서·리뷰는 고치지 않았다. phase 15 배경에 뒤집은 결정을 적었다.
- **PR #31 위에 쌓음**: PR 기준 브랜치가 `feat/30-document-screen`이라 `check:process`가 그 기준으로 도는지.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
