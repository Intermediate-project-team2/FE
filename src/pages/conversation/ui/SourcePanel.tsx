import { ArrowUpRight, XIcon } from 'lucide-react'

import type { Citation, ClientCitation, NoticeCitation } from '@/entities/conversation'
import { DocumentPdf, documentPdfUrl } from '@/entities/document'
import { Button } from '@/shared/ui/button'
import { SheetTitle } from '@/shared/ui/sheet'

import { clientFieldLabel } from '../lib/citation-source'
import { citationLabel } from '../lib/remark-citations'
import { sourceSearch } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { SourceLink } from './SourceLink'

type SourcePanelProps = {
  citation: Citation
  /** 이 출처가 나온 답의 id와 그 답의 출처 전부. 보기 줄에 번호로 둔다 (phase 09) */
  messageId: string
  citations: Citation[]
  onClose: () => void
  /** 좁은 화면의 대화상자(Sheet) 안이면 제목이 대화상자 이름(SheetTitle)이다 */
  dialog?: boolean
}

/**
 * 출처 원문 패널의 내용 (phase 08·09·21·23, design-system 4.8). 머리(제목·새 탭·닫기, 번호 줄) 아래에 본문이 있다.
 * - 공고 출처: quote와 근거 쪽 PDF(`NoticeEvidence`). 공고 요약 보기(phase 15)는 phase 23에서 없앴다.
 *   공고 정보는 출처 미리보기 카드에서 본다.
 * - 고객사 출처(BE #48): PDF가 없어 근거 종류와 quote 전체만 보인다(`ClientEvidence`). 새 탭이 없고,
 *   받아 올 것이 없어서 로딩·오류 상태도 없다.
 */
export function SourcePanel({
  citation,
  messageId,
  citations,
  onClose,
  dialog = false,
}: SourcePanelProps) {
  const Title = dialog ? SheetTitle : 'h2'
  const notice = citation.kind === 'notice' ? citation : null
  const page = notice === null ? null : notice.page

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
            citations={citations}
            currentNumber={citation.number}
          />
          {page !== null && (
            <span className="shrink-0 text-caption text-muted-foreground">{page}쪽</span>
          )}
        </div>
      </header>

      {citation.kind === 'client' ? (
        <ClientEvidence citation={citation} />
      ) : (
        <NoticeEvidence citation={citation} />
      )}
    </div>
  )
}

/**
 * 공고 출처의 근거: quote와 근거 쪽 PDF(`entities/document`의 `DocumentPdf`). 쪽이 없으면 PDF 처음이다.
 * PDF의 근거 쪽에서 quote를 찾아 형광을 얹는다(phase 26). 찾지 못하는 quote(표·OCR 차이)도 있어서 글은 위에도 둔다.
 */
function NoticeEvidence({ citation }: { citation: NoticeCitation }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {citation.quote !== null && (
        <p className="line-clamp-3 border-b border-border px-4 py-3 text-caption text-muted-foreground">
          “{citation.quote}”
        </p>
      )}
      <div className="min-h-0 flex-1">
        <DocumentPdf
          docId={citation.docId}
          title={citation.title}
          page={citation.page}
          highlight={citation.quote}
        />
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
  citations: Citation[]
  /** 지금 패널에 열린 근거 번호. 그 번호 알약이 채워진다 */
  currentNumber: number
}

/**
 * 번호 줄 (phase 09). 이 답의 근거 번호 알약이다. 링크라 ARIA 탭이 아니라 `nav`와 `aria-current`다.
 * 공고 요약 알약(phase 15)은 phase 23에서 없앴다. 패널이 열려 있으므로 `SourceLink`가 기록을 쌓지 않고 바꾼다.
 * 패널 안에는 이미 근거가 보이므로 미리보기 카드를 붙이지 않는다.
 */
function ViewSwitcher({ messageId, citations, currentNumber }: ViewSwitcherProps) {
  return (
    <nav aria-label="패널 보기" className="min-w-0 flex-1">
      <ul className="flex flex-wrap items-center gap-1">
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
