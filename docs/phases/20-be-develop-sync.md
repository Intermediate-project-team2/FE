# Phase 20: BE develop 변경 맞추기 (대화 제목 전체, 공고 번호 R9xx)

- 상태: 완료
- 선행 phase: 없음 (phase 18·19 완료 뒤)
- 관련 이슈: #46
- 브랜치: `fix/46-be-develop-sync`
- 계획 커밋: `881515a`
- 구현 커밋: `0a787bc` (번호 바꾸기 `8b5db77`, RED `028764b`, 구현 `7544610`, 문서 `0a787bc`)
- 리뷰 문서: [20-be-develop-sync-review.md](../reviews/20-be-develop-sync-review.md) (수정 후 통과, 리뷰 반영 `16749d3`)

## 목표

BE가 대화 목록 `title`로 첫 질문 전체를 보내도 사이드바에는 지금처럼 짧은 한 줄 제목(30자 + "…")이 보이고, FE 목과 테스트의 공고 번호가 BE 계약 예시(`R923` 등)와 같다.

## 배경

- FE가 마지막으로 맞춘 BE는 PR #23(phase 18)이다. 그 뒤 BE `develop`(`3a6854e`, 2026-12-28 확인)에 머지된 것 중 `docs/API.md`·`src/api`를 바꾼 것은 아래다.
  - **#38 대화 목록 실제 구현** (BACKLOG 10단계): 8번 `GET /conversations`가 mock 2건 대신 내 대화를 최근 활동 순 50개로 준다. **계약 변경**: `conversations[].title`이 "첫 질문의 앞 30자"에서 "첫 질문 전체. 줄바꿈도 그대로이며, 화면에 맞게 자르는 것은 프론트엔드가 처리"로 바뀌었다.
  - **#37 공고 PDF 실제 구현**: 7번 `raw`가 doc_id와 관계없이 같은 mock PDF를 주던 것을 실제 파일로 바꿨다. 404가 두 가지다: 공고 없음(`문서를 찾을 수 없습니다.`), 공고는 있지만 PDF 파일 없음(`PDF 파일을 찾을 수 없습니다.`, 새 Case 3). 둘 다 `NOT_FOUND`라 FE의 지금 404 처리("원문을 찾을 수 없습니다", 다시 시도 없음)로 보인다. 중복 공고는 대표 공고의 PDF를 준다(FE 할 일 없음).
  - **#44 citation `page`**: `quote`가 있으면 그 문장이 있는 쪽이다. 응답 형식은 같다(FE 할 일 없음).
  - 계약 예시와 BE 샘플 공고(`src/db/sample_documents.csv`)의 doc_id가 `R023·R031·R047·R052`에서 `R923·R931·R947·R952`로 바뀌었다(`22f42c2`, 가상 공고가 실제 공고 번호와 겹치지 않게). 실제 BE에서는 `R023`이 실제 공고라, FE 목의 `R023`과 내용이 다르다.
- 지금 FE에서 어긋나는 것
  - 사이드바(`entities/conversation/ui/ConversationNavLink.tsx`)는 `title`을 그대로 링크 글자와 `title` 속성(툴팁)에 넣는다. 질문은 최대 4000자(BE `DEFAULT_MAX_QUESTION_LENGTH`)라 링크의 접근성 이름·툴팁이 질문 전체가 된다. 보이는 글자는 CSS 말줄임(`truncate`)이 한 줄로 자르지만 화면 읽기 프로그램은 전부 읽는다.
  - 목(`app/mocks/conversations.ts`)은 아직 제목을 앞 30자로 잘라서 준다. 주석(`types.ts`, `short-title.ts`, `ConversationPage.tsx`, `architecture.md`)도 "앞 30자"다.
  - 대화 화면의 h1·탭 제목은 이미 `shortTitle`(줄바꿈을 공백으로, 30자 + "…")로 줄이므로 그대로 맞다. 이전 메시지가 남은 대화는 목록 `title`을 쓰는데, 이제 30자로 잘린 값이 아니라 전체 질문을 줄이게 된다(더 맞음).
- 열린 BE PR #48(고객사 citation: `doc_id` nullable, `client_id`·`field`, step `client`)은 머지 전이라 이 phase에 넣지 않는다(아래 "하지 않는 것").
- 사용자 결정 (2026-12-28)
  - 대화 제목: 줄바꿈·연속 공백은 공백 하나로, `shortTitle`로 30자 + "…". 링크 글자·접근성 이름·툴팁이 모두 같은 값이다.
  - 목·테스트 공고 번호를 계약 예시대로 `R9xx`로 바꾼다.
  - BE #48은 머지된 뒤 별도 phase로 맞춘다.
- 팀 회의록(Notion)은 Claude가 읽을 수 없다. BE `docs/API.md`(develop) 밖의 새 결정은 받지 못했다.

## 범위

### 하는 것

1. **사이드바 대화 제목** (`entities/conversation/ui/ConversationNavLink.tsx`): 링크 글자와 `title` 속성에 `shortTitle(conversation.title)`(`@/shared/lib/text`)을 쓴다. CSS 말줄임(`truncate`)은 그대로 둔다(폭이 좁으면 30자 전에 잘림).
2. **목** (`app/mocks/conversations.ts`): 8번 `title`을 첫 질문 전체로(자르지 않음, 줄바꿈 그대로).
3. **공고 번호** (`app/mocks/*`, 테스트): `R023→R923`, `R031→R931`, `R047→R947`, `R052→R952`. 글자만 바꾸고 내용·동작은 그대로다.
4. **주석·문서**: `entities/conversation/model/types.ts`(`title` = 첫 질문 전체), `shared/lib/text/short-title.ts`(BE 규칙이 아니라 FE 제목 규칙), `ConversationPage.tsx` 주석, `architecture.md`(8번 title, 7번 404 두 가지, 목 공고 번호).

### 하지 않는 것

- BE PR #48(고객사 citation) 맞추기: 머지 뒤 별도 phase. 지금 FE는 `doc_id`가 null인 citation을 받으면 PDF를 열려고 하지만, develop에는 아직 그런 citation이 없다.
- PDF 404 문구 나누기("공고 없음"과 "PDF 파일 없음"): 둘 다 `NOT_FOUND`이고 FE에서 사용자가 할 일이 같다(다시 시도해도 같음). 지금처럼 제목 "원문을 찾을 수 없습니다"와 고정 설명("주소가 바뀌었거나 없어졌을 수 있습니다.", `describeError`)이 보인다. PDF 파일이 없는 경우에는 이 설명이 조금 어긋나지만, 실제 데이터에서 얼마나 생기는지 본 뒤 정한다(위험 4).
- 목 PDF·목 404 경우 더하기: 목 `raw`는 지금 그대로.
- 사이드바 제목 모양(글자 크기, 두 줄 보이기 등): 지금과 같다.
- 대화 화면 h1·탭 제목: 이미 `shortTitle`이라 바꾸지 않는다.

## 설계

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트 | 만들거나 바꿀 것                                |
| -------- | -------------- | -------- | ----------------------------------------------- |
| entities | `conversation` | ui       | `ConversationNavLink`: `shortTitle`로 줄인 제목 |
| entities | `conversation` | model    | `ConversationSummary.title` 주석                |
| shared   | -              | lib      | `shortTitle` 주석만                             |
| pages    | `conversation` | ui       | `ConversationPage` 주석만                       |
| app      | -              | mocks    | 8번 title 전체, 공고 번호 R9xx                  |

`entities` → `shared/lib/text` import는 FSD 규칙에 맞다. 화면용 값(`ConversationSummary.title`)은 계약 그대로 전체를 두고, 줄이는 것은 보이는 곳에서 한다(대화 화면이 같은 값을 쓰므로).

### API

- 8번 `GET /conversations`: `{ conversations: [{ conversation_id, title, updated_at }] }`. `title`은 첫 질문 전체(줄바꿈 포함). 형식(키·타입)은 같다.
- 7번 `GET /documents/{doc_id}/raw`: 404 `NOT_FOUND`가 `문서를 찾을 수 없습니다.` 또는 `PDF 파일을 찾을 수 없습니다.`. FE는 둘을 나누지 않는다(위험 4).

### 화면과 상태

사이드바 대화 기록(넓은 화면, 모바일 서랍 같음). 첫 질문이 "스마트 가로등 사업 예산 얼마야?\n그리고 마감일도 알려줘…"처럼 길고 여러 줄일 때:

```
대화 기록
 ┌──────────────────────┐
 │ 스마트 가로등 사업 예… │  ← 줄바꿈은 공백으로, 30자 + "…", 폭이 좁으면 CSS 말줄임
 │ 클라우드 전환 요구하… │
 └──────────────────────┘
```

- 마우스를 올리면 보이는 툴팁과 화면 읽기 프로그램이 읽는 이름도 같은 30자 + "…"다.
- 30자 이하 한 줄 질문은 지금과 똑같다.
- 받는 중·빈 목록·실패는 phase 04 그대로.

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                             | 테스트 파일                    | RED에서 실패할 이유                                                    |
| ----------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------- |
| 긴 질문(1001자)을 보내면 사이드바 링크 이름이 앞 30자 + "…"                                           | `app/app-flow.test.tsx` (통합) | 목이 30자로 잘라 주고 링크가 그대로 보여서 "…"가 없음                  |
| 여러 줄 질문을 보내면 사이드바 링크 이름은 줄바꿈 없이 한 줄(공백 하나), 툴팁(`title` 속성)도 같은 값 | `app/app-flow.test.tsx` (통합) | 링크가 줄바꿈이 든 `title`을 그대로 씀(목은 30자 안이라 줄바꿈이 남음) |

- TDD 대상(`src/`의 `.ts`) 중 동작이 바뀌는 파일은 없다. `short-title.ts`는 주석만 바꾸고, `types.ts`·`app/mocks`는 대상이 아니다. 그래서 RED는 통합 테스트(`app-flow.test.tsx`)다.
- 공고 번호 바꾸기는 동작을 바꾸지 않으므로 RED 없이, 테스트가 초록인 채로 `refactor`로 커밋한다.

## 작업 단계

- [x] 1. 공고 번호 `R0xx → R9xx` (목·테스트, `refactor`). `pnpm test` 초록
- [x] 2. 테스트 먼저: `app-flow.test.tsx`에 사이드바 제목 두 경우 → 실패 확인 → RED 커밋
- [x] 3. 목 8번 title 전체, `ConversationNavLink`에 `shortTitle` → 초록 (`fix`)
- [x] 4. 주석과 `architecture.md`
- [x] 5. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 목에서 긴 질문·여러 줄 질문을 보내면 사이드바 링크의 글자·접근성 이름·툴팁이 줄바꿈 없는 30자 + "…"다 (통합 테스트, 화면 확인).
- [x] 30자 이하 질문의 사이드바 제목은 지금과 같다.
- [x] `src/`에 `R023`·`R031`·`R047`·`R052`가 남지 않는다 (`grep`).
- [x] 실제 BE develop으로 사이드바 제목(전체 title)과 PDF 404("PDF 파일을 찾을 수 없습니다.")를 확인한다. BE를 띄울 수 없거나 대화를 만들 수 없으면(답변에 OpenAI key 필요) "확인 못 함"으로 적는다.
- [x] `architecture.md`의 8번 title, 7번 404, 목 설명이 BE develop 계약과 같다.

## 위험과 열린 질문

1. 실제 BE에서 대화를 만들려면 답변(OpenAI key)이 필요하다. 목록만 보려면 BE PR #38처럼 SQL로 message를 넣어 확인한다.
2. 30자 + "…"는 사이드바 폭(약 15~18자)보다 길어서 보통은 CSS 말줄임이 먼저 자른다. 툴팁으로도 30자까지만 보인다. 더 긴 제목이 필요하면 별도로 정한다.
3. BE #48이 머지되면 `doc_id` null citation이 오고, 지금 FE는 그 출처를 눌렀을 때 `/documents/null/raw`를 부른다. #48이 머지되면 바로 맞추는 phase를 연다.
4. PDF 파일 없음 404의 고정 설명("주소가 바뀌었거나 없어졌을 수 있습니다.")은 사실과 조금 다르다. BE 데이터 폴더에 PDF가 빠진 공고가 실제로 있는지(BE 담당 확인) 보고 문구를 나눌지 정한다.

## 변경 기록

- 2026-12-28: 작성, 승인
- 2026-12-28: 구현 중 두 가지를 더했다. (1) 목 `answers.ts`의 Case 7 선택지 규칙이 `/^R0\d\d:/` 정규식이라 글자 바꾸기에서 빠져 clarification 통합 테스트 3개가 실패했다. `/^R9\d\d:/`로 고쳐 번호 바꾸기 커밋에 넣었다. (2) `design-system.md` 4.8의 대화 기록 한 줄 규칙("전체 제목은 `title`")이 이번 동작과 달라져 고쳤다. 같은 줄의 예전 이름 `entities/thread`·`ThreadNavLink`도 지금 이름으로 바꿨다.
- 2026-12-28: 리뷰 완료(수정 후 통과). `shortTitle`이 자른 끝의 공백을 남기던 것을 고쳤고(리뷰 발견 1), 예전 목 저장소 안내를 `architecture.md`에 더했다(발견 2).
