# Review 22: 출처 배지, 원문 캐시, 응답 시간

- 대상 phase: [22-citation-badges-elapsed.md](../phases/22-citation-badges-elapsed.md)
- 리뷰 대상: 브랜치 `feat/50-citation-badges-elapsed`, 기준 커밋 `222257a` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-30
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff e4036b0..222257a` (RED `796ea6a`, 구현 `56d5ce3`, 문서 `222257a`)

- `shared/api/client.ts`: `getBlob`이 `cache: 'no-cache'`로 받는다.
- `shared/lib/time/use-elapsed-seconds.ts`(새 세그먼트 `time`): `useSyncExternalStore` + `setInterval(1000)`로 시작 시각부터 지난 초.
- `entities/conversation` `ConversationStream.streaming.startedAt`, `features/ask-question` `send-message`가 보낸 시각을 넣는다.
- `pages/conversation/lib/answer-duration.ts`: `responseSeconds`(바로 앞 질문과의 `created_at` 차이), `formatSeconds`.
- `pages/conversation/ui`
  - `CitationList`: 줄 목록 → `flex-wrap` 배지(`rounded-full border`, 제목 `max-w-56 truncate`, quote 없음, `group`).
  - `SourcePanel`: 요약 보기가 보일 때 맨 위에 quote.
  - `ConversationPage`: `StreamStatus`에 지난 초(status 밖), `MessageBlock` 맨 아래 "응답 N초".
- `deploy/nginx/default.conf.template`: `map $upstream_http_cache_control` → `/api/`에 `Cache-Control $api_cache_control always`, 보안 헤더 셋을 `/api/`에 다시 적음.
- 문서: `design-system.md` 4.8(배지, 응답 시간, 요약 보기 quote, 진행 문구 초), `architecture.md` 5장(`/api` 캐시).
- 계획과 다른 점(phase 변경 기록): 1440 세 줄, 포커스는 그 출처의 첫 링크, 배지 알약 `group`, 0초 처리, RED에서 다른 테스트 스트림 값에 `startedAt`.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                         | 확인 방법                                                                                                    | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---- |
| 1   | format:check, lint, typecheck, build, test, test:scripts, check:process 통과                                      | 명령 실행. `check:process --body-file <PR 설명>`                                                             |      |
| 2   | 배지로 보이고 1440에서 6개가 세 줄 안, 390에서 화면 밖으로 나가지 않는다                                          | 목 Playwright(scratchpad `pw/p22.mjs`, 6개 출처 대화를 목 저장소에 넣음): 배지 top 개수, `scrollWidth`       |      |
| 3   | 배지 주소가 phase 21과 같고 이름은 "출처 1: 제목 · 12쪽", 키보드로 열고 닫으면 포커스가 그 출처의 링크로 돌아온다 | 통합 테스트(이름·`href`), Playwright 키보드 Enter → 닫기 → `activeElement`                                   |      |
| 4   | 공고 출처를 열면 요약 보기 맨 위에 quote, 고객사 출처 패널은 phase 21과 같다                                      | 통합 테스트(새 테스트, phase 21 테스트 그대로 통과), 스크린샷                                                |      |
| 5   | PDF 요청이 `no-cache`이고, 같은 PDF를 다시 열면 304다                                                             | 단위 테스트(`client.test.ts`), 실제 BE(배포본 터널 또는 로컬 BE develop)에서 같은 PDF 두 번 요청의 상태·크기 |      |
| 6   | nginx를 거친 `/api` 응답 중 `Cache-Control` 없는 것에 `no-cache`                                                  | 로컬 컨테이너(같은 nginx 이미지 + 가짜 BE): 없는 경우·있는 경우·보안 헤더                                    |      |
| 7   | 진행 문구 뒤 초가 1초마다 늘고, 낭독기는 초를 매번 읽지 않는다                                                    | 통합 테스트(`· 1초`, status에 '초' 없음), 단위 테스트(가짜 타이머), Playwright 스크린샷                      |      |
| 8   | "응답 N초"가 새로 받은 답과 새로고침 뒤 지난 답에 모두 보인다                                                     | 통합 테스트(지난 답 `응답 5초`), Playwright(새 답 뒤 두 답 모두, 새로고침 뒤)                                |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                 | 확인 방법                                                                          | 결과 |
| ------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                              | `pnpm lint`(steiger), import 검색                                                  |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                               | 같음                                                                               |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다(`@/shared/lib/time`)         | import 검색                                                                        |      |
| FSD    | 제품 레이어에 `useEffect`·타이머가 없다(타이머는 `shared/lib`에만)        | `grep -n "setInterval\|setTimeout\|useEffect" src/pages src/features src/entities` |      |
| 디자인 | 의미 토큰만 쓴다                                                          | diff의 class 검색                                                                  |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                           | Playwright 1440 라이트·390 다크 스크린샷                                           |      |
| 접근성 | 배지 누르는 곳 24px 이상, 글자 대비(`text-caption text-muted-foreground`) | 배지 높이 측정, 1.5 대비표                                                         |      |
| 접근성 | 말줄임된 제목이 낭독 이름에는 전체로 남는다                               | 통합 테스트 이름, 코드(`truncate`는 CSS)                                           |      |
| 상태   | 진행 중·답변 중(새로고침)·오류 뒤에 초가 남지 않는다                      | 코드(`StreamStatus`가 null이면 초도 없음), 통합 테스트(답 뒤 `· N초` 없음)         |      |
| 보안   | 새 의존성 없음                                                            | `package.json` diff                                                                |      |
| 보안   | 비밀값 없음                                                               | diff 검색                                                                          |      |
| TDD    | RED 테스트가 계획의 동작을 확인한다                                       | `796ea6a` diff 읽기                                                                |      |
| TDD    | RED 실패 이유가 바라던 것이다                                             | RED 시점 `pnpm test` 기록(10개 실패, 없는 파일 2), CI 검사 8                       |      |
| TDD    | 경계 사례(0초, 시계가 앞, 거꾸로 시각, 이전 페이지)                       | 테스트 파일 읽기                                                                   |      |

### 1.4 이번 변경에서 특히 볼 것

- **304가 정말 오는가.** `cache: 'no-cache'`는 BE에 조건부 요청(If-None-Match)을 보낸다. BE `raw`는 Starlette `FileResponse`라 ETag는 주지만, 조건부 요청에 304를 주는지는 모른다. 안 주면 PDF를 열 때마다(페이지를 새로 열고 처음 한 번, TanStack Query는 메모리에 둔다) 전체를 다시 받는다. 실제 BE에서 본다.
- **`useSyncExternalStore`의 snapshot.** `read`가 부를 때마다 `Date.now()`를 계산한다. 같은 렌더 안 두 번 부를 때 초 경계를 넘으면 값이 달라 React가 다시 그린다. 경고("getSnapshot should be cached")나 무한 렌더가 없는지 테스트 로그와 브라우저 콘솔에서 본다.
- **새로고침 뒤 답변 중**(`is_answering`): 마지막 질문 `created_at`부터 세는 경로는 통합 테스트가 없다. 목(`startPendingRun`)에서 보내는 중에 새로고침해 초가 이어지는지 Playwright로 본다.
- **되묻기 답**: 선택지 아래에 "응답 N초"가 놓이는지, 선택지를 고른 다음 답도 바로 앞 질문(고른 선택지)과 재는지.
- **nginx `add_header`**: `/api/`에 `add_header`를 넣으면서 server의 보안 헤더 상속이 끊긴다. 셋을 다시 적었는지, SSE 응답에도 문제없는지(BE가 SSE에 `Cache-Control`을 주면 그대로).
- **요약 보기 quote의 스크롤**: 요약 보기에서 PDF 보기로 갔다 오면 quote가 다시 그려져 스크롤 자리가 quote 높이만큼 어긋나는지.
- 배지 `max-w-56`이 좁은 화면 안쪽 폭보다 작아 배지가 줄 밖으로 나가지 않는지(390).

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
