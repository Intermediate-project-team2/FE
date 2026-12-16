# Review 01: 회의록 게이트(Confluence) 제거

- 대상 phase: [01-remove-meeting-gate.md](../phases/01-remove-meeting-gate.md)
- 리뷰 대상: 브랜치 `setup/4-remove-meeting-gate`, 기준 커밋 `0369b74` (phase의 구현 커밋)
- 리뷰 계획 커밋: `5c3858e`
- 작성일: 2026-12-16
- 결과: 통과

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 80106cd..0369b74` (7개 파일, +42 −336)

- `.claude/settings.json`: PreToolUse의 `confluence-gate.mjs check`, PostToolUse의 `getConfluenceContent` → `confluence-gate.mjs record` 두 훅을 뺐다.
- `.claude/hooks/confluence-gate.mjs`, `scripts/confluence-gate.test.mjs`: 지웠다.
- `scripts/claude-guard.test.mjs`: 설정 검사 두 개를 더했다 (훅 파일 존재, 게이트 미등록).
- `CLAUDE.md`: "작업 순서 1"의 회의록 문장, "가드레일" 절의 훅 설명과 테스트 목록.
- `docs/guardrails.md`: 훅 설명, 회의록 규칙 행, 훅 테스트 행. 표의 열 너비가 바뀌어 Prettier가 "작업 순서와 Git" 표 전체를 다시 정렬했다. 그래서 diff가 40줄이다.
- 계획과 다른 점: 완료 기준의 `grep` 예외에 회귀 테스트를 더했다 (`d5c2ea5`, phase 변경 기록에 있음).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                  | 확인 방법                                                                                                             | 결과 |
| --- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts` 통과                         | 명령 실행                                                                                                             |      | 통과: lint(가드레일 52개 사례)·typecheck·build·test 5개·test:scripts 188개, `check:process` 통과                       |
| 2   | 설정에 `confluence-gate`가 없고, 회귀 테스트와 phase·리뷰 문서 밖에 `confluence-gate`를 가리키는 곳이 없다 | `grep -rn confluence-gate --exclude-dir=node_modules --exclude-dir=.omc --exclude-dir=phases --exclude-dir=reviews .` |      | 통과: 회귀 테스트 두 줄(`scripts/claude-guard.test.mjs:207-208`)만 나온다. 설정의 훅은 `guard.mjs` bash·edit·lint 셋뿐 |
| 3   | `CLAUDE.md` "작업 순서 1"이 회의록 위치(Notion)와 "기계로 검사하지 않는다"를 말한다                        | `CLAUDE.md` 읽기                                                                                                      |      | 통과: 27행                                                                                                             |
| 4   | `docs/guardrails.md`의 회의록 규칙 행이 강제 수단 "없음"이다                                               | `docs/guardrails.md` 읽기                                                                                             |      | 통과: 69행 "없음 (사람이 확인한다)"                                                                                    |
| 5   | 새 Claude 세션에서 Confluence를 읽지 않고도 `docs/phases/`에 문서를 쓸 수 있다                             | 새 세션에서 `docs/phases/`에 임시 문서 쓰기 시도. 이 세션은 설정을 바꾸기 전에 Confluence를 읽어서 확인이 안 됨       |      | 확인 못 함 (3절). 대신: 설정에 phase 문서 쓰기를 막는 훅이 남아 있지 않음(2번)                                         |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                        | 확인 방법                                         | 결과 |
| ------ | -------------------------------------------------------------------------------- | ------------------------------------------------- | ---- |
| FSD    | `src/`를 바꾸지 않았다                                                           | `git diff --stat 80106cd..0369b74 -- src`         |      | 통과: `src/` 변경 없음                                                                |
| 디자인 | 해당 없음                                                                        | –                                                 |      | 해당 없음                                                                             |
| 접근성 | 해당 없음                                                                        | –                                                 |      | 해당 없음                                                                             |
| 상태   | 해당 없음                                                                        | –                                                 |      | 해당 없음                                                                             |
| 보안   | 새 의존성이 없다                                                                 | `package.json`, `pnpm-lock.yaml` diff             |      | 통과: `package.json`, `pnpm-lock.yaml` 변경 없음                                      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                | diff 검색                                         |      | 통과: diff에 토큰·비밀값 패턴 없음                                                    |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획(게이트 미등록)을 확인한다                | `9a3b011` diff 읽기                               |      | 통과: `9a3b011`은 `scripts/claude-guard.test.mjs`에 게이트 미등록 테스트 5줄만 더함   |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (게이트가 등록돼 있어서)                    | `pnpm check:process` 검사 8, RED 커밋에서 테스트  |      | 통과: 실패 메시지가 `settings.hooks`에 `confluence-gate.mjs`가 있다는 것. 검사 8 통과 |
| 절차   | phase 문서가 최신 회의 결정과 맞는다 (게이트를 없앤 뒤로는 사람이 확인하는 항목) | 사용자 결정(2026-12-16, 대화)과 phase "배경" 대조 |      | 통과: "배경"의 결정(게이트 없애기, 2026-12-16)이 사용자 답(D)과 같다                  |

### 1.4 이번 변경에서 특히 볼 것

- 설정과 훅 파일이 같은 커밋(`b643874`)에서 바뀌었는지. 따로 바뀌면 그 사이 커밋에서 모든 Edit·Write·Bash 호출이 없는 파일을 부르다 실패한다.
- `settings.json`이 올바른 JSON이고, `guard.mjs`의 훅 세 개(bash·edit·lint)는 그대로 등록돼 있는지.
- `docs/guardrails.md`를 다시 정렬하면서 다른 행의 내용이 바뀌지 않았는지 (`git diff --word-diff`).
- 게이트를 가리키던 다른 문서(`README.md`, `docs/architecture.md`, `.env.example`)가 남지 않았는지.

결과:

- 통과: `b643874` 하나가 설정·훅·훅 테스트를 함께 바꾼다.
- 통과: `settings.json`이 JSON으로 읽히고, `guard.mjs`의 bash·edit·lint 훅이 그대로 있다.
- 통과: `git diff --word-diff`로 본 `docs/guardrails.md`의 바뀐 단어는 게이트 설명, 회의록 행, 훅 테스트 행뿐이다. 나머지는 열 너비 정렬이다.
- 통과: `README.md`, `docs/architecture.md`, `.env.example`에 Confluence 언급이 없다.

## 2. 발견 사항

| #   | 심각도 | 위치                        | 내용                                                                                                                                         | 조치                                                                                   |
| --- | ------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | 낮음   | `docs/reviews/_template.md` | 게이트를 없앤 뒤 "phase 문서가 최신 회의 결정과 맞는가"는 사람만 본다. 이 리뷰에는 넣었지만 리뷰 양식에는 없어서 다음 phase에서 빠질 수 있다 | 다음 phase로: 리뷰 양식의 공통 확인 항목에 넣는다 (양식은 계획 문서라 이 PR의 범위 밖) |

## 3. 확인 못 한 것

- 완료 기준 5 (새 세션에서 Confluence 없이 phase 문서 쓰기): 이 세션은 구현 전에 Confluence 회의록을 읽었고, 그 기록이 남아 있어서 게이트가 없어진 효과와 구분이 안 된다. 머지 뒤 처음 phase 문서를 쓰는 새 세션(phase 02)에서 확인하고 이 문서에 덧붙인다.

## 4. 결론

통과. 게이트 훅과 설정, 문서 설명이 함께 빠졌고 회귀 테스트가 다시 등록되는 것을 막는다. 남은 일: 완료 기준 5를 phase 02 세션에서 확인, 리뷰 양식에 회의 결정 확인 항목 추가(발견 사항 1).
