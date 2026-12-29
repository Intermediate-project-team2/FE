import type { Citation } from '@/entities/conversation'

import { citationDetail } from '../lib/citation-source'
import { sourceSearch } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { SourceLink } from './SourceLink'

/**
 * 답 아래 출처 목록 (design-system 4.8). 한 줄 전체가 출처 원문 패널을 여는 링크다 (phase 08).
 * 패널은 그 공고의 요약으로 열린다 (phase 15). 패널에 열린 줄은 바탕이 깔린다(`aria-current`).
 * 제목 뒤 ` · …`은 공고 출처면 쪽, 고객사 출처면 근거 종류다 (phase 21).
 * "출처"는 제목 태그가 아니라 section의 이름이다. 답 안의 제목 순서와 겹치지 않게 한다.
 * 줄은 좌우 여백만큼 밖으로 내서(-mx-3) 번호가 본문 왼쪽 줄과 맞는다.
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
    <section aria-label="출처" className="space-y-1">
      <p className="text-label text-muted-foreground">출처</p>
      <ol>
        {citations.map((citation) => {
          const detail = citationDetail(citation)
          return (
            <li key={citation.number}>
              <SourceLink
                to={sourceSearch(messageId, citation.number, { kind: 'summary' })}
                className="-mx-3 flex items-start gap-3 rounded-lg px-3 py-2 no-underline transition-colors hover:bg-secondary aria-[current=true]:bg-secondary"
              >
                <span className="sr-only">출처 {citation.number}:</span>{' '}
                <CitationPill aria-hidden number={citation.number} className="mt-1 shrink-0" />
                <span className="min-w-0 space-y-1">
                  <span className="block text-body">
                    {citation.title}
                    {/* 공백을 span 밖에 둔다. span 안 앞뒤 공백은 낭독기 이름에서 빠진다 */}
                    {detail !== null && (
                      <>
                        {' '}
                        <span className="text-muted-foreground">· {detail}</span>
                      </>
                    )}
                  </span>
                  {citation.quote !== null && (
                    <span className="line-clamp-2 text-caption text-muted-foreground">
                      “{citation.quote}”
                    </span>
                  )}
                </span>
              </SourceLink>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
