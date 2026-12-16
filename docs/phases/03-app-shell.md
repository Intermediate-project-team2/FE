# Phase 03: 앱 틀과 첫 화면 (chat UI 1/2)

- 상태: 완료
- 선행 phase: [02 디자인 시스템](02-design-system.md) (완료)
- 관련 이슈: #8
- 브랜치: `feat/8-app-shell`
- 계획 커밋: `d583f15`
- 구현 커밋: `06946ee`
- 리뷰 문서: [03-app-shell-review.md](../reviews/03-app-shell-review.md)

## 목표

Perplexity형 chat UI의 틀을 만든다. 이 phase가 끝나면 다음이 목 API로 동작한다.

- 왼쪽 사이드바에서 대화 기록을 보고 새 질문을 시작한다.
- 첫 화면에서 질문하면 새 대화가 만들어지고 그 대화 화면으로 이동한다.

답변 화면(에이전트 단계, 출처, 인용)은 phase 04에서 만든다.

## 배경

- 사용자 결정 (2026-12-16)
  - 제품 화면은 chat UI이고, 형태는 **Perplexity형**이다. "질문 → 출처 → 답"을 한 단위로 보여 준다. B2G RFP 질의응답은 근거가 중요해서 출처를 앞에 두는 형태가 맞다.
  - 범위가 커서 둘로 나눈다. 03은 앱 틀과 첫 화면, 04는 답변 화면이다.
  - API는 아직 **목(MSW)**으로 둔다.
- 디자인은 phase 02를 따른다. 사람이 하는 동작은 검정, AI가 만든 것은 틸이다. 이 phase에서 틸은 선택된 대화 기록과 포커스 링에만 나온다.
- BE API는 아직 없다. 아래 "API"는 FE가 정한 **가정**이다. `docs/architecture.md` 3장에 BE와 합의할 목록으로 남긴다.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 회의에서 API 계약이나 화면 규칙이 정해졌다면 알려 주고, 이 문서에 반영한다.

## 범위

### 하는 것

1. **앱 틀** (`RootLayout`)
   - 지금의 "위 헤더 + 본문"을 "왼쪽 사이드바 + 본문"으로 바꾼다.
   - 사이드바: 워드마크, "새 질문" 버튼, 대화 기록 목록, 테마 버튼.
   - 모바일(`md` 미만): 위쪽 막대(워드마크, 메뉴 버튼)를 둔다. 메뉴 버튼은 사이드바를 왼쪽 서랍으로 연다. 서랍 안에서 대화를 고르면 서랍이 닫힌다.
   - 지금 위치의 대화는 기록에서 선택 상태(`bg-brand-soft text-brand`, `aria-current="page"`)로 보인다.
2. **첫 화면** (`/`)
   - 가운데 큰 제목("RFP 문서에 무엇이든 물어보세요")과 질문창을 둔다.
   - 그 아래 예시 질문 칩 3개를 둔다. 누르면 그 질문으로 바로 묻는다.
   - phase 02의 디자인 시스템 견본은 지운다.
3. **질문창** (`features/ask-question`)
   - 여러 줄 입력이다(`textarea`, 1~6줄 자동 높이, CSS `field-sizing: content`). 모양은 `Input`과 같은 알약이고, 오른쪽 안에 보내기 버튼(아이콘 원)이 있다.
   - Enter는 보내기, Shift+Enter는 줄바꿈. 한글 조합 중 Enter(`isComposing`)는 보내지 않는다.
   - 앞뒤 공백을 지운다. 빈 질문은 보내지 않고, 보내기 버튼은 `aria-disabled`다.
   - 보내면 새 대화를 만들고 `/threads/:id`로 이동한다. 대화 기록 쿼리를 무효화해 사이드바가 갱신된다.
   - 보내는 중에는 질문창이 `aria-busy`, 버튼이 `aria-disabled`다 (포커스 유지).
   - 실패하면 질문창 아래에 `text-caption text-destructive`로 "질문을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요."를 보인다. 입력한 질문은 남긴다.
   - phase 04의 후속 질문창도 이 컴포넌트를 쓴다.
4. **대화 화면 자리** (`/threads/:threadId`)
   - 대화를 불러와 질문(대화 제목)을 `h1`으로 보인다.
   - 그 아래 "답변 화면은 다음 단계에서 만듭니다." 한 줄을 둔다 (phase 04에서 지움).
   - 불러오는 중에는 뼈대, 없는 대화(404)와 서버 오류에는 `ErrorState`를 보인다.
5. **목 API (MSW)**
   - 아래 API 세 개를 흉내 낸다.
   - 대화 기록은 `localStorage`(`team2-mock-threads`)에 둔다. 새로고침해도 남는다.
   - 시나리오(`localStorage`의 `team2-mock`)로 다음을 고를 수 있다: 빈 기록(`empty`), 목록 오류(`error`), 질문 보내기 오류(`ask-error`).
6. **shadcn 컴포넌트**: `sheet`(모바일 서랍), `skeleton`(뼈대)을 받아 디자인 시스템에 맞게 고친다.
7. **문서**
   - `docs/architecture.md` 3장: API 가정, BE와 합의할 것, 목 시나리오.
   - `docs/design-system.md`: 4.8 "앱 틀과 질문창" 규칙.

### 하지 않는 것

- 답변 화면: 에이전트 단계, 출처 카드, 인용 번호, 답변 파싱, 폴링, 후속·관련 질문, 턴 실패. 모두 phase 04에서 한다.
- 문서 업로드와 문서함, 로그인, 대화 삭제·이름 바꾸기.
- 사이드바 접기(데스크톱). 필요해지면 나중에 한다.

## 설계

### 화면 구조

```
데스크톱 (md 이상)                         모바일 (md 미만)
┌──────────────┬──────────────────────┐   ┌──────────────────────┐
│ team2        │                      │   │ ☰  team2             │
│ [+ 새 질문]  │  RFP 문서에 무엇이든  │   ├──────────────────────┤
│              │    물어보세요         │   │  RFP 문서에 무엇이든  │
│ 최근         │ ┌──────────────── ↑┐ │   │    물어보세요         │
│  기술 평가…  │ └──────────────────┘ │   │ ┌────────────── ↑┐   │
│  사업 예산…  │  (예시1)(예시2)(예시3)│   │ └────────────────┘   │
│              │                      │   │  (예시1)(예시2)…      │
│ [테마]       │                      │   └──────────────────────┘
└──────────────┴──────────────────────┘
 사이드바 256px  본문: 최대 768px
```

- 사이드바: 너비 256px(`w-64`), 바탕 `bg-muted`, 오른쪽 경계 없음. 면 색 차이로 나눈다. 화면 높이 전체를 쓰고, 기록 목록만 스크롤된다.
- 본문: 최대 768px(`max-w-192`), 가운데 정렬. 첫 화면은 질문창이 화면 세로 가운데보다 조금 위에 온다.
- 예시 질문 칩: `secondary` 알약(높이 36px, `text-label`). 원본 category-chip 모양이다.
- 대화 기록 항목: 높이 36px, `rounded-full`, 글자 `text-label`, 한 줄 말줄임. hover는 `bg-accent`, 선택은 `bg-brand-soft text-brand`.

### 라우트

| 경로                 | 화면               | 슬라이스          |
| -------------------- | ------------------ | ----------------- |
| `/`                  | 첫 화면            | `pages/home`      |
| `/threads/:threadId` | 대화 화면 (자리만) | `pages/thread`    |
| `*`                  | 404                | `pages/not-found` |

### API (가정, 목으로 구현)

| 메서드·경로                  | 요청                   | 응답                                   |
| ---------------------------- | ---------------------- | -------------------------------------- |
| `GET /api/threads`           | –                      | `{ threads: ThreadSummary[] }` 최근 순 |
| `POST /api/threads`          | `{ question: string }` | `201 { id, title }`                    |
| `GET /api/threads/:threadId` | –                      | `Thread`. 없으면 `404 NOT_FOUND`       |

```ts
type ThreadSummary = { id: string; title: string; updated_at: string }
// phase 03에서는 id와 title만 쓴다. 턴(질문-답 묶음)은 phase 04에서 정한다.
type Thread = { id: string; title: string; created_at: string; updated_at: string }
```

- 대화 제목은 첫 질문이다(BE가 정한다고 가정). 질문 길이 제한은 목에서 1000자로 두고, 넘으면 `400`이다.
- 필드 이름은 snake_case를 가정했다. BE와 합의하면 바꾼다.

### FSD 배치

| 레이어   | 슬라이스·세그먼트      | 만들거나 바꿀 것                                                               |
| -------- | ---------------------- | ------------------------------------------------------------------------------ |
| app      | layouts, router, mocks | `RootLayout`을 앱 틀로. `/threads/:threadId` 라우트. 목 핸들러·저장소·시나리오 |
| pages    | `home`                 | 첫 화면: 제목, 질문창, 예시 질문 (견본 삭제)                                   |
| pages    | `thread`               | 대화 화면 자리: 제목 `h1`, 뼈대, 오류                                          |
| widgets  | `app-sidebar`          | 데스크톱 사이드바, 모바일 위쪽 막대와 서랍                                     |
| widgets  | `header`               | 지운다. 워드마크와 테마 버튼은 `app-sidebar`로 옮긴다                          |
| features | `ask-question`         | 질문창 UI, 질문 정리(`normalizeQuestion`), 새 대화 mutation                    |
| entities | `thread`               | 타입, 쿼리 키, `threadListQuery`, `threadQuery`, `createThread`, 기록 항목 UI  |
| shared   | `ui`                   | `sheet`, `skeleton` (shadcn)                                                   |
| shared   | `config/routes`        | `routes.thread(id)`                                                            |

- 서랍을 닫는 동작: 서랍 안 링크를 누르면 닫는다. Effect 없이 `Sheet`의 `open` 상태를 링크 `onClick`에서 바꾼다.

### 화면과 상태

| 상황               | 보여 줄 것                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------- |
| 기록 불러오는 중   | 기록 자리에 뼈대 3줄 (`aria-hidden`) + "대화 기록을 불러오는 중" `role="status"` (`sr-only`) |
| 기록 비었음        | "아직 질문이 없습니다" (`text-caption text-muted-foreground`)                                |
| 기록 불러오기 실패 | "대화 기록을 불러오지 못했습니다" + "다시 시도" (작은 `ghost` 버튼)                          |
| 질문 빈 칸         | 보내기 `aria-disabled`, Enter 무시                                                           |
| 질문 보내는 중     | 질문창 `aria-busy`, 버튼 `aria-disabled`                                                     |
| 질문 보내기 실패   | 질문창 아래 오류 문장, 질문은 남김                                                           |
| 대화 불러오는 중   | 제목 한 줄 뼈대 + `role="status"`                                                            |
| 없는 대화          | `ErrorState` (`notFound: '대화를 찾을 수 없습니다'`) + "새 질문" 링크                        |
| 대화 불러오기 실패 | `ErrorState` (`failed: '대화를 불러오지 못했습니다'`) + 다시 시도                            |

- 접근성
  - 사이드바는 `nav`(`aria-label="대화 기록"`)다.
  - 모바일 메뉴 버튼은 `aria-label="메뉴 열기"`이고, 서랍은 Radix Dialog라 포커스 가두기와 Esc 닫기가 된다.
  - 질문창은 `label`(`sr-only`, "질문")이 있다.
  - 예시 질문 칩은 버튼이다.

### 새 의존성

없음. `sheet`는 이미 있는 `radix-ui`의 Dialog를 쓰고, `skeleton`은 코드만이다. `pnpm exec shadcn add sheet skeleton` 뒤 `package.json`이 바뀌지 않았는지 확인한다.

## 테스트 계획

TDD 대상(`src/`의 `.ts`)마다 테스트를 먼저 쓰고 RED 커밋한다. BE 응답은 `vi.stubGlobal('fetch', …)`로 만든다.

| 바꿀 동작                                                                                           | 테스트 파일                                                  | RED에서 실패할 이유 |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------- |
| 쿼리 키, `threadListQuery`·`threadQuery`·`createThread`가 부르는 경로·메서드·본문, 응답 그대로 반환 | `src/entities/thread/api/thread-queries.test.ts`             | 모듈이 없다         |
| 질문 정리: 앞뒤 공백 제거, 빈 질문은 `null`, 1000자 넘으면 `null`                                   | `src/features/ask-question/model/normalize-question.test.ts` | 함수가 없다         |
| 보내기 판단: Enter는 보냄, Shift+Enter·조합 중 Enter는 안 보냄                                      | `src/features/ask-question/lib/submit-key.test.ts`           | 함수가 없다         |
| `routes.thread(id)`가 id를 인코딩한다                                                               | (`shared/config`는 TDD 예외라 테스트 없음)                   | –                   |

- `.tsx` 화면은 TDD 대상이 아니다. 리뷰에서 목 API로 흐름을 직접 확인한다: 첫 화면 질문 → 이동 → 기록 갱신, 예시 질문, 시나리오 3개, 모바일 서랍, 키보드.

## 작업 단계

- [x] 1. `entities/thread`: 타입, 쿼리 키, 쿼리 (테스트 먼저)
- [x] 2. 목 API: 핸들러 3개, `localStorage` 저장소, 시나리오
- [x] 3. `features/ask-question`: `normalizeQuestion`, 보내기 키 판단 (테스트 먼저), 질문창 UI, 새 대화 mutation
- [x] 4. shadcn `sheet`·`skeleton`을 받아 디자인 시스템에 맞게 고침 (`cn` import, 모서리, 그림자, 포커스)
- [x] 5. `widgets/app-sidebar`: 데스크톱 사이드바, 모바일 막대·서랍. `widgets/header` 삭제
- [x] 6. `RootLayout` 앱 틀, 라우트, `pages/home`(견본 삭제), `pages/thread`(자리)
- [x] 7. 문서: `architecture.md` 3장, `design-system.md` 4.8
- [x] 8. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] 목 API로: 첫 화면에서 질문하면 `/threads/:id`로 이동하고 제목이 보이며, 사이드바 기록 맨 위에 그 대화가 선택 상태로 생긴다.
- [x] 예시 질문 칩을 누르면 같은 흐름이 된다.
- [x] Enter로 보내고, Shift+Enter로 줄을 바꾸고, 한글 조합 중 Enter로는 보내지지 않는다. 빈 질문은 보내지지 않는다.
- [x] 시나리오 `empty`·`error`·`ask-error`, 없는 대화(`/threads/nope`)가 "화면과 상태" 표대로 보인다.
- [ ] 모바일 폭(390px)에서 메뉴 버튼으로 서랍이 열리고, Esc나 대화 선택으로 닫힌다.
- [x] 키보드만으로 새 질문, 기록 이동, 질문 보내기가 된다.
- [x] 틸은 선택된 기록 항목과 포커스 링에만 쓰인다.
- [x] `docs/architecture.md` 3장에 API 가정, BE와 합의할 것, 목 시나리오가 있다.
- [x] 새 의존성이 없다.

## 위험과 열린 질문

1. **API는 가정이다.** BE와 합의하면 타입과 목을 바꿔야 한다. 바뀌는 곳을 `entities/thread`와 `app/mocks`로 모은다.
2. **대화 기록의 주인**: 로그인이 없다. BE가 브라우저·세션을 어떻게 구분할지 정해야 한다. 목에서는 `localStorage`에 둔다.
3. **질문창 높이**: `field-sizing: content`는 Safari 18.2부터 된다. 안 되는 브라우저에서는 2줄 고정 높이로 보인다. 기능에는 문제없다.
4. **phase 04와의 경계**: 대화 화면은 자리만 있어서, 질문 후 답이 안 보이는 상태로 머지된다. phase 04가 바로 이어서 채운다.

## 변경 기록

- 2026-12-16: 작성. 처음에는 chat UI 전체를 한 phase로 썼다가 사용자 요청으로 앱 틀·첫 화면(03)과 답변 화면(04)으로 나눴다.
- 2026-12-16: 구현. 계획에 없던 앱 흐름 통합 테스트(`src/app/app-flow.test.tsx`, 실제 라우터 + MSW node)를 더했다. 이 환경에서 브라우저로 화면을 볼 수 없어서, 완료 기준의 흐름·시나리오를 자동으로 확인하려고.
- 2026-12-16: 리뷰 통과 (수정 후). 모바일 서랍·다크 화면은 브라우저 확인 대신 코드·통합 테스트·대비 계산으로 대신 확인했다. 브라우저 확인은 못 해서 완료 기준 6은 체크하지 않았다 (리뷰 3절).
