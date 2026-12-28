# Phase 21: 고객사 출처 (BE #48)

- 상태: 완료
- 선행 phase: [phase 20](20-be-develop-sync.md) (목·테스트의 공고 번호 R9xx와 `shortTitle`을 이어 쓴다)
- 관련 이슈: #47
- 브랜치: `feat/47-client-citations`
- 계획 커밋: `2653939`
- 구현 커밋: `fd5c8e0` (RED `dc638e1`, 구현 `38f0b42`, 문서 `fd5c8e0`)
- 리뷰 문서: [21-client-citations-review.md](../reviews/21-client-citations-review.md) (수정 후 통과, 리뷰 반영 `8ef844d`)

## 목표

고객사 프로필을 근거로 한 답에서 출처를 눌러도 PDF를 열려다 오류가 나지 않는다. 대신 그 고객사와 근거(실적, 자격, 인력, 회사 정보 중 무엇인지, 프로필의 그 행)가 보인다. 공고 출처는 지금과 같다.

## 배경

- BE PR #48 "고객사 프로필 테이블 4개와 에이전트의 고객사 조회 도구 추가"가 2026-12-28 `develop`에 머지됐다(`7013ee4`, BACKLOG 14단계). phase 20에서 "머지 뒤 별도 phase"로 정한 것이다.
- **계약 변경** (`docs/API.md` 6번 `result`, 9번 `messages[]`)
  - `citations[]`에 `client_id`, `field`가 늘었다. `doc_id`는 null일 수 있다. `doc_id`와 `client_id` 중 하나만 값이 있다.
  - 고객사 citation: `doc_id`·`page` null, `title`은 고객사 이름, `quote`는 프로필의 그 행을 한 줄로 적은 글(코드가 채움), `field`는 `clients`·`qualifications`·`projects`·`staff` 중 하나.
  - 한 답에 공고 citation과 고객사 citation이 함께 올 수 있다(Case 7-1).
  - 고객사 citation은 "PDF를 열지 않음". BACKLOG 14단계 "Frontend에 알릴 것": `doc_id`가 null이면 PDF를 열지 않는다.
  - SSE `status`의 step이 6종에서 7종이 됐다: `{"step": "client", "message": "고객사 정보를 확인하는 중입니다"}`.
  - 고객사 프로필 REST endpoint는 없다. 채팅으로만 조회한다.
- 지금 FE에서 어긋나는 것
  - `CitationDto.doc_id`가 `string`이다. 고객사 citation이 오면 출처 목록·본문 알약이 패널을 열고, 패널은 `documentPdfUrl(null)`로 PDF와 공고 요약을 받으려 한다. 그 결과 `/documents/null/raw`·`/summary` 요청이 나가고 404 화면이 된다. "새 탭에서 원문 열기"도 같은 주소다.
  - 출처 낭독 이름(`citationLabel`)은 "출처 1: 가람웨어"라서 고객사 근거인지 알 수 없다.
  - `StatusEventDto.step`에 `client`가 없다. 화면은 `message`만 보이므로 동작은 같고 타입만 틀리다.
- 그 밖에 #48 뒤 BE develop에 머지된 계약 변경은 없다(열린 BE PR #39·#49·#50·#51은 청킹·파싱 실험).

## 범위

### 하는 것

- 계약 타입: `CitationDto`에 `doc_id: string | null`, `client_id`, `field`를 더한다. `StatusEventDto.step`에 `client`.
- 화면 타입: `Citation`을 공고 출처와 고객사 출처로 나눈다(`kind: 'notice' | 'client'`). `map-dto`는 `doc_id`가 null이면 고객사 출처로 바꾼다.
- 출처 목록 한 줄: 고객사 출처는 "가람웨어 · 고객사 실적"처럼 근거 종류를 쪽 자리에 둔다. quote 두 줄은 같다.
- 낭독 이름: "출처 1: 가람웨어 고객사 실적".
- 출처 패널: 고객사 출처면 PDF·공고 요약·새 탭 버튼 없이 근거 종류와 quote 전체를 보인다. 보기 줄에 "요약" 알약이 없다(공고 요약이라서). 번호 알약은 그대로라 같은 답의 공고 출처로 바꿀 수 있다.
- 목: 고객사 질문(예: "가람웨어 그룹웨어 실적")에 고객사 출처 둘과 공고 출처 하나가 섞인 답, 진행 문구에 `client` step.
- 문서: `architecture.md` 계약 표와 목, `design-system.md` 4.8 출처 목록·패널.

### 하지 않는 것

- 고객사 프로필 화면이나 조회 API 호출. BE에 endpoint가 없다.
- quote를 "이름: 값" 표로 쪼개기. 값 안에도 쉼표가 있어(`선호 분야: 행정·업무지원, 연구·과학`) 쉼표로 자르면 틀린다. 한 덩어리 글로 보인다.
- `client_id`를 화면에 보이기. 쓰는 곳이 없어 화면 타입에 두지 않는다(아래 "설계").
- 출처 주소(`?source=…&view=summary`) 형식 바꾸기. 고객사 출처도 같은 주소로 열고, 패널이 `view`를 보지 않는다. 닫을 때 포커스를 돌려줄 링크를 주소로 찾는 phase 08·09 동작을 건드리지 않으려는 것이다.
- 공고 출처의 화면과 동작.

## 설계

### FSD 배치

| 레이어   | 슬라이스       | 세그먼트 | 만들거나 바꿀 것                                                                                           |
| -------- | -------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| entities | `conversation` | model    | `types.ts`: `CitationDto`·`StatusEventDto`, `Citation` = `NoticeCitation \| ClientCitation`. `map-dto.ts`  |
| pages    | `conversation` | lib      | `citation-source.ts`(새): 고객사 근거 종류 이름 `clientFieldLabel`. `remark-citations.ts`: `citationLabel` |
| pages    | `conversation` | ui       | `CitationList.tsx`, `SourcePanel.tsx`(고객사 보기, 보기 줄)                                                |
| app      | —              | mocks    | `answers.ts`(고객사 답, `client` step), `handlers.ts`·`conversations.ts`(필요하면)                         |

화면 타입:

```ts
export type NoticeCitation = {
  kind: 'notice'
  number: number
  docId: string
  title: string // 사업명
  page: number | null
  quote: string | null
}
export type ClientCitation = {
  kind: 'client'
  number: number
  title: string // 고객사 이름
  field: string | null // clients · qualifications · projects · staff. 모르는 값도 그대로
  quote: string | null
}
export type Citation = NoticeCitation | ClientCitation
```

- `client_id`는 화면에서 쓰지 않아 옮기지 않는다. 쓸 일이 생기면 그때 더한다.
- `field`는 4종 유니언이 아니라 `string`이다. BE가 값을 늘려도 타입 오류 없이 "고객사"로 보인다.
- PDF·요약을 다루는 코드(`SourcePanel`의 PDF와 요약 보기)는 `kind === 'notice'`일 때만 `docId`를 받는다. 타입이 갈라져 있어서 고객사 출처로 `documentPdfUrl`을 부르면 typecheck가 막는다.

고객사 근거 종류 이름(`clientFieldLabel`):

| field            | 이름        |
| ---------------- | ----------- |
| `clients`        | 고객사 정보 |
| `qualifications` | 고객사 자격 |
| `projects`       | 고객사 실적 |
| `staff`          | 고객사 인력 |
| 그 밖, null      | 고객사      |

### API

- 6번 `POST /conversations/{id}/messages`의 `event: result`, `event: status`(`client` step)
- 9번 `GET /conversations/{id}/messages`의 `messages[].citations[]`
- 요청은 바뀌지 않는다. 고객사 출처로는 7번 `/documents/{doc_id}/…`를 부르지 않는다.

### 화면과 상태

답 본문과 출처 목록 (390px도 같은 줄 구성):

```
가람웨어의 그룹웨어 구축 실적은 4억 2천만 원 1건이고, 5억 원 이상인
실적은 없습니다. (1)  같은 분야의 스마트 가로등 공고 예산은 3억 5천만 원
입니다. (2)  가람웨어는 서울에 있는 중기업입니다. (3)

출처
(1) 가람웨어 · 고객사 실적
    "실적: 그룹웨어 구축, 분류: 그룹웨어, 계약 금액(원): 420,000,000, 지분율(%):
     100, 완료일: 2023-06-30, 하도급: 아니오"
(2) 스마트 가로등 통합관제 · 12쪽
    "사업예산: 350,000,000원 (VAT 포함)"
(3) 가람웨어 · 고객사 정보
    "고객사 번호: C001, 고객사: 가람웨어, 주력 사업: 업무시스템 SI, 기업 규모:
     중기업, 본점 소재지: 서울, …"                       ← 두 줄까지(line-clamp-2)
```

- " · 고객사 실적"은 공고의 " · 12쪽"과 같은 모양(`text-muted-foreground`)이다.

고객사 출처를 연 패널 (넓은 화면은 채팅 옆, 좁은 화면은 Sheet. 지금과 같다):

```
┌───────────────────────────────────────────────┐
│ 가람웨어                                  [✕] │   ← ↗(새 탭) 없음
│ (1) (2) (3)                                   │   ← "요약" 알약 없음, (1)이 채워짐
├───────────────────────────────────────────────┤
│ 고객사 실적                                    │   ← text-caption font-medium muted
│ 실적: 그룹웨어 구축, 분류: 그룹웨어, 계약 금액(원):│   ← text-body, 자르지 않음
│ 420,000,000, 지분율(%): 100, 완료일: 2023-06-30,│
│ 하도급: 아니오                                 │
│                                               │
│ 고객사 프로필에서 찾은 근거라 원문 PDF가 없습니다. │   ← text-caption muted
└───────────────────────────────────────────────┘
```

- 보기 줄에서 (2)를 누르면 지금처럼 공고 출처의 근거 보기(quote + PDF)가 된다. 이때는 "요약" 알약이 다시 보인다.
- 고객사 출처는 주소에 `view=summary`나 `page=N`이 있어도 위 보기 하나다. 번호 알약은 `view`와 관계없이 지금 번호가 `aria-current`다.
- 로딩·오류 상태는 없다. 받아 올 것이 없고 답에 이미 있는 글만 보인다.
- 진행 문구는 BE `message`를 그대로 보이므로 "고객사 정보를 확인하는 중입니다"가 따로 손대지 않아도 나온다.

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                                                      | 테스트 파일                                                          | RED에서 실패할 이유                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `doc_id`가 있으면 `kind: 'notice'`(지금 키 그대로), `doc_id`가 null이면 `kind: 'client'`·`title`·`field`·`quote`로 바뀐다      | `entities/conversation/model/map-dto.test.ts`                        | `kind`가 없고 `docId: null`이 된다                                       |
| `clientFieldLabel`: 4종은 위 표의 이름, 모르는 값·null은 "고객사"                                                              | `pages/conversation/lib/citation-source.test.ts`(새)                 | 모듈이 없다                                                              |
| `citationLabel`: 고객사 출처는 "출처 1: 가람웨어 고객사 실적". 공고 출처는 지금과 같다                                         | `pages/conversation/lib/remark-citations.test.ts`                    | 고객사 출처도 "출처 1: 가람웨어"다                                       |
| 출처 목록 한 줄에 "가람웨어 · 고객사 실적"과 quote가 보이고 링크 이름도 그렇다                                                 | `pages/conversation/ui/CitationList.test.tsx`(없으면 `app-flow`에서) | 쪽 자리에 아무것도 없다                                                  |
| 고객사 출처를 누르면 패널에 근거 종류와 quote 전체가 보이고, PDF·공고 요약 요청이 나가지 않으며 "새 탭에서 원문 열기"가 없다   | `app/app-flow.test.tsx`                                              | 패널이 `/documents/null/…`를 요청하고 404 문구가 보인다                  |
| 고객사 패널의 보기 줄에 "공고 요약"이 없고, 지금 번호가 `aria-current`다. 공고 번호로 바꾸면 PDF 보기와 "공고 요약"이 돌아온다 | `app/app-flow.test.tsx`                                              | "공고 요약"이 있고, `view=summary`라 번호가 채워지지 않는다              |
| `client` step의 진행 문구 "고객사 정보를 확인하는 중입니다"가 보인다                                                           | `features/ask-question/model/send-message.test.ts` 또는 `app-flow`   | 타입만 바뀌는 것이라 지금도 통과할 수 있다. 통과하면 RED에서 빼고 고정만 |

- 제품 코드 테스트는 `vi.stubGlobal('fetch', …)`로 고객사 citation 응답을 만든다(목은 import 하지 않는다). `app-flow`는 목 MSW를 쓰므로 목에 고객사 답을 먼저 넣는다(`app/mocks`는 TDD 대상이 아니다. 목 추가는 RED 커밋보다 앞의 `test` 또는 `chore` 커밋으로 둔다).

## 작업 단계

- [x] 1. 이슈를 만들고 이 문서를 승인받아 커밋·푸시한다.
- [x] 2. 목에 고객사 답(고객사 출처 둘 + 공고 출처 하나, `client` step)을 넣는다. (바뀜: 구현 커밋에 넣었다. 아래 변경 기록)
- [x] 3. 위 테스트를 먼저 쓰고 실패를 확인해 RED 커밋한다.
- [x] 4. `types.ts`·`map-dto.ts`를 바꾸고, typecheck가 가리키는 `docId` 쓰는 곳을 공고 출처로 좁힌다.
- [x] 5. `citation-source.ts`, `citationLabel`, `CitationList`, `SourcePanel`(고객사 보기, 보기 줄)을 고친다.
- [x] 6. `architecture.md`, `design-system.md` 4.8을 고친다.
- [x] 7. lint·typecheck·build·test·test:scripts·check:process를 통과시키고 커밋·푸시한다.
- [x] 8. 목 화면을 1440 라이트·1280·390 다크에서 보고, 키보드로 고객사 출처 → 패널 → 닫기 → 포커스 복귀를 확인한다.
- [x] 9. 가능하면 실제 BE develop에 SQL로 고객사 citation이 든 메시지를 넣어 같은 화면을 확인한다(OpenAI key가 없어 답을 새로 받지는 못한다).

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] `doc_id`가 null인 citation은 화면 타입에서 `kind: 'client'`이고 `docId`가 없다. PDF·요약 컴포넌트에 고객사 출처를 넘기면 typecheck가 실패한다.
- [x] 고객사 출처를 출처 목록·본문 알약·보기 줄 어디서 열어도 `/documents/` 요청이 나가지 않는다(테스트로 확인).
- [x] 출처 목록과 낭독 이름이 근거 종류(고객사 정보·자격·실적·인력)를 말한다.
- [x] 고객사 패널에 quote 전체, 근거 종류, PDF가 없다는 안내가 있고 ↗·"공고 요약"이 없다. 닫으면 포커스가 연 링크로 돌아온다.
- [x] 공고 출처의 화면·주소·동작이 그대로다(기존 테스트 통과).
- [x] `architecture.md` 계약 표와 `design-system.md` 4.8이 새 계약과 화면을 적는다.

## 위험과 열린 질문

1. **고객사 출처를 눌렀을 때 패널을 열지, 아예 링크가 아니게 할지.** 계획은 패널을 여는 쪽이다. 모든 `[n]`이 같은 방식으로 눌리고, 출처 목록에서 두 줄로 잘리는 quote 전체를 볼 곳이 생긴다. 링크가 아니게 하면 코드는 줄지만 본문 알약이 눌리는 것과 안 눌리는 것으로 갈리고 quote 전체를 볼 곳이 없다.
2. **이 phase 전에 저장한 목 대화**에는 `client_id`·`field` 키가 없다. 모두 공고 출처(`doc_id` 있음)라서 `kind: 'notice'`로 바뀌므로 문제없다.
3. **`field`가 null이거나 모르는 값**이면 "고객사"로만 보인다. BE 계약상 4종 중 하나다.
4. **선행 phase 20이 아직 PR 전**이다. 이 브랜치를 phase 20 브랜치(`fix/46-be-develop-sync`) 위에서 따면, phase 20이 머지되기 전까지 이 PR은 `main`이 아닌 브랜치를 향해서 CI가 돌지 않는다. 그동안은 로컬에서 `pnpm check:process --base fix/46-be-develop-sync`로 대신한다. phase 20을 먼저 머지하면 `main`에서 딸 수 있다.

## 변경 기록

- 2026-12-28: 작성 (BE #48 머지 확인, BE develop `7013ee4`)
- 2026-12-28: 승인. 패널을 여는 안(위험 1)으로 간다. phase 20 PR이 열리기 전이라 `fix/46-be-develop-sync` 위에서 딴다(위험 4)
- 2026-12-28: 구현 완료. 계획과 달라진 것
  - 목을 RED 앞에 따로 넣지 않고 구현 커밋(`38f0b42`)에 넣었다. 목 답의 citation은 계약 Dto 타입을 따라야 하는데, Dto를 바꾸면 TDD 대상인 `map-dto.ts`가 함께 바뀌어야 해서 RED 앞에 둘 수 없었다. 대신 `app-flow`의 고객사 출처 테스트는 목 저장소가 아니라 9번 응답을 `server.use`로 바로 준다(목 저장소는 `doc_id`가 문자열이 아니면 예전 형식으로 보고 버렸다).
  - `client` step 진행 문구는 테스트를 더하지 않았다. 화면은 BE `message`를 그대로 보여서 타입 한 줄만 바뀌었고, 목 진행 문구에 `client`를 넣어 기존 "진행 문구가 바뀌고" 테스트와 목 화면에서 지나간다.
  - `citationDetail`(제목 뒤 "12쪽"·"고객사 실적")을 `citation-source.ts`에 더해 출처 목록과 낭독 이름이 같이 쓴다.
  - 실제 BE develop(`3d713b5`, #48 뒤로 API 변경 없음)에 SQL로 고객사 citation이 든 답을 넣어 9번 응답과 화면을 확인했다.
- 2026-12-28: 리뷰 완료(수정 후 통과). 보기 줄로 공고 → 고객사 번호로 바꾸는 테스트를 더했다(`8ef844d`)
