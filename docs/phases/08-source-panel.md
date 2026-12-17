# Phase 08: 출처 원문 패널

- 상태: 완료
- 선행 phase: [07 답변 렌더링](07-answer-rendering.md) (완료, PR #19)
- 관련 이슈: #20
- 브랜치: `feat/20-source-panel`
- 계획 커밋: `8ea8a56` (계획 변경 `328621c`·`c208964`)
- 구현 커밋: `6941b47` (RED `2df725d`·`d75ee9f`·`1e04c09`, 구현 `f59c5aa`·`6941b47`, 문서 `f111a93`)
- 리뷰 문서: [08-source-panel-review.md](../reviews/08-source-panel-review.md) (수정 후 통과)

## 목표

출처를 누르면 공고 PDF가 새 탭이 아니라 **채팅 옆 오른쪽 패널**에서 그 쪽으로 열린다. 답을 읽으면서 원문을 같이 본다.

## 배경

- phase 07은 PDF를 새 탭으로 열었다(2026-12-16 결정). 2026-12-17 사용자가 "오른쪽에 프리뷰로, 채팅이랑 같이"로 바꿨다.
- 사용자 결정 (2026-12-17)
  - PR #19(phase 07)는 새 탭 그대로 머지하고, 패널은 새 phase 08로 한다. 아직 시작하지 않은 "이전 메시지 더 보기"는 phase 09로 미룬다.
  - 넓은 화면은 채팅과 PDF를 나란히 둔다. 나란히 둘 수 없는 좁은 화면은 PDF가 채팅 위를 덮고, 닫으면 채팅으로 돌아온다.
- 계약 7번 `GET /documents/{doc_id}/raw`(M2): `Content-Type: application/pdf`, `Content-Disposition: inline`. hwp·hwpx도 PDF로 바꿔 준다. 인증은 `session` 쿠키.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 계약과 사용자 결정을 기준으로 했다.

## 범위

### 하는 것

1. **출처 링크가 패널을 연다**
   - 본문 번호 알약과 출처 목록 줄은 앱 안 주소 `?source={message_id}:{n}`로 가는 링크가 된다. 누르면 패널이 열린다.
   - 주소에 상태를 두므로 Ctrl·Cmd+클릭하면 새 탭에 패널이 열린 대화가 뜬다. 새로고침해도 패널이 남는다.
   - 패널이 닫혀 있을 때 열면 기록을 하나 쌓는다(뒤로 가기 = 패널 닫기). 열린 채 다른 출처를 누르면 기록을 바꾼다(쌓지 않음).
   - 지금 패널에 열린 출처는 알약이 채워지고(`bg-brand text-brand-foreground`) 목록 줄에 `bg-secondary` 바탕이 깔린다. 둘 다 `aria-current="true"`.
   - 같은 PDF라도 다른 답의 출처는 표시하지 않는다(답 하나의 출처 번호로 찾음).
2. **패널**
   - 머리: 사업명(`h2`), `N쪽`(`page`가 null이면 없음), "새 탭에서 열기" 아이콘 링크, 닫기 버튼.
   - `quote`가 있으면 머리 아래에 세 줄까지 보인다. PDF 속 위치를 칠할 수 없어서(pdf.js 없음) 찾을 글자를 보여 준다.
   - 본문: PDF를 `fetch`로 받아 `blob:` 주소를 `iframe`에 넣고 `#page=N&navpanes=0`으로 쪽을 옮긴다. 브라우저 내장 뷰어다. `navpanes=0`은 Chromium 뷰어의 쪽 미리보기 열을 숨긴다(패널이 좁아서 PDF가 반으로 줄어든다). 새 탭 링크는 `#page=N`만 둔다.
   - 받는 중: 뼈대(`Skeleton`)와 낭독용 "원문을 불러오는 중입니다".
   - 실패: `ErrorState`(`describeError`). 404는 "원문을 찾을 수 없습니다"이고 다시 시도가 없다(다시 받아도 같다). 500·연결 실패는 "원문을 불러오지 못했습니다" + "다시 시도". 401은 "로그인이 필요합니다". 404·401의 BE JSON이 패널에 글자로 보이지 않는다.
   - 대화를 옮기면(주소가 바뀌면) 패널이 닫힌다. 주소의 출처가 이 대화에 없으면 패널을 열지 않는다.
3. **화면 폭**
   - `xl`(1280px) 이상: 사이드바 | 채팅 | 패널. 패널은 남은 폭의 절반(`aside`, `sticky top-0 h-svh`, 왼쪽 `border-l`). 채팅은 남은 칸 가운데 최대 768px.
   - `xl` 미만: 오른쪽 `Sheet`(Radix Dialog)가 채팅을 덮는다. 모바일은 전체 폭, 그 위는 최대 `max-w-2xl`. 포커스 가두기·Esc 닫기는 Sheet가 한다.
   - 이를 위해 `main`을 `RootLayout`에서 각 페이지로 옮긴다(`shared/ui/page-main.tsx`). 다른 페이지 모양은 그대로다.
4. **API**: `apiClient.getBlob(path)`를 더한다. 실패하면 JSON이든 글자든 지금처럼 `ApiError`다.
5. **목 API**: `GET /api/documents/:docId/raw`가 40쪽짜리 견본 PDF(쪽마다 `R023 · 12 / 40`처럼 영문·숫자)를 만들어 준다. 견본에 없는 `doc_id`는 404 `NOT_FOUND`. 지금은 목에서 PDF가 안 열린다(새 탭 요청은 MSW가 가로채지 않음).
6. **문서**: `design-system.md` 4.8(출처·패널), `architecture.md` 3장(7번은 `blob`으로 받음, 목 PDF). phase 07 문서의 "phase 08(이전 메시지 더 보기)"를 09로 고친다.

### 하지 않는 것

- quote 하이라이트, 쪽 넘김 버튼, 확대: 브라우저 뷰어가 하는 것 말고는 없다(pdf.js는 뒤 phase).
- 패널 폭 끌어서 바꾸기.
- 공고 정보·요약(10·11번).
- 이전 메시지 더 보기: phase 10 (2026-12-18, [09](09-source-switcher.md)가 먼저).
- 로그인(401이면 패널에 BE 문구만 보인다).

## 설계

### 화면

넓은 화면 (`xl` 이상, 1440px 예)

```
┌────────┬──────────────────────────┬──────────────────────────────┐
│ 사이드바 │              [질문 말풍선] │ 스마트 가로등 통합관제    ↗  ✕ │
│        │                          │ 12쪽                          │
│ + 새 대화│ 예산은 3억 5천만 원입니다.(1) │ "관리자 계정은 2단계 인증을…"   │ ← quote 있을 때만
│        │   └ (1) 채워진 알약 = 지금 열림  │ ┌──────────────────────────┐ │
│ 대화 기록 │                          │ │                          │ │
│        │ 출처                       │ │   PDF 12쪽 (내장 뷰어)      │ │
│        │ ▓(1) 스마트 가로등 통합관제 · 12쪽│ │                          │ │
│        │   (2) 스마트 가로등 유지보수   │ │                          │ │
│        │                          │ └──────────────────────────┘ │
│        │ [ 이어서 질문하세요       ↑ ] │                              │
└────────┴──────────────────────────┴──────────────────────────────┘
 256px     남은 폭의 절반 (채팅 최대 768)   남은 폭의 절반, 화면 높이 고정
```

좁은 화면 (모바일 390px 예). 덮은 화면이 Sheet라 뒤 채팅은 흐려지고 닫으면 그 자리로 돌아온다.

```
┌──────────────────────────────┐
│ 스마트 가로등 통합관제    ↗  ✕ │
│ 12쪽                          │
│ ┌──────────────────────────┐ │
│ │                          │ │
│ │   PDF 12쪽               │ │
│ │                          │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```

받는 중 / 실패

```
│ 스마트 가로등 통합관제  ↗ ✕ │     │ 스마트 가로등 통합관제     ↗ ✕ │
│ ░░░░░░░░░░░░░░░░░░░░░░░ │     │ 원문을 불러오지 못했습니다.     │
│ ░░░░░░░░░░░░░░          │     │ 문서를 찾을 수 없습니다.        │
│ ░░░░░░░░░░░░░░░░░░░     │     │ [다시 시도]                  │
```

### 접근성

- 넓은 화면 패널은 `aside aria-label="출처 원문"`. 누른 링크에 포커스가 남는다(채팅과 같이 쓰는 비모달 영역). 닫기 버튼으로 닫으면 지금 열린 출처 링크(본문 알약이 먼저)로 포커스가 돌아온다. 버튼이 사라져 포커스가 `body`로 빠지지 않게 한다.
- 좁은 화면은 Sheet 대화상자. 제목이 사업명이고, 열면 닫기 버튼으로 포커스가 가고, 닫으면 누른 링크로 돌아온다.
- 알약 낭독기 이름: "출처 1: 스마트 가로등 통합관제 12쪽" (", 새 탭"을 뺀다). 지금 열린 출처는 `aria-current`.
- `iframe title="스마트 가로등 통합관제 원문"`.
- 닫기 `aria-label="원문 닫기"`, 새 탭 `aria-label="새 탭에서 원문 열기"`(낭독기 ", 새 탭"은 이름에 포함).

### FSD 배치

| 레이어 | 슬라이스          | 세그먼트 | 만들거나 바꿀 것                                                                                                   |
| ------ | ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| shared | -                 | api      | `client.ts`: `apiClient.getBlob`                                                                                   |
| shared | -                 | lib/dom  | `use-object-url.ts`: Blob → `blob:` 주소, 바뀌거나 사라지면 `revokeObjectURL` (useEffect는 shared/lib에서만)       |
| shared | -                 | ui       | `page-main.tsx`: 지금 `RootLayout`의 `main` 모양                                                                   |
| pages  | `conversation`    | lib      | `source-param.ts`: `?source=` 만들기·읽기. `remark-citations.ts`: 링크 주소를 인자로 받음                          |
| pages  | `conversation`    | api      | `document-queries.ts`: `documentRawQuery(docId)` (키 `['documents', docId, 'raw']`, `staleTime: Infinity`)         |
| pages  | `conversation`    | ui       | `SourcePanel.tsx`(머리·quote·iframe·상태), `ConversationPage`(나란히·Sheet), `CitationList`·`AnswerMarkdown`(링크) |
| app    | -                 | layouts  | `RootLayout`: `main`을 빼고 페이지가 `PageMain`을 쓴다                                                             |
| app    | -                 | mocks    | 7번 핸들러, 견본 PDF 만들기                                                                                        |
| pages  | home·not-found 등 | ui       | `PageMain`으로 감싼다                                                                                              |

PDF 받기는 이 화면에서만 쓰므로 `pages/conversation`에 둔다. 10·11번(공고 정보)이 생기면 `entities/document`로 내린다.

### 새 의존성

없음. PDF는 브라우저 내장 뷰어로 본다.

## 테스트 계획

| 바꿀 동작                                                                                                                                                                                          | 테스트 파일                                           | RED에서 실패할 이유   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------- |
| `getBlob`: 성공이면 Blob, 실패면 BE 문구를 담은 `ApiError`                                                                                                                                         | `src/shared/api/client.test.ts`                       | 함수가 없다           |
| `useObjectUrl`: Blob이면 주소, 바뀌면 앞 주소 `revoke`, 언마운트하면 `revoke`, null이면 null                                                                                                       | `src/shared/lib/dom/use-object-url.test.ts`           | 파일이 없다           |
| `sourceSearch(messageId, n)`·`parseSource(value)`: `:`가 든 id, 잘못된 값은 null                                                                                                                   | `src/pages/conversation/lib/source-param.test.ts`     | 파일이 없다           |
| `documentRawQuery`: `/api/documents/{인코딩}/raw`를 Blob으로                                                                                                                                       | `src/pages/conversation/api/document-queries.test.ts` | 파일이 없다           |
| `remarkCitations`: 링크 주소가 넘긴 함수의 값, 낭독기 이름에 ", 새 탭" 없음                                                                                                                        | `src/pages/conversation/lib/remark-citations.test.ts` | 지금은 PDF 주소·새 탭 |
| 화면: 알약·목록 줄을 누르면 패널(사업명·12쪽·iframe `blob:…#page=12`), 다른 출처로 바꾸기, 닫기, 뒤로 가기로 닫기, 404면 "찾을 수 없습니다", 500이면 오류 문구와 다시 시도, 좁은 화면이면 대화상자 | `src/app/app-flow.test.tsx`                           | 패널이 없다           |

jsdom에 없는 `URL.createObjectURL`·`matchMedia`는 테스트에서 `vi.stubGlobal`·`vi.spyOn`으로 만든다.

## 작업 단계

- [x] 1. PR #19 머지 뒤 `main`에서 브랜치, 이 문서 커밋·푸시
- [x] 2. `shared`: `getBlob`, `useObjectUrl`, `PageMain` (테스트 먼저)
- [x] 3. `lib`·`api`: `source-param`, `remarkCitations` 주소 인자, `documentRawQuery` (테스트 먼저)
- [x] 4. `RootLayout`에서 `main`을 페이지로 옮기기 (화면이 그대로인지 Playwright로 비교)
- [x] 5. `SourcePanel`, 나란히·Sheet, 선택 표시 (통합 테스트 먼저)
- [x] 6. 목 7번, 견본 PDF
- [x] 7. Playwright: 1440·1280·1024·390 폭, 라이트·다크, 받는 중·실패, 포커스
- [x] 8. 문서(design-system 4.8, architecture 3장, phase 07의 09 표기)

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다.
- [x] 1280px 이상에서 알약이나 출처 줄을 누르면 채팅 오른쪽에 패널이 열리고, PDF가 그 쪽(`#page=N`)으로 보인다. 채팅은 그대로 스크롤·입력할 수 있다.
- [x] 1280px 미만에서는 패널이 채팅을 덮고, 닫거나 Esc·뒤로 가기를 누르면 채팅으로 돌아온다.
- [x] 열린 출처가 알약·목록 줄에 표시되고, 다른 출처를 누르면 패널 내용만 바뀐다.
- [x] 받는 중·실패(404, 500)가 패널 안에 보이고, 500이면 다시 시도할 수 있다.
- [x] 목 API로 견본 PDF가 열린다.
- [x] 다른 화면(홈, 없는 주소)의 모양이 바뀌지 않는다.

## 위험과 열린 질문

1. **모바일 브라우저의 iframe PDF**: iOS Safari는 iframe 안 PDF를 첫 쪽만 그리거나 스크롤이 안 될 수 있다. 머리의 "새 탭에서 열기"로 피한다. 실제 기기로 확인하지 못하면 리뷰에 "확인 못 함"으로 적는다.
2. **큰 PDF**: `blob`으로 받으면 다 받아야 보인다(iframe `src`에 BE 주소를 바로 넣으면 받는 대로 보이지만, 그러면 404·401 JSON이 패널에 글자로 보이고 목에서도 열리지 않는다). 계약에 크기 상한이 없다. 실제 BE에서 느리면 다시 본다.
3. **`blob:` + `#page`**: Chromium·Firefox 내장 뷰어는 쪽을 옮긴다. Safari 데스크톱은 확인 못 할 수 있다.
4. **패널 폭**: 1280px에서 채팅 본문이 약 430px로 좁아진다. 표는 가로 스크롤로 버틴다. 스케치 단계에서 더 넓은 기준(1440px)이 낫다면 바꾼다.

## 변경 기록

- 2026-12-17: 작성, 승인
- 2026-12-17: 계획 변경 — 실패 표시를 `describeError` 규칙에 맞춤. 404는 다시 시도해도 같아서 버튼이 없다(RED 테스트를 404 하나에서 404·500 둘로 나눔)
- 2026-12-17: 계획 변경 — Playwright에서 본 것 두 가지: Chromium 뷰어의 미리보기 열이 패널 폭 반을 차지해 `navpanes=0`을 더함, 닫으면 포커스가 `body`로 빠져 열린 출처 링크로 돌려보냄
- 2026-12-17: 구현 끝. 구현 중 테스트를 고친 것: `useObjectUrl` 테스트가 렌더마다 새 Blob을 만들어 무한 반복(Blob 하나로), 앱 흐름 테스트가 홈의 `main`을 잡고 있던 것(페이지마다 `main`이라 찾을 때마다 다시 집음), 출처 이름 정규식이 알약과 목록 줄 둘 다 맞던 것
- 2026-12-17: 리뷰 08 수정 후 통과(발견 1 같은 출처 `blob:`에서 HTML 실행 가능 → PDF 형식으로 고정, 2·3 뒤로 가기·Esc 포커스). 완료
- 2026-12-17: PR #21 뒤 리뷰 08 발견 9 — 목 저장소에 남은 예전(계약 v1) 형식 대화 때문에 패널이 열리지 않아, 목이 예전 형식을 버리고 견본으로 다시 시작하게 고침
