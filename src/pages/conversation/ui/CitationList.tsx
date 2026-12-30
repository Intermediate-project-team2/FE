import type { Citation } from '@/entities/conversation'

import { citationDetail } from '../lib/citation-source'
import { sourceSearch } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { CitationPreview } from './CitationPreview'
import { SourceLink } from './SourceLink'

/**
 * 답 아래 출처 배지 (design-system 4.8, phase 22). 배지 하나가 출처 원문 패널을 여는 링크다 (phase 08).
 * 패널은 바로 근거(quote와 근거 쪽 PDF)로 열리고, 마우스를 올리거나 포커스하면 미리보기 카드가 뜬다 (phase 23). 패널에 열린 배지는 바탕이 깔리고 번호 알약이 본문 알약처럼
 * 틸로 뒤집힌다(`aria-current`, `group`). 마우스를 올렸을 때도 같다.
 * 배지는 번호, 제목, ` · 쪽`(고객사 출처면 근거 종류, phase 21)만 담는다. quote는 카드와 패널에서 본다.
 * 제목이 길면 말줄임으로 자르지만 글자는 그대로 있어 낭독 이름은 전체 제목이다.
 * "출처"는 제목 태그가 아니라 section의 이름이다. 답 안의 제목 순서와 겹치지 않게 한다.
 */
export function CitationList({
  messageId,
  citations,
}: {
  messageId: string
  citations: Citation[]
}) {
  if (citations.length === 0) return null
  return (
    <section aria-label="출처" className="space-y-2">
      <p className="text-label text-muted-foreground">출처</p>
      <ol className="flex flex-wrap gap-2">
        {citations.map((citation) => {
          const detail = citationDetail(citation)
          return (
            <li key={citation.number} className="max-w-full">
              <CitationPreview citation={citation}>
                <SourceLink
                  to={sourceSearch(messageId, citation.number)}
                  className="group flex max-w-full items-center gap-1.5 rounded-full border border-border bg-background py-1 pr-3 pl-1 text-caption no-underline transition-colors hover:bg-secondary aria-[current=true]:bg-secondary"
                >
                  <span className="sr-only">출처 {citation.number}:</span>{' '}
                  <CitationPill aria-hidden number={citation.number} className="shrink-0" />
                  <span className="max-w-56 min-w-0 truncate">{citation.title}</span>
                  {/* 공백을 span 밖에 둔다. span 안 앞뒤 공백은 낭독기 이름에서 빠진다 */}
                  {detail !== null && (
                    <>
                      {' '}
                      <span className="shrink-0 text-muted-foreground">· {detail}</span>
                    </>
                  )}
                </SourceLink>
              </CitationPreview>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
