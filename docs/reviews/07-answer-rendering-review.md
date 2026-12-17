# Review 07: 답변 렌더링 (Markdown·출처·선택지·abstain)

- 대상 phase: [07-answer-rendering.md](../phases/07-answer-rendering.md)
- 리뷰 대상: 브랜치 `feat/18-answer-rendering`, 기준 커밋 `f038ecf` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-17
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff f8c946b..f038ecf` 기준, 19개 파일, +1642 −45 (`pnpm-lock.yaml` +838 포함).

- 의존성: `react-markdown@10.1.0`, `remark-gfm@4.0.1` (`11e576c`). 다른 판은 `^`인데 이 둘은 정확한 판으로 들어갔다.
- `pages/conversation/lib`
  - `document-url.ts`: `documentPdfUrl(docId, page)`.
  - `remark-citations.ts`: `[n]` → 출처 링크, `citationLabel`.
  - `composer-hint.ts`: 질문창 안내 문구.
  - 각각 테스트가 있다.
- `pages/conversation/ui`
  - `AnswerMarkdown.tsx`(+ 컴포넌트 테스트), `CitationList.tsx`, `CitationPill.tsx`.
  - `CitationPill.tsx`는 **계획에 없던 파일**이다. 본문 알약과 목록 알약이 같은 모양이라 나눴다.
  - `ConversationPage.tsx`: type별 표시, 선택지(`choose` mutation), `composerHint`.
- `shared/api/index.ts`: `apiUrl`을 Public API로 내보낸다. **계획에 적지 않았다.** 계획의 "`apiUrl`로 주소를 만든다"를 하려면 필요했다.
- `app/mocks/answers.ts`
  - 계약 Case 5·10을 더했다.
  - Case 번호 주석을 v2로 고쳤다.
  - 계획 변경 `9162c53`에 기록했다.
- `app/app-flow.test.tsx`
  - phase 07 통합 테스트 7개를 더했다.
  - 기존 테스트 7곳의 `'… [1]'` 글자 찾기를 `BUDGET_ANSWER` 정규식으로 바꿨다.
- 문서: `design-system.md` 4.8·8장, `architecture.md` 1·3장.
- 구현 중 고친 것: `cc059a8`. Playwright 화면 확인에서 알약·출처 줄에 전역 링크 밑줄이 보여 뺐다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                    | 확인 방법                                                                                                                                                | 결과 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다                                                     | 명령 실행 (`set -o pipefail`). `pnpm format:check`, `pnpm check:process`도                                                                               |      |
| 2   | 표·목록이 있는 답이 Markdown대로 보이고, 좁은 화면에서 표가 가로로 스크롤된다                                                                | 컴포넌트·통합 테스트(표·목록). Playwright 390px에서 표가 넘칠 때 본문이 아니라 표만 스크롤되는지(넓은 표를 일부러 만들어 본다)                           |      |
| 3   | raw HTML과 `javascript:` 링크가 그려지지 않는다(컴포넌트 테스트)                                                                             | `AnswerMarkdown.test.tsx`. 추가로 `data:`·`vbscript:` 주소, 참조식 링크(`[x][1]` + `[1]: javascript:…`), 이미지(`![x](javascript:…)`)를 직접 렌더해 본다 |      |
| 4   | 본문 `[n]`이 번호 알약 링크가 되고, 누르면 새 탭에서 `/api/documents/{doc_id}/raw#page=N`이 열린다. `page`가 null이면 `#page`가 없다         | `document-url.test.ts`, `remark-citations.test.ts`, 통합 테스트 Case 3·5. Playwright로 알약을 눌러 새 탭 주소를 본다                                     |      |
| 5   | 출처 목록에 사업명·쪽수·quote가 보이고, 줄을 누르면 같은 PDF가 새 탭으로 열린다                                                              | 통합 테스트 Case 2·3·5. Playwright 사진                                                                                                                  |      |
| 6   | 마지막 clarification에는 선택지 버튼이 보이고, 누르면 그 값으로 답을 받는다. 지난 clarification에는 선택지가 없다. 질문창 안내 문구가 바뀐다 | 통합 테스트 Case 9·10(조건을 빼면 실패하는지 확인함). 선택지 보내기가 실패할 때(`busy`·`ask-error`)도 본다                                               |      |
| 7   | abstain은 흐린 글자로 보이고 출처 목록이 없다                                                                                                | 통합 테스트 Case 11. Playwright 사진. 흐린 글자 대비(`muted-foreground`/`background`)를 1.5 표에서 확인                                                  |      |
| 8   | 라이트·다크·모바일 화면을 Playwright로 찍어 확인했다. 알약이 혼자 줄을 넘지 않는다                                                           | 사진(`scratchpad/shots/p07`)을 다시 본다. 알약이 줄 끝에 걸리는 문장을 일부러 만들어 390px에서 본다                                                      |      |
| 9   | 새 의존성은 위 두 개뿐이고, 이 문서에 이유와 확인 결과가 있다                                                                                | `git diff f8c946b..HEAD -- package.json`. `pnpm-lock.yaml`에 설치 스크립트가 있는 패키지가 없는지(`requiresBuild`), 새 하위 패키지 수. 번들 크기 전후    |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                                  | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint`(steiger), 새 파일 import 읽기                                                                  |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 위와 같음                                                                                                  |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | `apiUrl`이 `@/shared/api`로 나가는지. `pages/conversation` 밖에서 새 파일을 쓰지 않는지                    |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | 새 `.tsx`의 `className`, `pnpm lint`. 임의 값(`align-[-0.125em]`) 쓰임새                                   |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | Playwright 사진(라이트·다크·모바일, hover·포커스)                                                          |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 알약·출처 줄 이름, 새 탭 안내, ↗ 아이콘 `aria-hidden`, Tab 순서와 포커스 표시, 선택지 버튼 `aria-disabled` |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | 선택지 보내기 실패 문구, `citations`·`options`가 빈 경우, `content`가 빈 경우                              |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | 완료 기준 9                                                                                                |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | `git diff f8c946b..HEAD`에서 `token\|secret\|password\|key=` 검색                                          |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | RED `f27a41e`·`63a341a` diff 읽기. 테스트 계획 표와 대조                                                   |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | `pnpm check:process` 8번. RED 때 본 실패(모듈 없음)                                                        |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 빈 `citations`, `page` null, 붙은 `[1][2]`, 없는 번호, 인라인 코드, 링크 안, 문서 id 인코딩                |      |

### 1.4 이번 변경에서 특히 볼 것

1. **`[n]` 판별의 구멍**
   - 실제 파서를 거친 `[n]`이 언제나 한 text 노드에 오는지 본다. 예: 강조 옆, `\[1\]` 이스케이프, 각주 `[^1]`(GFM).
   - `[1]: https://…` 정의가 본문에 있으면 `[1]`은 링크 참조(`linkReference`)가 된다. 플러그인은 이것을 건너뛰므로 출처 대신 다른 주소로 가는 링크가 된다. BE 답이 이런 정의를 담을 수 있는지, 담으면 어떻게 보이는지 본다.
2. **선택지 보내기 실패 문구가 남는가**
   - `choose` mutation의 오류는 다음 보내기 전까지 남는다.
   - 선택지 보내기가 실패한 뒤 질문창으로 다른 답을 보내 성공했고, 나중에 새 clarification이 오면 그 아래에 옛 오류가 다시 보이는지 본다.
   - `resend` 오류도 같은지 본다.
3. **선택지와 질문창이 동시에 보내는가.** 선택지를 누른 직후 스트림이 열리기 전에 질문창 Enter를 누르면 둘 다 나가는지 본다. `AskQuestionForm`은 `disabled`를 `stream.state`로만 안다.
4. **번들 크기**
   - JS 492.20 → 662.05 kB, gzip 149.55 → 200.72 kB. Vite "500 kB 넘음" 경고가 새로 생겼다.
   - 대화 화면을 경로 단위로 나눠 불러올지, 다음 phase로 넘길지 정한다(phase 위험 2).
5. **보안·주소**
   - 출처 주소는 `apiUrl`의 절대 주소다. `VITE_API_BASE_URL`이 다른 출처일 때도 새 탭이 맞는 곳을 여는지 본다.
   - `doc_id`의 특수 문자 인코딩, `rel="noreferrer"`(`noopener` 포함)를 본다.
   - BE가 준 `title`이 `aria-label`에 들어가는데, React가 이스케이프하는지 본다.
6. **접근성 이름**
   - 출처 줄 링크 이름에 quote 전체가 들어가 길어진다.
   - 알약 이름(`aria-label`)과 줄 이름의 문구가 다르다("12쪽" / "· 12쪽").
   - 스크린 리더에서 어색하지 않은지 본다.
7. **`code` 요소**: 인라인 코드 스타일이 코드 블록(`pre > code`) 안에도 붙는다. 코드 블록이 이상하게 보이지 않는지 Playwright로 본다.
8. **목 낱말 우선순위**: `/보여줘/`를 맨 앞에 두어서 "예산 보여줘" 같은 질문도 Case 5가 된다. 목 안내 문구와 맞는지 본다.
9. **범위 밖이지만 본 것**: 새 답이 와도 화면이 아래로 따라가지 않는다(phase 04부터). 기록만 하고 이번에 고치지 않는다.
