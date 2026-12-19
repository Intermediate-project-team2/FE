# Phase 13: 공고 화면 (공고 기본 정보와 요약)

- 상태: 승인됨
- 선행 phase: [12 로그아웃 401과 실제 BE 인증 연동 확인](12-be-auth-check.md) (완료, PR #29)
- 관련 이슈: #30
- 브랜치: `feat/30-document-screen`
- 계획 커밋: (승인 후 이 문서만 커밋·푸시한 해시)
- 구현 커밋: (구현 완료 후 커밋 해시)
- 리뷰 문서: [13-document-screen-review.md](../reviews/13-document-screen-review.md) (리뷰 단계에서 작성)

## 목표

답의 출처에서 공고 화면(`/documents/{doc_id}`)으로 가서, 공고 기본 정보(계약 10번)와 요약 항목(11번)을 원문 PDF와 함께 본다. 요약 항목의 쪽을 누르면 PDF가 그 쪽으로 간다.

## 배경

- 계약 Draft v5(team2-rfp-insight develop `353d7f9`)
  - 10번 `GET /documents/{doc_id}/metadata`: `{ doc_id, notice_number?, title, organization, budget?, published_at?, deadline_at? }`.
    - `budget`은 원 단위 정수이고, 0·1 같은 무효값은 `null`이다.
    - `published_at`은 날짜만(`YYYY-MM-DD`)이다.
    - `deadline_at`은 KST 시각(`…T17:00:00+09:00`)이고, 원문에 날짜만 있으면 `YYYY-MM-DD`다(Case 2).
    - 없으면 404 `NOT_FOUND` "공고를 찾을 수 없습니다."
  - 11번 `GET /documents/{doc_id}/summary`: `{ items: [{ label, values: string[], page? }] }`.
    - 배열 순서대로 보인다. `values: []`이면 "문서에 없음"이다.
    - 요약이 아직 없으면 404 `SUMMARY_NOT_FOUND` "아직 요약이 준비되지 않았습니다."이고, 이때는 기본 정보와 PDF만 보인다.
  - 계약 순서도: "공고 화면 열기 → 10·11번을 함께 → 왼쪽 summary, 오른쪽 PDF → 항목의 page 클릭 → PDF 해당 page로 이동".
  - 공고 목록 API는 없다. 공고 화면에 들어가는 길은 답의 출처(`citations[].doc_id`)뿐이다.
- BE 진행(BACKLOG 4단계 "공고 데이터"): 아직 예정이다. 지금 BE의 10·11번은 목이라 `doc_id`와 관계없이 R023 값을 준다.
  - 날짜만 있는 마감, 합쳐진 공고 번호(`R075` → `R006`)의 응답은 BE가 정할 일이다.
- 사용자 결정 (2026-12-19): 출처 패널 안의 탭이 아니라 **새 공고 화면**으로 한다.
  - 출처 패널 머리에 "공고 요약 보기"를 두고, 뒤로 가기로 대화에 돌아온다.
- FSD: 원문 PDF 받기(`documentRawQuery`)와 PDF 주소(`documentPdfUrl`·`panelPdfUrl`)는 지금 `pages/conversation`에 있다. 공고 화면도 쓰므로 `entities/document`로 내린다(CLAUDE.md "두 곳 이상에서 쓰이면 그때 내린다").
- 팀 회의록(Notion "Project 2 — RFP RAG")은 Claude가 읽을 수 없다(연결된 Notion은 다른 워크스페이스, 2026-12-19 확인). 계약 문서 밖의 새 결정은 받지 못했다.

## 범위

### 하는 것

1. **`entities/document`** (새 슬라이스)
   - 10·11번 쿼리(`documentMetadataQuery`·`documentSummaryQuery`), 계약 Dto → 화면용 타입(camelCase).
   - `pages/conversation`에서 옮겨 온다.
     - `documentRawQuery`(7번 Blob)
     - `documentPdfUrl`·`panelPdfUrl`
     - PDF 보기(iframe·불러오는 중·오류, 지금 `SourcePanel` 안의 부분)를 `DocumentPdf`로
   - 옮기기는 동작을 바꾸지 않는 `refactor` 커밋으로 먼저 한다(테스트 초록).
   - 보이는 글자 만들기(`lib/format-notice.ts`)
     - 금액: `350,000,000원`
     - 날짜: `2026년 12월 1일`
     - 마감: 시각이 있으면 `2027년 1월 5일 17:00`, 날짜만 있으면 `2027년 1월 7일`
     - 시각은 KST로 보인다(브라우저 시간대로 바꾸지 않는다). `+09:00`이면 시·분이 그대로이고, 다른 오프셋(`Z` 등)이 와도 KST로 바꿔 보인다.
   - 대화에서 왔다는 기록 표시(`lib/document-link.ts`): 출처 패널(`pages/conversation`)이 남기고 공고 화면(`pages/document`)이 읽는다. 두 페이지 슬라이스가 같이 쓰므로 `entities/document`에 둔다.
2. **공고 화면** (`pages/document`, 라우트 `/documents/:docId`, 로그인 필요)
   - **머리**
     - `h1` 사업명
     - 그 아래 기본 정보: 발주기관, 공고번호, 예산, 공고일, 마감
     - `null`인 값은 그 칸을 뺀다.
     - 탭 제목은 사업명이다.
   - **넓은 화면(80rem 이상, 출처 패널과 같은 기준)**: 머리 아래 왼쪽에 "공고 요약", 오른쪽에 PDF(`sticky`, 화면 높이). 요약은 페이지와 함께 스크롤된다.
   - **요약 항목**
     - 이름(`label`)과 쪽 링크 "12쪽"(`page`가 있을 때)
     - 값: 하나면 문장, 여럿이면 목록, `[]`이면 흐린 "문서에 없음"
   - **쪽 이동**
     - 쪽 링크는 주소의 `?page=N`을 바꾼다(`replace`, 기록을 쌓지 않음).
     - PDF가 그 쪽(`#page=N`)으로 가고, 지금 쪽의 항목 링크는 `aria-current`다.
     - 처음 쪽은 들어온 링크의 `?page`(출처의 쪽)이고, 없으면 첫 쪽이다.
   - **좁은 화면**: 머리와 요약만 보인다. 쪽 링크를 누르면 PDF가 화면을 덮는 대화상자로 열린다(출처 패널 좁은 화면과 같음). 닫으면 그 링크로 포커스가 돌아온다. 머리에 "원문 보기"도 둔다.
   - **상태**
     - 기본 정보를 받는 중: 뼈대
     - 기본 정보 404: 화면 전체 "공고를 찾을 수 없습니다"(`ErrorState`)
     - 기본 정보 그 밖 오류: "공고를 불러오지 못했습니다" + 다시 시도
     - 요약을 받는 중: 요약 칸 뼈대
     - `SUMMARY_NOT_FOUND`: 요약 칸에 흐린 글자로 BE 문구("아직 요약이 준비되지 않았습니다.")
     - 요약 그 밖 오류: 요약 칸 "요약을 불러오지 못했습니다" + 다시 시도(기본 정보·PDF는 그대로)
     - PDF 오류: 지금 출처 패널과 같다.
   - 10·11번은 함께 보낸다(계약 순서도의 `par`).
   - 대화에서 왔으면(기록 state) 머리 위에 "← 대화로 돌아가기"(뒤로 가기와 같음)를 둔다. 주소로 바로 열었으면 두지 않는다.
3. **들어가는 길**: 출처 패널 머리에 링크 "공고 요약 보기"(`/documents/{doc_id}?page={출처 쪽}`, state에 대화에서 왔다는 표시). 넓은 화면 패널과 좁은 화면 대화상자 모두에 둔다.
4. **목**
   - R023: 계약 10번 Case 1, 11번 Case 1(7개 항목, "참가자격"은 `[]`).
   - R031: 10번 Case 2(마감 날짜만), 11번 `SUMMARY_NOT_FOUND`(목 답에서 들어가 요약 없음 상태를 볼 수 있게).
   - R047: 10번 Case 3(값 없음), 11번 `SUMMARY_NOT_FOUND`(계약 TC-DOC-05).
   - 그 밖 `doc_id`: 10·11번 404 `NOT_FOUND`.
5. **문서**: `architecture.md` 3장(10·11번, `entities/document`), `design-system.md` 4.8(공고 화면).

### 하지 않는 것

- 공고 목록·검색 화면: 계약에 목록 API가 없다.
- 공고 화면에서 질문하기(이 공고에 대해 묻기): 다음에 필요하면.
- 요약 값 안의 글자 강조, quote 하이라이트, PDF 안 검색: 브라우저 내장 뷰어 그대로.
- 출처 패널을 탭으로 바꾸기: 사용자 결정으로 새 화면만.
- 실제 BE 4단계 연동 확인: BE 4단계 PR 뒤.

## 설계

### 화면

넓은 화면 (1440).

```
┌ 사이드바 ┬───────────────────────────────────────────────────────────┐
│          │ ← 대화로 돌아가기                       (대화에서 왔을 때만) │
│          │ 스마트 가로등 통합관제                              (h1)    │
│          │ 가온시청 · 공고번호 20261201234                             │
│          │ 예산 350,000,000원 · 공고일 2026년 12월 1일 ·               │
│          │ 마감 2027년 1월 5일 17:00                                   │
│          ├─────────────────────────────┬─────────────────────────────┤
│          │ 공고 요약              (h2) │                             │
│          │                             │                             │
│          │ 예산                  12쪽  │                             │
│          │ 350,000,000원 (VAT 포함)    │        PDF (12쪽)           │
│          │                             │        sticky, 화면 높이     │
│          │ 사업기간               2쪽  │                             │
│          │ 계약일로부터 8개월          │                             │
│          │ 참가자격                    │                             │
│          │ 문서에 없음 (흐림)          │                             │
│          │ 요구조건              14쪽  │                             │
│          │ · 가로등 2,000개 원격 제어  │                             │
│          │ · 24시간 관제 화면 구축     │                             │
└──────────┴─────────────────────────────┴─────────────────────────────┘
```

좁은 화면 (390). 쪽을 누르면 PDF 대화상자.

```
┌──────────────────────────────┐
│ ≡ team2                      │
│ 스마트 가로등 통합관제   (h1) │
│ 가온시청 · 공고번호 2026…    │
│ 예산 350,000,000원 · …       │
│ [원문 보기]                  │
│ 공고 요약                    │
│ 예산                   12쪽  │ → 누르면 PDF가 화면을 덮음
│ 350,000,000원 (VAT 포함)     │
│ …                            │
└──────────────────────────────┘
```

출처 패널 머리.

```
│ 스마트 가로등 통합관제            ↗  ✕ │
│ 12쪽 · 공고 요약 보기                  │ ← 링크(text-brand 아님, 밑줄 링크)
```

- 기본 정보 줄: `text-body text-muted-foreground`, 항목 사이 `·`. 이름표("예산", "마감")는 글자에 붙인다.
- 요약 항목: 이름 `text-label font-medium`, 값 `text-body`, 목록은 `list-disc ps-5`. 항목 사이 `space-y-5`.
- 쪽 링크: 출처 목록 줄과 같은 느낌의 작은 링크(`text-caption`). 지금 쪽이면 `aria-current`와 `bg-secondary`. 누르는 곳 24px 이상.
- 왼쪽 칸 폭: 넓은 화면에서 `w-2/5`(최소 20rem), 오른쪽 PDF가 나머지.
- 화면 폭: 이 화면은 `PageMain`의 `max-w-192` 대신 넓은 폭을 쓴다(PDF를 나란히 두려고). 머리는 같은 왼쪽 여백.

### 접근성

- `h1` 사업명, 요약 `h2` "공고 요약".
- 쪽 링크 이름: "예산, 원문 12쪽 보기". 지금 쪽은 `aria-current="true"`.
- 넓은 화면 PDF는 `iframe title="{사업명} 원문"`. 쪽이 바뀌어도 포커스는 누른 링크에 남는다.
- 좁은 화면 대화상자는 출처 패널과 같은 규칙(제목, 닫기, 닫으면 포커스 복귀).

### API

| #   | 메서드·경로                       | 응답                                                                   |
| --- | --------------------------------- | ---------------------------------------------------------------------- |
| 10  | `GET /api/documents/:id/metadata` | 기본 정보. 404 `NOT_FOUND`                                             |
| 11  | `GET /api/documents/:id/summary`  | `{ items }`. 404 `SUMMARY_NOT_FOUND`(요약 없음)·`NOT_FOUND`(공고 없음) |
| 7   | `GET /api/documents/:id/raw`      | PDF(Blob, 지금처럼)                                                    |

- 쿼리는 다시 받지 않는다(`staleTime: Infinity`, 공고는 바뀌지 않는다고 본다). 404는 다시 시도하지 않는다(지금 기본값).
- `doc_id`는 `encodeURIComponent`로 경로에 넣는다.

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트            | 만들거나 바꿀 것                                                                                                                        |
| -------- | -------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| entities | `document`     | api, model, lib, ui | 10·11번 쿼리와 타입, `format-notice.ts`, `document-link.ts`. 옮겨 옴: `documentRawQuery`, `document-url.ts`, `DocumentPdf`(iframe·상태) |
| pages    | `document`     | ui, lib             | `DocumentPage`(머리·요약·PDF·대화상자), `lib/page-param.ts`(`?page=` 읽기)                                                              |
| pages    | `conversation` | ui                  | `SourcePanel`: `entities/document`를 쓰고, 머리에 "공고 요약 보기"                                                                      |
| shared   | –              | config              | `routes.document(docId, page?)`                                                                                                         |
| app      | –              | router, mocks       | 라우트(로그인 필요 레이아웃 안), 10·11번 목                                                                                             |

### 새 의존성

없음. 숫자 쉼표는 `Intl.NumberFormat('ko-KR')`.

## 테스트 계획

| 바꿀 동작                                                                                                                                         | 테스트 파일                                          | RED에서 실패할 이유 |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------- |
| 금액·공고일·마감(시각 있음·날짜만) 글자, 이상한 값은 원문 그대로                                                                                  | `src/entities/document/lib/format-notice.test.ts`    | 파일이 없다         |
| 10번 경로·인코딩·camelCase, 11번 항목, 404 코드(`SUMMARY_NOT_FOUND`·`NOT_FOUND`)가 `ApiError.code`로                                              | `src/entities/document/api/document-queries.test.ts` | 쿼리가 없다         |
| 대화에서 왔다는 기록 표시: 표시를 남긴 state만 참, 그 밖(null·다른 객체)은 거짓                                                                   | `src/entities/document/lib/document-link.test.ts`    | 파일이 없다         |
| `?page=` 읽기: 양의 정수만, 아니면 없음                                                                                                           | `src/pages/document/lib/page-param.test.ts`          | 파일이 없다         |
| 통합: 출처 패널 "공고 요약 보기" → 공고 화면(기본 정보·요약 7개·PDF 12쪽), 14쪽 누르면 PDF `#page=14`·`aria-current`, 뒤로 가기로 대화(패널 열림) | `src/app/app-flow.test.tsx`                          | 화면이 없다         |
| 통합: R031(요약 없음 문구, 마감 날짜만), 없는 공고(404 화면), 좁은 화면(쪽 → 대화상자, 닫으면 포커스)                                             | `src/app/app-flow.test.tsx`                          | 화면이 없다         |

옮기기(refactor)는 지금 테스트(`document-queries.test.ts`·`document-url.test.ts`·통합)를 새 자리로 옮겨 초록으로 둔다.

Playwright: 1440·1280·390, 라이트·다크. 요약 칸과 PDF 높이, 쪽 이동, 좁은 화면 대화상자, 키보드(Tab 순서, 쪽 링크 포커스).

## 작업 단계

- [x] 1. 이슈·브랜치, 이 문서 커밋·푸시
- [ ] 2. `refactor`: PDF 받기·주소·보기를 `entities/document`로 옮기기(테스트 초록)
- [ ] 3. 테스트 먼저(RED)
- [ ] 4. `entities/document` 10·11번, `format-notice`
- [ ] 5. 목 10·11번
- [ ] 6. `pages/document` 화면, 라우트, `routes.document`
- [ ] 7. 출처 패널 "공고 요약 보기"
- [ ] 8. Playwright
- [ ] 9. 문서(architecture 3장, design-system 4.8)

## 완료 기준

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다(`set -o pipefail`).
- [ ] 출처 패널의 "공고 요약 보기"로 공고 화면에 가고, 뒤로 가기로 대화(패널 열린 채)에 돌아온다.
- [ ] 기본 정보가 계약 Case 1·2·3대로 보인다(마감 시각 있음·날짜만, 없는 값은 뺌).
- [ ] 요약이 순서대로 보이고, 빈 값은 "문서에 없음"이며, 쪽 링크를 누르면 PDF가 그 쪽으로 간다(좁은 화면은 대화상자).
- [ ] 요약 없음(`SUMMARY_NOT_FOUND`)·공고 없음(404)·오류가 각각 맞게 보인다.
- [ ] 출처 패널의 PDF 동작은 옮긴 뒤에도 그대로다.

## 위험과 열린 질문

1. **BE 4단계 전**: 실제 BE의 10·11번은 목이라 어느 공고든 R023 값이다. 공고마다 다른 값은 FE 목으로만 확인한다.
2. **합쳐진 공고 번호**(`R075` → `R006`): BE가 응답을 정하면(같은 공고를 줄지, 다른 `doc_id`를 줄지) 그때 맞춘다.
3. **넓은 폭**: 이 화면만 `max-w-192`보다 넓다. 1280에서 요약 칸이 좁으면 비율을 조정한다(Playwright로 본다).
4. **PDF 다시 받기**: 대화의 출처 패널과 공고 화면이 같은 `documentRawQuery` 캐시를 쓴다. 한 번 받으면 화면을 오가도 다시 받지 않는다.

## 변경 기록

- 2026-12-19: 작성
- 2026-12-19: 승인(이슈 #30)
- 2026-12-19: 계획 변경 - 테스트를 쓰며 정함. ① 대화에서 왔다는 기록 표시는 두 페이지 슬라이스가 같이 써서 `entities/document/lib/document-link.ts`에 둔다(같은 레이어 슬라이스끼리 import 금지). ② 마감 시각이 `+09:00`이 아닌 오프셋으로 와도 KST로 바꿔 보인다(시·분을 그대로 쓰면 틀린 시각이 된다).
