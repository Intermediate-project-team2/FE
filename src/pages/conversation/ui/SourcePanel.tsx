import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, XIcon } from 'lucide-react'

import type { Citation } from '@/entities/conversation'
import { useObjectUrl } from '@/shared/lib/dom'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { SheetTitle } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'

import { documentRawQuery } from '../api/document-queries'
import { documentPdfUrl, panelPdfUrl } from '../lib/document-url'

type SourcePanelProps = {
  citation: Citation
  onClose: () => void
  /** 좁은 화면의 대화상자(Sheet) 안이면 제목이 대화상자 이름(SheetTitle)이다 */
  dialog?: boolean
}

/**
 * 출처 원문 패널의 내용 (phase 08, design-system 4.8). 머리(사업명·쪽·새 탭·닫기), quote, PDF 순이다.
 * PDF는 Blob으로 받아 `blob:` 주소를 iframe에 넣고 `#page=N`으로 쪽을 옮긴다(브라우저 내장 뷰어, `panelPdfUrl`).
 */
export function SourcePanel({ citation, onClose, dialog = false }: SourcePanelProps) {
  const pdf = useQuery(documentRawQuery(citation.docId))
  const url = useObjectUrl(pdf.data)
  const Title = dialog ? SheetTitle : 'h2'
  const src = url === undefined ? undefined : panelPdfUrl(url, citation.page)

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-start gap-1 border-b border-border py-2 ps-4 pe-2">
        <div className="min-w-0 flex-1 py-2">
          <Title className="text-body font-medium text-foreground">{citation.title}</Title>
          {citation.page !== null && (
            <p className="text-caption text-muted-foreground">{citation.page}쪽</p>
          )}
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
      </header>

      {/* PDF 속 위치를 칠할 수 없어서(pdf.js 없음) 찾을 글자를 위에 둔다 */}
      {citation.quote !== null && (
        <p className="line-clamp-3 border-b border-border px-4 py-3 text-caption text-muted-foreground">
          “{citation.quote}”
        </p>
      )}

      <div className="min-h-0 flex-1">
        {src !== undefined ? (
          // 쪽만 바뀌어도 새로 연다. 같은 문서에서 #page만 바꾸면 뷰어가 쪽을 옮기지 않을 수 있다
          <iframe key={src} src={src} title={`${citation.title} 원문`} className="size-full" />
        ) : pdf.isError ? (
          <div className="p-4">
            <ErrorState
              error={pdf.error}
              titles={{ notFound: '원문을 찾을 수 없습니다', failed: '원문을 불러오지 못했습니다' }}
              onRetry={() => void pdf.refetch()}
            />
          </div>
        ) : (
          <div className="space-y-3 p-4">
            <p role="status" className="sr-only">
              원문을 불러오는 중입니다
            </p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}
      </div>
    </div>
  )
}
