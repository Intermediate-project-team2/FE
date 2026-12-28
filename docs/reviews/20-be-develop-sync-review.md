# Review 20: BE develop 변경 맞추기 (대화 제목 전체, 공고 번호 R9xx)

- 대상 phase: [20-be-develop-sync.md](../phases/20-be-develop-sync.md)
- 리뷰 대상: 브랜치 `fix/46-be-develop-sync`, 기준 커밋 `0a787bc` (번호 바꾸기 `8b5db77`, RED `028764b`, 구현 `7544610`, 문서 `0a787bc`)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-28
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 881515a..0a787bc` (22개 파일, +181 −154)

- `refactor(mocks)` `8b5db77`: 목과 테스트의 `R023·R031·R047·R052`를 `R923·R931·R947·R952`로 바꿨다(상수 이름 `R023_BUDGET` 등 포함). 목 `answers.ts` Case 7 규칙 `/^R0\d\d:/` → `/^R9\d\d:/`. `documents.ts` 머리 주석에 BE `22f42c2` 설명.
- `test(app)` RED `028764b`: `app-flow.test.tsx`
  - "긴 질문(1001자)" 테스트 끝에 사이드바 링크 이름·`title`이 `가`×30 + "…"인지.
  - 새 테스트 "여러 줄 질문의 사이드바 제목은 줄바꿈 없이 한 줄이다": `'가로등 예산\n\n  마감일도'`를 보내고 링크 `textContent`·`title`이 `'가로등 예산 마감일도'`.
- `fix(conversation)` `7544610`
  - `entities/conversation/ui/ConversationNavLink.tsx`: `shortTitle(conversation.title)`(`@/shared/lib/text`)을 링크 글자와 `title`에.
  - `app/mocks/conversations.ts`: 8번 `title`을 첫 질문 전체로(`.slice(0, 30)` 없앰).
- `docs(conversation)` `0a787bc`: 주석(`types.ts`, `short-title.ts`·`.test.ts`, `ConversationPage.tsx`), `architecture.md`(8번 title, 7번 404 두 가지·중복 공고, BE #37·#38 실제 구현, 목 공고 번호), `design-system.md` 4.8(대화 기록 한 줄).
- 계획과 다른 점 (phase 변경 기록에 남김)
  - 목 정규식이 글자 바꾸기에서 빠져 고쳤다.
  - `design-system.md` 4.8을 고쳤다(계획 범위에는 `architecture.md`만 있었다). 같은 줄의 예전 이름(`entities/thread`·`ThreadNavLink`)도 바꿨다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                     | 확인 방법                                                                                                                                                                    | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과 | 명령 실행, `check:process`는 PR 설명 파일로                                                                                                                                  |      |
| 2   | 목에서 긴 질문·여러 줄 질문을 보내면 사이드바 링크의 글자·접근성 이름·툴팁이 줄바꿈 없는 30자 + "…"다                         | 통합 테스트 읽기. Playwright(목 개발 서버)로 긴 질문·여러 줄 질문을 보내고 사이드바 링크의 `textContent`·`title`·접근성 이름(`getByRole('link', { name })`)을 기록, 스크린샷 |      |
| 3   | 30자 이하 질문의 사이드바 제목은 지금과 같다                                                                                  | 기존 통합 테스트("하자 보수 기간은?", "스마트 가로등 사업 예산 얼마야?") 통과, Playwright로 견본 대화 제목                                                                   |      |
| 4   | `src/`에 `R023`·`R031`·`R047`·`R052`가 남지 않는다                                                                            | `grep -rnE "R0(23\|31\|47\|52)" src`                                                                                                                                         |      |
| 5   | 실제 BE develop으로 사이드바 제목(전체 title)과 PDF 404("PDF 파일을 찾을 수 없습니다.")를 확인한다                            | BE `origin/develop`을 scratchpad에 clone해 띄우고(memory의 확인용 포트), SQL로 여러 줄 질문 message를 넣어 FE(`VITE_API_MOCK=false`)로 사이드바 확인. PDF 없는 공고의 `raw`  |      |
| 6   | `architecture.md`의 8번 title, 7번 404, 목 설명이 BE develop 계약과 같다                                                      | BE `docs/API.md`(develop `3a6854e`) 7·8번과 대조                                                                                                                             |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                 | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `pnpm lint`(steiger), diff의 import 읽기 (`entities` → `shared/lib/text`) |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 같음                                                                      |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 같음 (`@/shared/lib/text`는 세그먼트 `index.ts`)                          |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | diff `grep`. 새 클래스가 있는지                                           |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 스크린샷(1440 라이트, 390 다크 서랍)                                      |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 링크 이름이 짧아졌는지, Tab으로 사이드바 링크에 가는지. 색·모양은 그대로  |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | 사이드바 목록의 받는 중·빈 목록·실패 코드가 그대로인지(diff)              |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | `package.json`·`pnpm-lock.yaml` diff                                      |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색. 실제 BE 확인에 쓴 세션 비밀값·계정이 커밋에 없는지             |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | `028764b` diff 읽기                                                       |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | `check:process` 검사 8, RED 커밋에서 두 테스트의 실패 메시지              |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 테스트 읽기. 30자 경계·빈 제목은 `short-title.test.ts`가 다루는지         |      |

### 1.4 이번 변경에서 특히 볼 것

- **목 저장소의 예전 데이터**: 목 대화는 `localStorage`(`team2-mock-conversations`)에 남는다. 이 phase 전에 만든 견본·대화의 citation은 `R023`이라, 바꾼 뒤 그 출처를 열면 요약 보기가 404("공고를 찾을 수 없습니다")가 된다. 개발 중인 사람에게 어떻게 보이는지, 안내나 저장 키 바꾸기가 필요한지 본다.
- **대화 화면 제목**: 이전 메시지가 남은 대화는 목록 `title`을 h1·탭 제목에 쓴다(`ConversationPage.tsx`). 이제 전체 질문을 `shortTitle`로 줄인 값이 되는지(통합 테스트 "이전 메시지" 관련, 견본 `c_seed_long`).
- **다른 정규식·문자열 비교**: 글자 바꾸기가 놓친 `R0\d\d` 같은 패턴이 더 있는지(`grep -rn 'R0\\d\|R0\[' src`).
- **두 번 줄이기**: `shortTitle`을 이미 줄인 값에 다시 써도 같은지(목록 → h1 경로는 한 번만 쓰는지).
- **긴 제목 렌더 비용**: 목록 50개 × 최대 4000자를 렌더마다 `shortTitle`로 접는 비용(정규식 한 번). 문제 될 크기인지.
- **`design-system.md` 4.8 예전 이름 고친 것**: 계획 밖 변경이 사실과 맞는지(`entities/conversation/ui/ConversationNavLink.tsx`).
- 통합 테스트가 부하에 따라 5초 제한을 넘는 일이 있었다(번호 바꾸기 전 첫 실행에서 로그인 테스트 1개). 이번 변경과 관계있는지 다시 돌려 본다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
