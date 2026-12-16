# Review 01: 회의록 게이트(Confluence) 제거

- 대상 phase: [01-remove-meeting-gate.md](../phases/01-remove-meeting-gate.md)
- 리뷰 대상: 브랜치 `setup/4-remove-meeting-gate`, 기준 커밋 `0369b74` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-16
- 결과: 진행 중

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
| 1   | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts` 통과                         | 명령 실행                                                                                                             |      |
| 2   | 설정에 `confluence-gate`가 없고, 회귀 테스트와 phase·리뷰 문서 밖에 `confluence-gate`를 가리키는 곳이 없다 | `grep -rn confluence-gate --exclude-dir=node_modules --exclude-dir=.omc --exclude-dir=phases --exclude-dir=reviews .` |      |
| 3   | `CLAUDE.md` "작업 순서 1"이 회의록 위치(Notion)와 "기계로 검사하지 않는다"를 말한다                        | `CLAUDE.md` 읽기                                                                                                      |      |
| 4   | `docs/guardrails.md`의 회의록 규칙 행이 강제 수단 "없음"이다                                               | `docs/guardrails.md` 읽기                                                                                             |      |
| 5   | 새 Claude 세션에서 Confluence를 읽지 않고도 `docs/phases/`에 문서를 쓸 수 있다                             | 새 세션에서 `docs/phases/`에 임시 문서 쓰기 시도. 이 세션은 설정을 바꾸기 전에 Confluence를 읽어서 확인이 안 됨       |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                        | 확인 방법                                         | 결과 |
| ------ | -------------------------------------------------------------------------------- | ------------------------------------------------- | ---- |
| FSD    | `src/`를 바꾸지 않았다                                                           | `git diff --stat 80106cd..0369b74 -- src`         |      |
| 디자인 | 해당 없음                                                                        | –                                                 |      |
| 접근성 | 해당 없음                                                                        | –                                                 |      |
| 상태   | 해당 없음                                                                        | –                                                 |      |
| 보안   | 새 의존성이 없다                                                                 | `package.json`, `pnpm-lock.yaml` diff             |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                | diff 검색                                         |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획(게이트 미등록)을 확인한다                | `9a3b011` diff 읽기                               |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (게이트가 등록돼 있어서)                    | `pnpm check:process` 검사 8, RED 커밋에서 테스트  |      |
| 절차   | phase 문서가 최신 회의 결정과 맞는다 (게이트를 없앤 뒤로는 사람이 확인하는 항목) | 사용자 결정(2026-12-16, 대화)과 phase "배경" 대조 |      |

### 1.4 이번 변경에서 특히 볼 것

- 설정과 훅 파일이 같은 커밋(`b643874`)에서 바뀌었는지. 따로 바뀌면 그 사이 커밋에서 모든 Edit·Write·Bash 호출이 없는 파일을 부르다 실패한다.
- `settings.json`이 올바른 JSON이고, `guard.mjs`의 훅 세 개(bash·edit·lint)는 그대로 등록돼 있는지.
- `docs/guardrails.md`를 다시 정렬하면서 다른 행의 내용이 바뀌지 않았는지 (`git diff --word-diff`).
- 게이트를 가리키던 다른 문서(`README.md`, `docs/architecture.md`, `.env.example`)가 남지 않았는지.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
