// Claude Code 훅(.claude/hooks/guard.mjs)의 판정 사례 테스트.
// 훅을 실제로 실행해서 docs/guardrails.md의 판정대로 동작하는지 본다.
// 실행: node --test scripts/claude-guard.test.mjs

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const guard = join(repo, '.claude', 'hooks', 'guard.mjs')

// cwd는 훅 입력의 cwd (Claude Code 세션의 현재 폴더). 없으면 훅이 프로젝트 폴더로 본다.
function run(mode, toolInput, projectDir, cwd) {
  const out = execFileSync('node', [guard, mode], {
    input: JSON.stringify({ tool_input: toolInput, ...(cwd ? { cwd } : {}) }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    encoding: 'utf8',
  })
  return out ? JSON.parse(out) : null
}
const decision = (out) => out?.hookSpecificOutput?.permissionDecision ?? 'pass'

// 작업 브랜치에 있는 임시 git 레포
function makeRepo(branch, phaseStatus) {
  const dir = mkdtempSync(join(tmpdir(), 'claude-guard-'))
  const sh = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' })
  sh('init', '-q', '-b', branch)
  mkdirSync(join(dir, 'docs', 'phases'), { recursive: true })
  mkdirSync(join(dir, 'docs', 'reviews'), { recursive: true })
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'docs', 'phases', '_template.md'), '- 상태: 계획 | 승인됨\n')
  if (phaseStatus) writeFileSync(join(dir, 'docs', 'phases', '01-x.md'), `- 상태: ${phaseStatus}\n`)
  return { dir, sh }
}

const temps = []
after(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })))

describe('bash', () => {
  const { dir, sh } = makeRepo('feat/1-x')
  temps.push(dir)
  const bash = (command) => decision(run('bash', { command }, dir))

  const cases = [
    ['git status', 'pass'],
    ['git push -u origin feat/1-x', 'pass'],
    ['git push --force origin feat/1-x', 'ask'],
    ['git push --force-with-lease', 'ask'],
    ['git push -f', 'ask'],
    ['git push origin +feat/1-x', 'ask'],
    ['git push origin main', 'ask'],
    ['git push origin HEAD:main', 'ask'],
    ['git push -fu origin feat/1-x', 'ask'],
    ['git -c credential.helper= push --force origin feat/1-x', 'ask'],
    ["git -c 'credential.helper=!gh auth git-credential' push -f", 'ask'],
    ['git --no-pager -C . push --force', 'ask'],
    ['git push -u origin feat/1-main-fix', 'pass'],
    ['git commit --no-verify -m "feat: x"', 'deny'],
    ['git commit -an -m "feat: x"', 'deny'],
    ['git commit -m "docs: -n 옵션과 --no-verify 설명"', 'pass'],
    ['git commit -m "fix: a; git push --force"', 'pass'],
    ['gh pr merge 12 --merge', 'ask'],
    ['pnpm lint && gh pr merge 12 --squash', 'deny'],
    ['gh pr merge 12 --rebase', 'deny'],
    ['gh api -X PUT repos/o/r/rulesets/1 --input f.json', 'ask'],
    ['gh api repos/o/r/rulesets', 'pass'],
  ]
  for (const [command, expected] of cases) {
    test(`${command} → ${expected}`, () => assert.equal(bash(command), expected))
  }

  test('계획 문서와 코드가 함께 스테이징된 커밋 → deny', () => {
    writeFileSync(join(dir, 'docs', 'reviews', '01-x-review.md'), 'x\n')
    writeFileSync(join(dir, 'src', 'a.ts'), 'x\n')
    sh('add', '.')
    const out = run('bash', { command: 'git commit -m "docs: x"' }, dir)
    assert.equal(decision(out), 'deny')
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /src\/a\.ts/)
  })

  test('계획 문서만 스테이징된 커밋 → pass', () => {
    sh('rm', '--cached', '-q', 'src/a.ts') // 커밋이 없는 레포라 restore --staged 대신
    assert.equal(bash('git commit -m "docs(review): 01 리뷰 계획"'), 'pass')
  })
})

describe('bash: main 브랜치', () => {
  const { dir } = makeRepo('main')
  temps.push(dir)
  test('main에서 git commit → deny', () =>
    assert.equal(decision(run('bash', { command: 'git commit -m "feat: x"' }, dir)), 'deny'))
  test('main에서 인자 없는 git push → ask', () =>
    assert.equal(decision(run('bash', { command: 'git push' }, dir)), 'ask'))
})

describe('edit', () => {
  for (const [status, expected] of [
    ['승인됨', 'pass'],
    ['진행 중', 'pass'],
    ['리뷰 중', 'pass'],
    ['완료', 'ask'],
    ['계획', 'ask'],
  ]) {
    test(`phase 상태 "${status}"에서 src/ 수정 → ${expected}`, () => {
      const { dir } = makeRepo('feat/1-x', status)
      temps.push(dir)
      // .tsx는 TDD 대상이 아니라 phase 확인만 본다
      assert.equal(decision(run('edit', { file_path: join(dir, 'src', 'A.tsx') }, dir)), expected)
    })
  }

  test('phase가 없어도 src/ 밖은 → pass', () => {
    const { dir } = makeRepo('feat/1-x')
    temps.push(dir)
    assert.equal(decision(run('edit', { file_path: join(dir, 'docs', 'x.md') }, dir)), 'pass')
  })
})

// TDD 가드 (docs/guardrails.md "테스트 먼저 (TDD)")
describe('edit: TDD 가드', () => {
  const { dir } = makeRepo('setup/62-tdd', '승인됨')
  temps.push(dir)
  const lib = join(dir, 'src', 'pages', 'reader', 'lib')
  mkdirSync(lib, { recursive: true })
  writeFileSync(join(lib, 'tested.ts'), '')
  writeFileSync(join(lib, 'tested.test.ts'), '')
  writeFileSync(join(lib, 'split.ts'), '')
  writeFileSync(join(lib, 'split.edge.test.ts'), '')
  mkdirSync(join(dir, 'src', 'pages', 'other'), { recursive: true })
  writeFileSync(join(dir, 'src', 'pages', 'other', 'alone.test.ts'), '')
  const edit = (...parts) => run('edit', { file_path: join(dir, ...parts) }, dir)

  test('대응 테스트가 있는 대상 파일 → pass', () => {
    assert.equal(decision(edit('src', 'pages', 'reader', 'lib', 'tested.ts')), 'pass')
    assert.equal(decision(edit('src', 'pages', 'reader', 'lib', 'split.ts')), 'pass')
  })

  test('테스트가 없는 대상 파일 (새 파일 포함) → deny, 기대 위치를 알려 준다', () => {
    const out = edit('src', 'pages', 'reader', 'lib', 'alone.ts')
    assert.equal(decision(out), 'deny')
    const reason = out.hookSpecificOutput.permissionDecisionReason
    assert.match(reason, /src\/pages\/reader\/lib\/alone\.test\.ts/)
    assert.match(reason, /테스트를 먼저/)
    assert.match(reason, /가드를 고치지 말고/)
  })

  test('다른 폴더의 같은 이름 테스트는 세지 않는다 → deny', () => {
    assert.equal(decision(edit('src', 'pages', 'reader', 'alone.ts')), 'deny')
  })

  test('테스트 파일 자체, .tsx, 예외 파일 → pass', () => {
    assert.equal(decision(edit('src', 'pages', 'reader', 'lib', 'alone.test.ts')), 'pass')
    assert.equal(decision(edit('src', 'pages', 'reader', 'ui', 'Reader.tsx')), 'pass')
    assert.equal(decision(edit('src', 'pages', 'reader', 'index.ts')), 'pass')
    assert.equal(decision(edit('src', 'pages', 'reader', 'model', 'types.ts')), 'pass')
    assert.equal(decision(edit('src', 'app', 'mocks', 'handlers.ts')), 'pass')
    assert.equal(decision(edit('src', 'shared', 'config', 'routes.ts')), 'pass')
  })

  test('phase가 승인 전이어도 테스트 없는 대상 파일은 ask가 아니라 deny', () => {
    const { dir: draft } = makeRepo('setup/62-tdd', '계획')
    temps.push(draft)
    const out = run('edit', { file_path: join(draft, 'src', 'a.ts') }, draft)
    assert.equal(decision(out), 'deny')
  })
})

// 표에서 훅 스크립트가 아니라 settings.json 권한 규칙이 맡는 판정. Claude Code가 직접 적용하므로 규칙이 있는지만 본다.
describe('settings.json', () => {
  const settings = JSON.parse(readFileSync(join(repo, '.claude', 'settings.json'), 'utf8'))
  const { deny, ask } = settings.permissions

  for (const rule of [
    'Edit(./pnpm-workspace.yaml)',
    'Edit(./eslint.config.js)',
    'Edit(./steiger.config.ts)',
    'Edit(./scripts/check-guardrails.mjs)',
    'Edit(./.github/**)',
    // 막힌 세션이 가드나 TDD 예외 목록을 스스로 넓히지 못하게
    'Edit(./.claude/**)',
    'Edit(./scripts/tdd-target.mjs)',
    'Bash(pnpm add *)',
    'Bash(pnpm update *)',
  ]) {
    test(`${rule} → ask`, () => assert.ok(ask.includes(rule)))
  }
  for (const rule of ['Read(./.env)', 'Read(./.env.local)', 'Read(./.env.*.local)']) {
    test(`${rule} → deny`, () => assert.ok(deny.includes(rule)))
  }

  test('훅 3개가 guard.mjs의 bash·edit·lint로 등록돼 있다', () => {
    const commands = (event) =>
      settings.hooks[event].flatMap((h) => h.hooks.map((x) => `${h.matcher} ${x.command}`))
    assert.ok(commands('PreToolUse').some((c) => /^Bash .*guard\.mjs" bash$/.test(c)))
    assert.ok(
      commands('PreToolUse').some((c) => /^Edit\|Write\|MultiEdit .*guard\.mjs" edit$/.test(c)),
    )
    assert.ok(
      commands('PostToolUse').some((c) => /^Edit\|Write\|MultiEdit .*guard\.mjs" lint$/.test(c)),
    )
  })

  // 회의록 게이트는 없앴다. phase 문서 전 회의 결정 확인은 글 규칙이다 (docs/phases/01-remove-meeting-gate.md)
  test('회의록 게이트 훅(confluence-gate)이 등록돼 있지 않다', () => {
    assert.doesNotMatch(JSON.stringify(settings.hooks), /confluence-gate/)
  })

  // 훅 파일만 지우고 설정을 남기면 그 훅이 걸리는 모든 도구 호출이 실패한다 (docs/phases/01-remove-meeting-gate.md)
  test('훅 명령이 가리키는 .claude/hooks/*.mjs 파일이 모두 있다', () => {
    const scripts = Object.values(settings.hooks)
      .flat()
      .flatMap((h) => h.hooks.map((x) => x.command))
      .flatMap((command) =>
        [...command.matchAll(/\.claude\/hooks\/[\w.-]+\.mjs/g)].map((m) => m[0]),
      )
    assert.ok(scripts.length > 0)
    for (const script of scripts) assert.ok(existsSync(join(repo, script)), `${script}가 없습니다`)
  })
})

describe('lint', () => {
  test('규칙을 지킨 src/ 파일 → 출력 없음', () => {
    assert.equal(run('lint', { file_path: join(repo, 'src', 'app', 'App.tsx') }, repo), null)
  })

  test('팔레트 클래스를 쓴 src/ 파일 → block과 ESLint 메시지', () => {
    const dir = join(repo, 'src', 'pages', '__claude_guard_test__')
    mkdirSync(dir, { recursive: true })
    try {
      const file = join(dir, 'X.tsx')
      writeFileSync(file, 'export const X = () => <div className="bg-ink-700" />\n')
      const out = run('lint', { file_path: file }, repo)
      assert.equal(out?.decision, 'block')
      assert.match(out.reason, /팔레트 색을 직접 쓰지 마세요/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// worktree (docs/phases/07-guard-worktree.md): 훅은 프로젝트 폴더가 아니라 명령·파일이 속한 worktree를 기준으로 판단한다.
// base/project가 프로젝트 폴더(CLAUDE_PROJECT_DIR), base/wt가 같은 레포의 다른 worktree다.
function makeWorktree({ projectBranch, worktreeBranch, worktreePhase }) {
  const base = mkdtempSync(join(tmpdir(), 'claude-guard-wt-'))
  temps.push(base)
  const project = join(base, 'project')
  const wt = join(base, 'wt')
  mkdirSync(project)
  const sh = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: 'ignore' })
  sh(project, 'init', '-q', '-b', 'main')
  sh(project, 'config', 'user.email', 'guard@test')
  sh(project, 'config', 'user.name', 'guard')
  mkdirSync(join(project, '.claude'))
  writeFileSync(
    join(project, '.claude', 'settings.json'),
    JSON.stringify({
      permissions: { ask: ['Edit(./eslint.config.js)', 'Edit(./.claude/**)', 'Bash(pnpm add *)'] },
    }),
  )
  mkdirSync(join(project, 'docs', 'phases'), { recursive: true })
  // 프로젝트 폴더에는 승인된 phase가 있다. worktree 기준이 아니면 phase 확인을 통과해 버린다.
  writeFileSync(join(project, 'docs', 'phases', '01-x.md'), '- 상태: 승인됨\n')
  sh(project, 'add', '.')
  sh(project, 'commit', '-q', '-m', 'init')
  if (projectBranch !== 'main') sh(project, 'switch', '-q', '-c', projectBranch)
  if (worktreeBranch === 'main') sh(project, 'worktree', 'add', '-q', wt, 'main')
  else sh(project, 'worktree', 'add', '-q', '-b', worktreeBranch, wt)
  // worktree의 phase 문서는 커밋하지 않고 바꾼다 (진행 중인 작업처럼)
  rmSync(join(wt, 'docs', 'phases', '01-x.md'))
  if (worktreePhase)
    writeFileSync(join(wt, 'docs', 'phases', '02-y.md'), `- 상태: ${worktreePhase}\n`)
  mkdirSync(join(wt, 'src'), { recursive: true })
  return { project, wt, sh }
}

describe('worktree: 프로젝트 폴더는 main, worktree는 작업 브랜치', () => {
  const { project, wt } = makeWorktree({
    projectBranch: 'main',
    worktreeBranch: 'feat/2-y',
    worktreePhase: '승인됨',
  })
  const bash = (command) => decision(run('bash', { command }, project, project))
  const edit = (...parts) => run('edit', { file_path: join(wt, ...parts) }, project, project)

  for (const command of [
    `cd ${wt} && git commit -m "feat: x"`,
    `git -C ${wt} commit -m "feat: x"`,
    `(cd ${wt} && git commit -m "feat: x")`,
    `cd ../wt && git commit -m "feat: x"`,
    `cd ${wt} && pnpm lint && git commit -m "feat: x" && git push -u origin feat/2-y`,
  ]) {
    test(`${command.replaceAll(wt, '<wt>')} → pass`, () => assert.equal(bash(command), 'pass'))
  }

  test('cd 없이 git commit은 프로젝트 폴더(main) 기준 → deny', () =>
    assert.equal(bash('git commit -m "feat: x"'), 'deny'))

  test('다른 레포(main)로 cd해서 커밋 → 이 레포 규칙이 아니므로 pass', () => {
    const { dir: other } = makeRepo('main')
    temps.push(other)
    assert.equal(bash(`cd ${other} && git commit -m "x"`), 'pass')
  })

  test('다른 레포에서도 검사 건너뛰기와 force push는 그대로 막는다', () => {
    const { dir: other } = makeRepo('main')
    temps.push(other)
    const skip = ['--no', 'verify'].join('-')
    assert.equal(bash(`cd ${other} && git commit ${skip} -m "x"`), 'deny')
    assert.equal(bash(`cd ${other} && git push --force`), 'ask')
  })

  test('worktree의 테스트 없는 TDD 대상 수정 → deny', () => {
    const out = edit('src', 'pages', 'reader', 'lib', 'alone.ts')
    assert.equal(decision(out), 'deny')
    assert.match(
      out.hookSpecificOutput.permissionDecisionReason,
      /src\/pages\/reader\/lib\/alone\.test\.ts/,
    )
  })

  test('worktree에 승인된 phase가 있으면 .tsx 수정 → pass', () =>
    assert.equal(decision(edit('src', 'A.tsx')), 'pass'))

  test('worktree의 settings.json ask 대상 파일 수정 → ask', () => {
    assert.equal(decision(edit('.claude', 'hooks', 'x.mjs')), 'ask')
    assert.equal(decision(edit('eslint.config.js')), 'ask')
  })

  test('worktree의 확인 대상이 아닌 파일 → pass', () => {
    assert.equal(decision(edit('docs', 'x.md')), 'pass')
    assert.equal(decision(edit('eslint.config.js.bak')), 'pass')
  })

  test('node_modules가 없는 worktree의 src/ 파일 lint → block, pnpm install 안내', () => {
    const file = join(wt, 'src', 'A.tsx')
    writeFileSync(file, 'export const A = () => null\n')
    const out = run('lint', { file_path: file }, project, project)
    assert.equal(out?.decision, 'block')
    assert.match(out.reason, /pnpm install/)
  })
})

describe('worktree: 프로젝트 폴더는 작업 브랜치, worktree는 main', () => {
  const { project, wt } = makeWorktree({ projectBranch: 'feat/1-x', worktreeBranch: 'main' })
  const bash = (command) => decision(run('bash', { command }, project, project))

  test('cd <wt> && git commit → deny', () =>
    assert.equal(bash(`cd ${wt} && git commit -m "feat: x"`), 'deny'))
  test('cd <wt> && 인자 없는 git push → ask', () =>
    assert.equal(bash(`cd ${wt} && git push`), 'ask'))
  test('cd 없이 git commit은 프로젝트 폴더(작업 브랜치) 기준 → pass', () =>
    assert.equal(bash('git commit -m "feat: x"'), 'pass'))

  test('worktree에 진행 중인 phase가 없으면 src/ 수정 → ask', () => {
    const out = run('edit', { file_path: join(wt, 'src', 'A.tsx') }, project, project)
    assert.equal(decision(out), 'ask')
  })
})

describe('worktree: 스테이징', () => {
  const { project, wt, sh } = makeWorktree({
    projectBranch: 'feat/1-x',
    worktreeBranch: 'feat/2-y',
  })

  test('worktree에만 문서·코드가 섞여 스테이징 → cd <wt> && git commit은 deny', () => {
    mkdirSync(join(wt, 'docs', 'reviews'), { recursive: true })
    writeFileSync(join(wt, 'docs', 'reviews', '02-y-review.md'), 'x\n')
    writeFileSync(join(wt, 'src', 'a.ts'), 'x\n')
    sh(wt, 'add', 'docs/reviews', 'src')
    const out = run('bash', { command: `cd ${wt} && git commit -m "docs: x"` }, project, project)
    assert.equal(decision(out), 'deny')
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /src\/a\.ts/)
  })

  test('프로젝트 폴더의 커밋은 worktree 스테이징과 관계없다 → pass', () =>
    assert.equal(
      decision(run('bash', { command: 'git commit -m "feat: x"' }, project, project)),
      'pass',
    ))
})

// 리뷰 07에서 더한 사례: 위치를 못 읽거나 아직 없는 폴더일 때 판정이 느슨해지지 않는다
describe('worktree: 판정이 느슨해지지 않는 경우', () => {
  const { project } = makeWorktree({ projectBranch: 'main', worktreeBranch: 'feat/2-y' })
  const bash = (command) => decision(run('bash', { command }, project, project))

  for (const command of [
    'mkdir -p sub/new && cd sub/new && git commit -m "x"',
    'cd $HOME_REPO && git commit -m "x"',
    'cd "a b" && git commit -m "x"',
    'cd && git commit -m "x"',
  ]) {
    test(`프로젝트 폴더(main)에서 ${command} → deny`, () => assert.equal(bash(command), 'deny'))
  }

  test('settings.json 규칙의 점은 아무 글자가 아니다 (eslintXconfig.js → pass)', () => {
    const { wt } = makeWorktree({ projectBranch: 'main', worktreeBranch: 'feat/3-z' })
    const out = run('edit', { file_path: join(wt, 'eslintXconfig.js') }, project, project)
    assert.equal(decision(out), 'pass')
  })
})
