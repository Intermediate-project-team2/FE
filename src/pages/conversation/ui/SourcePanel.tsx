import { useRef, type Ref } from 'react'
import { ArrowUpRight, XIcon } from 'lucide-react'

import type { Citation, ClientCitation, NoticeCitation } from '@/entities/conversation'
import { DocumentPdf, documentPdfUrl } from '@/entities/document'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { SheetTitle } from '@/shared/ui/sheet'

import { clientFieldLabel } from '../lib/citation-source'
import { citationLabel } from '../lib/remark-citations'
import { sourceSearch, type SourceView } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { DocumentSummary } from './DocumentSummary'
import { SourceLink } from './SourceLink'

type SourcePanelProps = {
  citation: Citation
  /** 지금 보기: 요약, 근거(quote와 근거 쪽 PDF), 요약에서 연 쪽 (phase 15). 고객사 출처는 보지 않는다 (phase 21) */
  view: SourceView
  /** 이 출처가 나온 답의 id와 그 답의 출처 전부. 보기 줄에 번호로 둔다 (phase 09) */
  messageId: string
  citations: Citation[]
  onClose: () => void
  /** 좁은 화면의 대화상자(Sheet) 안이면 제목이 대화상자 이름(SheetTitle)이다 */
  dialog?: boolean
}

/**
 * 출처 원문 패널의 내용 (phase 08·09·15·21, design-system 4.8). 머리(제목·새 탭·닫기, 보기 줄) 아래에 본문이 있다.
 * - 공고 출처: 보기가 둘이다(`NoticeViews`). 요약(답의 출처 링크가 여는 처음 보기)과 PDF(근거 또는 요약에서 연 쪽).
 * - 고객사 출처(BE #48): PDF가 없어 근거 종류와 quote 전체만 보인다(`ClientEvidence`). 새 탭과 "요약"이 없고,
 *   주소의 `view`를 보지 않는다. 받아 올 것이 없어서 로딩·오류 상태도 없다.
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
  const notice = citation.kind === 'notice' ? citation : null
  const page = notice === null ? null : view.kind === 'page' ? view.page : notice.page

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border py-2 ps-4 pe-2">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 py-2">
            <Title className="text-body font-medium text-foreground">{citation.title}</Title>
          </div>
          {notice !== null && (
            <Button asChild variant="ghost" size="icon">
              <a
                href={documentPdfUrl(notice.docId, page)}
                target="_blank"
                rel="noreferrer"
                aria-label="새 탭에서 원문 열기"
              >
                <ArrowUpRight />
              </a>
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label="원문 닫기" onClick={onClose}>
            <XIcon />
          </Button>
        </div>
        <div className="flex items-center gap-2 pe-2 pb-1">
          <ViewSwitcher
            messageId={messageId}
            number={citation.number}
            citations={citations}
            summary={notice === null ? 'none' : view.kind === 'summary' ? 'current' : 'link'}
            currentNumber={notice === null || view.kind === 'citation' ? citation.number : null}
            summaryLinkRef={summaryLinkRef}
          />
          {notice !== null && view.kind !== 'summary' && page !== null && (
            <span className="shrink-0 text-caption text-muted-foreground">{page}쪽</span>
          )}
        </div>
      </header>

      {citation.kind === 'client' ? (
        <ClientEvidence citation={citation} />
      ) : (
        <NoticeViews
          citation={citation}
          view={view}
          page={page}
          messageId={messageId}
          onOpenPage={() => summaryLinkRef.current?.focus()}
        />
      )}
    </div>
  )
}

type NoticeViewsProps = {
  citation: NoticeCitation
  view: SourceView
  /** PDF에 보일 쪽: 요약에서 연 쪽이면 그 쪽, 아니면 근거의 쪽 */
  page: number | null
  messageId: string
  onOpenPage: () => void
}

/**
 * 공고 출처의 두 보기 (phase 15). 요약은 그 근거 공고의 기본 정보와 요약(`DocumentSummary`),
 * PDF는 근거면 quote와 근거 쪽, 요약의 쪽에서 왔으면 그 쪽이다(`entities/document`의 `DocumentPdf`).
 * 두 보기를 겹쳐 두고 안 보이는 쪽은 `invisible`·`inert`다. `display: none`이 아니라서 요약의 스크롤 자리가 남고,
 * PDF는 숨은 채 받아 두어 근거로 바꾸면 바로 보인다.
 */
function NoticeViews({ citation, view, page, messageId, onOpenPage }: NoticeViewsProps) {
  const summaryShown = view.kind === 'summary'
  return (
    <div className="relative min-h-0 flex-1">
      <div
        inert={!summaryShown}
        className={cn('absolute inset-0 overflow-y-auto', !summaryShown && 'invisible')}
      >
        {/* 출처 배지에는 quote가 없어서(phase 22) 요약으로 열어도 그 출처의 근거 문장을 맨 위에 둔다.
            PDF 보기에도 같은 문장이 있어 요약이 보일 때만 그린다(숨은 쪽은 inert라 읽히지 않지만 DOM에 같은 글이 둘이 되지 않게) */}
        {summaryShown && citation.quote !== null && (
          <p className="border-b border-border px-4 py-3 text-caption break-words text-muted-foreground">
            “{citation.quote}”
          </p>
        )}
        <DocumentSummary
          docId={citation.docId}
          pageHref={(itemPage) =>
            sourceSearch(messageId, citation.number, { kind: 'page', page: itemPage })
          }
          onOpenPage={onOpenPage}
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
  )
}

/**
 * 고객사 출처의 근거 (phase 21, BE #48). quote는 프로필의 한 행을 "이름: 값, …"으로 적은 글이다.
 * 값 안에도 쉼표가 있어 표로 쪼개지 않고 자르지도 않는다.
 */
function ClientEvidence({ citation }: { citation: ClientCitation }) {
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
      <h3 className="text-caption font-medium text-muted-foreground">
        {clientFieldLabel(citation.field)}
      </h3>
      {citation.quote !== null && <p className="text-body break-words">{citation.quote}</p>}
      <p className="pt-3 text-caption text-muted-foreground">
        고객사 프로필에서 찾은 근거라 원문 PDF가 없습니다.
      </p>
    </div>
  )
}

type ViewSwitcherProps = {
  messageId: string
  /** 지금 패널에 열린 근거 번호. "공고 요약"은 이 근거의 공고 요약이다 */
  number: number
  citations: Citation[]
  /** "요약" 알약: 지금 보기면 `current`, 아니면 `link`. 고객사 출처는 공고 요약이 없어 `none`이다 (phase 21) */
  summary: 'none' | 'link' | 'current'
  /** 채울 번호 알약. 공고 출처는 근거 보기일 때만, 고객사 출처는 늘 지금 번호다 */
  currentNumber: number | null
  summaryLinkRef: Ref<HTMLAnchorElement>
}

/**
 * 보기 줄 (phase 09 번호 줄, phase 15). "요약" 알약과 이 답의 근거 번호 알약이다. 링크라 ARIA 탭이 아니라 `nav`와
 * `aria-current`다. 지금 보기가 채워진다: 요약이면 "요약", 근거면 그 번호, 요약에서 연 쪽이면 아무것도.
 * 패널이 열려 있으므로 `SourceLink`가 기록을 쌓지 않고 바꾼다.
 */
function ViewSwitcher({
  messageId,
  number,
  citations,
  summary,
  currentNumber,
  summaryLinkRef,
}: ViewSwitcherProps) {
  return (
    <nav aria-label="패널 보기" className="min-w-0 flex-1">
      <ul className="flex flex-wrap items-center gap-1">
        {summary !== 'none' && (
          <li>
            <SourceLink
              ref={summaryLinkRef}
              to={sourceSearch(messageId, number, { kind: 'summary' })}
              current={summary === 'current'}
              aria-label="공고 요약"
              className="group inline-block rounded-full px-0.5 py-1 no-underline"
            >
              <span className="rounded-full bg-secondary px-2 py-0.5 text-caption font-medium text-secondary-foreground transition-colors group-hover:bg-accent group-aria-[current=true]:bg-foreground group-aria-[current=true]:text-background">
                요약
              </span>
            </SourceLink>
          </li>
        )}
        {citations.map((item) => (
          <li key={item.number}>
            {/* 알약보다 넓게 누를 수 있게 링크에 여백을 준다 */}
            <SourceLink
              to={sourceSearch(messageId, item.number)}
              current={item.number === currentNumber}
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
