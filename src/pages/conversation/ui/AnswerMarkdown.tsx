import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import type { Citation } from '@/entities/conversation'
import { cn } from '@/shared/lib/utils'

import { remarkCitations } from '../lib/remark-citations'
import { CitationPill } from './CitationPill'

const NEW_TAB = { target: '_blank', rel: 'noreferrer' } as const

const heading2: Components['h2'] = ({ children }) => (
  <h2 className="text-h3 font-medium">{children}</h2>
)
const heading3: Components['h3'] = ({ children }) => (
  <h3 className="text-body-lg font-medium">{children}</h3>
)

/**
 * Markdown 요소의 모양 (design-system 4.8). `node`는 DOM에 넘기지 않으려고 받기만 한다.
 * 제목은 페이지 h1(대화 제목)과 겹치지 않게 h2·h3까지로 낮춘다.
 */
const components: Components = {
  h1: heading2,
  h2: heading2,
  h3: heading3,
  h4: heading3,
  h5: heading3,
  h6: heading3,
  ul: ({ children }) => <ul className="list-disc space-y-1 ps-6">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 ps-6">{children}</ol>,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full text-body">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-border py-2 pr-4 text-left font-medium">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-border py-2 pr-4">{children}</td>,
  pre: ({ children }) => <pre className="overflow-x-auto rounded-lg bg-muted p-4">{children}</pre>,
  code: ({ children }) => <code className="rounded bg-muted px-1 text-body">{children}</code>,
  a: ({ node, href, children }) => {
    // remarkCitations가 만든 출처 링크: 번호 알약. 이름은 사업명·쪽까지 담은 aria-label이다.
    const citation = node?.properties.dataCitation
    if (citation !== undefined) {
      return (
        <a
          href={href}
          {...NEW_TAB}
          aria-label={String(node?.properties.ariaLabel)}
          className="group rounded-full"
        >
          <CitationPill number={Number(citation)} />
        </a>
      )
    }
    return (
      <a href={href} {...NEW_TAB} className="underline underline-offset-4">
        {children}
        <span className="sr-only">, 새 탭</span>
      </a>
    )
  },
}

type AnswerMarkdownProps = {
  content: string
  citations: Citation[]
  /** abstain(답하지 못함)이면 흐린 글자로 보통 답과 구별한다 */
  muted?: boolean
}

/**
 * AI 답 본문 (계약 v2 6번: content는 Markdown, 표 포함). 본문의 `[n]`은 출처 번호 알약이 된다.
 * raw HTML은 그리지 않는다(react-markdown 기본, rehype-raw를 쓰지 않음). 링크 주소는 기본 urlTransform이
 * 걸러서 `javascript:` 등이 빠진다. 링크는 모두 새 탭으로 연다.
 */
export function AnswerMarkdown({ content, citations, muted = false }: AnswerMarkdownProps) {
  return (
    <div className={cn('space-y-4 text-body-lg', muted && 'text-muted-foreground')}>
      <Markdown remarkPlugins={[remarkGfm, [remarkCitations, citations]]} components={components}>
        {content}
      </Markdown>
    </div>
  )
}
