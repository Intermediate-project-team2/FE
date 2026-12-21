# Phase 18: 에이전트 실제 답변 맞추기 (BE #23, 나라장터 기준 마감)

- 상태: 완료
- 선행 phase: [17 공고 metadata 계약 v6 맞추기](17-metadata-v6.md) (완료, PR #39)
- 관련 이슈: #40
- 브랜치: `feat/40-agent-reply`
- 계획 커밋: `84327fc`
- 구현 커밋: `6663554` (RED `a6c7bb8`), 문서 `a7acbb7`
- 리뷰 문서: [18-agent-reply-review.md](../reviews/18-agent-reply-review.md) (통과, 실제 BE 확인은 key가 없어 확인 못 함)

## 목표

BE PR #23(에이전트 기본 답변)이 보내는 실제 답변을 FE가 그대로 보이는지 mock으로 확인할 수 있게 하고, 공고 문서가 아니라 나라장터에서 가져온 마감은 요약 보기에 "나라장터 기준"으로 보인다.

## 배경

- BE PR #23(team2-rfp-insight `feat/agent-basic-reply` `c7e03de`, BACKLOG 5단계, 2026-12-21 열림, 머지 전)이 mock 그래프를 실제 LLM 그래프로 바꿨다. 계약은 Draft v6 그대로이고 6번 표 몇 줄만 바뀌었다.
  - `status`의 `step`: 7종 → 6종(`summary` 없앰). 같은 step이 여러 번 오고(`analyze`가 도구를 부를 때마다), 개수와 순서가 질문마다 다르다. `verify`는 6단계부터 온다.
  - `citations[].quote`: metadata에서 온 값(예산·사업기간·마감)도 DB의 원문을 채운다(`사업예산: 350,000,000원 (VAT 포함)`). `page`가 null인 citation은 공고 자체를 가리키고 `quote`도 null이다.
  - Case 3-1(새): 공고 문서에서 위치를 못 찾은 값(나라장터 마감)은 citation 없이 답하고 `content`에 "나라장터 기준이며 공고 문서에서는 위치를 찾지 못했습니다"라고 적는다.
  - Case 3·4·5·7, 9번(지난 message)의 예시 citation에 page·quote가 채워졌다.
  - 샘플 공고에 `R052`(다온군청 공공도서관 통합예약시스템 구축, 마감 `deadline_source: 나라장터`, `deadline_page: null`)가 늘었다.
- PR #23 본문이 FE(`@def-uk`)에 확인을 요청했다: 질문에 맞는 답, Markdown(표·굵게·목록), `[1][2]`와 citation 연결, citation 없는 답(인사·조건에 맞는 공고 없음·나라장터 마감), 같은 step 반복 시 진행 문구, `AGENT_FAILED` 재시도.
- 지금 FE가 이미 하는 것(코드·테스트로 확인): 표 칸·목록 안의 `[n]`, 붙은 `[1][2]`(`remark-citations.test.ts`), page null 출처, citation 없는 답, quote가 있으면 출처 목록·패널에 인용, 모르는 step도 문구만 보임(`send-message.test.ts`), `AGENT_FAILED` 재시도(phase 06).
- 지금 어긋나는 것
  - FE 타입 `StatusStep`에 `summary`가 남아 있다(동작 차이는 없음).
  - 목 답변의 citation이 예전 계약(quote null, Case 5 page null)이고, 목 진행 문구는 7종 중 5개를 한 번씩 보낸다. 실제처럼 같은 step이 반복되는 흐름이 목에 없다.
  - 요약 보기는 `deadline_source`를 읽지 않아, R052처럼 나라장터에서 온 마감이 쪽 링크 없이 날짜만 보이고 어디서 온 값인지 알 수 없다. PR #23에 따르면 실제 100건 중 75건이 이렇다.
- 사용자 결정 (2026-12-21)
  - 나라장터 마감: 요약 보기의 제출마감에 "나라장터 기준"을 쪽 링크 자리에 작은 글자로 보인다(계약 10번 `deadline_source`).
  - 확인: 목으로 먼저 한다. PR #23 본문의 실제 답변 9건을 목에 그대로 넣어 화면을 확인하고 PR을 연다. 실제 BE(OpenAI key 필요, 질문마다 비용)는 사용자가 key를 넣으면 그때 PR #23 FE 체크리스트로 확인한다. 머지는 BE #23 머지 뒤.
- 팀 회의록(Notion)은 Claude가 읽을 수 없다. PR #23의 `docs/API.md`(Draft v6) 밖의 새 결정은 받지 못했다.

## 범위

### 하는 것

1. **진행 단계 6종** (`entities/conversation/model/types.ts`): `StatusStep`에서 `summary`를 뺀다. 주석을 "6종, 반복될 수 있음"으로.
2. **나라장터 기준 마감** (`entities/document`)
   - `DocumentMetadataDto`에 `deadline_source`, `DocumentMetadata`에 `deadlineSource`(없으면 null).
   - `SummaryItem`에 `note: string | null`. 제출마감은 값이 있고 `deadlineSource === '나라장터'`면 `'나라장터 기준'`, 그 밖(문서·null·모르는 값, 값이 없음)은 null. 예산·사업기간은 늘 null.
3. **요약 보기** (`pages/conversation/ui/DocumentSummary.tsx`): 항목 이름 줄에서 쪽 알약 자리에 `note`를 작은 흐린 글자(`text-caption text-muted-foreground`)로 둔다. 누를 수 없고 Tab이 멈추지 않는다. 쪽과 `note`가 둘 다 있으면 둘 다 보인다(쪽 알약 다음).
4. **목** (`app/mocks`)
   - 새 `agent-replies.ts`: PR #23 본문의 실제 답변 9건(`TC-AGT-01~06, 08, 09-2, 11`)을 질문 글자 그대로(완전히 같을 때만) 답한다. 계약 예시보다 먼저 본다.
   - `answers.ts`: 계약 예시 답의 citation을 PR #23 계약대로(Case 3·4·5·7 quote, Case 5 page 3·4). 진행 문구를 6종 안에서 실제 흐름처럼 반복되게(`analyze → find → analyze → search → analyze → answer`).
   - `conversations.ts`: 지난 message 견본의 quote(9번 예시대로).
   - `documents.ts`: R052를 BE `src/db/sample_documents.csv`(PR #23) 값 그대로 더한다.
5. **문서**: `architecture.md`(6번 step 6종·quote, 10번 `deadline_source`, 목 설명), `design-system.md` 4.8(나라장터 기준).

### 하지 않는 것

- 실제 BE(PR #23 + OpenAI key) 확인: 사용자가 key를 넣으면 이 phase의 리뷰 문서에 절을 더해 확인한다. key가 없으면 "확인 못 함"으로 둔다.
- 되묻기(`clarification`)·abstain 목 답: BE 6·7단계 전이지만 계약에 있으므로 목 예시 그대로 둔다.
- 진행 문구 모양 바꾸기(단계 목록, 경과 시간 등): 같은 step이 반복돼도 지금처럼 마지막 문구 하나만 보인다. 답까지 9~15초라 더 나은 표시가 필요한지는 실제 BE로 본 뒤 정한다(위험 2).
- 계약 예시 답 글자(Case 4 "1억 3천만 원 더 많습니다" 등)와 테스트가 쓰는 질문: 그대로. 실제 답변은 질문 글자가 완전히 같을 때만 나오므로 기존 통합 테스트 질문과 겹치지 않는다. 겹치는 하나("1월 10일까지 마감하는 가로등 공고 보여줘", Case 5와 TC-AGT-04가 같은 질문)는 실제 답변이 이긴다(테스트 계획).
- `GET /documents/{doc_id}/summary`·`raw`: BE mock 그대로. 11번은 phase 17부터 부르지 않는다.
- `deadline_quote`(나라장터 마감의 "나라장터 20261210111-000 입찰마감일시") 표시: 쪽이 없어 PDF로 볼 수 없지만, 이 글자는 공고번호와 같은 내용이라 더하지 않는다.

## 설계

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트 | 만들거나 바꿀 것                                                      |
| -------- | -------------- | -------- | --------------------------------------------------------------------- |
| entities | `conversation` | model    | `StatusStep` 6종                                                      |
| entities | `document`     | model    | `deadline_source`, `deadlineSource`, `SummaryItem.note`               |
| entities | `document`     | api      | `documentMetadataQuery` 변환에 `deadlineSource`                       |
| entities | `document`     | lib      | `noticeSummary`의 제출마감 `note`                                     |
| pages    | `conversation` | ui       | `DocumentSummary`의 `SummaryList`: `note` 글자                        |
| app      | -              | mocks    | 새 `agent-replies.ts`, `answers.ts`·`conversations.ts`·`documents.ts` |

### API

- 6번 SSE `status.step`: `analyze`, `find`, `search`, `calculate`, `answer`, `verify`. FE는 step 값으로 갈래를 나누지 않고 `message`만 보이므로 모르는 값이 와도 그대로다.
- 10번 `deadline_source`: `문서`, `나라장터`, 또는 null. `나라장터`일 때만 쓴다.

### 화면과 상태

출처 패널 요약 보기, R052(넓은 화면 1440). R052는 지난 대화 견본의 citation(공고 자체, page null)으로 연다.

```
┌────────────────────────────────────┐
│ 공공도서관 통합예약시스템 구축  ↗ ✕ │
│ [▓요약▓] (1)                       │
│────────────────────────────────────│
│ 다온군청 · 신규구축 · 공고번호 2026…│
│ 공고일 2026년 12월 10일            │
│ ────────────────────────────────── │
│ 공고 요약                     (h3) │
│ 예산 [5쪽]                         │
│ 220,000,000원 (VAT 포함)           │
│ 사업기간 [2쪽]                     │
│ 계약일로부터 6개월                 │
│ 제출마감  나라장터 기준 (흐린 작은 글자)│  ← 쪽 알약 자리. 누를 수 없음
│ 2027년 1월 20일 10:00              │
│ ────────────────────────────────── │
│ 분류                               │
│ 분야    (문화·관광)                 │
│ 기술    (예약·접수) (모바일)        │
│ 핵심어  (공공도서관) (통합예약) …   │
└────────────────────────────────────┘
```

R023처럼 마감이 문서에 있으면 지금(phase 17)과 같다: `제출마감 [3쪽]`.

대화 화면, 목에서 PR #23의 TC-AGT-04 질문("1월 10일까지 마감하는 가로등 공고 보여줘")을 보냈을 때(진행 문구가 분석→찾기→분석→답변 작성으로 바뀐 뒤).

```
│ 1월 10일까지 마감하는 가로등 공고는 2건입니다.                         │
│ ┌──────────────────┬────────┬──────────────────────┬──────────────┐ │
│ │ 사업명           │ 발주기관│ 제출 마감             │ 사업예산      │ │
│ ├──────────────────┼────────┼──────────────────────┼──────────────┤ │
│ │ 스마트 가로등 통합관제│ 가온시청│ 2027년 1월 5일 17:00 (1)│ 3억 5천만 원 (2)│ │
│ │ 스마트 가로등 유지보수│ 가온시청│ 2027년 1월 7일 15:00 (3)│ 4억 8천만 원 (4)│ │
│ └──────────────────┴────────┴──────────────────────┴──────────────┘ │
│ 출처                                                                │
│ (1) 스마트 가로등 통합관제 3쪽  "제출마감: 2027년 1월 5일 17시"        │
│ (2) 스마트 가로등 통합관제 12쪽 "사업예산: 350,000,000원 (VAT 포함)"  │
│ (3) …                                                               │
```

- 모양은 phase 07·08 그대로다. 새 화면 요소는 "나라장터 기준" 글자 하나다.
- 좁은 화면(390)은 같은 내용이 `Sheet` 안에 있다. "나라장터 기준"은 항목 이름 옆 한 줄에 들어간다.
- 받는 중·실패·404는 phase 17 그대로.

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                                   | 테스트 파일                                      | RED에서 실패할 이유                         |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------- |
| `deadline_source`를 `deadlineSource`로(나라장터·문서·없음)                                                  | `entities/document/api/document-queries.test.ts` | 변환이 `deadline_source`를 읽지 않음        |
| 제출마감 `note`: 나라장터면 `'나라장터 기준'`, 문서·null·값 없음이면 null, 예산·사업기간은 null             | `entities/document/lib/notice-summary.test.ts`   | 항목에 `note`가 없음                        |
| 요약 보기: R052 제출마감에 "나라장터 기준", 쪽 링크 없음, 태그처럼 Tab이 멈추지 않음. R023은 쪽 링크 그대로 | `app/app-flow.test.tsx` (통합)                   | 화면이 `note`를 그리지 않고, 목에 R052 없음 |
| 지난 대화의 page null citation(공고 자체)은 출처 목록에 쪽 없이 보인다(지금 Case 5 테스트를 옮김)           | `app/app-flow.test.tsx` (통합)                   | 목 Case 5가 page 3·4가 되면 옮길 곳 필요    |
| TC-AGT-04: 표 칸의 출처 알약 4개, 출처 목록의 quote                                                         | `app/app-flow.test.tsx` (통합)                   | 목에 실제 답변이 없음(계약 Case 5 답이 옴)  |
| TC-AGT-11: citation 없는 답에 출처 목록이 없다                                                              | `app/app-flow.test.tsx` (통합)                   | 목에 실제 답변이 없음(견본 답이 옴)         |

- `StatusStep`(타입)과 목의 진행 문구 순서는 테스트하지 않는다. 진행 문구는 지금 테스트(`send-message.test.ts`의 모르는 step)로 충분하다.

## 작업 단계

- [x] 1. 테스트 먼저: 위 세 파일 → 실패 확인 → RED 커밋
- [x] 2. `entities/document`: `deadlineSource`, `note`. `entities/conversation`: `StatusStep` 6종
- [x] 3. `app/mocks`: `agent-replies.ts`, 계약 예시 citation, 진행 문구, 지난 message quote, R052
- [x] 4. `DocumentSummary`: `note` 글자
- [x] 5. 문서: `architecture.md`, `design-system.md` 4.8
- [x] 6. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] 7. 브라우저 확인(목): 실제 답변 9건(1440 라이트·390 다크), R052 요약 보기, 진행 문구 반복

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 요약 보기에서 나라장터 마감(R052)은 제출마감 옆에 "나라장터 기준"이 보이고 쪽 링크가 없다. 문서 마감(R023)은 지금처럼 쪽 링크다.
- [x] 목에서 PR #23 실제 답변 9건이 질문 그대로 나오고, 표·굵게·목록, 표 칸과 문장 끝의 출처 알약(`[1][2]` 포함), 출처 목록의 quote가 보인다. citation 없는 답(TC-AGT-05·08·11)은 출처 목록이 없다.
- [x] 목의 진행 문구가 같은 단계를 반복해도 화면이 깨지지 않는다.
- [x] 1440 라이트·390 다크에서 실제 답변의 표가 넘치지 않거나(넘치면 phase 07의 가로 스크롤), "나라장터 기준"이 한 줄에 들어간다.
- [x] 실제 BE(PR #23) 확인: key를 받으면 PR #23 FE 체크리스트 6개. 받지 못하면 리뷰 문서에 "확인 못 함". → key가 없어 확인 못 함(리뷰 3절)

## 위험과 열린 질문

1. **BE PR #23이 머지 전이다.** 리뷰에서 계약이 바뀌면 이 phase를 고친다. FE PR은 BE #23이 develop에 머지된 뒤 머지한다. 먼저 머지해도 develop BE(mock 그래프)에서 깨지는 것은 없다(목·타입·나라장터 글자뿐이고, develop 10번은 이미 `deadline_source`를 준다).
2. **답까지 9~15초.** 진행 문구 하나가 몇 초씩 바뀌며 이어진다. 실제 BE로 보고 기다림이 답답하면 새 phase에서 진행 표시를 고친다.
3. **목의 실제 답변은 PR #23 시점의 견본이다.** LLM 답은 질문마다 달라진다. 목은 화면 모양 확인용이고, 답 내용은 실제 BE에서 본다.
4. **나라장터 이외의 `deadline_source` 값**: 계약은 `문서`, `나라장터` 둘이다. 다른 값이 오면 글자를 붙이지 않는다(출처를 지어내지 않게).

## 변경 기록

- 2026-12-21: 작성, 사용자 승인
- 2026-12-21: 구현 끝. 계약의 지난 message 조회는 9번인데 계획에 12번으로 잘못 적어 고쳤다(내용은 같음). 기존 통합 테스트 하나(Case 3 출처 줄의 낭독기 이름)가 quote가 없던 목을 전제해서, 구현 커밋에서 quote가 붙은 이름으로 고쳤다. 브라우저 확인(7단계)은 목 5174에서 실제 답변 9건(1440 라이트·390 다크), R052 요약 보기, 진행 문구 반복을 봤다
