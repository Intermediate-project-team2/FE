# Review 10: 이전 메시지 더 보기와 대화 스크롤

- 대상 phase: [10-older-messages-and-scroll.md](../phases/10-older-messages-and-scroll.md)
- 리뷰 대상: 브랜치 `feat/24-older-messages`, 기준 커밋 `d22a35d` (phase의 구현 커밋, RED `f432324`, 문서 `077c3ff`)
- 리뷰 계획 커밋: (이 문서를 커밋한 해시)
- 작성일: 2026-12-18
- 결과:

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 8f647e1..d22a35d` 기준, 16개 파일, +1008 −80(테스트 6개 파일 포함). 새 의존성 없음.

- `entities/conversation`
  - `messagesQuery`를 무한 쿼리로 바꿨다(`before`=가장 오래된 메시지 id, `has_more`로 끝).
  - `model/message-pages.ts`: `MessagePages`, `pagesToMessages`, `isAnsweringNow`, `updateLatestPage`.
  - `messagesRefetchInterval`이 최신 페이지를 본다.
- `features/ask-question/model/send-message.ts`: 최신 페이지에만 붙인다.
- `shared/lib/dom/use-chat-scroll.ts`
  - `useChatScroll(ready, target)`: 열 때 맨 아래(POP으로 와서 이미 복원됐으면 그대로), 그 뒤 key가 바뀌면 맨 아래나 요소로.
  - `useKeepInView(key)`: 위에 붙여도 잡아 둔 요소를 제자리에.
- `pages/conversation/lib/scroll-target.ts`: 보내는 중·실패 → 맨 아래, 마지막이 답 → 그 답, 그 밖 → 그대로.
- `ConversationPage.tsx`
  - `useInfiniteQuery`, `LoadOlder`(같은 버튼이 더 보기·불러오는 중…·다시 시도).
  - 버튼이 사라질 때 포커스를 `h1`로(ref 콜백 정리), 숨긴 `role="status"` 알림.
  - 답 블록 `id`·`scroll-mt`.
  - 제목: 이전 메시지가 남아 있으면 목록 title.
  - `focusSourceLink`에 `preventScroll`.
- `app/layouts/RootLayout.tsx`: `ScrollRestoration getKey={pathname}`.
- `app/mocks/conversations.ts`: 25쌍 견본 대화(`c_seed_long`).
- 계획과 다른 점: phase 문서 변경 기록 "구현 끝" 참고. "뒤로 가기 제외"를 "POP이고 이미 위치가 복원됨"으로 했고, 닫을 때 포커스에 `preventScroll`을 더했다.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                           | 확인 방법                                                                                                     | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과한다 | 명령 실행 (`set -o pipefail`), `test`는 두 번, `check:process`는 PR 설명으로                                  |      |
| 2   | 20개보다 긴 대화에서 더 보기로 끝까지 받을 수 있고, 더 없으면 버튼이 없다. 받는 중·실패·다시 시도가 보인다                          | 통합 테스트(phase 10), Playwright(목 `error` 시나리오로 실패, 키보드로 누름) 1440·390 라이트·다크             |      |
| 3   | 더 보기 뒤에도 보던 메시지가 제자리이고, 포커스가 버튼(사라지면 `h1`)에 있다                                                        | Playwright: 받기 전후 보던 메시지의 화면 위치, `document.activeElement`. 맨 위에서 누를 때와 중간에서 누를 때 |      |
| 4   | 대화를 열면 맨 아래에서 시작한다. 뒤로 가기로 돌아오면 보던 위치다                                                                  | Playwright: 주소로 열기·사이드바로 열기·앱 안 이동 뒤 뒤로 가기·새로고침의 `scrollY`                          |      |
| 5   | 보내면 맨 아래로 가서 질문과 진행 상태가 보이고, 답이 오면 답의 첫 줄이 화면 위쪽에 온다                                            | 통합 테스트, Playwright 시간별 `scrollY`, 답 블록 `top`(넓은 화면 24px, 좁은 화면 80px), 움직임 줄이기        |      |
| 6   | 출처 패널을 열고, 바꾸고, 닫아도 채팅 스크롤 위치가 그대로다                                                                        | 통합 테스트(`scrollTo(0, 0)` 없음), Playwright: 열기·바꾸기·패널 연 채 스크롤 뒤 닫기(✕·Esc·뒤로 가기)        |      |
| 7   | 이전 메시지가 남아 있어도 대화 제목(`h1`·탭)이 그 대화의 첫 질문이다                                                                | 통합 테스트(`h1` "질문 1"), Playwright 탭 제목                                                                |      |
| 8   | 보내는 동안 이전 페이지를 받았거나 답변 중 다시 받기가 돌아도 메시지가 빠지거나 겹치지 않는다                                       | `send-message` 테스트(이전 페이지 그대로), Playwright: 3페이지 받은 뒤 `answering` 시나리오로 다시 받기       |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                         | 확인 방법                           | 결과 |
| ------ | --------------------------------------------------------------------------------- | ----------------------------------- | ---- |
| FSD    | 레이어 규칙, `pages`에 `useEffect`·타이머 없음, 스크롤 DOM 조작은 `shared/lib`    | `pnpm lint`(steiger), diff의 import |      |
| 디자인 | 의미 토큰만, 라이트·다크, 버튼 모양(design-system 4.8)                            | `pnpm lint`, 스크린샷               |      |
| 접근성 | 버튼 이름·`aria-disabled`, 실패 `role="alert"`, 알림 `role="status"`, 포커스, Tab | 코드, 테스트, Playwright 키보드     |      |
| 상태   | 처음 받기 중·실패(지금 그대로), 받는 중·실패·더 없음, 답변 중 다시 받기           | 테스트, Playwright                  |      |
| 보안   | 새 의존성·비밀값 없음                                                             | diff, `package.json`                |      |
| TDD    | RED가 계획의 테스트를 담고 실패 이유가 맞는지, TDD 대상 `.ts`마다 테스트          | RED 커밋 diff, `check:process`      |      |

### 1.4 이번 변경에서 특히 볼 것

- **`ScrollRestoration` 키**(phase 위험 1): 경로 키로 바꾼 뒤 첫 화면 → 새 대화, 사이드바로 다른 대화, 새 질문(`/`)으로 갈 때 위치가 맞는지. 열 때 맨 아래가 React Router 복원보다 뒤에 도는지.
- **위에 붙일 때 위치**(phase 위험 2): Chrome scroll anchoring과 `useKeepInView`가 겹쳐 두 번 옮기지 않는지(Brave로 본다). Safari는 확인 못 할 수 있다.
- **포커스 `preventScroll`**: 출처를 주소로 바로 열고 닫으면 화면 밖 링크로 포커스가 간다(화면은 맨 아래). 받아들일 만한지.
- **실패 뒤 상태**: `fetchNextPage` 실패가 쿼리 전체를 `error`로 두는데, 답변 중 다시 받기·오류 화면에 영향이 없는지.
- **답이 오면 옮기기**: 위로 올려 읽던 중이어도 옮긴다(계획의 "하지 않는 것"). 답변 중 다시 받기로 온 답도 같은지.
- **키보드 순서**(phase 위험 3): 열면 포커스는 `h1`(맨 위)이고 화면은 맨 아래다.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
