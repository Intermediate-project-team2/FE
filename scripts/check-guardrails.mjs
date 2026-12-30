// 가드레일 자체 검사: eslint.config.js의 가드레일 규칙이 실제로 걸리는지 확인한다.
// 설정을 고치다 규칙이 조용히 꺼지면 여기서 실패한다. (대응표: docs/guardrails.md)
//
// 사례마다 가상 경로(filePath)와 코드를 ESLint에 넘긴다. 파일은 만들지 않는다.
// expect: 걸려야 하는 규칙 이름, 'unused-disable'(쓰이지 않는 disable 주석), 또는 null(통과해야 함)
import { ESLint } from 'eslint'

const CASES = [
  // BE 호출
  { file: 'src/pages/x/ui/X.tsx', code: `fetch('/a')`, expect: 'no-restricted-globals' },
  { file: 'src/shared/lib/x.ts', code: `fetch('/a')`, expect: 'no-restricted-globals' },
  { file: 'src/app/x.ts', code: `window.fetch('/a')`, expect: 'no-restricted-properties' },
  {
    file: 'src/features/x/api/x.ts',
    code: `globalThis.fetch('/a')`,
    expect: 'no-restricted-properties',
  },
  { file: 'src/shared/api/client.ts', code: `fetch('/a')`, expect: null },
  {
    file: 'src/entities/x/api/x.ts',
    code: `import axios from 'axios'\nvoid axios`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/shared/api/x.ts',
    code: `import ky from 'ky'\nvoid ky`,
    expect: 'no-restricted-imports',
  },

  // 색: 우리 팔레트, Tailwind 기본 팔레트, hex 임의값
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const X = () => <div className="flex bg-ink-700" />`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: `export const c = 'hover:text-danger-700'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/app/x.ts',
    code: 'export const c = `p-2 ${1} border-ink-300`',
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/features/x/ui/X.tsx',
    code: `export const X = () => <span className="bg-jadu-700 text-brand-foreground" />`,
    expect: 'no-restricted-syntax',
  },
  // phase 25: 로고 색 팔레트(와인·크림)도 의미 토큰으로만 쓴다
  {
    file: 'src/widgets/x/ui/X.tsx',
    code: `export const X = () => <button className="bg-wine-900 text-cream-100" />`,
    expect: 'no-restricted-syntax',
  },

  // cn: 패키지를 직접 쓰면 우리 토큰을 모르는 cn이 글자 크기를 지운다 (리뷰 02). 우리 cn을 만드는 cn/config는 허용
  {
    file: 'src/shared/ui/x.tsx',
    code: `import { cn } from 'cn'\nvoid cn`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `import { cn } from 'cn'\nvoid cn`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/shared/lib/utils.ts',
    code: `import { createCn } from 'cn/config'\nvoid createCn`,
    expect: null,
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `import { cn } from '@/shared/lib/utils'\nvoid cn`,
    expect: null,
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'bg-(--color-ink-100)'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'bg-red-500'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/widgets/x/ui/X.tsx',
    code: `export const X = () => <p className="text-white" />`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/features/x/ui/X.tsx',
    code: `export const c = 'hover:bg-black/50'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'bg-[#333]'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'flex whitespace-nowrap bg-background text-muted-foreground text-brand bg-brand-soft placeholder:text-placeholder text-body border-transparent bg-chart-1 text-primary-foreground'`,
    expect: null,
  },

  // Effect: 제품 레이어 금지, shared·app 허용
  {
    file: 'src/features/x/ui/X.tsx',
    code: `import { useEffect } from 'react'\nvoid useEffect`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `import { useLayoutEffect } from 'react'\nvoid useLayoutEffect`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/widgets/x/ui/X.tsx',
    code: `import React from 'react'\nvoid React.useEffect`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/entities/x/model/x.ts',
    code: `import { useMemo } from 'react'\nvoid useMemo`,
    expect: null,
  },
  {
    file: 'src/shared/lib/x.ts',
    code: `import { useEffect } from 'react'\nvoid useEffect`,
    expect: null,
  },
  { file: 'src/app/x.ts', code: `import { useEffect } from 'react'\nvoid useEffect`, expect: null },

  // 타이머: 제품 레이어 금지, shared 허용
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `setTimeout(() => {}, 0)`,
    expect: 'no-restricted-globals',
  },
  {
    file: 'src/features/x/ui/X.tsx',
    code: `window.requestAnimationFrame(() => {})`,
    expect: 'no-restricted-properties',
  },
  {
    file: 'src/entities/x/model/x.ts',
    code: `requestIdleCallback(() => {})`,
    expect: 'no-restricted-globals',
  },
  { file: 'src/shared/lib/x.ts', code: `setTimeout(() => {}, 0)`, expect: null },

  // 규칙 끄기: 제품 레이어에서는 disable 주석이 무시되고, 쓰이지 않는 disable 주석은 에러
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `// eslint-disable-next-line no-restricted-globals -- 급해서\nfetch('/a')`,
    expect: 'no-restricted-globals',
  },
  {
    file: 'src/shared/lib/x.ts',
    code: `// eslint-disable-next-line no-restricted-globals -- 쓸 일 없음\nexport const a = 1`,
    expect: 'unused-disable',
  },
  // 규칙마다 통과 사례, 클래스 밖의 색 값, 알려진 동작
  {
    file: 'src/pages/x/api/x.ts',
    code: `import { useQuery } from '@tanstack/react-query'\nimport { apiClient } from '@/shared/api'\nvoid useQuery\nvoid apiClient`,
    expect: null,
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'w-[320px] grid-cols-[1fr_auto] bg-(--sidebar-width)'`,
    expect: null,
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const X = () => <div style={{ color: '#333' }} />`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: `export const s = { border: '1px solid #cccccc' }`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const c = 'bg-[rgb(0,0,0)]'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/app/x.ts',
    code: `export const c = 'oklch(0.5 0.1 20)'`,
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `export const X = () => <a href="#main">본문으로</a>`,
    expect: null,
  },
  { file: 'src/pages/x/ui/X.tsx', code: `export const t = '#1 게시글 (2)'`, expect: null },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: `import * as React from 'react'\nvoid React`,
    expect: 'no-restricted-imports',
  },
  {
    file: 'src/shared/lib/x.ts',
    code: `// eslint-disable-next-line no-restricted-globals -- shared는 주석으로 끌 수 있다\nfetch('/a')`,
    expect: null,
  },
  // 포커스 표시 (design-system 4.6): 끄거나 자체 링을 그리면 금지, 안쪽 outline·테두리 링은 허용
  {
    file: 'src/entities/x/ui/X.tsx',
    code: 'export const X = () => <a className="block outline-none" />',
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: "export const c = 'outline-hidden'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: "export const c = 'focus-visible:outline-none'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: "export const c = 'inline-flex focus-visible:ring-[3px] focus-visible:ring-ring/50'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/features/x/ui/X.tsx',
    code: "export const c = 'focus:ring-2'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/widgets/x/ui/X.tsx',
    code: "export const c = 'focus-within:ring-ring'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/app/x.ts',
    code: "export const c = 'focus-visible:ring-offset-2'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: "export const c = 'md:focus-visible:ring'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: "export const c = 'data-[state=open]:focus-visible:ring-2'",
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: 'export const c = `p-2 ${1} outline-none`',
    expect: 'no-restricted-syntax',
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: "export const c = 'ring-1 ring-border focus-visible:border-ring'",
    expect: null,
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: "export const c = 'focus-visible:-outline-offset-2 outline-offset-2'",
    expect: null,
  },
  {
    file: 'src/shared/ui/x.tsx',
    code: "export const c = 'aria-invalid:ring-destructive/20 aria-invalid:border-destructive'",
    expect: null,
  },
  {
    file: 'src/pages/x/ui/X.tsx',
    code: "export const c = 'group-focus-visible:underline focus-visible:bg-accent'",
    expect: null,
  },
]

const eslint = new ESLint()
let failed = 0
for (const c of CASES) {
  const [result] = await eslint.lintText(c.code, { filePath: c.file })
  const errors = result.messages.filter((m) => m.severity === 2)
  const found = errors.map(
    (m) =>
      m.ruleId ?? (/eslint-disable/.test(m.message) ? 'unused-disable' : `fatal: ${m.message}`),
  )
  const ok = c.expect === null ? errors.length === 0 : found.includes(c.expect)
  if (!ok) {
    failed++
    console.error(
      `✘ ${c.file}\n    ${JSON.stringify(c.code)}\n    기대: ${c.expect ?? '통과'}  실제: ${found.join(', ') || '통과'}`,
    )
  }
}

if (failed > 0) {
  console.error(
    `\n가드레일 검사 실패: ${failed}/${CASES.length}개 사례가 기대와 다릅니다. eslint.config.js를 확인하세요.`,
  )
  process.exit(1)
}
console.log(`✔ 가드레일 검사 통과 (${CASES.length}개 사례)`)
