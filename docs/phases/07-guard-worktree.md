# Phase 07: Claude Code 훅이 worktree를 기준으로 판단하게 하기

- 상태: 완료
- 선행 phase: 없음
- 관련 이슈: #15
- 브랜치: `fix/15-guard-worktree`
- 계획 커밋: `b6961b8`
- 구현 커밋: `1f2d6a8`
- 리뷰 문서: [07-guard-worktree-review.md](../reviews/07-guard-worktree-review.md)

## 목표

같은 레포의 다른 worktree에서 일해도 Claude Code 훅(`.claude/hooks/guard.mjs`)이 그 worktree의 브랜치·스테이징·파일을 기준으로 판단한다. worktree에서의 정상 커밋은 막히지 않고, 막아야 할 커밋과 수정은 그대로 막힌다.

## 배경

훅은 항상 프로젝트 폴더(`CLAUDE_PROJECT_DIR`)를 기준으로 판단한다. 2026-12-16에 세션 여러 개가 worktree로 나눠 일하면서(phase 05, 06) 아래 문제가 실제로 드러났다.

- worktree(`fix/11-…`)에서 `cd <worktree> && git commit`을 했는데, 프로젝트 폴더가 `main`이라 "main에서 커밋하지 않습니다"로 막혔다.
- 이걸 피하려고 프로젝트 폴더에서 브랜치를 바꿨다가, 그 폴더를 쓰던 다른 세션의 커밋이 엉뚱한 브랜치에 올라갔다 (로컬에서 되돌림, 푸시 전).

코드를 읽어 보니 반대 방향의 구멍도 있다.

- 프로젝트 폴더가 작업 브랜치이면, `main`인 worktree에서의 커밋이 통과한다.
- 계획 문서·코드 섞임 검사가 worktree가 아니라 프로젝트 폴더의 스테이징을 본다.
- worktree의 `src/` 파일은 프로젝트 기준 상대 경로가 `../<worktree>/src/…`라서 `src/` 밖으로 보이고, TDD 가드·phase 확인·ESLint를 모두 건너뛴다.
- `settings.json`의 `Edit(./.claude/**)` 같은 확인 규칙은 프로젝트 폴더의 파일에만 걸린다.

회의록: 팀 작업 도구 변경이라 관련된 회의 결정은 없다 (사용자 확인, 2026-12-16).

## 범위

### 하는 것

- **bash**: `git commit`·`git push`의 브랜치와 스테이징을 그 명령이 실행되는 worktree에서 읽는다.
  - 실행 위치는 같은 명령줄의 앞선 `cd <경로>`와 `git -C <경로>`로 정한다. 시작점은 훅 입력의 `cwd`(없으면 프로젝트 폴더)다. `(cd x && …)`처럼 괄호로 감싼 것도 읽는다.
  - 실행 위치가 이 레포의 worktree가 아니면(다른 레포) 브랜치 기반 검사(main 커밋, main 푸시, 문서·코드 섞임)는 하지 않는다. 우리 레포 규칙이 아니기 때문이다. `--no-verify`, force push, PR 머지, ruleset 검사는 지금처럼 위치와 관계없이 한다.
  - `cd "공백 있는 경로"`처럼 경로를 읽을 수 없으면 지금처럼 프로젝트 폴더를 기준으로 한다.
- **edit**: 고칠 파일이 속한 worktree를 찾아, 그 worktree의 `src/`·`docs/phases/`를 기준으로 TDD 가드와 phase 확인을 한다.
  - "이 레포의 worktree"는 `git rev-parse --git-common-dir`이 프로젝트 폴더와 같은 것으로 판단한다.
  - 프로젝트 폴더가 아닌 worktree의 파일이면 `settings.json`의 `permissions.ask`에 있는 `Edit(./…)` 규칙을 그 worktree 기준 경로에 적용해 사용자 확인을 받는다 (`.claude/**`, `eslint.config.js` 등. 목록은 settings.json을 읽어 쓰고 훅에 따로 적지 않는다).
- **lint**: ESLint를 그 파일의 worktree에서 실행한다. worktree에 `node_modules`가 없으면 "이 worktree에서 `pnpm install`" 안내로 block한다.
- 훅 테스트(`scripts/claude-guard.test.mjs`)에 worktree 사례를 더한다.
- `docs/guardrails.md`의 훅 설명에 "명령·파일이 속한 worktree를 기준으로 판단한다"를 적는다.

### 하지 않는 것

- `settings.json`의 `permissions.deny`(`.env` 읽기 금지)를 worktree에도 걸기. Read는 훅을 거치지 않아서 이 phase로는 못 막는다. 위험에 적는다.
- `git --git-dir`·`--work-tree`, `pushd`, 변수로 만든 경로(`cd $DIR`) 해석.
- CI(`scripts/check-process.mjs`) 변경. CI는 PR 단위라 worktree와 관계없다.
- 제품 코드(`src/`) 변경.

## 설계

### FSD 배치

제품 코드를 바꾸지 않는다. 바꾸는 파일:

| 위치                            | 바꿀 것                                                        |
| ------------------------------- | -------------------------------------------------------------- |
| `.claude/hooks/guard.mjs`       | 명령·파일별 worktree 찾기, bash·edit·lint가 그 기준으로 판단   |
| `scripts/claude-guard.test.mjs` | worktree 사례 (임시 레포에 `git worktree add`로 만든 worktree) |
| `docs/guardrails.md`            | 훅 설명 한 줄                                                  |

### API

없음.

### 화면과 상태

없음. 훅의 판정과 안내 문구만 바뀐다.

### 새 의존성

없음. Node 기본 모듈과 `git`만 쓴다.

## 테스트 계획

`.claude/`, `scripts/`는 TDD 대상(`src/`의 `.ts`)이 아니지만, 훅은 판정 규칙이라 테스트를 먼저 쓰고 RED 커밋을 남긴다. 임시 레포(프로젝트 역할)에 `git worktree add`로 worktree를 만들어 훅을 실제로 실행한다.

| 바꿀 동작                                                                         | 테스트 파일                     | RED에서 실패할 이유                                  |
| --------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------- |
| 프로젝트 `main`, worktree 작업 브랜치: `cd <wt> && git commit` → pass             | `scripts/claude-guard.test.mjs` | 프로젝트 브랜치(`main`)를 봐서 deny                  |
| 같은 조건: `git -C <wt> commit` → pass                                            | 위와 같음                       | 위와 같음                                            |
| 프로젝트 작업 브랜치, worktree `main`: `cd <wt> && git commit` → deny             | 위와 같음                       | 프로젝트 브랜치를 봐서 pass                          |
| worktree `main`: `cd <wt> && git push`(인자 없음) → ask                           | 위와 같음                       | 위와 같음                                            |
| worktree에만 문서·코드가 섞여 스테이징: `cd <wt> && git commit` → deny            | 위와 같음                       | 프로젝트 스테이징(비어 있음)을 봐서 pass             |
| 다른 레포(`main`)에서 `cd <other> && git commit` → pass                           | 위와 같음                       | 프로젝트가 `main`인 경우 deny (테스트를 그렇게 둔다) |
| worktree의 테스트 없는 TDD 대상 수정 → deny                                       | 위와 같음                       | `src/` 밖으로 봐서 pass                              |
| worktree에 진행 중인 phase가 없을 때 `src/` 수정 → ask                            | 위와 같음                       | 위와 같음                                            |
| worktree의 `.claude/hooks/x.mjs`, `eslint.config.js` 수정 → ask                   | 위와 같음                       | 확인 규칙이 프로젝트 파일에만 걸려서 pass            |
| worktree에 `node_modules`가 없을 때 `src/` 파일 lint → block, `pnpm install` 안내 | 위와 같음                       | `src/` 밖으로 봐서 출력 없음                         |

지금 있는 사례(프로젝트 폴더에서의 bash·edit·lint)는 그대로 통과해야 한다.

## 작업 단계

- [x] 1. 위 테스트를 쓰고 `pnpm test:scripts`로 실패를 확인한 뒤 RED 커밋
- [x] 2. `guard.mjs`: worktree 찾기(`cd`·`-C`·`cwd` → 실행 위치, 파일 → 소속 worktree, 같은 레포 판정)
- [x] 3. bash·edit·lint가 2의 기준으로 판단, worktree 파일에 settings.json `ask` 규칙 적용
- [x] 4. `docs/guardrails.md` 훅 설명
- [x] 5. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`

## 완료 기준

- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`가 통과한다.
- [x] 테스트 계획 표의 사례가 모두 테스트로 있고 통과한다. 기존 훅 사례도 그대로 통과한다.
- [x] 실제 레포 배치(프로젝트 폴더 `FE`, worktree `FE-guard-worktree`)에서 고친 훅을 직접 실행하면, worktree를 가리키는 커밋·수정·lint를 그 worktree 기준으로 판단한다. 프로젝트 폴더가 `main`인 경우는 훅 테스트로 확인한다.
- [x] 훅에 `.claude/**` 같은 확인 대상 파일 목록을 새로 적지 않았다 (settings.json에서 읽는다).
- [x] `docs/guardrails.md`가 worktree 기준 판단을 설명한다.

## 위험과 열린 질문

1. **명령줄 해석의 한계.** `cd`를 정규식으로 읽으므로 따옴표 경로, 변수, `pushd`는 못 읽는다. 못 읽으면 지금처럼 프로젝트 폴더 기준이라, 지금보다 나빠지지는 않는다.
2. **`.env` 읽기 금지는 worktree에 안 걸린다.** Read는 훅을 거치지 않는다. worktree의 `.env`는 Claude가 읽을 수 있다. 막으려면 Read 훅을 따로 둬야 해서 이 phase 범위 밖이다.
3. **훅이 느려질 수 있다.** 명령마다 `git rev-parse`를 한두 번 더 부른다. 훅 시간 제한은 10초라 문제없을 것으로 본다.
4. **이 phase 자체가 worktree에서 진행된다.** 고치기 전의 훅은 프로젝트 폴더 브랜치를 보므로, 프로젝트 폴더가 `main`이면 이 phase의 커밋이 막힌다. 그때는 사용자에게 알리고, 사용자가 직접 커밋하거나 프로젝트 폴더가 작업 브랜치일 때 커밋한다. 프로젝트 폴더는 다른 세션이 쓰므로 브랜치를 바꾸지 않는다.
5. **고친 훅이 적용되는 시점.** 훅 명령은 `$CLAUDE_PROJECT_DIR/.claude/hooks/guard.mjs`라 프로젝트 폴더에 체크아웃된 버전이 돈다. 머지 후 프로젝트 폴더가 이 변경을 받아야 효과가 난다.

## 변경 기록

- 2026-12-16: 작성. 승인됨 (훅 `.claude/hooks/guard.mjs` 수정 승인 포함).
- 2026-12-16: 완료 기준 3 변경. 훅은 프로젝트 폴더에 체크아웃된 버전이 돌아서(위험 5) 머지 전에는 이 phase의 커밋으로 고친 훅을 확인할 수 없다. 실제 레포 배치에서 고친 훅을 직접 실행해 확인하고, 프로젝트 폴더가 `main`인 경우는 훅 테스트로 본다. 프로젝트 폴더는 다른 세션이 쓰므로 `main`으로 바꾸지 않는다.
- 2026-12-16: 구현. 계획대로 했다. RED `7c56de3`에서 새 사례 13개가 실패했고(나머지 5개는 지금도 통과하는 회귀 방지 사례), 구현 뒤 훅 테스트 73개가 모두 통과한다. 명령줄에 `main`을 직접 적은 푸시(`git push origin main`)는 다른 레포여도 지금처럼 확인을 받는다(보수적으로 둠).
- 2026-12-16: 리뷰 수정 후 통과. 아직 없는 폴더로 cd하는 명령에서 브랜치 검사를 건너뛰던 것과 edit의 deny·ask 순서를 고쳤다 (`ffe22c1`, 리뷰 발견 1·2).
