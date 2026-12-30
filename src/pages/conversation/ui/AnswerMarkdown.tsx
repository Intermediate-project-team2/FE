import { createContext, use, type ComponentProps } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import type { Citation } from '@/entities/conversation'
import { cn } from '@/shared/lib/utils'

import { remarkCitations } from '../lib/remark-citations'
import { sourceSearch } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { CitationPreview } from './CitationPreview'
import { SourceLink } from './SourceLink'

const NEW_TAB = { target: '_blank', rel: 'noreferrer' } as const

/**
 * 이 답의 출처. 본문 번호 알약이 미리보기 카드(phase 23)에 그 출처를 넘기려고 읽는다.
 * Markdown 요소 모양(`components`)은 렌더마다 새로 만들지 않으려고(만들면 요소가 다시 붙는다) 밖에 두고, 출처는 여기로 받는다.
 */
const CitationsContext = createContext<Citation[]>([])

/** 본문 번호 알약: 패널을 여는 링크 (phase 08) + 미리보기 카드 (phase 23) */
function InlineCitation({
  number,
  ...props
}: Omit<ComponentProps<typeof SourceLink>, 'className' | 'children'> & { number: number }) {
  const citation = use(CitationsContext).find((item) => item.number === number)
  const link = (
    <SourceLink {...props} className="group rounded-full no-underline">
      <CitationPill number={number} />
    </SourceLink>
  )
  return citation === undefined ? (
    link
  ) : (
    <CitationPreview citation={citation}>{link}</CitationPreview>
  )
}

// id·className을 넘긴다. GFM 각주 제목은 숨김(sr-only)이고 각주 번호가 id로 가리킨다 (리뷰 07).
const heading2: Components['h2'] = ({ id, className, children }) => (
  <h2 id={id} className={cn('text-h3 font-medium', className)}>
    {children}
  </h2>
)
const heading3: Components['h3'] = ({ id, className, children }) => (
  <h3 id={id} className={cn('text-body-lg font-medium', className)}>
    {children}
  </h3>
)

/** GFM 각주의 숨김 제목과 돌아가기 링크 문구 (기본값은 영어) */
const remarkRehypeOptions = { footnoteLabel: '각주', footnoteBackLabel: '본문으로 돌아가기' }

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
    <th className="border-b border-border py-2 pr-4 text-left font-medium whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border-b border-border py-2 pr-4">{children}</td>,
  // 코드 블록 안의 code에는 인라인 코드의 바탕·여백을 주지 않는다 (첫 줄만 밀리지 않게)
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-lg bg-muted p-4 [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }) => <code className="rounded bg-muted px-1 text-body">{children}</code>,
  // 이미지는 불러오지 않고 대체 글자만 둔다. 답에 섞인 이미지 주소로 외부에 요청이 나가지 않게 한다 (리뷰 07)
  img: ({ alt }) => alt,
  a: ({ node, children, href = '', ...props }) => {
    // remarkCitations가 만든 출처 링크: 패널을 여는 번호 알약 (phase 08). 이름은 사업명·쪽까지 담은 aria-label(props)이다.
    const citation = node?.properties.dataCitation
    if (citation !== undefined) {
      return <InlineCitation {...props} to={href} number={Number(citation)} />
    }
    // 같은 쪽 안 링크(GFM 각주)는 새 탭이 아니다
    if (href.startsWith('#')) {
      return (
        <a {...props} href={href}>
          {children}
        </a>
      )
    }
    return (
      <a {...props} href={href} {...NEW_TAB}>
        {children}
        <span className="sr-only">, 새 탭</span>
      </a>
    )
  },
}

type AnswerMarkdownProps = {
  /** 이 답의 id. 출처 알약이 `?source={messageId}:{n}`으로 패널을 연다 */
  messageId: string
  content: string
  citations: Citation[]
  /** abstain(답하지 못함)이면 흐린 글자로 보통 답과 구별한다 */
  muted?: boolean
}

/**
 * AI 답 본문 (계약 v2 6번: content는 Markdown, 표 포함). 본문의 `[n]`은 출처 원문 패널을 여는 번호 알약이 된다.
 * raw HTML은 그리지 않는다(react-markdown 기본, rehype-raw를 쓰지 않음). 링크 주소는 기본 urlTransform이
 * 걸러서 `javascript:` 등이 빠진다. 보통 링크는 새 탭으로 연다(같은 쪽 안 `#` 링크 빼고). 이미지는 그리지 않는다.
 */
export function AnswerMarkdown({
  messageId,
  content,
  citations,
  muted = false,
}: AnswerMarkdownProps) {
  // 답의 출처는 패널을 바로 근거로 연다 (phase 23)
  const href = (citation: Citation) => sourceSearch(messageId, citation.number)
  return (
    <div className={cn('space-y-4 text-body-lg', muted && 'text-muted-foreground')}>
      <CitationsContext value={citations}>
        <Markdown
          remarkPlugins={[remarkGfm, [remarkCitations, { citations, href }]]}
          remarkRehypeOptions={remarkRehypeOptions}
          components={components}
        >
          {content}
        </Markdown>
      </CitationsContext>
    </div>
  )
}
