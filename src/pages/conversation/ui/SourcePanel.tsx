import { ArrowUpRight, XIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import type { Citation } from '@/entities/conversation'
import { conversationState, DocumentPdf, documentPdfUrl } from '@/entities/document'
import { routes } from '@/shared/config'
import { Button } from '@/shared/ui/button'
import { SheetTitle } from '@/shared/ui/sheet'

import { citationLabel } from '../lib/remark-citations'
import { sourceSearch } from '../lib/source-param'
import { CitationPill } from './CitationPill'
import { SourceLink } from './SourceLink'

type SourcePanelProps = {
  citation: Citation
  /** 이 출처가 나온 답의 id와 그 답의 출처 전부. 둘 이상이면 머리 아래에 번호 줄을 둔다 (phase 09) */
  messageId: string
  citations: Citation[]
  onClose: () => void
  /** 좁은 화면의 대화상자(Sheet) 안이면 제목이 대화상자 이름(SheetTitle)이다 */
  dialog?: boolean
}

/**
 * 출처 원문 패널의 내용 (phase 08, design-system 4.8). 머리(사업명·쪽·새 탭·닫기, 번호 줄), quote, PDF 순이다.
 * PDF 보기는 `entities/document`의 `DocumentPdf`다(공고 화면과 같이 쓴다, phase 13).
 */
export function SourcePanel({
  citation,
  messageId,
  citations,
  onClose,
  dialog = false,
}: SourcePanelProps) {
  const Title = dialog ? SheetTitle : 'h2'
  const location = useLocation()

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border py-2 ps-4 pe-2">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 py-2">
            <Title className="text-body font-medium text-foreground">{citation.title}</Title>
            <p className="text-caption text-muted-foreground">
              {citation.page !== null && `${citation.page}쪽 · `}
              {/* 공고 화면으로 간다(phase 13). 돌아올 대화 주소(패널이 열린 채)를 기록에 남긴다 */}
              <Link
                to={routes.document(citation.docId, citation.page)}
                state={conversationState(location.pathname + location.search)}
                className="inline-block py-1 text-muted-foreground hover:text-foreground"
              >
                공고 요약 보기
              </Link>
            </p>
          </div>
          <Button asChild variant="ghost" size="icon">
            <a
              href={documentPdfUrl(citation.docId, citation.page)}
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
        {citations.length > 1 && <SourceSwitcher messageId={messageId} citations={citations} />}
      </header>

      {/* PDF 속 위치를 칠할 수 없어서(pdf.js 없음) 찾을 글자를 위에 둔다 */}
      {citation.quote !== null && (
        <p className="line-clamp-3 border-b border-border px-4 py-3 text-caption text-muted-foreground">
          “{citation.quote}”
        </p>
      )}

      <div className="min-h-0 flex-1">
        <DocumentPdf docId={citation.docId} title={citation.title} page={citation.page} />
      </div>
    </div>
  )
}

/**
 * 같은 답의 다른 근거로 넘어가는 번호 줄 (phase 09). 알약은 본문 알약과 같고, 지금 근거는 채워진다(`aria-current`).
 * 패널이 열려 있으므로 `SourceLink`가 기록을 쌓지 않고 바꾼다. 보이는 "이 답의 출처"는 nav 이름과 겹쳐서 숨긴다.
 */
function SourceSwitcher({ messageId, citations }: { messageId: string; citations: Citation[] }) {
  return (
    <nav aria-label="이 답의 출처" className="flex flex-wrap items-center gap-x-2 pb-1">
      <span aria-hidden className="text-caption text-muted-foreground">
        이 답의 출처
      </span>
      <ul className="flex flex-wrap items-center gap-1">
        {citations.map((item) => (
          <li key={item.number}>
            {/* 알약보다 넓게 누를 수 있게 링크에 여백을 준다 */}
            <SourceLink
              to={sourceSearch(messageId, item.number)}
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
