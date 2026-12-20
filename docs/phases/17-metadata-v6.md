# Phase 17: 공고 metadata 계약 v6 맞추기 (요약 보기를 metadata로)

- 상태: 완료
- 선행 phase: [15 출처 패널에서 공고 요약 보기](15-panel-summary.md) (완료, PR #35)
- 관련 이슈: #38
- 브랜치: `feat/38-metadata-v6`
- 계획 커밋: `873d44f`
- 구현 커밋: `d464b82` (RED `55d3176`), 문서 `6cd76d7`
- 리뷰 문서: [17-metadata-v6-review.md](../reviews/17-metadata-v6-review.md) (수정 후 통과, 리뷰 반영 `eb38362`)

## 목표

출처 패널의 요약 보기가 BE 계약 Draft v6의 공고 metadata(10번)를 바르게 보인다. 요약 칸은 아직 mock인 11번 대신 metadata의 예산·사업기간·제출마감을 쪽 링크와 함께 보이고, 사업 유형·분야·기술·핵심어를 더한다.

## 배경

- BE PR #22(team2-rfp-insight `feat/metadata` `9e82d9b`, BACKLOG 4단계, 2026-12-20 열림, 머지 전)가 10번을 실제 DB 조회로 바꾸고 응답 key를 데이터 파트의 CSV 열 이름으로 바꿨다(계약 Draft v6).
  - `title`→`project_name`, `organization`→`agency`, `budget`→`budget_krw`, `notice_number`→`notice_no`, `published_at`→`notice_date`, `deadline_at`→`bid_deadline_date`(`YYYY-MM-DD`) + `bid_deadline_time`(`HH:MM:SS`, KST, 날짜만 아는 마감은 null) + `bid_deadline_raw`.
  - 새 값: `category`(값 하나), `domain`·`tech_tags`·`keywords`(배열, 없으면 `[]`), `vat_included`, `budget_page`·`budget_quote`, `duration_days`·`duration_text`·`duration_page`, `deadline_page`·`deadline_quote`, `duplicate_of` 등. 모든 key가 항상 오고 없는 값은 null 또는 `[]`이다(26개).
  - 없는 공고는 404 `NOT_FOUND` "공고를 찾을 수 없습니다."(그대로).
- 11번(summary)은 mock으로 남고 어느 `doc_id`든 R023 값을 준다. BE는 summary를 BACKLOG 11단계("일정이 남으면")로 미뤘고, 그때도 예산·사업기간·제출마감은 `documents` 값을 그대로 쓴다고 정했다.
- 지금 FE `main`(`77aa125`)을 PR #22 BE에 붙이면(PR #22 리뷰 세션이 확인) 예전 key를 읽어 요약 보기의 기본 정보가 빈 줄(`·`)만 보이고, `organization`이 undefined라 `FactLine` key 경고가 난다. 11번 mock 때문에 R031을 열어도 R023 요약(3.5억)이 붙는다.
- BE PR #22가 FE에 요청한 확인: R023 값이 보이는지, 일부 값이 없는 R047(null, `tech_tags: []`), 없는 공고 R999의 404 문구.
- 사용자 결정 (2026-12-20)
  - 요약 칸: 11번 호출을 빼고 metadata로 예산(VAT)·사업기간·제출마감 세 항목을 쪽 링크와 함께 보인다. 제출방식·참가자격 등은 BE 11단계가 실제로 생기면 다시 붙인다.
  - 더 보일 값: 사업 유형(`category`), 분야 태그(`domain`), 핵심어·기술 태그(`keywords`, `tech_tags`). 중복 공고 표시(`duplicate_of`)는 하지 않는다.
- 팀 회의록(Notion)은 Claude가 읽을 수 없다. 계약 문서(PR #22의 `docs/API.md` Draft v6) 밖의 새 결정은 받지 못했다.

## 범위

### 하는 것

1. **10번 응답 v6** (`entities/document`)
   - `DocumentMetadataDto`를 v6 key로. 화면용 `DocumentMetadata`는 쓰는 값만 담는다.
   - 마감: `bid_deadline_date`와 `bid_deadline_time`을 합친다. 둘 다 있으면 `2027-01-05T17:00:00`(오프셋 없음 → `formatDeadline`이 KST로 본다), 날짜만이면 `2027-01-05`, 날짜가 없으면 null. `bid_deadline_raw`는 쓰지 않는다.
2. **요약 항목을 metadata로** (`entities/document/lib`)
   - `noticeSummary(metadata)` → `SummaryItem[]` 세 항목, 순서 고정:
     - 예산: `350,000,000원 (VAT 포함)`. `vat_included`가 false면 `(VAT 별도)`, null이면 꼬리 없음. 쪽은 `budget_page`.
     - 사업기간: `duration_text`. 없고 `duration_days`만 있으면 `240일`. 쪽은 `duration_page`.
     - 제출마감: `formatDeadline`(`2027년 1월 5일 17:00`). 쪽은 `deadline_page`.
     - 값이 없으면 `values: []`("문서에 없음", phase 13 규칙 그대로). 쪽이 없으면 쪽 링크가 없다.
   - `formatBudget(budget, vatIncluded)`에 VAT 꼬리를 더한다.
3. **11번을 부르지 않기**: `documentSummaryQuery`, `isSummaryMissing`, `DocumentSummaryDto`, 목의 11번 응답(`DOCUMENT_SUMMARY`, 핸들러)을 지운다. BE 11단계가 실제로 생기면 새 phase에서 되살린다(이 phase 커밋 이력에 남는다).
4. **요약 보기 화면** (`pages/conversation/ui/DocumentSummary.tsx`)
   - 기본 정보 두 줄: `발주기관 · 사업 유형 · 공고번호 N` / `공고일 …`. 예산·마감은 아래 "공고 요약"으로 옮긴다(쪽 링크가 붙으므로). 값이 없는 칸은 뺀다(phase 13 `FactLine`).
   - "공고 요약"(`h3`): 위 세 항목. 모양은 phase 15 그대로(이름 옆 쪽 알약, 아래 값).
   - "분류"(`h3`, 공고 요약 아래, `border-t`로 나눔): 분야·기술·핵심어 세 줄. 줄마다 왼쪽에 이름, 오른쪽에 작은 태그(`bg-secondary text-secondary-foreground text-caption rounded-full`). 태그는 누를 수 없다(글자). 값이 빈 줄은 뺀다. 세 줄 다 비면 "분류" 절이 없다.
   - 받는 중·실패·404는 phase 15 그대로(기본 정보 실패면 요약 보기 전체 `ErrorState`). 요약 칸만의 받는 중·실패·`SUMMARY_NOT_FOUND` 상태는 없어진다(한 요청이라).
5. **목** (`app/mocks/documents.ts`): R023·R031·R047을 BE `src/db/sample_documents.csv`(PR #22) 값 그대로 v6 응답으로. R031은 4.8억, 마감 2027-01-07 15:00이 된다(지금 목은 1.2억, 날짜만).
6. **문서**: `architecture.md` 3장(10번 v6 key, 11번을 부르지 않음, 목 설명), `design-system.md` 4.8(요약 보기 내용, 분류 태그).

### 하지 않는 것

- 중복 공고(`duplicate_of`) 표시, `file_name`·`budget_type`·`duration_basis`·`deadline_source`·`*_quote`·`bid_deadline_raw` 표시. quote는 쪽 링크로 PDF를 보면 된다.
- 태그를 눌러 검색·필터하기: 공고 목록 API(8번)가 아직 mock이다.
- 11번(summary)을 다시 붙이기와 제출방식·참가자격·요구조건·평가방식 항목: BE 11단계 뒤.
- 출처 패널 머리의 사업명: 지금처럼 출처(`citations[].title`)를 쓴다(PR #22에서 그대로).
- 답 본문·출처 목록·PDF 보기(7번 raw는 BE mock 그대로).
- 대화 답의 mock 글자(견본 답 `비교`의 "유지보수 예산 1.2억")를 새 R031 값(4.8억)에 맞추기: 계약 Case 4 예시 글자를 그대로 둔다(위험 3).

## 설계

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트 | 만들거나 바꿀 것                                                                          |
| -------- | -------------- | -------- | ----------------------------------------------------------------------------------------- |
| entities | `document`     | model    | `DocumentMetadataDto`(v6), `DocumentMetadata`(쓰는 값만), `DocumentSummaryDto` 지움       |
| entities | `document`     | api      | `documentMetadataQuery` 변환(마감 합치기), `documentSummaryQuery`·`isSummaryMissing` 지움 |
| entities | `document`     | lib      | `formatBudget` VAT 꼬리, 새 `notice-summary.ts`(`noticeSummary`)                          |
| pages    | `conversation` | ui       | `DocumentSummary`: 기본 정보 줄, 요약 세 항목, 분류 태그                                  |
| app      | -              | mocks    | `documents.ts` v6, 11번 핸들러 지움                                                       |

### API

- 10번 `GET /api/documents/:doc_id/metadata` (Draft v6, PR #22 `docs/API.md`). 쓰는 key: `doc_id`, `agency`, `project_name`, `category`, `domain`, `tech_tags`, `keywords`, `budget_krw`, `vat_included`, `budget_page`, `duration_days`, `duration_text`, `duration_page`, `bid_deadline_date`, `bid_deadline_time`, `deadline_page`, `notice_no`, `notice_date`.
- 배열 key가 빠지거나 null이면 빈 배열로 본다(계약은 항상 배열이지만 받는 쪽에서 한 번 막는다).
- 11번은 부르지 않는다.

### 화면과 상태

넓은 화면(1440) 출처 패널, R023.

```
┌────────────────────────────────────┐
│ 스마트 가로등 통합관제        ↗  ✕ │
│ [▓요약▓] (1) (2)                   │
│────────────────────────────────────│
│ 가온시청 · 신규구축 · 공고번호 2026…│  ← 발주기관 · 사업 유형 · 공고번호
│ 공고일 2026년 12월 1일             │
│ ────────────────────────────────── │
│ 공고 요약                     (h3) │
│ 예산 [12쪽]                        │
│ 350,000,000원 (VAT 포함)           │
│ 사업기간 [2쪽]                     │
│ 계약일로부터 8개월                 │
│ 제출마감 [3쪽]                     │
│ 2027년 1월 5일 17:00               │
│ ────────────────────────────────── │
│ 분류                          (h3) │
│ 분야    (교통) (재난·안전)          │
│ 기술    (관제·모니터링) (IoT·센서)  │
│ 핵심어  (스마트 가로등) (통합관제)  │
│         (원격 제어) (IoT) (개인정보 │
│         암호화)                    │
└────────────────────────────────────┘
```

R047(값이 많이 없음).

```
│ 나래대학교 · 고도화                │  ← 공고번호·공고일 없음 → 둘째 줄 없음
│ ────────────────────────────────── │
│ 공고 요약                          │
│ 예산                               │
│ 문서에 없음 (흐림)                 │
│ 사업기간                           │
│ 문서에 없음 (흐림)                 │
│ 제출마감                           │
│ 문서에 없음 (흐림)                 │
│ ────────────────────────────────── │
│ 분류                               │
│ 분야    (교육)                     │  ← 기술 [] → 줄 없음
│ 핵심어  (학사정보) (수강신청) …     │
```

- 좁은 화면(390)은 같은 내용이 `Sheet` 안에 있다. 분류 이름 칸은 고정 폭(`w-12` 안팎)이고 태그가 줄을 넘긴다.
- 분류는 `dl`(이름 `dt`, 태그 목록 `dd` 안 `ul`)이다. 스크린 리더는 "분야, 목록 2개, 교통, 재난·안전"으로 읽는다.
- 받는 중: 뼈대(기본 정보 두 줄 + 요약 세 항목). 실패·404: 요약 보기 전체 `ErrorState`(phase 15 그대로).

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                        | 테스트 파일                                         | RED에서 실패할 이유                               |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------- |
| v6 응답을 화면용으로 바꾼다(Case 1), 값이 없으면 null·`[]`(Case 2), 마감 날짜·시각 합치기·날짜만 | `entities/document/api/document-queries.test.ts`    | 예전 key를 읽어 값이 undefined                    |
| 예산 VAT 꼬리(포함·별도·모름)                                                                    | `entities/document/lib/format-notice.test.ts`       | 둘째 인자를 무시해 꼬리가 없음                    |
| metadata → 요약 세 항목(값·쪽, 없으면 `[]`·null, 사업기간 일수 대체, 날짜만 마감)                | `entities/document/lib/notice-summary.test.ts` (새) | `noticeSummary`가 없음                            |
| 패널 요약 보기: 기본 정보 줄, 세 항목과 쪽 링크, 분류 태그, 11번을 부르지 않음, R031 새 값       | `app/app-flow.test.tsx` (통합)                      | 지금 화면은 11번 일곱 항목, 분류 없음, 예전 목 값 |

- 11번 관련 테스트(`documentSummaryQuery`, `isSummaryMissing`, 요약 칸 500·`SUMMARY_NOT_FOUND` 통합 테스트)는 RED 커밋에서 지우거나 새 동작으로 바꾼다.

## 작업 단계

- [x] 1. 테스트 먼저: 위 네 파일 → 실패 확인 → RED 커밋
- [x] 2. `entities/document`: 타입, 변환, `formatBudget`, `noticeSummary`, 11번 쿼리 지움
- [x] 3. `app/mocks`: v6 목(R023·R031·R047), 11번 핸들러 지움
- [x] 4. `DocumentSummary`: 기본 정보 줄, 요약 세 항목, 분류 태그
- [x] 5. 문서: `architecture.md` 3장, `design-system.md` 4.8
- [x] 6. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] 7. 브라우저 확인: 목(1440 라이트·390 다크)과 PR #22 BE(8081)에 붙인 개발 서버. R047은 실제 BE 응답을 Playwright에서 다른 공고 요청으로 돌려 본다(견본 답이 R047을 인용하지 않음)

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] v6 응답(Case 1·2)이 화면용 값으로 바뀌고, 마감은 날짜+시각이면 `2027년 1월 5일 17:00`, 날짜만이면 `2027년 1월 5일`이다(KST, 브라우저 시간대와 상관없음).
- [x] 요약 보기에 기본 정보(발주기관·사업 유형·공고번호 / 공고일), 공고 요약 세 항목(값과 쪽 링크), 분류 태그가 보이고, 값이 없는 칸·줄은 빠진다.
- [x] 요약 보기를 열어도 11번(`/summary`)을 부르지 않는다.
- [x] PR #22 BE에서 R023 값이 그대로 보이고, R047은 null·`[]`가 "문서에 없음"·줄 없음으로 보이며 콘솔 경고가 없고, R999는 "공고를 찾을 수 없습니다"가 보인다.
- [x] 쪽 링크(`[12쪽]`)를 누르면 그 쪽 PDF로 바뀌고 포커스가 "공고 요약" 알약으로 간다(phase 15 그대로).
- [x] 1440 라이트·390 다크에서 분류 태그가 넘치지 않고, 키보드로 요약 보기를 지나갈 때 태그에 멈추지 않는다.

## 위험과 열린 질문

1. **BE PR #22가 머지 전이다.** 리뷰에서 key가 또 바뀌면 이 phase를 고친다. FE PR은 BE #22가 develop에 머지된 뒤 머지한다. 그 전에 FE를 먼저 머지하면 develop BE(예전 mock key)에서 요약 보기가 빈다.
2. **11번을 다시 붙일 때**: BE 11단계는 예산·사업기간·제출마감을 `documents`에서 가져온다고 했다. 그때 요약 칸을 11번 응답으로 바꿀지, metadata 세 항목 + 11번 나머지로 할지는 그 phase에서 정한다.
3. **견본 답과 목 값이 어긋난다.** 견본 답 `비교`(계약 Case 4)는 유지보수 예산을 1.2억이라 말하는데 R031 목은 4.8억이 된다. 목 답은 계약 예시 글자라 고치지 않고, 목 설명에 적는다.
4. **`duration_days`**: PR #22가 데이터 파트에 "44건이 개월 × 30"이라고 알렸다. 그래서 `duration_text`를 먼저 쓰고 일수는 글자가 없을 때만 쓴다.

## 변경 기록

- 2026-12-20: 작성, 사용자 승인
- 2026-12-21: 구현 끝. 브라우저 확인(7단계)에서 R047 바꿔 보기는 목 개발 서버에서는 되지 않는다(MSW service worker가 Playwright `route`보다 먼저 받는다). R047은 통합 테스트와 PR #22 BE(실제 응답)로 봤다
