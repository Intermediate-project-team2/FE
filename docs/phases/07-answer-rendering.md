# Phase 07: 답변 렌더링 (Markdown·출처·선택지·abstain)

- 상태: 완료
- 선행 phase: [06 BE API 계약 v2 반영](06-contract-v2.md) (완료)
- 관련 이슈: #18
- 브랜치: `feat/18-answer-rendering`
- 계획 커밋: `f8c946b` (계획 변경 `9162c53`)
- 구현 커밋: `f038ecf` (RED `f27a41e`·`63a341a`, 구현 `5710b62`·`f5ae3d4`·`cc059a8`)
- 리뷰 문서: [07-answer-rendering-review.md](../reviews/07-answer-rendering-review.md) (수정 후 통과)

## 목표

AI 답을 글자 그대로가 아니라 계약대로 그린다. 이 phase가 끝나면 다음이 된다.

- 답의 Markdown(표·목록 포함)이 제대로 보인다.
- 본문의 `[1]`이 출처 번호가 되고, 답 아래 출처 목록에서 공고 PDF를 그 쪽으로 연다.
- 되묻는 답(clarification)은 선택지 버튼으로 바로 답할 수 있다.
- 답하지 못한 답(abstain)은 보통 답과 구별된다.

## 배경

- BE API 계약(`team2-rfp-insight` PR #9)이 Draft v2로 머지됐다(`develop` `4313b33`, 2026-12-16). FE는 phase 06에서 v2에 맞췄다. 이 phase는 계약 6번 "Message"의 화면이다.
- 계약에서 이 phase에 쓰는 것
  - `content`는 Markdown이다(표 포함). 합의 체크리스트 "Frontend 추가 작업"에 "Markdown rendering (table 포함)"이 있다.
  - `type`: `answer`, `clarification`, `abstain`.
  - `citations[]`
    - `number`는 `content`의 `[n]`과 짝이다.
    - `doc_id`, `title`(사업명)이 있다.
    - `page`는 1부터 센다. null이면 첫 쪽이다.
    - `quote`는 500자 이내이고 null일 수 있다.
  - `options`: clarification의 선택지. 값을 그대로 `content`로 보낸다.
  - 마지막 메시지가 clarification이면, 사용자가 무엇을 입력하든 BE는 그 답으로 처리한다(resume).
  - PDF: 7번 `GET /documents/{doc_id}/raw`는 M2다. 브라우저 내장 뷰어로 열고 `#page=N`으로 쪽을 옮긴다.
- 사용자 결정 (2026-12-16)
  - "이전 메시지 더 보기"(9번 `before`, M3)는 이 phase에서 빼고 phase 08로 나눈다. (2026-12-17: 08을 출처 원문 패널로 쓰면서 09로, 2026-12-18: 09를 출처 번호 줄로 쓰면서 phase 10으로 미룸)
  - PDF는 **새 탭**에서 연다(패널 아님).
  - 출처 목록은 **답 아래**에 둔다.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 계약 PR과 리뷰 코멘트를 기준으로 했다.

## 범위

### 하는 것

1. **Markdown 렌더링**
   - `react-markdown` + `remark-gfm`으로 문단, 목록, 표, 강조, 인라인 코드, 링크를 그린다.
   - **raw HTML은 그리지 않는다.** `react-markdown` 기본이 HTML을 글자로 두고, `rehype-raw`는 쓰지 않는다.
   - 링크는 기본 `urlTransform`을 그대로 둔다(`javascript:` 등 차단). 새 탭(`target="_blank" rel="noreferrer"`)으로 연다.
   - 제목(`#`)은 페이지 제목 순서를 흐리지 않게 `h2`·`h3`까지로 낮추고 크기도 작게 한다(설계 참고).
   - 표는 좁은 화면에서 가로로 스크롤된다(`overflow-x-auto`).
2. **본문의 출처 번호**
   - 글자 속 `[n]` 중 `citations`에 있는 번호를 번호 알약 링크로 바꾼다. 누르면 새 탭에서 그 PDF 쪽이 열린다.
   - 없는 번호와 인라인 코드 안의 `[n]`은 글자 그대로 둔다.
   - 알약 앞 공백은 줄바꿈 없는 공백으로 바꾼다. 알약만 혼자 다음 줄로 넘어가지 않게 하려는 것이다(스케치에서 확인).
3. **출처 목록**: `citations`가 있으면 답 아래에 "출처"와 목록을 둔다. 한 줄은 번호 알약, 사업명, `· N쪽`, 새 탭 아이콘으로 이뤄진다. `quote`가 있으면 아래에 두 줄까지 보인다. 줄 전체가 링크다.
4. **clarification 선택지**
   - `options`를 `outline` `sm` 버튼으로 보인다.
   - **마지막 메시지이고 보내는 중·답변 중이 아닐 때만** 보인다. 지난 clarification의 선택지는 누를 수 없으니 숨긴다. 사용자가 고른 답은 다음 질문 말풍선으로 남는다.
   - 누르면 그 값을 새 질문으로 보낸다(`sendMessage`, `retry` 아님).
   - 마지막 메시지가 clarification이면 질문창 안내 문구를 바꾼다. 선택지가 있으면 "답을 입력하거나 위에서 고르세요", 없으면 "답을 입력하세요"다.
5. **abstain**: 본문을 `text-muted-foreground`로 보인다. 계약상 출처가 없으니 출처 목록도 없다.
6. **목 API**: 견본 답에 계약 Case 5(번호 목록, `page` null, `보여줘`)와 Case 10(선택지 없는 clarification, `요약`)을 더한다. 나머지 Case(표, 목록·quote, clarification 선택지, abstain)는 이미 있다. `answers.ts`의 Case 번호 주석을 계약 v2 번호로 고친다.
7. **문서**: `design-system.md` 4.8에 답 렌더링 규칙을 적는다. `architecture.md`에는 Markdown 의존성과 PDF 주소 규칙을 적는다.

### 하지 않는 것

- 이전 메시지 더 보기(9번 `before`·`has_more`): phase 10 (처음 계획은 08, [08](08-source-panel.md)·[09](09-source-switcher.md)에 자리를 내줌).
- 공고 정보·요약(10·11번), PDF 옆 패널, quote 하이라이트(pdf.js): 뒤 phase.
- `step`별 아이콘·진행 표시: 순서가 없고 반복돼서 지금처럼 문구만 보인다.
- PDF 404·401 처리: 새 탭에서 BE 응답이 그대로 보인다. 로그인 phase와 실제 BE 연동 때 본다(위험 3).
- 로그인.

## 설계

### 화면

스케치(실제 토큰으로 그린 임시 HTML을 Playwright로 찍음, 라이트·다크·모바일)는 승인 요청 때 함께 보였다.

```
                                ┌──────────────────────┐
                                │ 두 사업 예산 비교해줘   │
                                └──────────────────────┘
유지보수 사업의 예산이 1억 3천만 원 더 많습니다.          ← text-body-lg
공고                      예산                         ← th: text-left font-medium, 아래 border
스마트 가로등 통합관제       3억 5천만 원 (1)             ← (1): 번호 알약, 새 탭 PDF 12쪽
스마트 가로등 유지보수       4억 8천만 원 (2)
출처                                                   ← text-label text-muted-foreground
(1) 스마트 가로등 통합관제 · 12쪽 ↗                      ← 줄 전체 링크, hover bg-secondary
(2) 스마트 가로등 유지보수 · 8쪽 ↗
    "근거 원문 …"                                       ← quote 있으면 text-caption muted, 2줄

그 사업 작년 낙찰자 누구야?  (말풍선)
공고 문서에서 관련 내용을 찾지 못했습니다.                 ← abstain: text-muted-foreground

가로등 사업 마감 언제야?  (말풍선)
어느 공고를 말씀하시는 건가요?
[ R023: 스마트 가로등 통합관제 ] [ R031: 스마트 가로등 유지보수 ]   ← outline sm, 마지막일 때만
┌ 답을 입력하거나 위에서 고르세요 ─────────────── [↑] ┐
```

- **번호 알약**
  - 클래스: `rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-medium text-brand`.
  - 틸(brand)은 AI가 만든 것 표시다(1.2). 출처 번호는 AI 답의 일부다.
  - `inline-flex`가 아니라 `inline`이다. `inline-flex`면 줄바꿈 없는 공백이 있어도 알약 앞에서 줄이 바뀐다(스케치에서 확인).
  - 낭독기 이름: "출처 1: 스마트 가로등 통합관제 12쪽, 새 탭".
- **출처 목록 한 줄**
  - 클래스: `-mx-3 flex gap-3 rounded-lg px-3 py-2`. 번호가 본문 왼쪽 줄과 맞는다.
  - 사업명은 `text-body`이고, 쪽수와 아이콘은 `text-muted-foreground`다.
  - `page`가 null이면 쪽수를 쓰지 않는다.
  - 목록은 `section`(`aria-label="출처"`)이다. "출처" 글자는 제목 태그가 아니다. 답 안의 제목 순서와 겹치지 않게 하려는 것이다.
- **Markdown 요소**
  - `p`: `text-body-lg`.
  - `ul`·`ol`: `list-disc`·`list-decimal ps-6 space-y-1`.
  - 표: `text-body`, `th`·`td` `border-b border-border py-2 pr-4`.
  - 인라인 코드: `bg-muted rounded px-1`.
  - 제목: `#`·`##` → `h2 text-h3`, `###` 이하 → `h3 text-body-lg font-medium`.
  - 요소 사이: `space-y-4`.

### FSD 배치

대화 화면에서만 쓰므로 처음부터 나누지 않고 `pages/conversation` 안에 둔다(CLAUDE.md "어디에 둘지").

| 레이어 | 슬라이스·세그먼트  | 만들거나 바꿀 것                                                                                                    |
| ------ | ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| pages  | `conversation/lib` | `document-url.ts`(`documentPdfUrl`), `remark-citations.ts`(`[n]` → 출처 링크), `composer-hint.ts`(질문창 안내 문구) |
| pages  | `conversation/ui`  | `AnswerMarkdown.tsx`, `CitationList.tsx`, `MessageBlock`의 type별 표시와 선택지                                     |
| app    | `mocks`            | 견본 답 Case 5·10                                                                                                   |

`documentPdfUrl`은 `@/shared/api`의 `apiUrl`로 주소를 만든다(`/api` 기본 경로를 따른다).

### 새 의존성

| 패키지           | 판     | 배포일     | 관리 주체                                       | 이유                                                       |
| ---------------- | ------ | ---------- | ----------------------------------------------- | ---------------------------------------------------------- |
| `react-markdown` | 10.1.0 | 2025-03-07 | remarkjs(unified) — wooorm, remcohaszing, johno | Markdown을 React 요소로. raw HTML을 기본으로 그리지 않는다 |
| `remark-gfm`     | 4.0.1  | 2025-02-10 | 위와 같음                                       | 표(GFM). 계약 Case 4가 표다                                |

- 이름(타이포스쿼팅): npm의 공식 이름과 저장소(`github.com/remarkjs/...`)가 같다. MIT 라이선스.
- 설치 스크립트가 없는 순수 JS다. `allowBuilds`를 바꾸지 않는다.
- 배포된 지 3일이 지났다(`minimumReleaseAge`).
- 대안
  - 직접 파서를 쓰면 표와 이스케이프를 직접 다뤄야 한다.
  - `marked`와 `dangerouslySetInnerHTML` 조합은 XSS를 막기 위해 sanitizer가 하나 더 필요하다.

## 테스트 계획

| 바꿀 동작                                                                                                                                                                | 테스트 파일                                           | RED에서 실패할 이유 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------- |
| `documentPdfUrl(docId, page)`: `/api/documents/{인코딩된 id}/raw#page=N`, `page`가 null이면 `#page` 없음                                                                 | `src/pages/conversation/lib/document-url.test.ts`     | 함수가 없다         |
| `remarkCitations`: 글자 속 `[n]`을 출처 링크 노드로 바꾼다. 없는 번호·인라인 코드는 그대로. `[1][2]`처럼 붙은 것도 각각. 표 칸 안에서도. 알약 앞 공백은 줄바꿈 없는 공백 | `src/pages/conversation/lib/remark-citations.test.ts` | 함수가 없다         |
| `composerHint(lastMessage)`: 마지막이 clarification이면 선택지 유무에 따라 문구, 아니면 기본 문구                                                                        | `src/pages/conversation/lib/composer-hint.test.ts`    | 함수가 없다         |

- 컴포넌트 테스트 `src/pages/conversation/ui/AnswerMarkdown.test.tsx`(먼저 쓴다)
  - 표가 `table`로 그려진다.
  - `<img src=x onerror=…>`·`<script>`가 요소가 되지 않는다.
  - `javascript:` 링크가 빠진다.
  - 보통 링크는 새 탭이다.
  - 번호 알약의 `href`·`target`·이름을 확인한다.
- 통합 테스트(`app/app-flow.test.tsx`)
  - `예산`: 본문 알약과 출처 목록(사업명·12쪽)이 보이고, 링크가 `/api/documents/R023/raw#page=12`의 새 탭이다.
  - `보안`: 목록 두 줄에 quote가 보인다.
  - `비교`: 표 머리글과 칸이 보인다.
  - `마감`: 선택지 두 개가 보이고 질문창 안내 문구가 바뀐다. 하나를 누르면 그 값이 말풍선이 되고 답이 붙으며 선택지는 사라진다.
  - `요약`: 선택지 없는 clarification이면 안내 문구가 "답을 입력하세요"다.
  - `보여줘`: 번호 목록이 보이고, `page`가 null인 출처는 쪽수 없이 `#page` 없는 주소다.
  - `낙찰`: abstain 본문이 보이고 출처 목록이 없다.

## 작업 단계

- [x] 1. 의존성 추가(`react-markdown@10.1.0`, `remark-gfm@4.0.1`), 설치 결과 확인
- [x] 2. `lib`: `documentPdfUrl`, `remarkCitations`, `composerHint` (테스트 먼저)
- [x] 3. `ui`: `AnswerMarkdown`, `CitationList` (컴포넌트 테스트 먼저)
- [x] 4. `ConversationPage`: type별 표시, 선택지 보내기, 질문창 안내 문구
- [x] 5. 목 Case 10, 통합 테스트
- [x] 6. Playwright로 라이트·다크·모바일 화면 확인
- [x] 7. 문서: `design-system.md` 4.8, `architecture.md`
- [x] 8. `pnpm format:check`, `lint`, `typecheck`, `build`, `test`, `test:scripts`, `check:process` 통과

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] 표·목록이 있는 답이 Markdown대로 보이고, 좁은 화면에서 표가 가로로 스크롤된다.
- [x] raw HTML과 `javascript:` 링크가 그려지지 않는다(컴포넌트 테스트).
- [x] 본문 `[n]`이 번호 알약 링크가 되고, 누르면 새 탭에서 `/api/documents/{doc_id}/raw#page=N`이 열린다. `page`가 null이면 `#page`가 없다.
- [x] 출처 목록에 사업명·쪽수·quote가 보이고, 줄을 누르면 같은 PDF가 새 탭으로 열린다.
- [x] 마지막 clarification에는 선택지 버튼이 보이고, 누르면 그 값으로 답을 받는다. 지난 clarification에는 선택지가 없다. 질문창 안내 문구가 바뀐다.
- [x] abstain은 흐린 글자로 보이고 출처 목록이 없다.
- [x] 라이트·다크·모바일 화면을 Playwright로 찍어 확인했다. 알약이 혼자 줄을 넘지 않는다.
- [x] 새 의존성은 위 두 개뿐이고, 이 문서에 이유와 확인 결과가 있다.

## 위험과 열린 질문

1. **`[n]` 판별**: 본문에 출처가 아닌 `[1]`(예: 법령 항 번호)이 있고 같은 번호의 출처도 있으면 알약이 된다. 계약상 `[n]`은 출처 표기라 그대로 둔다.
2. **번들 크기**: react-markdown과 unified 생태계만큼 번들이 커진다(얼마나 커지는지는 아직 재지 않았다). 구현 뒤 `pnpm build` 결과로 전후를 재서 리뷰에 적는다. → JS 492 → 662 kB(gzip 150 → 201 kB). 리뷰 07 발견 8에서 지금은 나누지 않기로 했다. 대화 화면만 쓰므로, 크면 뒤에서 route 단위로 나눈다.
3. **PDF 오류**: 7번이 404·401이면 새 탭에 BE JSON이 그대로 보인다. 새 탭은 FE가 그리는 화면이 아니라서 지금은 처리하지 않는다. 로그인 phase에서 다시 본다.
4. **clarification 뒤 다른 질문**: 계약상 마지막 clarification 뒤의 입력은 무엇이든 그 답으로 처리된다. 안내 문구로만 알린다.

## 변경 기록

- 2026-12-16: 작성, 승인
- 2026-12-16: 목에 계약 Case 5(번호 목록, `page` null)를 더한다. 쪽수 없는 출처 줄을 화면과 통합 테스트로 확인하려는 것이다. 계약 문서를 다시 보니 `answers.ts`의 Case 번호 주석이 v2 번호와 달라서(예: abstain은 Case 11) 같이 고친다.
