// Claude Code 훅: CLAUDE.md의 작업 절차를 Claude가 도구를 쓰는 순간에 막는다.
// 설정: .claude/settings.json. 사람의 터미널 작업에는 걸리지 않는다 (PR 단계는 CI가 본다).
//
//   node guard.mjs bash  PreToolUse(Bash)   git·gh 명령 검사
//   node guard.mjs edit  PreToolUse(Edit)   src/ 수정 전에 대응 테스트(TDD 가드)와 진행 중인 phase 문서 확인
//   node guard.mjs lint  PostToolUse(Edit)  고친 src/ 파일을 ESLint로 검사
//
// 판단: deny = 막음, ask = 사용자에게 확인을 받음, 출력 없음 = 평소 권한 흐름대로.
//
// 기준 폴더: 명령이 실행되는 곳·고칠 파일이 있는 곳이 속한 worktree다 (같은 레포의 다른 worktree 포함).
// 프로젝트 폴더(CLAUDE_PROJECT_DIR)만 보면, 다른 worktree에서 일할 때 엉뚱한 브랜치·스테이징·파일로 판단한다.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { expectedTestPath, findTestFor, isTddTarget } from '../../scripts/tdd-target.mjs'

const mode = process.argv[2]
const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()
const startDir = input.cwd || root

function git(args, cwd = root) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    return ''
  }
}

// ── worktree 찾기 ────────────────────────────────────────────────
// macOS의 /var → /private/var 같은 링크 때문에 경로는 실제 경로로 비교한다
const real = (p) => {
  try {
    return realpathSync(p)
  } catch {
    return p
  }
}
const commonDirOf = (dir) =>
  real(git(['rev-parse', '--path-format=absolute', '--git-common-dir'], dir) || '\0')
const projectCommonDir = commonDirOf(root)

/** 아직 없는 경로(새 파일, `mkdir x && cd x`)면 있는 폴더까지 올라간다 */
function existingDir(path) {
  let dir = path
  while (!existsSync(dir)) {
    if (dirname(dir) === dir) return null
    dir = dirname(dir)
  }
  return dir
}

/** dir이 이 레포의 worktree(프로젝트 폴더 포함) 안이면 그 worktree의 최상위 폴더, 아니면 null */
function worktreeOf(path) {
  const dir = path && existingDir(path)
  if (!dir || commonDirOf(dir) !== projectCommonDir) return null
  return real(git(['rev-parse', '--show-toplevel'], dir)) || null
}
const projectTop = worktreeOf(root)

/** 고칠 파일이 속한 이 레포의 worktree와 그 안의 상대 경로({ top, rel }). 이 레포 밖이면 null */
function locate(filePath) {
  if (!filePath) return null
  const abs = resolve(startDir, filePath)
  const dir = existingDir(dirname(abs))
  if (!dir) return null
  const top = worktreeOf(dir)
  if (!top) return null
  const rel = relative(top, join(real(dir), relative(dir, abs)))
    .split(sep)
    .join('/')
  return rel.startsWith('../') ? null : { top, rel }
}

function decide(decision, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    }),
  )
  process.exit(0)
}

// ── bash: git·gh 명령 ─────────────────────────────────────────────
// 따옴표 안의 글자(커밋 메시지 등)는 옵션으로 보지 않도록 빈 따옴표로 바꾼다
const stripQuoted = (s) => s.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""')

// git 하위 명령 앞의 전역 옵션: -C <경로>, -c <키=값>, --git-dir=…, --no-pager 같은 것
const GIT_CMD_RE =
  /(?:^|\s)git((?:\s+-[Cc]\s+\S+|\s+--[\w-]+(?:=\S+)?|\s+-[a-zA-Z])*)\s+(push|commit)\b(.*)$/

// cd·-C의 경로를 dir 기준으로 푼다. 읽을 수 없는 경로(따옴표, 변수)면 null = 알 수 없음
function moveTo(dir, target) {
  if (dir === null || !target || target === '""' || /[$`]/.test(target)) return null
  return resolve(dir, target.replace(/^~(?=\/|$)/, homedir()))
}

function checkBash(command) {
  // &&, ||, ;, |, 줄바꿈으로 나눈 명령 하나하나를 본다. (cd x && …)의 괄호는 떼어 낸다
  const parts = stripQuoted(command)
    .split(/&&|\|\||[;|\n]/)
    .map((s) =>
      s
        .trim()
        .replace(/^\(+\s*/, '')
        .replace(/\s*\)+$/, ''),
    )
  // 앞선 cd로 바뀌는 실행 위치. null이면 알 수 없음
  let dir = startDir

  for (const part of parts) {
    const cd = part.match(/^cd(?:\s+(\S+))?$/)
    if (cd) {
      dir = moveTo(dir, cd[1])
      continue
    }

    const gitCmd = part.match(GIT_CMD_RE)
    if (gitCmd) {
      const [, globals, sub, rest] = gitCmd
      const args = ` ${rest} `
      let at = dir
      for (const [, path] of globals.matchAll(/\s-C\s+(\S+)/g)) at = moveTo(at, path)
      // 판단할 worktree. 위치를 알 수 없으면 지금까지처럼 프로젝트 폴더로 본다.
      // 이 레포가 아니면 null: 브랜치·스테이징 검사(우리 레포 규칙)는 하지 않는다
      const repo = at === null ? root : worktreeOf(at)
      const branch = repo ? git(['branch', '--show-current'], repo) : ''

      // 붙여 쓴 짧은 옵션(-fu, -an)도 본다
      if (
        /\s--no-verify\s/.test(args) ||
        (sub === 'commit' && /\s-[a-zA-Z]*n[a-zA-Z]*\s/.test(args))
      ) {
        decide('deny', '--no-verify는 쓰지 않습니다. 검사를 건너뛰지 말고 원인을 고치세요.')
      }

      if (sub === 'push') {
        if (/\s(--force(-with-lease)?(=\S*)?|-[a-zA-Z]*f[a-zA-Z]*|--mirror)\s|\s\+\S/.test(args)) {
          decide(
            'ask',
            'force push입니다. CLAUDE.md: force push는 사용자가 명시적으로 요청할 때만 합니다.',
          )
        }
        if (/(\s|:)main(\s|$)/.test(args) || (branch === 'main' && !/\s\S+\s+\S+/.test(args))) {
          decide(
            'ask',
            'main으로 푸시합니다. CLAUDE.md: main 직접 푸시는 사용자가 명시적으로 요청할 때만 합니다 (ruleset도 막습니다).',
          )
        }
      }

      if (sub === 'commit') {
        if (branch === 'main') {
          decide(
            'deny',
            'main에서 커밋하지 않습니다. 작업 브랜치(<종류>/<이슈번호>-<설명>)를 만들어서 커밋하세요.',
          )
        }
        const staged = repo
          ? git(['diff', '--cached', '--name-only'], repo).split('\n').filter(Boolean)
          : []
        const isPlanDoc = (f) => /^docs\/(phases|reviews)\//.test(f)
        const docs = staged.filter(isPlanDoc)
        const others = staged.filter((f) => !isPlanDoc(f))
        if (docs.length && others.length) {
          decide(
            'deny',
            `한 커밋에 계획·리뷰 문서와 다른 파일을 섞지 않습니다.\n문서: ${docs.join(', ')}\n그 밖: ${others.join(', ')}\ngit restore --staged로 나눠서 따로 커밋하세요.`,
          )
        }
      }
    }

    if (/(?:^|\s)gh\s+pr\s+merge\b/.test(part)) {
      if (/\s(--squash|-s|--rebase|-r)(\s|$)/.test(` ${part} `)) {
        decide(
          'deny',
          'squash·rebase 머지는 커밋 해시를 바꿔 phase·리뷰 문서의 해시가 끊깁니다. --merge로 머지하세요.',
        )
      }
      decide('ask', 'PR 머지입니다. CLAUDE.md: PR 머지는 사용자가 명시적으로 요청할 때만 합니다.')
    }

    if (
      /(?:^|\s)gh\s+api\b.*rulesets/.test(part) &&
      /\s(-X|--method)\s*(PUT|PATCH|POST|DELETE)\b/i.test(` ${part}`)
    ) {
      decide(
        'ask',
        'ruleset 변경입니다. CLAUDE.md: ruleset 변경·비활성화는 사용자 승인을 받고, .github/rulesets/main.json을 먼저 고칩니다.',
      )
    }
  }
}

// ── edit: src/ 수정 전 phase 확인 ─────────────────────────────────
function activePhases(top) {
  const dir = join(top, 'docs', 'phases')
  let files = []
  try {
    files = readdirSync(dir).filter((f) => /^\d+.*\.md$/.test(f))
  } catch {
    return []
  }
  return files.filter((f) => {
    const status = readFileSync(join(dir, f), 'utf8').match(/^- 상태:\s*(\S+)/m)?.[1] ?? ''
    return ['승인됨', '진행', '리뷰'].some((s) => status.startsWith(s))
  })
}

// TDD 가드 (docs/guardrails.md "테스트 먼저 (TDD)"): 대응 테스트가 같은 폴더에 없는 TDD 대상 파일은 쓰지 못한다.
// 예외를 훅이 판단할 수 없는 phase 확인(ask)과 달리 예외가 파일 단위로 정해져 있어서 막는다(deny).
function checkTdd({ top, rel }) {
  if (!isTddTarget(rel)) return
  const dir = dirname(rel)
  let siblings = []
  try {
    siblings = readdirSync(join(top, dir)).map((name) => `${dir}/${name}`)
  } catch {
    // 폴더가 아직 없음: 새 슬라이스의 첫 파일. 테스트도 없다.
  }
  if (findTestFor(rel, siblings)) return
  decide(
    'deny',
    `TDD 가드: ${rel}에 대응하는 테스트가 없습니다. 테스트를 먼저 쓰세요. ` +
      `기대 위치: ${expectedTestPath(rel)} (같은 폴더의 <이름>.<무엇>.test.ts도 인정). ` +
      `실패하는 것을 본 뒤 \`test(범위): RED — 설명\`으로 커밋하고 구현합니다 (CLAUDE.md "작업 순서 2"). ` +
      `이 파일이 TDD 대상이 아니라고 보면 가드를 고치지 말고 사용자에게 알리세요. 예외는 사람이 scripts/tdd-target.mjs에 정합니다.`,
  )
}

// settings.json의 `Edit(./경로)` 확인 규칙. Claude Code는 이 규칙을 프로젝트 폴더의 파일에만 적용하므로,
// 다른 worktree의 같은 파일(.claude/**, eslint.config.js 등)은 훅이 대신 확인을 받는다. 목록은 settings.json 하나에 둔다.
function editAskRules() {
  try {
    const settings = JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8'))
    return (settings.permissions?.ask ?? []).flatMap((rule) => {
      const glob = rule.match(/^Edit\(\.\/(.+)\)$/)?.[1]
      if (!glob) return []
      const source = glob
        .split('**')
        .map((s) =>
          s
            .split('*')
            .map((t) => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
            .join('[^/]*'),
        )
        .join('.*')
      return [{ rule, re: new RegExp(`^${source}$`) }]
    })
  } catch {
    return []
  }
}

function checkWorktreeAsk({ top, rel }) {
  if (top === projectTop) return // 프로젝트 폴더의 파일은 Claude Code가 settings.json대로 확인한다
  const hit = editAskRules().find(({ re }) => re.test(rel))
  if (hit) {
    decide(
      'ask',
      `worktree ${top}의 ${rel} 수정입니다. settings.json의 ${hit.rule} 규칙대로 사용자 확인을 받습니다 (CLAUDE.md "가드레일").`,
    )
  }
}

function checkEdit(filePath) {
  const loc = locate(filePath)
  if (!loc) return
  const inSrc = loc.rel.startsWith('src/')
  // deny가 ask보다 먼저다: 확인(ask)으로 끝나면 승인 뒤 TDD 가드를 보지 않게 된다.
  if (inSrc) checkTdd(loc)
  checkWorktreeAsk(loc)
  if (!inSrc) return
  if (activePhases(loc.top).length === 0) {
    decide(
      'ask',
      `${loc.rel} 수정인데 승인됨·진행 중·리뷰 중인 phase 문서가 없습니다. CLAUDE.md: 코드를 고치기 전에 docs/phases/에 phase 문서를 쓰고 승인받습니다 (오타처럼 동작이 안 바뀌는 수정은 예외).`,
    )
  }
}

// ── lint: 고친 src/ 파일 ESLint ───────────────────────────────────
function block(reason) {
  process.stdout.write(JSON.stringify({ decision: 'block', reason }))
}

function lintFile(filePath) {
  const loc = locate(filePath)
  if (!loc || !loc.rel.startsWith('src/') || !/\.(ts|tsx)$/.test(loc.rel)) return
  const { top, rel } = loc
  if (!existsSync(join(top, 'node_modules'))) {
    block(
      `${rel}을 ESLint로 검사하지 못했습니다. ${top}에 node_modules가 없습니다. 그 worktree에서 \`pnpm install\`을 실행한 뒤 다시 검사하세요.`,
    )
    return
  }
  try {
    execFileSync('pnpm', ['exec', 'eslint', '--no-warn-ignored', rel], {
      cwd: top,
      encoding: 'utf8',
      stdio: 'pipe',
    })
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim()
    block(`ESLint가 ${rel}에서 문제를 찾았습니다. 규칙을 끄지 말고 고치세요.\n${output}`)
  }
}

const toolInput = input.tool_input ?? {}
if (mode === 'bash') checkBash(String(toolInput.command ?? ''))
else if (mode === 'edit') checkEdit(toolInput.file_path)
else if (mode === 'lint') lintFile(toolInput.file_path ?? input.tool_response?.filePath)
