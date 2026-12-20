import { useRef, type Ref } from 'react'
import { ArrowUpRight, XIcon } from 'lucide-react'

import type { Citation } from '@/entities/conversation'
import { DocumentPdf, documentPdfUrl } from '@/entities/document'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { SheetTitle } from '@/shared/ui/sheet'

import { citationLabel } from '../lib/remark-citations'
import { sourceSearch, type SourceView } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { DocumentSummary } from './DocumentSummary'
import { SourceLink } from './SourceLink'

type SourcePanelProps = {
  citation: Citation
  /** 지금 보기: 요약, 근거(quote와 근거 쪽 PDF), 요약에서 연 쪽 (phase 15) */
  view: SourceView
  /** 이 출처가 나온 답의 id와 그 답의 출처 전부. 보기 줄에 번호로 둔다 (phase 09) */
  messageId: string
  citations: Citation[]
  onClose: () => void
  /** 좁은 화면의 대화상자(Sheet) 안이면 제목이 대화상자 이름(SheetTitle)이다 */
  dialog?: boolean
}

/**
 * 출처 원문 패널의 내용 (phase 08·09·15, design-system 4.8). 머리(사업명·새 탭·닫기, 보기 줄) 아래에 보기가 둘이다.
 * - 요약: 그 근거 공고의 기본 정보와 요약(`DocumentSummary`). 답의 출처 링크가 여는 처음 보기다.
 * - PDF: 근거면 quote와 근거 쪽, 요약의 쪽에서 왔으면 그 쪽. PDF 보기는 `entities/document`의 `DocumentPdf`다.
 * 두 보기를 겹쳐 두고 안 보이는 쪽은 `invisible`·`inert`다. `display: none`이 아니라서 요약의 스크롤 자리가 남고,
 * PDF는 숨은 채 받아 두어 근거로 바꾸면 바로 보인다.
 */
export function SourcePanel({
  citation,
  view,
  messageId,
  citations,
  onClose,
  dialog = false,
}: SourcePanelProps) {
  const Title = dialog ? SheetTitle : 'h2'
  // 요약의 쪽 링크는 누르면 숨으므로, 포커스를 보기 줄의 "공고 요약"으로 보낸다(다시 누르면 요약)
  const summaryLinkRef = useRef<HTMLAnchorElement>(null)
  const summaryShown = view.kind === 'summary'
  const page = view.kind === 'page' ? view.page : citation.page

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border py-2 ps-4 pe-2">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 py-2">
            <Title className="text-body font-medium text-foreground">{citation.title}</Title>
          </div>
          <Button asChild variant="ghost" size="icon">
            <a
              href={documentPdfUrl(citation.docId, page)}
              target="_blank"
              rel="noreferrer"
              aria-label="새 탭에서 원문 열기"
            >
              <ArrowUpRight />
            </a>
          </Button>
          <Button variant="ghost" size="icon" aria-label="원문 닫기" onClick={onClose}>
            <XIcon />
          </Button>
        </div>
        <div className="flex items-center gap-2 pe-2 pb-1">
          <ViewSwitcher
            messageId={messageId}
            number={citation.number}
            citations={citations}
            view={view}
            summaryLinkRef={summaryLinkRef}
          />
          {!summaryShown && page !== null && (
            <span className="shrink-0 text-caption text-muted-foreground">{page}쪽</span>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          inert={!summaryShown}
          className={cn('absolute inset-0 overflow-y-auto', !summaryShown && 'invisible')}
        >
          <DocumentSummary
            docId={citation.docId}
            pageHref={(itemPage) =>
              sourceSearch(messageId, citation.number, { kind: 'page', page: itemPage })
            }
            onOpenPage={() => summaryLinkRef.current?.focus()}
          />
        </div>
        <div
          inert={summaryShown}
          className={cn('absolute inset-0 flex flex-col', summaryShown && 'invisible')}
        >
          {/* PDF 속 위치를 칠할 수 없어서(pdf.js 없음) 찾을 글자를 위에 둔다. 근거로 열었을 때만이다 */}
          {view.kind === 'citation' && citation.quote !== null && (
            <p className="line-clamp-3 border-b border-border px-4 py-3 text-caption text-muted-foreground">
              “{citation.quote}”
            </p>
          )}
          <div className="min-h-0 flex-1">
            <DocumentPdf docId={citation.docId} title={citation.title} page={page} />
          </div>
        </div>
      </div>
    </div>
  )
}

type ViewSwitcherProps = {
  messageId: string
  /** 지금 패널에 열린 근거 번호. "공고 요약"은 이 근거의 공고 요약이다 */
  number: number
  citations: Citation[]
  view: SourceView
  summaryLinkRef: Ref<HTMLAnchorElement>
}

/**
 * 보기 줄 (phase 09 번호 줄, phase 15). "요약" 알약과 이 답의 근거 번호 알약이다. 링크라 ARIA 탭이 아니라 `nav`와
 * `aria-current`다. 지금 보기가 채워진다: 요약이면 "요약", 근거면 그 번호, 요약에서 연 쪽이면 아무것도.
 * 패널이 열려 있으므로 `SourceLink`가 기록을 쌓지 않고 바꾼다.
 */
function ViewSwitcher({ messageId, number, citations, view, summaryLinkRef }: ViewSwitcherProps) {
  return (
    <nav aria-label="패널 보기" className="min-w-0 flex-1">
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          <SourceLink
            ref={summaryLinkRef}
            to={sourceSearch(messageId, number, { kind: 'summary' })}
            current={view.kind === 'summary'}
            aria-label="공고 요약"
            className="group inline-block rounded-full px-0.5 py-1 no-underline"
          >
            <span className="rounded-full bg-secondary px-2 py-0.5 text-caption font-medium text-secondary-foreground transition-colors group-hover:bg-accent group-aria-[current=true]:bg-foreground group-aria-[current=true]:text-background">
              요약
            </span>
          </SourceLink>
        </li>
        {citations.map((item) => (
          <li key={item.number}>
            {/* 알약보다 넓게 누를 수 있게 링크에 여백을 준다 */}
            <SourceLink
              to={sourceSearch(messageId, item.number)}
              current={view.kind === 'citation' && item.number === number}
              aria-label={citationLabel(item)}
              className="group inline-block rounded-full px-0.5 py-1 no-underline"
            >
              <CitationPill number={item.number} />
            </SourceLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
