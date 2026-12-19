# Review 13: 공고 화면 (공고 기본 정보와 요약)

- 대상 phase: [13-document-screen.md](../phases/13-document-screen.md)
- 리뷰 대상: 브랜치 `feat/30-document-screen`, 기준 커밋 `f08794e` (옮기기 `675e54d`, RED `5fd31b8`·`f3b59cd`, 구현 `5f8853b`·`b2e2bff`, 문서 `f08794e`)
- 계약 기준: team2-rfp-insight `docs/API.md` Draft v5 `353d7f9` (develop `bfef3e4`와 같음)
- 리뷰 계획 커밋: (이 절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-19
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 5046534..f08794e` 기준 `src` 23개 파일(테스트 6개 포함)과 문서 2개. 새 의존성 없음.

- **옮기기**(`675e54d`, refactor): `documentRawQuery`·`document-url.ts`(테스트 함께)를 `pages/conversation`에서 `entities/document`로. `SourcePanel`의 iframe·불러오는 중·오류를 `entities/document/ui/DocumentPdf.tsx`로.
- **`entities/document`**: 10·11번 쿼리(`documentMetadataQuery`·`documentSummaryQuery`, camelCase, `staleTime: Infinity`), `isSummaryMissing`, `format-notice.ts`(예산·날짜·마감 KST), `document-link.ts`(돌아갈 대화 주소를 기록에), `model/types.ts`.
- **`pages/document`**: `DocumentPage`(머리·기본 정보·요약 `dl`·넓은 화면 sticky PDF·좁은 화면 `Sheet`), `lib/page-param.ts`.
- **`pages/conversation/SourcePanel`**: 머리에 "N쪽 · 공고 요약 보기" 링크.
- **`shared/config/routes.ts`**: `routes.document(docId, page?)`. **`app`**: 라우트, 목 10·11번(`mocks/documents.ts`).
- **통합 테스트**: 공고 화면 7개, `renderApp`이 앞 테스트의 라우터를 `dispose`한다.
- **문서**: `architecture.md` 2장(폴더)·3장(공고 화면 API, 목), `design-system.md` 4.8(출처 패널 링크, 공고 화면).
- 계획과 다른 점(phase 문서 "변경 기록")
  - 기록 표시가 `true`가 아니라 돌아갈 대화 주소다(`conversationState`·`conversationHref`). 따로 RED `f3b59cd`. phase 문서는 코드 뒤에 고쳤다.
  - 쪽 링크 색이 계획의 `bg-secondary`가 아니라 `text-brand`, hover·지금 쪽 `bg-brand-soft`(원문 링크 규칙 1.2).
  - 좁은 화면 기본 정보 줄의 `·` 처리(`b2e2bff`).
  - PDF 위에 작은 머리("원문"·쪽·새 탭)를 더했다. 계획 스케치에는 없었다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                              | 확인 방법                                                                                                          | 결과 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다(`set -o pipefail`) | 명령 실행, `test`는 두 번, `check:process`는 PR 설명 파일로                                                        |      |
| 2   | 출처 패널의 "공고 요약 보기"로 공고 화면에 가고, 뒤로 가기로 대화(패널 열린 채)에 돌아온다                                                             | 통합 테스트, Playwright(1440·1280·390): "대화로 돌아가기"와 브라우저 뒤로 가기 둘 다, 주소와 패널                  |      |
| 3   | 기본 정보가 계약 Case 1·2·3대로 보인다(마감 시각 있음·날짜만, 없는 값은 뺌)                                                                            | `format-notice` 단위 테스트, 통합 테스트(R023·R031·R047), Playwright 스크린샷                                      |      |
| 4   | 요약이 순서대로 보이고, 빈 값은 "문서에 없음"이며, 쪽 링크를 누르면 PDF가 그 쪽으로 간다(좁은 화면은 대화상자)                                         | 통합 테스트, Playwright: iframe `src`의 `#page=`, 실제 뷰어의 쪽 번호, `aria-current`, 좁은 화면 대화상자와 포커스 |      |
| 5   | 요약 없음(`SUMMARY_NOT_FOUND`)·공고 없음(404)·오류가 각각 맞게 보인다                                                                                  | 통합 테스트(R031·R999·요약 500), Playwright, 기본 정보 500은 목을 바꿔 확인                                        |      |
| 6   | 출처 패널의 PDF 동작은 옮긴 뒤에도 그대로다                                                                                                            | phase 08·09 통합 테스트가 그대로 통과, Playwright로 패널 PDF 쪽                                                    |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                   | 확인 방법                                                 | 결과 |
| ------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---- |
| FSD    | 레이어·슬라이스 규칙, `index.ts`로만 import                                                 | `pnpm lint`(steiger), `entities/document` import 검색     |      |
| FSD    | `pages/conversation`과 `pages/document`가 서로 import 하지 않는다                           | `grep`                                                    |      |
| 디자인 | 의미 토큰만 쓴다                                                                            | `grep`(hex, 팔레트 클래스)                                |      |
| 디자인 | 라이트·다크, 1440·1280·390에서 깨지지 않는다                                                | Playwright 스크린샷                                       |      |
| 접근성 | `h1`·`h2`, 쪽 링크 이름·`aria-current`, 대화상자 이름·포커스 복귀, Tab 순서, 누르는 곳 24px | 코드, Playwright(Tab 순서, 크기 재기), 통합 테스트        |      |
| 접근성 | 쪽 링크 대비(`brand`/`background`, `brand`/`brand-soft`)                                    | design-system 1.5 표                                      |      |
| 상태   | 기본 정보·요약·PDF 각각의 받는 중·오류·빈 상태                                              | 코드, 통합 테스트, Playwright                             |      |
| 보안   | 새 의존성 없음. 기록(`state`)에서 읽은 주소로 링크를 만들 때 앱 밖 주소를 쓰지 않는다       | `package.json` diff, `conversationHref` 테스트            |      |
| 보안   | 비밀값이 커밋에 없다(`.env.local`은 커밋하지 않음)                                          | `git diff`·`git status`                                   |      |
| TDD    | RED 커밋이 테스트 계획을 확인하고, 실패 이유가 바라던 것(없는 함수·파일, 없는 화면)이다     | RED 커밋 diff, RED 시점 `pnpm test` 기록, `check:process` |      |
| TDD    | 경계 사례: 없는 날(2월 30일), 다른 오프셋·날짜 넘김, `?page=0`·`012`·아주 큰 수, 빠진 키    | 테스트 파일 읽기                                          |      |

### 1.4 이번 변경에서 특히 볼 것

- **뒤로 가기와 기록**: 쪽 링크가 `replace`로 기록(대화 주소)을 넘기는지. 주소로 바로 열면 "대화로 돌아가기"가 없는지. 새 탭(Ctrl·Cmd+클릭)이면 뒤로 가지 않고 그 대화가 열리는지.
- **스크롤**: 쪽을 바꿀 때 요약이 맨 위로 튀지 않는지(`preventScrollReset`, 스크롤 키는 경로).
- **넓은 화면 높이**: PDF가 `h-svh`라 요약이 짧아도 페이지가 머리 높이만큼 더 길다. 받아들일 만한지.
- **PDF 다시 받기**: 대화 ↔ 공고 화면을 오갈 때 7번을 다시 받지 않는지(요청 기록).
- **통합 테스트 라우터 치우기**: `dispose`가 다른 테스트의 기대를 바꾸지 않는지(전체 두 번).
- **실제 BE**: 10·11번이 목(R023 값)이라 실제 BE로는 R023만 의미가 있다. 이번에 실제 BE에 붙여 볼지(맥스튜디오에 Colima 없음, Docker 있음).
- **절차**: 구현 중 변경 ①을 phase 문서보다 코드에 먼저 반영했다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
