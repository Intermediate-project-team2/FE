# Review 22: 출처 배지, 원문 캐시, 응답 시간

- 대상 phase: [22-citation-badges-elapsed.md](../phases/22-citation-badges-elapsed.md)
- 리뷰 대상: 브랜치 `feat/50-citation-badges-elapsed`, 기준 커밋 `222257a` (phase의 구현 커밋)
- 리뷰 계획 커밋: `b52f863`
- 작성일: 2026-12-30
- 결과: 수정 후 통과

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

| #   | 완료 기준                                                                                                         | 확인 방법                                                                                                    | 결과                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | format:check, lint, typecheck, build, test, test:scripts, check:process 통과                                      | 명령 실행. `check:process --body-file <PR 설명>`                                                             | 통과. format:check, lint(steiger·가드레일 57), typecheck, build, test 344, test:scripts 212. `check:process --body-file pr22.md` 8개 통과(리뷰 결과 커밋 뒤 다시 돌림)                                                                                            |
| 2   | 배지로 보이고 1440에서 6개가 세 줄 안, 390에서 화면 밖으로 나가지 않는다                                          | 목 Playwright(scratchpad `pw/p22.mjs`, 6개 출처 대화를 목 저장소에 넣음): 배지 top 개수, `scrollWidth`       | 통과(기준을 "세 줄"로 고친 뒤, phase 변경 기록). 1440: 배지 top 3개, `scrollWidth` 넘침 없음. 1280도 세 줄. 390: 한 줄에 하나씩 여섯 줄, 넘침 없음(스크린샷 `p22-*-badges.png`)                                                                                   |
| 3   | 배지 주소가 phase 21과 같고 이름은 "출처 1: 제목 · 12쪽", 키보드로 열고 닫으면 포커스가 그 출처의 링크로 돌아온다 | 통합 테스트(이름·`href`), Playwright 키보드 Enter → 닫기 → `activeElement`                                   | 통과. 통합 테스트: 이름 "출처 1: 스마트 가로등 통합관제 · 12쪽", `href`가 본문 알약과 같다. Playwright 1440·1280·390: 첫 배지에 Enter → 닫기(버튼 Enter, 좁으면 Esc) → 포커스가 본문 알약 "1"(같은 출처의 첫 링크, phase 08부터 같은 동작)                        |
| 4   | 공고 출처를 열면 요약 보기 맨 위에 quote, 고객사 출처 패널은 phase 21과 같다                                      | 통합 테스트(새 테스트, phase 21 테스트 그대로 통과), 스크린샷                                                | 통과. 새 통합 테스트(배지로 열면 요약 보기에 `“사업예산…”`이 보임), phase 21 고객사 테스트 5개 그대로 통과. 스크린샷 `p22-1440-light-panel.png`: 요약 보기 맨 위 quote 한 줄                                                                                      |
| 5   | PDF 요청이 `no-cache`이고, 같은 PDF를 다시 열면 304다                                                             | 단위 테스트(`client.test.ts`), 실제 BE(배포본 터널 또는 로컬 BE develop)에서 같은 PDF 두 번 요청의 상태·크기 | 일부 실패. `no-cache`는 단위 테스트로 확인. 304는 오지 않는다: BE `raw`는 Starlette `FileResponse`라 ETag는 주지만 `If-None-Match`를 보지 않는다(BE와 같은 Starlette 1.11.2로 재현: 다시 물어도 200 전체). 발견 1                                                 |
| 6   | nginx를 거친 `/api` 응답 중 `Cache-Control` 없는 것에 `no-cache`                                                  | 로컬 컨테이너(같은 nginx 이미지 + 가짜 BE): 없는 경우·있는 경우·보안 헤더                                    | 통과. 로컬 컨테이너(`nginx-unprivileged:1.30.6-alpine` + 가짜 BE): 헤더 없는 응답에 `Cache-Control: no-cache`, BE가 `private, max-age=60`을 주면 그대로 하나만, `X-Content-Type-Options`·`Referrer-Policy`·`X-Frame-Options` 유지. 확인 뒤 컨테이너·네트워크 지움 |
| 7   | 진행 문구 뒤 초가 1초마다 늘고, 낭독기는 초를 매번 읽지 않는다                                                    | 통합 테스트(`· 1초`, status에 '초' 없음), 단위 테스트(가짜 타이머), Playwright 스크린샷                      | 통과. 통합 테스트(`· 1초`, status 글자에 "초" 없음, 답 뒤 사라짐), 단위 테스트 5개(가짜 타이머: 1초마다, 지난 시각, null이면 타이머 없음, 시계가 앞이면 0, 치움). Playwright: "● 공고를 찾는 중입니다 · 2초"                                                      |
| 8   | "응답 N초"가 새로 받은 답과 새로고침 뒤 지난 답에 모두 보인다                                                     | 통합 테스트(지난 답 `응답 5초`), Playwright(새 답 뒤 두 답 모두, 새로고침 뒤)                                | 통과. 통합 테스트(지난 답 "응답 5초"). Playwright: 저장된 답 "응답 47초"와 새로 받은 답 "응답 8초"가 함께, 되묻기 답과 고른 뒤 답에도 보임(목은 같은 초라 "1초 미만")                                                                                             |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                 | 확인 방법                                                                          | 결과                                                                                                                                                                                                          |
| ------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                              | `pnpm lint`(steiger), import 검색                                                  | 통과. steiger 문제 없음. 새 import는 pages → `@/shared/lib/time`, features·entities 변경은 타입·값뿐                                                                                                          |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                               | 같음                                                                               | 통과. 새 슬라이스 간 import 없음                                                                                                                                                                              |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다(`@/shared/lib/time`)         | import 검색                                                                        | 통과. `@/shared/lib/time`(index.ts) 사용                                                                                                                                                                      |
| FSD    | 제품 레이어에 `useEffect`·타이머가 없다(타이머는 `shared/lib`에만)        | `grep -n "setInterval\|setTimeout\|useEffect" src/pages src/features src/entities` | 통과. pages·features·entities·widgets에 `setInterval`·`setTimeout`·`useEffect` 없음(grep). 타이머는 `shared/lib/time`에만                                                                                     |
| 디자인 | 의미 토큰만 쓴다                                                          | diff의 class 검색                                                                  | 통과. `border-border`, `bg-background`, `bg-secondary`, `text-muted-foreground`, `text-brand`뿐                                                                                                               |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                           | Playwright 1440 라이트·390 다크 스크린샷                                           | 통과. 1440 라이트, 390 다크 스크린샷에서 배지 테두리·글자·알약이 보임                                                                                                                                         |
| 접근성 | 배지 누르는 곳 24px 이상, 글자 대비(`text-caption text-muted-foreground`) | 배지 높이 측정, 1.5 대비표                                                         | 통과. 배지 높이 30.9px(1440). 글자는 기존 `text-muted-foreground`·`text-brand` 조합이라 1.5 대비표 안                                                                                                         |
| 접근성 | 말줄임된 제목이 낭독 이름에는 전체로 남는다                               | 통합 테스트 이름, 코드(`truncate`는 CSS)                                           | 통과. `truncate`는 CSS라 글자가 그대로고, Playwright·통합 테스트의 이름이 전체 제목                                                                                                                           |
| 상태   | 진행 중·답변 중(새로고침)·오류 뒤에 초가 남지 않는다                      | 코드(`StreamStatus`가 null이면 초도 없음), 통합 테스트(답 뒤 `· N초` 없음)         | 통과. `StreamStatus`가 문구가 없으면 초도 그리지 않음(코드). 통합 테스트: 답 뒤 `· N초` 없음. 새로고침 뒤 답변 중은 리뷰에서 통합 테스트 추가(`3566818`)                                                      |
| 보안   | 새 의존성 없음                                                            | `package.json` diff                                                                | 통과. `package.json`·lock 변경 없음                                                                                                                                                                           |
| 보안   | 비밀값 없음                                                               | diff 검색                                                                          | 통과. diff에 비밀값 없음                                                                                                                                                                                      |
| TDD    | RED 테스트가 계획의 동작을 확인한다                                       | `796ea6a` diff 읽기                                                                | 통과. `796ea6a`: 테스트 계획 6줄을 모두 담음(no-cache, 지난 초 훅, startedAt, answer-duration, 배지·요약 quote, 응답 시간·지난 초)                                                                            |
| TDD    | RED 실패 이유가 바라던 것이다                                             | RED 시점 `pnpm test` 기록(10개 실패, 없는 파일 2), CI 검사 8                       | 통과. RED 시점 10개 실패 + 없는 파일 2개: `cache` undefined, `startedAt` 없음, 목록에 quote 있음, "응답 5초"·"· 1초"·요약 quote 없음. 함께 실패한 로그인 테스트 1개는 부하로 인한 시간 초과(따로 돌리면 통과) |
| TDD    | 경계 사례(0초, 시계가 앞, 거꾸로 시각, 이전 페이지)                       | 테스트 파일 읽기                                                                   | 통과. 0초("1초 미만"), 시계가 앞(0), 거꾸로·읽을 수 없는 시각(null), 이전 페이지(null), 시간대가 다른 같은 순간, 60분 넘음                                                                                    |

### 1.4 이번 변경에서 특히 볼 것

- **304가 정말 오는가.** `cache: 'no-cache'`는 BE에 조건부 요청(If-None-Match)을 보낸다. BE `raw`는 Starlette `FileResponse`라 ETag는 주지만, 조건부 요청에 304를 주는지는 모른다. 안 주면 PDF를 열 때마다(페이지를 새로 열고 처음 한 번, TanStack Query는 메모리에 둔다) 전체를 다시 받는다. 실제 BE에서 본다.
- **`useSyncExternalStore`의 snapshot.** `read`가 부를 때마다 `Date.now()`를 계산한다. 같은 렌더 안 두 번 부를 때 초 경계를 넘으면 값이 달라 React가 다시 그린다. 경고("getSnapshot should be cached")나 무한 렌더가 없는지 테스트 로그와 브라우저 콘솔에서 본다.
- **새로고침 뒤 답변 중**(`is_answering`): 마지막 질문 `created_at`부터 세는 경로는 통합 테스트가 없다. 목(`startPendingRun`)에서 보내는 중에 새로고침해 초가 이어지는지 Playwright로 본다.
- **되묻기 답**: 선택지 아래에 "응답 N초"가 놓이는지, 선택지를 고른 다음 답도 바로 앞 질문(고른 선택지)과 재는지.
- **nginx `add_header`**: `/api/`에 `add_header`를 넣으면서 server의 보안 헤더 상속이 끊긴다. 셋을 다시 적었는지, SSE 응답에도 문제없는지(BE가 SSE에 `Cache-Control`을 주면 그대로).
- **요약 보기 quote의 스크롤**: 요약 보기에서 PDF 보기로 갔다 오면 quote가 다시 그려져 스크롤 자리가 quote 높이만큼 어긋나는지.
- 배지 `max-w-56`이 좁은 화면 안쪽 폭보다 작아 배지가 줄 밖으로 나가지 않는지(390).

## 2. 발견 사항

| #   | 심각도 | 위치                                                                                | 내용                                                                                                                                                                                                                                                                                                                     | 조치                                                                                                                                                                                    |
| --- | ------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 중간   | `src/shared/api/client.ts` `getBlob`, BE `src/api/endpoints/documents.py` `get_raw` | 완료 기준 5의 304가 오지 않는다. BE `FileResponse`는 ETag·Last-Modified를 주지만 조건부 요청을 보지 않아, `no-cache`로 다시 물으면 매번 200 전체다. 그래서 PDF를 페이지를 새로 열고 처음 열 때마다(같은 페이지에서는 TanStack Query가 메모리에 둠) 1~2MB를 다시 받는다. 고치기 전에는 받지 않았지만 옛 견본 PDF가 남았다 | 그대로 둠: 옛 PDF가 보이는 것보다 다시 받는 것이 낫다. BE가 `If-None-Match`에 304를 주거나 `Cache-Control: private, max-age=…`를 붙이면 줄어든다. BE 담당에게 알릴 거리(사용자 확인 뒤) |
| 2   | 낮음   | `src/app/app-flow.test.tsx`                                                         | 새로고침 뒤 답변 중(`is_answering`)에 마지막 질문 시각부터 세는 경로에 테스트가 없었다. 목은 새로고침하면 진행 중인 답을 이어 주지 않아 브라우저로 볼 수 없었다                                                                                                                                                          | 고침(`3566818`): 30초 전 질문 + `is_answering: true` 응답으로 "· 3N초"를 확인하는 통합 테스트                                                                                           |
| 3   | 낮음   | `src/pages/conversation/ui/SourcePanel.tsx`                                         | 요약 보기 quote를 요약일 때만 그리는 이유를 "두 번 읽히지 않게"라고 적었는데, 숨은 쪽은 `inert`라 원래 읽히지 않는다                                                                                                                                                                                                     | 고침(`09daae2`): 주석을 "DOM에 같은 글이 둘이 되지 않게"로                                                                                                                              |
| 4   | 낮음   | `SourcePanel` 요약 보기                                                             | 요약 → PDF → 요약으로 돌아오면 quote를 다시 그려서, 남아 있던 스크롤 자리가 quote 높이(한두 줄)만큼 어긋난다                                                                                                                                                                                                             | 그대로 둠: 어긋남이 한두 줄이고, 늘 그려 두면 같은 글이 DOM에 둘이다                                                                                                                    |

## 3. 확인 못 한 것

- 실제 BE를 거친 화면에서 배지·패널·초: 배포본(`localhost:8090` 터널) 탭이 Chrome에서 열리지 않아 목 서버로만 봤다. 304 여부는 BE와 같은 Starlette로 따로 재현했다(발견 1).
- 새로고침 뒤 답변 중의 초: 브라우저로는 못 봤고 통합 테스트로만 확인했다(발견 2).
- 실제 에이전트 답의 응답 시간이 기다린 시간과 맞는지(OpenAI key 없음). BE `created_at`이 질문은 받을 때, 답은 끝날 때 저장된다는 것은 계약 예시(5초 차이)로만 봤다.
- nginx 변경이 VM에 배포된 뒤의 헤더: 배포는 사람이 한다. 로컬 컨테이너로만 확인했다.

## 4. 결론
