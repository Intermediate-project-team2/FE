import { ArrowUpRight } from 'lucide-react'

import type { Citation } from '@/entities/conversation'

import { documentPdfUrl } from '../lib/document-url'
import { CitationPill } from './CitationPill'

/**
 * 답 아래 출처 목록 (design-system 4.8). 한 줄 전체가 공고 PDF 그 쪽을 새 탭으로 여는 링크다.
 * "출처"는 제목 태그가 아니라 section의 이름이다. 답 안의 제목 순서와 겹치지 않게 한다.
 * 줄은 좌우 여백만큼 밖으로 내서(-mx-3) 번호가 본문 왼쪽 줄과 맞는다.
 */
export function CitationList({ citations }: { citations: Citation[] }) {
  if (citations.length === 0) return null
  return (
    <section aria-label="출처" className="space-y-1">
      <p className="text-label text-muted-foreground">출처</p>
      <ol>
        {citations.map((citation) => (
          <li key={citation.number}>
            <a
              href={documentPdfUrl(citation.docId, citation.page)}
              target="_blank"
              rel="noreferrer"
              className="-mx-3 flex items-start gap-3 rounded-lg px-3 py-2 no-underline transition-colors hover:bg-secondary"
            >
              <span className="sr-only">출처 {citation.number}:</span>{' '}
              <CitationPill aria-hidden number={citation.number} className="mt-1 shrink-0" />
              <span className="min-w-0 space-y-1">
                <span className="block text-body">
                  {citation.title}
                  {/* 공백을 span 밖에 둔다. span 안 앞뒤 공백은 낭독기 이름에서 빠진다 */}
                  {citation.page !== null && (
                    <>
                      {' '}
                      <span className="text-muted-foreground">· {citation.page}쪽</span>
                    </>
                  )}
                  <ArrowUpRight
                    aria-hidden
                    className="ms-1 inline size-4 align-[-0.125em] text-muted-foreground"
                  />
                  <span className="sr-only">, 새 탭</span>
                </span>
                {citation.quote !== null && (
                  <span className="line-clamp-2 text-caption text-muted-foreground">
                    “{citation.quote}”
                  </span>
                )}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  )
}
