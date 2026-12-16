# Phase 06: BE API 계약 v2 반영

- 상태: 승인됨
- 선행 phase: [04 BE API 계약에 맞춘 대화 흐름](04-conversation-api.md) (완료)
- 관련 이슈: #14
- 브랜치: `feat/14-contract-v2`
- 계획 커밋: (승인 후 이 문서만 커밋·푸시한 해시)
- 구현 커밋: (구현 완료 후 커밋 해시)
- 리뷰 문서: [06-contract-v2-review.md](../reviews/06-contract-v2-review.md)

## 목표

FE를 BE API 계약 **Draft v2**에 맞춘다. 이 phase가 끝나면 다음이 된다.

- 키 형식, 이벤트, 지난 메시지 응답이 v2와 같다.
- 답변 중 새로고침해도 "답변을 만드는 중"이 보이고, 끝나면 답이 나타난다.
- 답 없이 끝난 질문에는 재시도 버튼만 보인다.

답변 렌더링(Markdown, 출처, 선택지 버튼)은 phase 07이다.

## 배경

- BE가 FE 리뷰를 모두 반영해 Draft v2를 올렸다: `team2-rfp-insight` PR #9, 커밋 `00933cb`. FE가 승인했다(def-uk, 2026-12-16). PR은 아직 머지 전이다.
- v1(phase 04)과 다른 점:

  | 항목          | v1 (지금 FE)                         | v2                                                                                                 |
  | ------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------- |
  | JSON 키       | kebab-case                           | snake_case (`message_id`, `conversation_id`, `has_more`)                                           |
  | `accepted`    | FE 제안, 올 수도 있음                | 항상 첫 이벤트. data는 저장된 사용자 메시지                                                        |
  | `status.step` | 올 수도 있음                         | 항상. 7종(`analyze` `find` `summary` `search` `calculate` `answer` `verify`), 순서 없음, 반복 가능 |
  | 9번 응답      | `messages`, `has-more`               | `is_answering` 추가. `true`면 잠시 뒤 다시 조회                                                    |
  | 끊김          | 미정                                 | run은 끝까지 돌고 저장한다. 잠금(409)은 run이 끝나야 풀린다                                        |
  | 다시 보내기   | 미정 (같은 질문이 또 저장될 수 있음) | 같은 `content`로 다시 보내면 새로 저장하지 않고 그 질문(`message_id`)으로 다시 실행                |
  | 질문 상한     | 미정                                 | 4,000자. 넘으면 422 "질문은 4,000자까지 보낼 수 있습니다." FE는 숫자를 고정하지 않는다             |
  | PDF 뷰어      | 미정                                 | 브라우저 내장 뷰어 `#page=N` (phase 07에서 씀)                                                     |

- FE가 승인 코멘트에서 정한 것: **답 없이 끝난 질문은 따로 표시하지 않고, 마지막 메시지일 때만 재시도 버튼을 띄운다.** 그래서 지금의 "답을 받지 못한 질문입니다." 문구를 없앤다.
- 사용자 결정 (2026-12-16): 계약 v2 반영(06)과 답변 렌더링(07)을 나눈다.
- 회의 결정: Claude는 팀 회의록(Notion)을 읽을 수 없다. 계약 PR과 리뷰 코멘트를 기준으로 했다.

## 범위

### 하는 것

1. **snake_case**: `entities/conversation`의 Dto와 경계 변환(`map-dto.ts`)을 v2 키로 바꾼다. 화면용 타입(camelCase)은 그대로라 화면 코드는 바뀌지 않는다.
2. **`is_answering`**
   - `MessagePage`에 `isAnswering`을 더한다.
   - 메시지 쿼리는 `isAnswering`이 `true`이고 이 화면에서 보내는 중이 아니면 2초마다 다시 받는다.
   - 그동안 진행 문구 자리에 "답변을 만드는 중입니다"(`role="status"`)를 보이고 질문창을 막는다.
3. **다시 묻기 (v2 재시도 규칙)**
   - `sendMessage`에 `retry`를 더한다. 같은 질문을 다시 보낼 때는 임시 질문을 붙이지 않는다. BE가 기존 질문으로 `accepted`를 보낸다.
   - `accepted`로 받은 메시지가 이미 캐시에 있으면(같은 `message_id`) 겹치지 않게 하나만 남긴다.
4. **답 없이 끝난 질문의 표시**
   - 마지막 메시지가 사용자 질문이고, 보내는 중도 답변 중(`is_answering`)도 아니면 재시도 버튼만 보인다. 문구는 없다.
   - 스트림 도중 `AGENT_FAILED`가 오면 지금처럼 BE 문구와 "다시 묻기"를 보인다. 이 상태는 새로고침하면 위의 "재시도 버튼만"이 된다.
5. **목 API를 v2대로**
   - snake_case, `accepted` 항상, `status`에 `step` 항상, 9번 `is_answering`.
   - 같은 질문 다시 보내기는 새로 저장하지 않는다.
   - 4,000자를 넘으면 422 Case 19 문구.
   - 시나리오 정리:
     - `proposal`을 지운다(이제 기본 동작이다).
     - `ask-invalid`를 지운다(진짜 4,000자 규칙으로 대신한다).
     - `answering`을 더한다. 스트림이 `accepted` 뒤 바로 끊기고, run은 뒤에서 이어져 몇 초 뒤 답이 저장된다. 새로고침 중 답변을 흉내 낸다.
6. **문서**
   - `architecture.md` 3장: 계약 v2 표, `is_answering`, 재시도, 시나리오. "BE와 합의할 것"을 v2 체크리스트로 갱신한다.
   - `design-system.md` 4.8: 재시도 버튼만, 답변 중 표시.

### 하지 않는 것

- 답변 렌더링(Markdown·표, 출처 카드·인용, 선택지 버튼, abstain, 이전 메시지 더 보기, PDF 링크): phase 07.
- `step`을 화면에 따로 그리기(아이콘, 진행률): 순서가 없고 반복돼서 진행률은 맞지 않다. 문구만 보인다. 필요하면 phase 07 이후.
- 로그인(`INVALID_CREDENTIALS` 처리 포함): 뒤 phase.
- M2의 8·9번 공백 처리: 실제 BE 연동 phase.

## 설계

### 화면 (바뀌는 곳만)

```
① 답 없이 끝난 질문 (새로고침 뒤, 마지막 메시지가 질문)
                    ┌──────────────────────────┐
                    │ 평가 배점표 보여줘          │
                    └──────────────────────────┘
                                     [ 다시 묻기 ]   ← 문구 없이 버튼만, 말풍선 아래 오른쪽

② 답변 중 새로고침 (is_answering: true)
                    ┌──────────────────────────┐
                    │ 유지보수 조건 알려줘        │
                    └──────────────────────────┘
● 답변을 만드는 중입니다                            ← 틸, role="status". 2초마다 다시 조회
┌──────────────────────────────────────── [↑]┐    ← 질문창은 막힘(aria-disabled)
└────────────────────────────────────────────┘

③ 스트림 도중 AGENT_FAILED (지금과 같음)
┌──────────────────────────────────────────┐
│ 답변을 만들지 못했습니다. 다시 시도해 주세요. │     ← bg-muted 상자, role="alert"
│ [ 다시 묻기 ]                              │
└──────────────────────────────────────────┘
```

- ①의 버튼은 `outline` `sm`이고, 내 질문 말풍선에 붙여 오른쪽에 둔다(재시도 대상이 그 질문이라서).
- ②는 지금 진행 문구(`StreamStatus`)와 같은 모양이다. 문구만 고정이다.

### FSD 배치

| 레이어   | 슬라이스·세그먼트 | 만들거나 바꿀 것                                                                  |
| -------- | ----------------- | --------------------------------------------------------------------------------- |
| entities | `conversation`    | Dto snake_case, `isAnswering`, `messagesRefetchInterval`(폴링 판단)               |
| features | `ask-question`    | `sendMessage`의 `retry`, `accepted` 중복 제거                                     |
| pages    | `conversation`    | 재시도 버튼만(①), 답변 중 표시와 질문창 막기(②)                                   |
| app      | `mocks`           | v2 키·이벤트, `is_answering`, 같은 질문 재사용, 4,000자 422, 시나리오 `answering` |

### 새 의존성

없음.

## 테스트 계획

| 바꿀 동작                                                                                                           | 테스트 파일                                                  | RED에서 실패할 이유        |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------- |
| 경계 변환이 snake_case를 읽는다. `is_answering` → `isAnswering`                                                     | `src/entities/conversation/model/map-dto.test.ts`            | 지금은 kebab-case를 읽는다 |
| 목록·메시지·대화 만들기가 v2 응답을 읽는다. 폴링 판단: `isAnswering`이면 2000, 아니면 `false`                       | `src/entities/conversation/api/conversation-queries.test.ts` | 키가 다르고 함수가 없다    |
| `sendMessage`: v2 스트림(accepted·step 항상)을 처리한다. `retry`면 임시 질문을 붙이지 않고, 같은 id는 하나만 남긴다 | `src/features/ask-question/model/send-message.test.ts`       | 키가 다르고 `retry`가 없다 |

- 통합 테스트(`app/app-flow.test.tsx`)
  - `proposal`·`ask-invalid` 테스트를 기본 흐름과 4,001자 422로 바꾼다.
  - 더하는 것:
    - `answering`: 새로고침 뒤 "답변을 만드는 중입니다" → 답, 질문창이 막혔다 풀림
    - `agent-fail` 뒤 새로고침: 재시도 버튼만(문구 없음)
    - 다시 묻기를 해도 질문 말풍선이 하나

## 작업 단계

- [ ] 1. `entities/conversation`: snake_case Dto·변환, `isAnswering`, `messagesRefetchInterval` (테스트 먼저)
- [ ] 2. `features/ask-question`: v2 스트림, `retry`, 중복 제거 (테스트 먼저)
- [ ] 3. 목: v2 키·이벤트, `is_answering`, 같은 질문 재사용, 4,000자, 시나리오 정리와 `answering`
- [ ] 4. `pages/conversation`: 재시도 버튼만, 답변 중 표시·질문창 막기, 메시지 폴링
- [ ] 5. 통합 테스트 고치고 더하기
- [ ] 6. 문서: `architecture.md` 3장, `design-system.md` 4.8
- [ ] 7. `pnpm format:check`, `lint`, `typecheck`, `build`, `test`, `test:scripts`, `check:process` 통과

## 완료 기준

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [ ] `entities/conversation`의 Dto와 목이 v2 키(snake_case)를 쓴다. kebab-case 키가 `src`에 없다.
- [ ] 목 기본 흐름에서 `accepted`와 `step`이 항상 오고, 화면 결과는 phase 04와 같다.
- [ ] `answering`: 답변 중 새로고침하면 "답변을 만드는 중입니다"가 보이고 질문창이 막히며, 답이 저장되면 다시 받아 답이 보이고 질문창이 풀린다.
- [ ] 답 없이 끝난 질문(마지막 메시지)에는 문구 없이 재시도 버튼만 보이고, 누르면 같은 질문으로 답을 받는다. 질문 말풍선은 하나다.
- [ ] 4,001자 질문은 "질문을 보내지 못했습니다. 질문은 4,000자까지 보낼 수 있습니다."가 보이고 질문이 남는다. FE 코드에 4,000이라는 숫자가 없다(목 제외).
- [ ] `docs/architecture.md`가 v2 계약, `is_answering`, 재시도 규칙, 시나리오를 설명한다.
- [ ] 새 의존성이 없다.

## 위험과 열린 질문

1. **계약 v2도 PR 머지 전이다.** 다시 바뀌면 `entities/conversation`과 목만 고친다.
2. **폴링 간격 2초**는 FE가 정했다. 계약은 "잠시 뒤 다시 조회"라고만 한다. 실제 답변 시간을 보고 조정한다.
3. **재시도와 `accepted` 중복**: v2는 같은 `content`면 기존 질문을 다시 쓴다. FE가 질문을 손으로 고쳐 다시 보내면(내용이 다르면) 새 질문이 되고, 앞의 답 없는 질문은 그대로 남는다. 승인 코멘트대로 FE는 마지막 메시지일 때만 재시도 버튼을 띄우므로, 남은 질문에는 버튼이 없다.
4. **M2 실제 BE에는 9번이 없다(M3).** `is_answering` 폴링은 9번이 생긴 뒤에야 실제로 동작한다. 그 전까지는 목에서만 확인한다.

## 변경 기록

- 2026-12-16: 작성
