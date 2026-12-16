# Phase 01: 회의록 게이트(Confluence) 제거

- 상태: 완료
- 선행 phase: 없음
- 관련 이슈: #4
- 브랜치: `setup/4-remove-meeting-gate`
- 계획 커밋: `80106cd`
- 구현 커밋: `0369b74`
- 리뷰 문서: [01-remove-meeting-gate-review.md](../reviews/01-remove-meeting-gate-review.md)

## 목표

Confluence 회의록을 읽어야 Claude가 phase 문서를 쓸 수 있게 막는 훅을 없앤다. phase 문서를 쓰기 전에 최신 회의 결정을 확인하라는 규칙은 `CLAUDE.md`에 글로만 남긴다.

## 배경

- 초기 세팅(#1, PR #2)에서 diegesis-labs/FE의 Confluence 게이트(`.claude/hooks/confluence-gate.mjs`)를 그대로 가져왔다.
- 연결된 Atlassian 사이트에는 Diegesis 스페이스만 있다. team2 스페이스는 없다. 그래서 게이트가 찾으라고 안내하는 `TEAM2` 스페이스를 읽을 수 없다. 이 phase 문서를 쓸 수 있었던 것도 관련 없는 Diegesis 회의록을 읽어서다. 게이트가 확인하려는 것을 확인하지 못한다.
- team2 회의록은 Notion "Project 2 — RFP RAG" 페이지에 있다. 그런데 그 워크스페이스에는 게스트로 들어가 있어서, Notion 커넥터(멤버인 워크스페이스만 연결됨)로 Claude가 읽을 수 없다. 2026-12-16 확인: `notion-fetch`가 `object_not_found`를 돌려준다.
- 게이트를 Notion으로 옮기는 것, 회의 요약을 레포 `docs/meetings/`로 옮기는 것도 검토했다. 사용자가 게이트를 없애기로 정했다 (2026-12-16).

## 범위

### 하는 것

- `.claude/hooks/confluence-gate.mjs`와 그 테스트 `scripts/confluence-gate.test.mjs`를 지운다.
- `.claude/settings.json`에서 게이트 훅 두 개를 뺀다.
  - PreToolUse `Edit|Write|MultiEdit|NotebookEdit|Bash` → `confluence-gate.mjs check docs/phases/`
  - PostToolUse `mcp__.*getConfluenceContent` → `confluence-gate.mjs record`
- `CLAUDE.md`를 고친다.
  - "작업 순서 1"의 Confluence 문장은 이렇게 바꾼다: "쓰기 전에 팀 회의록(Notion "Project 2 — RFP RAG")에서 최신 결정(API 계약, 일정, 화면 규칙)을 확인하고 계획에 반영한다. 기계로 검사하지 않는다."
  - "가드레일" 절의 훅 설명과 테스트 목록에서 Confluence를 지운다.
- `docs/guardrails.md`를 고친다.
  - 훅 설명에서 `confluence-gate.mjs`를 지운다.
  - "phase 문서는 회의록을 읽고 쓴다" 행의 강제 수단을 "없음"으로 바꾼다.
  - 훅 테스트 행에서 `confluence-gate.test.mjs`를 지운다.
- `scripts/claude-guard.test.mjs`에 설정 검사 두 개를 더한다.
  - `settings.json`의 훅 명령이 가리키는 `.claude/hooks/*.mjs`는 모두 있어야 한다. 지운 훅이 설정에 남아 모든 도구 호출이 실패하는 일을 막는다.
  - 게이트 훅(`confluence-gate`)이 등록돼 있지 않아야 한다.

### 하지 않는 것

- `guard.mjs`(git·gh 검사, TDD 가드, phase 확인, lint)와 `check-process.mjs`(CI 작업 절차 검사)의 동작은 바꾸지 않는다.
- 회의록을 레포로 옮기거나 Notion을 연결하는 일은 하지 않는다. 나중에 Notion 접근이 생기면 새 phase에서 다시 본다.
- 디자인 시스템 작업은 다음 phase(02)에서 한다.

## 설계

### FSD 배치

해당 없음. `src/`를 바꾸지 않는다.

### API

해당 없음.

### 화면과 상태

해당 없음.

### 새 의존성

없음.

## 테스트 계획

TDD 대상(`src/`의 `.ts`)을 바꾸지 않으므로 CI 검사 7·8의 대상은 아니다. 그래도 설정을 바꾸는 일이라 훅 테스트를 먼저 쓴다.

| 바꿀 동작                                            | 테스트 파일                     | RED에서 실패할 이유                                                                          |
| ---------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| 게이트 훅이 `settings.json`에 등록돼 있지 않다       | `scripts/claude-guard.test.mjs` | 지금은 `confluence-gate.mjs`가 두 곳에 등록돼 있다                                           |
| 훅 명령이 가리키는 `.claude/hooks/*.mjs`가 모두 있다 | `scripts/claude-guard.test.mjs` | RED에서는 통과한다. 지금 동작을 고정하는 테스트다 (구현 중 파일만 지우고 설정을 남기면 실패) |

RED 커밋(`test(claude-hooks): RED — 회의록 게이트 훅이 등록돼 있지 않다`)에는 첫째 테스트를 넣는다. 둘째는 RED 없이 `test(claude-hooks): 훅 명령이 가리키는 파일이 있다`로 따로 커밋한다.

## 작업 단계

- [x] 1. 둘째 테스트(훅 파일 존재)를 더하고 통과를 확인한 뒤 커밋한다.
- [x] 2. 첫째 테스트(게이트 미등록)를 더하고 실패를 확인한 뒤 RED 커밋한다.
- [x] 3. `settings.json`에서 게이트 훅 두 개를 빼고, `confluence-gate.mjs`와 `confluence-gate.test.mjs`를 지운다. 이 커밋을 만들 때 Claude 세션에서는 훅 설정이 바로 바뀌므로, 설정과 파일을 같은 커밋으로 바꾼다.
- [x] 4. `CLAUDE.md`, `docs/guardrails.md`를 고친다.
- [x] 5. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`를 통과시킨다.

## 완료 기준

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] `.claude/settings.json`에 `confluence-gate`가 없고, 레포 전체에서 `confluence-gate`를 가리키는 곳이 없다 (`grep -rn confluence-gate`가 phase·리뷰 문서와 `scripts/claude-guard.test.mjs`의 회귀 테스트 밖에서 비어 있다).
- [x] `CLAUDE.md` "작업 순서 1"이 회의록 위치(Notion)와 "기계로 검사하지 않는다"를 말한다.
- [x] `docs/guardrails.md`의 회의록 규칙 행이 강제 수단 "없음"이다.
- [ ] 새 Claude 세션에서 Confluence를 읽지 않고도 `docs/phases/`에 문서를 쓸 수 있다.

## 위험과 열린 질문

- 회의 결정을 반영했는지는 이제 사람만 본다. 리뷰 문서의 확인 항목으로 남긴다 ("phase 문서가 최신 회의 결정과 맞는가").
- `confluence-gate.mjs`는 상태 파일을 OS 임시 폴더(`claude-confluence-gate/`)에 남겼다. 레포 밖이고 세션별 작은 JSON이라 지우지 않는다.

## 변경 기록

- 2026-12-16: 작성
- 2026-12-16: 완료 기준의 `grep` 예외에 회귀 테스트를 더함. 게이트가 다시 등록되지 않는지 보는 테스트가 그 이름을 검사해야 해서 기준과 충돌했다.
- 2026-12-16: 리뷰 통과. 완료 기준 5(새 세션)는 이 세션에서 확인할 수 없어 phase 02 세션에서 확인한다 (리뷰 3절).
