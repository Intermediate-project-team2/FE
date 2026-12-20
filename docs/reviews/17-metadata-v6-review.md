# Review 17: 공고 metadata 계약 v6 맞추기 (요약 보기를 metadata로)

- 대상 phase: [17-metadata-v6.md](../phases/17-metadata-v6.md)
- 리뷰 대상: 브랜치 `feat/38-metadata-v6`, 기준 커밋 `6076cc2` (RED `55d3176`, 구현 `d464b82`, 문서 `6cd76d7`)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-21
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 873d44f..6076cc2`

- `entities/document`
  - `model/types.ts`: `DocumentMetadataDto`를 v6 key로(쓰는 key만), 화면용 `DocumentMetadata`(17칸, 마감은 `deadline` 하나). `DocumentSummaryDto` 지움.
  - `api/document-queries.ts`: 10번 변환. 목록은 `?? []`, 마감은 `bid_deadline_date` + `T` + `bid_deadline_time`(날짜만이면 날짜, 날짜가 없으면 null). `documentSummaryQuery`·`isSummaryMissing` 지움.
  - `lib/format-notice.ts`: `formatBudget(budget, vatIncluded = null)`에 `(VAT 포함)`·`(VAT 별도)`.
  - `lib/notice-summary.ts`(새): `noticeSummary` → 예산·사업기간·제출마감 `SummaryItem[]`. 사업기간은 `duration_text`, 없으면 `N일`.
  - `index.ts`: `formatBudget`·`formatDeadline`을 밖에 내보내지 않고 `noticeSummary`를 내보낸다.
- `pages/conversation/ui/DocumentSummary.tsx`: 10번 하나만. 기본 정보 줄(발주기관·사업 유형·공고번호 / 공고일), "공고 요약" 세 항목, "분류" 절(`NoticeTags`). 받는 중 뼈대.
- `app/mocks`: `documents.ts` R023·R031·R047을 v6 26개 key로(BE 샘플 CSV 값), `DOCUMENT_SUMMARY`와 11번 핸들러 지움.
- 테스트: `document-queries.test.ts`(v6 Case 1·2, 마감 합치기, 빠진 목록), `format-notice.test.ts`(VAT), `notice-summary.test.ts`(새), `app-flow.test.tsx`(요약 보기 Case 1, R031, 값 없는 공고, 11번을 부르지 않음. 11번 500·`SUMMARY_NOT_FOUND` 테스트는 지우거나 바꿈).
- 문서: `architecture.md` 2장 폴더 설명·3장 "공고 기본 정보"·목 설명, `design-system.md` 4.8 요약 보기·결정 기록.
- 계획과 다른 점
  - `FactLine`이 빈 글자(`''`)도 빼고, React key를 `순서-글자`로 바꿨다(계획에 없음). 사업 유형이 비거나 다른 칸과 같은 글자일 때를 막으려는 것.
  - R047 바꿔 보기는 목 개발 서버에서 되지 않았다(phase 변경 기록).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                               | 확인 방법                                                                                                                                           | 결과 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과                           | 명령 실행, `check:process`는 PR 설명 파일로                                                                                                         |      |
| 2   | v6 응답(Case 1·2)이 화면용 값으로 바뀌고, 마감은 날짜+시각이면 `2027년 1월 5일 17:00`, 날짜만이면 `2027년 1월 5일`이다(KST, 브라우저 시간대와 상관없음) | 단위 테스트 읽기, `TZ=America/New_York`과 `TZ=UTC`로 `notice-summary`·`document-queries`·`format-notice` 테스트 돌리기                              |      |
| 3   | 요약 보기에 기본 정보(발주기관·사업 유형·공고번호 / 공고일), 공고 요약 세 항목(값과 쪽 링크), 분류 태그가 보이고, 값이 없는 칸·줄은 빠진다              | 통합 테스트 읽기, Playwright(목 5174, PR #22 BE 5173→8081) 글자·스크린샷                                                                            |      |
| 4   | 요약 보기를 열어도 11번(`/summary`)을 부르지 않는다                                                                                                     | 통합 테스트(`watchSummaryRequests`), Playwright 요청 기록, `grep '/summary' src`                                                                    |      |
| 5   | PR #22 BE에서 R023 값이 그대로 보이고, R047은 null·`[]`가 "문서에 없음"·줄 없음으로 보이며 콘솔 경고가 없고, R999는 "공고를 찾을 수 없습니다"가 보인다  | Playwright, PR #22 BE(`9e82d9b`, 8081, 샘플 3건 적재). R047·R999는 `page.route`로 10번 요청 공고를 바꿔 실제 응답을 받음. `curl`로 응답 원문도 본다 |      |
| 6   | 쪽 링크(`[12쪽]`)를 누르면 그 쪽 PDF로 바뀌고 포커스가 "공고 요약" 알약으로 간다(phase 15 그대로)                                                       | 통합 테스트(Case 1 `제출마감, 원문 3쪽`, 좁은 화면 `예산, 원문 12쪽`), Playwright로 실제 BE에서 한 번                                               |      |
| 7   | 1440 라이트·390 다크에서 분류 태그가 넘치지 않고, 키보드로 요약 보기를 지나갈 때 태그에 멈추지 않는다                                                   | Playwright 스크린샷, 패널 밖으로 나간 요소 검사, Tab 순서 기록                                                                                      |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                                                                    | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint:fsd`, diff의 import 읽기                                                                                                          |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 같음                                                                                                                                         |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 같음. `DocumentSummary`가 `@/entities/document`만 쓰는지                                                                                     |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | diff `grep`                                                                                                                                  |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 스크린샷(1440 라이트, 390 다크)                                                                                                              |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 태그 `text-secondary-foreground`/`bg-secondary`, 분류 이름 `text-muted-foreground`의 라이트·다크 대비를 계산. 분류 `dl`·`ul` 구조, `h3` 이름 |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | 코드(뼈대, `ErrorState`, 빈 값 "문서에 없음", 빈 분류)                                                                                       |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | `package.json`·`pnpm-lock.yaml` diff                                                                                                         |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색(BE 테스트 계정·세션 값이 커밋에 없는지)                                                                                            |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | `55d3176` diff 읽기                                                                                                                          |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | `55d3176`에서 `pnpm test` 실패 목록                                                                                                          |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 테스트 읽기: 날짜만·날짜 없음, 빠진 목록, VAT null, 사업기간 일수 대체                                                                       |      |

### 1.4 이번 변경에서 특히 볼 것

- **BE PR #22가 머지 전이다.** develop(`5bac8a4`)의 10번은 아직 예전 key mock이다. 이 FE가 먼저 `main`에 들어가면 develop BE에서 요약 보기가 어떻게 되는지(빈 값인지, 깨지는지) 보고 PR에 적는다.
- **`DocumentMetadataDto`의 필수 칸**(`agency`, `project_name`, `category`)이 null로 오면 어떻게 되나. 계약은 not null이지만 `FactLine`이 `null`을 거르지 않는다(`false`와 `''`만 거름).
- **`tagRows`가 `.tsx` 안의 판정 로직이다.** CLAUDE.md "계산이 커지면 lib로". 크기를 보고 둘지 정한다.
- **마감 시각 형식**: BE가 `17:00:00`을 준다(pydantic `time`). 초 아래(`17:00:00.123`)나 `17:00`이면 `formatDeadline`이 받는지.
- **목과 견본 답 글자**: R031 목(4.8억)과 견본 답 `비교`(1.2억)가 다르다. 목 설명에 적혔는지.
- **phase 15 문서와 설명 충돌**: `design-system.md`·`architecture.md`에 11번·`SUMMARY_NOT_FOUND`를 쓰는 옛 설명이 남았는지.
- **BE PR #22 FE 체크리스트 3개**: 결과를 BE PR에 남길지는 사용자에게 묻는다(이 리뷰에서 바로 남기지 않음).

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
