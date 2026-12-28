# Review 21: 고객사 출처 (BE #48)

- 대상 phase: [21-client-citations.md](../phases/21-client-citations.md)
- 리뷰 대상: 브랜치 `feat/47-client-citations`, 기준 커밋 `fd5c8e0` (RED `dc638e1`, 구현 `38f0b42`, 문서 `fd5c8e0`)
- 리뷰 계획 커밋: `cceefc6`
- 작성일: 2026-12-28
- 결과: 수정 후 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 2653939..fd5c8e0` (18개 파일, +613 −127)

- `test(conversation)` RED `dc638e1`
  - `map-dto.test.ts`: `doc_id`가 null이면 `{ kind: 'client', number, title, field, quote }`, 섞인 답은 `['client', 'notice']`. 공고 출처 기대값에 `kind: 'notice'`.
  - `citation-source.test.ts`(새): `clientFieldLabel` 4종과 모르는 값·null → "고객사", `citationDetail`(공고 "12쪽"·null, 고객사 근거 종류).
  - `remark-citations.test.ts`: `citationLabel` 고객사 출처 "출처 3: 가람웨어 고객사 실적".
  - `app-flow.test.tsx` "고객사 출처" 묶음 4개: 출처 목록 줄·본문 알약 이름, 넓은 화면 패널(근거 종류·quote 전체·안내, ↗·PDF·공고 요약 없음, 보기 줄, `/documents/` 요청 없음, 공고 번호로 바꾸면 PDF), 본문 알약으로 열고 닫기(포커스 복귀), 좁은 화면 대화상자. 9번 응답을 `server.use`로 바로 준다.
  - 공고 출처 고정 데이터에 `kind: 'notice'`(`AnswerMarkdown.test.tsx`, `remark-citations.test.ts`)와 `client_id`·`field` null(`send-message.test.ts`).
- `feat(conversation)` `38f0b42`
  - `entities/conversation/model/types.ts`: `CitationDto`에 `doc_id: string | null`·`client_id`·`field`, `StatusEventDto.step`에 `client`, `Citation = NoticeCitation | ClientCitation`. `index.ts`가 두 타입을 내보낸다.
  - `map-dto.ts`: `doc_id === null`이면 고객사 출처.
  - `pages/conversation/lib/citation-source.ts`(새): `clientFieldLabel`, `citationDetail`. `remark-citations.ts`의 `citationLabel`이 `citationDetail`을 쓴다.
  - `CitationList.tsx`: 제목 뒤 ` · {citationDetail}`.
  - `SourcePanel.tsx`: 공고 보기를 `NoticeViews`로 빼고, 고객사면 `ClientEvidence`. ↗는 공고만, 보기 줄 `summary: 'none' | 'link' | 'current'`·`currentNumber`.
  - 목: 공고 citation에 `client_id`·`field` null(`answers.ts`·`agent-replies.ts`·`conversations.ts`), 저장 형식 검사가 `client_id` 문자열도 받음, 고객사 답(`고객사|가람웨어`, Case 7-1), `STATUS_STEPS`에 `client`, 견본 안내에 "고객사". `app-flow.test.tsx`의 R952 고정 데이터 한 곳에 `client_id`·`field` null.
- `docs(conversation)` `fd5c8e0`: `architecture.md`(step 7종, 출처 두 종류, 목 낱말), `design-system.md` 4.8(낭독 이름, 출처 목록 줄, 고객사 패널, 변경 기록).
- 계획과 다른 점 (phase 변경 기록에 남김): 목을 RED 앞이 아니라 구현 커밋에 넣음, `client` step 테스트 없음, `citationDetail` 추가.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                       | 확인 방법                                                                                                                                                                   | 결과                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과   | 명령 실행. `check:process`는 PR 설명 파일과 `--base fix/46-be-develop-sync`(phase 20 위에 쌓은 브랜치)로                                                                    | 통과(`8ef844d`). format·lint(steiger, 가드레일 57개)·typecheck·build·test 326개·test:scripts 212개. `check:process --base fix/46-be-develop-sync`(PR 설명 파일) 8개 통과                                                                                                                                                                                                           |
| 2   | `doc_id`가 null인 citation은 `kind: 'client'`이고 `docId`가 없다. PDF·요약 컴포넌트에 고객사 출처를 넘기면 typecheck가 실패한다 | `map-dto.test.ts` 읽기. 임시로 `SourcePanel`의 `NoticeViews`에 고객사 출처를 넘기는 줄·`documentPdfUrl(citation.docId…)`을 넣어 `pnpm typecheck`가 실패하는지 보고 되돌린다 | 통과. `map-dto.test.ts`가 `{ kind: 'client', number, title, field, quote }`(docId·page 없음)를 본다. 임시 파일에서 `ClientCitation`의 `docId`·`page`로 `documentPdfUrl`을 부르면 `TS2339 Property 'docId' does not exist on type 'ClientCitation'`로 typecheck가 실패했고 파일은 지웠다. `NoticeViews`·`DocumentSummary`·`DocumentPdf`는 `NoticeCitation`/`docId: string`만 받는다 |
| 3   | 고객사 출처를 출처 목록·본문 알약·보기 줄 어디서 열어도 `/documents/` 요청이 나가지 않는다                                      | `app-flow` 두 테스트의 요청 기록 읽기. 보기 줄에서 고객사 번호로 바꾸는 경우(공고 → 고객사)가 테스트에 있는지 확인. Playwright 요청 기록(목, 실제 BE)                       | 통과. `app-flow` 넓은 화면(출처 목록 줄)·본문 알약 테스트가 `/api/documents/` 요청이 없음을 본다. 보기 줄로 공고 → 고객사 번호로 바꾸는 경우는 테스트가 없어 더했다(발견 1, `8ef844d`). Playwright 요청 기록: 목 390 다크는 0건, 1440·1280은 공고 번호로 바꾼 뒤에만 `R923/metadata`·`R923/raw`. 실제 BE도 같다                                                                    |
| 4   | 출처 목록과 낭독 이름이 근거 종류(고객사 정보·자격·실적·인력)를 말한다                                                          | `citation-source.test.ts`·`remark-citations.test.ts`·`app-flow` 읽기, Playwright 접근성 트리                                                                                | 통과. 단위 테스트 4종·모르는 값·null, `citationLabel` "출처 3: 가람웨어 고객사 실적". Playwright 접근성 트리: 본문 알약·보기 줄 이름 "출처 1: 가람웨어 고객사 실적"·"출처 3: 가람웨어 고객사 정보", 출처 목록 줄 "가람웨어 · 고객사 실적"                                                                                                                                          |
| 5   | 고객사 패널에 quote 전체, 근거 종류, PDF가 없다는 안내가 있고 ↗·"공고 요약"이 없다. 닫으면 포커스가 연 링크로 돌아온다          | `app-flow` 읽기, Playwright 1440 라이트·1280 라이트·390 다크 스크린샷과 키보드(Enter로 열기, 닫기 버튼·Esc, 포커스 위치)                                                    | 통과. `app-flow` 테스트와 Playwright(목 5174) 1440 라이트·1280 라이트·390 다크: 패널 `h2` 가람웨어, `h3` 고객사 실적, quote 전체 문단, 안내 문단, ↗·"요약" 없음(접근성 트리에 버튼은 "원문 닫기"뿐). 키보드: 출처 줄에 포커스하고 Enter로 열고, 넓은 화면은 닫기 버튼 Enter, 좁은 화면은 Esc로 닫으면 포커스가 본문 알약 "1"로 돌아온다(본문 알약이 먼저인 phase 08 규칙)          |
| 6   | 공고 출처의 화면·주소·동작이 그대로다                                                                                           | 기존 `app-flow` 출처 패널 테스트 통과, `git diff`로 공고 경로(`NoticeViews`) 동작이 같은지 읽기, Playwright로 공고 번호로 바꾼 화면                                         | 통과. 기존 출처 패널·보기 줄·요약 보기 테스트가 그대로 통과. `NoticeViews`는 예전 두 보기 코드를 옮긴 것이고 바뀐 것은 `docId`를 `citation`에서 바로 읽는 것과 `onOpenPage`를 받는 것뿐이다. 쪽 표시 조건(`view.kind !== 'summary' && page !== null`)은 예전 `!summaryShown && page !== null`과 같다. Playwright로 공고 번호 2로 바꾸면 "요약"·↗·12쪽·quote·PDF가 예전처럼 보인다  |
| 7   | `architecture.md` 계약 표와 `design-system.md` 4.8이 새 계약과 화면을 적는다                                                    | BE `docs/API.md`(develop `3d713b5`) 6번 citations·status 표와 대조, 4.8과 실제 class 대조                                                                                   | 통과. BE `docs/API.md`(develop `3d713b5`, #48 뒤 API 변경 없음) 6번 status 표 7종·citations 표(doc_id nullable, client_id, field 4종, citation 종류 표)와 `architecture.md`가 같다. 4.8의 class(`px-4 py-4 space-y-2`, `h3 text-caption font-medium text-muted-foreground`, `text-body`, `pt-3 text-caption text-muted-foreground`)가 `ClientEvidence`와 같다                      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                             | 확인 방법                                                                 | 결과                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                          | `pnpm lint`(steiger), import 경로 검색                                    | 통과. `pnpm lint`(steiger) 문제 없음. 새 import는 `pages/conversation` 안 상대 경로와 `@/entities/conversation`뿐                                                                                                                   |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                           | import 경로 검색                                                          | 통과. 슬라이스끼리 import 없음                                                                                                                                                                                                      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                          | `NoticeCitation`·`ClientCitation` import 경로                             | 통과. `NoticeCitation`·`ClientCitation`은 `entities/conversation/index.ts`로 내보내고 `@/entities/conversation`에서 import                                                                                                          |
| 디자인 | 색은 의미 토큰만 쓴다                                                                 | diff의 class `grep`                                                       | 통과. diff에 `#hex`·팔레트 class 없음. `text-muted-foreground`·`text-body`·`text-caption`만                                                                                                                                         |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                       | Playwright 1440 라이트, 390 다크                                          | 통과. 1440 라이트·390 다크 스크린샷에서 깨짐 없음                                                                                                                                                                                   |
| 접근성 | 글자 대비, 키보드 조작, 제목 순서(패널 `h2` → 근거 종류 `h3`), 보기 줄 `aria-current` | 코드와 접근성 트리, 4.8 대비 표                                           | 통과. 새 글자는 기존 토큰(`text-foreground`·`text-muted-foreground`, 4.8 대비 표와 같은 조합). 제목 순서 패널 `h2`(좁은 화면은 `SheetTitle`도 `h2`) → 근거 종류 `h3`. 보기 줄은 `view`와 관계없이 지금 고객사 번호가 `aria-current` |
| 상태   | 고객사 패널은 받아 올 것이 없어 로딩·오류가 없다. quote가 null이면                    | `ClientEvidence` 읽기                                                     | 통과. 받아 올 것이 없어 로딩·오류 없음. quote가 null이면 근거 종류와 안내만 보인다(계약상 고객사 quote는 늘 있음)                                                                                                                   |
| 보안   | 새 의존성 없음. 비밀값 없음(실제 BE 확인에 쓴 일회용 비밀번호·쿠키가 커밋에 없음)     | `package.json` diff, `git diff` 검색                                      | 통과. `package.json`·lock 변경 없음. 실제 BE 확인에 쓴 일회용 비밀번호·쿠키·SQL 파일은 scratchpad에만 두었고 확인 뒤 지웠다. diff에 비밀값 없음                                                                                     |
| TDD    | RED 커밋의 테스트가 테스트 계획과 완료 기준을 확인한다                                | RED 커밋 diff 읽기                                                        | 통과. RED `dc638e1`이 테스트 계획의 map-dto·`clientFieldLabel`·`citationLabel`·출처 목록·패널·보기 줄을 확인한다(목록 줄은 `CitationList.test.tsx` 대신 `app-flow`). `client` step 테스트는 빠졌다(phase 변경 기록)                 |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다                                                  | RED 커밋에서 `pnpm test` 실패 메시지(작성 때 기록)·`check:process` 검사 8 | 통과. 작성 때 `pnpm test`: 단위 4개(`kind` 없음, `docId: null`, "가람웨어 undefined쪽")와 `citation-source` 모듈 없음, `app-flow` 4개("고객사 실적" 글자·"출처 1: 가람웨어 고객사 실적" 링크 없음). `check:process` 검사 8 통과     |
| TDD    | 경계 사례(모르는 `field`, null `field`, `page` null, 섞인 답)                         | 테스트 파일 읽기                                                          | 통과. 모르는 `field`·null `field`, `page` null, 공고·고객사가 섞인 답, 같은 고객사 출처 둘(목·Playwright)                                                                                                                           |

### 1.4 이번 변경에서 특히 볼 것

- **주소의 `view`**: 고객사 출처도 `?source=…&view=summary`로 연다. 패널은 `view`를 보지 않지만, `ConversationPage`가 `view`로 무엇을 하는지(포커스 복귀 `openSearch`, 패널을 여는 조건) 다시 읽는다. `&page=N`이 붙은 주소로 고객사 출처를 열면 어떻게 되는지.
- **보기 줄 바꾸기**: 공고 → 고객사 번호(`sourceSearch(messageId, n)`, view 없음), 고객사 → 공고 번호. 고객사로 바꾼 뒤 "요약" 알약이 사라지면 그 링크에 있던 `summaryLinkRef`·포커스가 어디로 가는지.
- **`SourcePanel` 큰 diff**: `NoticeViews`로 옮긴 코드가 예전과 같은지(겹친 두 보기, `inert`, 쪽 표시 조건 `view.kind !== 'summary' && page !== null`). `page`가 고객사면 null인지.
- **패널 제목**: 고객사 이름 하나뿐이라 같은 고객사 출처 둘(1·3) 사이를 바꿔도 제목이 같다. 근거 종류 `h3`로 구별되는지.
- **목 저장소 형식 검사**: `doc_id`도 `client_id`도 없는 citation이면 견본으로 다시 시작한다. phase 20 전·후 저장 데이터가 그대로 읽히는지.
- **`client_id`를 버림**: 계약에 있는 값을 화면 타입에 옮기지 않았다. 다음에 필요해질 때 바꿀 곳이 `map-dto`·`ClientCitation` 둘뿐인지.
- **긴 quote**: 고객사 `clients` 행은 길다(300자 넘음). 출처 목록 두 줄 말줄임, 패널은 줄바꿈(`break-words`). 공백 없는 긴 값이 패널 폭을 넘지 않는지.

## 2. 발견 사항

| #   | 심각도 | 위치                                         | 내용                                                                                                                         | 조치                                                                                                                                                                                   |
| --- | ------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 낮음   | `src/app/app-flow.test.tsx` 고객사 출처 묶음 | 완료 기준 3의 "보기 줄에서 열어도"를 공고 → 고객사 방향으로 확인하는 테스트가 없었다. 동작은 맞았다(`/documents/` 요청 없음) | 고침. 공고 출처를 연 채 보기 줄로 고객사 번호로 바꾸면 고객사 근거·"공고 요약" 없음·`aria-current`·PDF 요청이 늘지 않음을 보는 테스트(`8ef844d`, 이미 통과하는 동작 고정이라 RED 없음) |
| 2   | 낮음   | `SourcePanel.tsx` 머리                       | 같은 고객사의 출처 둘(목의 1·3)은 패널 제목이 같다. 근거 종류 `h3`(고객사 실적·고객사 정보)와 보기 줄 번호로 구별된다        | 그대로 둠. 제목은 계약의 `title`(고객사 이름)이고, 공고 출처도 같은 공고의 근거 둘은 제목이 같다(쪽으로 구별)                                                                          |
| 3   | 낮음   | `entities/conversation/model/map-dto.ts`     | 계약의 `client_id`를 화면 타입에 옮기지 않는다                                                                               | 그대로 둠(phase "하지 않는 것"). 쓸 곳(고객사 화면 등)이 생기면 `ClientCitation`과 `toCitation` 두 곳만 고치면 된다                                                                    |

## 3. 확인 못 한 것

- **실제 에이전트가 고객사 도구를 부르는 답 흐름**: OpenAI key가 없어 실제 BE로 질문을 보내 고객사 citation이 든 답과 `client` 진행 문구를 받아 보지 못했다. 실제 BE는 SQL로 넣은 답을 9번으로 받아 화면을 확인했고(`3d713b5`), SSE의 `client` step은 목에서만 봤다.
- **좁은 화면의 공고 → 고객사 보기 줄 바꾸기**: 넓은 화면 테스트와 같은 `SourcePanel`이라 따로 보지 않았다.

## 4. 결론

수정 후 통과. 고객사 출처는 근거 종류와 quote를 보이고 `/documents/`를 부르지 않으며, 공고 출처는 그대로다. 발견 1(테스트 빈 곳)은 고쳤고 2·3은 그대로 둔다. PR은 phase 20 PR과의 순서를 정한 뒤 연다(phase 위험 4).
