# Review 23: 출처 미리보기 카드, 누르면 바로 근거

- 대상 phase: [23-citation-preview.md](../phases/23-citation-preview.md)
- 리뷰 대상: 브랜치 `feat/52-citation-preview`, 기준 커밋 `1082e42` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-30
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff c1ac4ac..1082e42`: 21개 파일, +632 −908.

- `shared/ui/hover-card.tsx` 새로: shadcn hover-card(이미 있는 `radix-ui`의 HoverCard). `bg-popover`, `border-border`, `rounded-xl`, `shadow-float`, 흐려지기만, `motion-reduce:animate-none`. 새 패키지 없음.
- `pages/conversation/lib/citation-preview.ts` 새로: `previewHint`(안내), `formatBudgetShort`(예산 줄여 쓰기), `previewFacts`(공고 정보 칸). 테스트 `citation-preview.test.ts`.
- `pages/conversation/ui/CitationPreview.tsx` 새로: 출처 링크를 감싸는 카드(열림 0.4초, 닫힘 0.15초, 위·왼쪽 정렬, 가장자리 16px). 공고 정보는 열릴 때 `documentMetadataQuery`로 받는다.
- `CitationList`(배지), `AnswerMarkdown`(본문 번호, 출처를 context로 받음)에 카드를 붙이고, 링크가 `view=summary` 없이 근거를 연다.
- `SourcePanel`: 요약 보기·"요약" 알약·쪽 보기·`inert` 겹치기를 없애고 quote + PDF(`NoticeEvidence`)만. `DocumentSummary.tsx` 지움.
- `source-param.ts`: `SourceView`·`parseSourceView`를 없애고 `sourceSearch(messageId, number)`만. `ConversationPage`는 보기를 읽지 않는다.
- 계획에 없던 것(phase 변경 기록에 적음): `entities/document`의 `noticeSummary`·`SummaryItem`·`formatBudget` 삭제(refactor `df2b686`), `formatDeadline` 내보냄.
- 통합 테스트: 요약 보기 테스트 7개를 카드 테스트 9개로 바꿈. 첫 패널·500·좁은 화면·보기 줄·고객사 테스트는 "바로 근거"로 고침. `ResizeObserver` 빈 대역.
- 문서: design-system 4.8(카드, 패널), architecture 10번 쓰는 곳·주소.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                          | 확인 방법                                                                                                        | 결과 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `lint`, `typecheck`, `build`, `test`, `test:scripts`, `check:process` 통과                                                    | 명령 실행. `check:process --body-file pr23.md`                                                                   |      |
| 2   | 배지·본문 번호에 마우스를 올리면 카드에 제목·쪽, quote, 공고 정보 한 줄(아이콘 + 값, 예산 줄임, 값 없는 칸 없음), 안내. 고객사는 근거 종류와 quote | 통합 테스트(카드 9개), Playwright 1440·1280·390 카드 글자와 스크린샷                                             |      |
| 3   | 키보드 포커스로 카드가 열리고 Esc·포커스 이동으로 닫힌다. 포커스를 가져가지 않는다                                                                 | 통합 테스트(포커스·Esc), Playwright(포커스·Esc 뒤 `activeElement`), Tab으로 다음 링크로 갈 때 닫히는지           |      |
| 4   | 출처를 누르면(마우스·Enter) 바로 quote와 근거 쪽 PDF. "요약" 알약·요약 보기 없음                                                                   | 통합 테스트(첫 패널, 배지, 보기 줄), Playwright(Enter → `?source=`만, iframe 보임, "공고 요약" 0), 마우스 클릭도 |      |
| 5   | 예전 주소(`view=summary`, `page=N`)로 들어와도 근거                                                                                                | 통합 테스트 3개(`it.each`)                                                                                       |      |
| 6   | 390(터치 흉내)에서 누르면 카드 없이 바로 근거 대화상자                                                                                             | Playwright `hasTouch`·`isMobile`에서 `tap`                                                                       |      |
| 7   | 1440·390, 라이트·다크에서 카드가 화면 밖으로 나가지 않고 출처를 가리지 않는다                                                                      | Playwright 카드·배지 상자 비교, 스크린샷                                                                         |      |
| 8   | 제품 레이어에 `useEffect`·타이머 없음, 새 패키지 없음                                                                                              | `grep`(pages·widgets·features·entities), `package.json`·lock diff                                                |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                     | 확인 방법                                                                  | 결과 |
| ------ | ------------------------------------------------------------- | -------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                  | steiger, import 검색                                                       |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                   | import 검색                                                                |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                  | `@/entities/document`(index) 사용 확인                                     |      |
| 디자인 | 색은 의미 토큰만                                              | `grep '#[0-9a-f]'`, 팔레트 클래스 검색                                     |      |
| 디자인 | 그림자는 띄우는 요소 예외(`shadow-float`)만                   | `hover-card.tsx`                                                           |      |
| 디자인 | 라이트/다크                                                   | 1440 라이트·390 다크 스크린샷                                              |      |
| 접근성 | 아이콘은 `aria-hidden`, 칸 이름은 `sr-only`, 링크 이름 그대로 | 코드, 통합 테스트 이름                                                     |      |
| 접근성 | 카드 글자 대비(`popover` 면 위 `muted-foreground`)            | 디자인 시스템 1.5 대비표(`card`·`popover`는 `background`와 같은 ink-0·900) |      |
| 상태   | 공고 정보 받는 중·실패·값 없음                                | 통합 테스트, 코드                                                          |      |
| 보안   | 새 의존성 없음                                                | `package.json`·lock diff                                                   |      |
| 보안   | 비밀값 없음                                                   | diff 검색                                                                  |      |
| TDD    | RED가 테스트 계획을 담는다                                    | `e1ca196` diff                                                             |      |
| TDD    | RED 실패 이유가 바라던 것                                     | RED 시점 실패 목록                                                         |      |
| TDD    | 경계 사례                                                     | `citation-preview.test.ts`(반올림 경계, 1만 미만, 0, 값 없음, 나라장터)    |      |

### 1.4 이번 변경에서 특히 볼 것

- **카드가 열린 채 누르면**: 마우스로 배지를 누르면 패널이 열려도 마우스가 배지 위라 카드가 남는다. 넓은 화면은 채팅 쪽이라 괜찮은지, 좁은 화면(마우스, 터치 아님)에서는 대화상자(같은 `z-50`) 위에 카드가 남지 않는지.
- **Esc가 둘에 걸리는지**: 넓은 화면에서 패널을 연 채 본문 번호에 포커스해 카드가 열렸을 때 Esc가 카드만 닫는지, 패널도 닫는지. 패널의 Esc는 포커스가 패널 안일 때만이라 카드만 닫혀야 한다.
- **Tab으로 지나갈 때**: 본문 번호·배지를 Tab으로 지나가면 카드가 번갈아 뜨는지, 앞 카드가 남지 않는지(위험 1).
- **본문 번호에 맞는 출처가 없을 때**: `CitationsContext`에서 못 찾으면 카드 없이 링크만(코드).
- **metadata 요청**: 같은 공고를 여러 번 올려도 한 번만(`staleTime: Infinity`), 고객사는 0번.
- **`HoverCardTrigger asChild` + `SourceLink`**: 링크에 `data-state`가 붙고 ref가 `Link`까지 가는지, `aria-current`·`href`가 그대로인지.
- **패널 쪽 표시**: 쪽 보기가 없어져 머리의 `N쪽`은 근거 쪽뿐. 쪽이 없는 출처는 없음.
- **삭제한 것**: `formatBudget`·`noticeSummary`를 지운 뒤 다른 곳에서 안 쓰는지, architecture 표의 "화면에 쓰는 것" 목록이 사실과 맞는지.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
